const crypto = require('crypto');
const axios = require('axios');
const { Op } = require('sequelize');
const {
  sequelize,
  User,
  Group,
  GroupMember,
  TeamFormationDraft,
} = require('../models');
const { institutionScope } = require('../utils/authorization');
const { createAuditLog } = require('../utils/auditLog');
const { parsePagination, paginatedResponse } = require('../utils/pagination');
const { buildCsv } = require('../utils/csv');
const teamPolicy = require('./teamPolicy');

const AI_SERVICE_URL = process.env.AI_MODEL_SERVICE_URL || process.env.AI_SERVICE_URL || 'http://localhost:8000';
const AI_INTERNAL_SECRET = process.env.AI_INTERNAL_SECRET;

function httpError(statusCode, message, extra = {}) {
  const err = new Error(message);
  err.statusCode = statusCode;
  Object.assign(err, extra);
  return err;
}

function normalizeSkills(val) {
  if (!Array.isArray(val)) return [];
  const seen = new Set();
  const out = [];
  for (const item of val) {
    const clean = String(item || '').trim();
    if (clean && !seen.has(clean.toLowerCase())) {
      seen.add(clean.toLowerCase());
      out.push(clean);
    }
  }
  return out;
}

async function getCohortMap(studentIds, transaction = undefined) {
  const map = new Map();
  if (!studentIds.length) return map;
  try {
    const [rows] = await sequelize.query(
      'SELECT ce.student_id, ce.cohort_id, au.name AS cohort_name FROM cohort_enrollments ce LEFT JOIN academic_units au ON au.id = ce.cohort_id WHERE ce.student_id IN (:ids)',
      { replacements: { ids: studentIds }, transaction },
    );
    for (const r of rows || []) {
      map.set(r.student_id, { cohort_id: r.cohort_id, cohort_name: r.cohort_name || null });
    }
  } catch {
    // cohort_enrollments may not exist in lightweight unit test harnesses
  }
  return map;
}

async function getFormationOverview(user) {
  const instWhere = institutionScope(user);
  const policy = await teamPolicy.forInstitution(user.institution_id);

  const [eligibleTotal, assignedMembers, existingGroups, draftCount, studentsRaw] = await Promise.all([
    User.count({ where: { ...instWhere, role: 'student', is_active: true } }),
    GroupMember.findAll({
      where: { status: { [Op.in]: ['accepted', 'active', 'pending'] } },
      include: [{ model: Group, where: { ...instWhere, status: { [Op.ne]: 'archived' } }, attributes: [] }],
      attributes: ['student_id'],
      raw: true,
    }),
    Group.count({ where: { ...instWhere, status: { [Op.ne]: 'archived' } } }),
    TeamFormationDraft.count({ where: { ...instWhere, status: 'draft' } }),
    User.findAll({
      where: { ...instWhere, role: 'student', is_active: true },
      attributes: ['department'],
      raw: true,
    }),
  ]);

  const assignedSet = new Set(assignedMembers.map(m => m.student_id));
  const unassignedCount = Math.max(0, eligibleTotal - assignedSet.size);
  const departments = Array.from(new Set(studentsRaw.map(s => s.department).filter(Boolean))).sort();

  let academicTerms = [];
  try {
    const [termRows] = await sequelize.query(
      "SELECT id, name, code FROM academic_units WHERE institution_id = :inst AND unit_type IN ('term', 'cohort') ORDER BY name ASC",
      { replacements: { inst: user.institution_id } },
    );
    academicTerms = termRows || [];
  } catch {
    academicTerms = [];
  }

  return {
    summary: {
      eligible_students: eligibleTotal,
      unassigned_students: unassignedCount,
      assigned_students: assignedSet.size,
      existing_teams: existingGroups,
      active_drafts: draftCount,
    },
    policy: {
      minimum: Number(policy.minimum || 2),
      default_capacity: Number(policy.default_capacity || 4),
    },
    departments,
    academic_terms: academicTerms,
  };
}

async function listEligibleRoster(user, query = {}) {
  const { page, limit, offset } = parsePagination({ page: query.page, limit: query.limit || 25, maxLimit: 100 });
  const instWhere = institutionScope(user);
  const where = { ...instWhere, role: 'student', is_active: true };

  if (query.search) {
    where[Op.or] = [
      { name: { [Op.iLike]: `%${query.search}%` } },
      { email: { [Op.iLike]: `%${query.search}%` } },
      { sap_id: { [Op.iLike]: `%${query.search}%` } },
      { roll_no: { [Op.iLike]: `%${query.search}%` } },
    ];
  }
  if (query.department) {
    where.department = query.department;
  }

  // Pull active memberships for institution groups so allocation_status is authoritative
  const activeMemberships = await GroupMember.findAll({
    where: { status: { [Op.in]: ['accepted', 'active', 'pending'] } },
    include: [{ model: Group, where: { ...instWhere, status: { [Op.ne]: 'archived' } }, attributes: ['id', 'name', 'status'] }],
    attributes: ['student_id', 'group_id', 'status'],
  });
  const memberMap = new Map();
  for (const gm of activeMemberships) {
    memberMap.set(gm.student_id, {
      group_id: gm.group_id,
      group_name: gm.group?.name || 'Group',
      membership_status: gm.status,
    });
  }

  const allocFilter = String(query.allocation_status || 'unassigned');
  const assignedIds = Array.from(memberMap.keys());
  if (allocFilter === 'unassigned' && assignedIds.length > 0) {
    where.id = { [Op.notIn]: assignedIds };
  } else if (allocFilter === 'assigned') {
    where.id = { [Op.in]: assignedIds.length ? assignedIds : ['00000000-0000-0000-0000-000000000000'] };
  }

  // Skill or cohort filters handled cleanly
  const skillFilter = String(query.skill || '').trim().toLowerCase();
  const termFilter = String(query.academic_term || '').trim();

  const fetchAllIdsOnly = query.ids_only === '1' || query.ids_only === 'true';
  const queryOpts = {
    where,
    attributes: ['id', 'name', 'email', 'sap_id', 'roll_no', 'department', 'branch', 'skills', 'interests', 'created_at'],
    order: [['name', 'ASC'], ['id', 'ASC']],
  };

  if (!skillFilter && !termFilter && !fetchAllIdsOnly) {
    queryOpts.limit = limit;
    queryOpts.offset = offset;
    const { rows, count } = await User.findAndCountAll(queryOpts);
    const cohortMap = await getCohortMap(rows.map(r => r.id));
    const mapped = rows.map(u => {
      const m = memberMap.get(u.id);
      const cohort = cohortMap.get(u.id);
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        sap_id: u.sap_id,
        roll_no: u.roll_no,
        department: u.department || u.branch || 'Unspecified',
        academic_term: cohort?.cohort_name || null,
        cohort_id: cohort?.cohort_id || null,
        skills: normalizeSkills(u.skills),
        interests: normalizeSkills(u.interests),
        allocation_status: m ? 'assigned' : 'unassigned',
        group_name: m?.group_name || null,
      };
    });
    return paginatedResponse(mapped, count, page, limit);
  }

  // When filtering by JSONB skill substring, academic_term, or returning full eligible IDs:
  const allRows = await User.findAll(queryOpts);
  const cohortMap = await getCohortMap(allRows.map(r => r.id));
  const filtered = allRows.filter(u => {
    const skills = normalizeSkills(u.skills).map(s => s.toLowerCase());
    if (skillFilter && !skills.some(s => s.includes(skillFilter))) return false;
    const cohort = cohortMap.get(u.id);
    if (termFilter && cohort?.cohort_id !== termFilter && cohort?.cohort_name !== termFilter) return false;
    return true;
  });

  if (fetchAllIdsOnly) {
    return {
      ids: filtered.map(u => u.id),
      total: filtered.length,
    };
  }

  const sliced = filtered.slice(offset, offset + limit).map(u => {
    const m = memberMap.get(u.id);
    const cohort = cohortMap.get(u.id);
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      sap_id: u.sap_id,
      roll_no: u.roll_no,
      department: u.department || u.branch || 'Unspecified',
      academic_term: cohort?.cohort_name || null,
      cohort_id: cohort?.cohort_id || null,
      skills: normalizeSkills(u.skills),
      interests: normalizeSkills(u.interests),
      allocation_status: m ? 'assigned' : 'unassigned',
      group_name: m?.group_name || null,
    };
  });
  return paginatedResponse(sliced, filtered.length, page, limit);
}

function validateFormationConfig({ cohortCount, config, policy }) {
  const minPolicy = Number(policy.minimum || 2);
  const maxPolicy = Number(policy.default_capacity || 4);

  const minSize = Number(config.min_size ?? minPolicy);
  const maxSize = Number(config.max_size ?? maxPolicy);
  const targetSize = Number(config.team_size ?? maxSize);
  const targetTeams = config.num_teams ? Number(config.num_teams) : null;

  const errors = [];
  const alternatives = [];

  if (!Number.isInteger(minSize) || !Number.isInteger(maxSize) || minSize < 2 || maxSize < minSize) {
    errors.push('Invalid team size range: minimum must be at least 2 and no greater than maximum.');
  }
  if (minSize < minPolicy) {
    errors.push(`Minimum size (${minSize}) violates institutional policy minimum (${minPolicy}).`);
    alternatives.push(`Set minimum size to ${minPolicy}.`);
  }
  if (maxSize > maxPolicy) {
    errors.push(`Maximum size (${maxSize}) exceeds institutional capacity (${maxPolicy}).`);
    alternatives.push(`Set maximum size to ${maxPolicy} or update institutional team policy.`);
  }
  if (targetSize < minSize || targetSize > maxSize) {
    errors.push(`Target team size (${targetSize}) must sit between ${minSize} and ${maxSize}.`);
  }
  if (cohortCount < minSize) {
    errors.push(`Only ${cohortCount} eligible student(s) selected; at least ${minSize} required to form one valid team.`);
  }
  if (targetTeams !== null) {
    if (targetTeams * minSize > cohortCount) {
      const maxFeasible = Math.floor(cohortCount / minSize);
      errors.push(`Cannot create ${targetTeams} teams of minimum size ${minSize} from ${cohortCount} students.`);
      if (maxFeasible >= 1) alternatives.push(`Reduce team count to ${maxFeasible} or select additional students.`);
    }
    if (targetTeams * maxSize < cohortCount) {
      const minFeasible = Math.ceil(cohortCount / maxSize);
      errors.push(`${targetTeams} teams (max ${maxSize}/team) cannot hold ${cohortCount} students.`);
      alternatives.push(`Increase team count to ${minFeasible} or leave excess students unassigned.`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    alternatives,
    normalizedConfig: {
      team_size: targetSize,
      min_size: minSize,
      max_size: maxSize,
      num_teams: targetTeams,
      department_rule: ['any', 'same_department', 'cross_department'].includes(config.department_rule)
        ? config.department_rule
        : 'any',
      required_skills: normalizeSkills(config.required_skills),
      academic_term_id: config.academic_term_id || null,
      enforce_cohort_match: config.enforce_cohort_match !== false,
    },
  };
}

function buildTeamExplanation(members, requiredSkills, minSize, maxSize, allSkillTarget) {
  const uniqueSkills = [];
  const seenSkills = new Set();
  const missingMembers = [];
  const depts = new Set();
  const cohorts = new Set();

  for (const m of members) {
    const skills = normalizeSkills(m.skills);
    if (skills.length === 0) missingMembers.push(m.name);
    for (const sk of skills) {
      if (!seenSkills.has(sk.toLowerCase())) {
        seenSkills.add(sk.toLowerCase());
        uniqueSkills.push(sk);
      }
    }
    if (m.department) depts.add(m.department);
    if (m.cohort_id) cohorts.add(m.cohort_id);
  }

  const missingRequired = requiredSkills.filter(req => !seenSkills.has(req.toLowerCase()));
  const policyIssues = [];
  if (members.length < minSize) policyIssues.push(`Below minimum size (${members.length}/${minSize}).`);
  if (members.length > maxSize) policyIssues.push(`Exceeds maximum size (${members.length}/${maxSize}).`);
  if (cohorts.size > 1) policyIssues.push('Mixes students from different academic cohorts.');

  const skillCoverage = allSkillTarget.size > 0
    ? Number(((Array.from(seenSkills).filter(s => allSkillTarget.has(s)).length / allSkillTarget.size) * 100).toFixed(1))
    : null;

  const summaryParts = [];
  if (uniqueSkills.length) summaryParts.push(`This team combines ${uniqueSkills.slice(0, 5).join(', ')} skills.`);
  else summaryParts.push('No technical skills declared yet by members.');
  if (missingRequired.length) summaryParts.push(`Missing requested skills: ${missingRequired.join(', ')}.`);
  if (missingMembers.length) summaryParts.push(`Missing skill profile for ${missingMembers.length} member(s).`);

  return {
    skill_coverage: skillCoverage,
    skills_summary: uniqueSkills,
    skills_missing_count: missingMembers.length,
    composition_explanation: summaryParts.join(' '),
    policy_issues: policyIssues,
    valid: policyIssues.length === 0,
  };
}

function formBalancedTeamsDeterministic(students, config, lockedTeams = []) {
  const { min_size: minSize, max_size: maxSize, team_size: targetSize, num_teams: reqTeams, department_rule: deptRule, required_skills: reqSkills, enforce_cohort_match: enforceCohort } = config;
  const lockedIds = new Set();
  const normalizedLocked = (lockedTeams || []).map((t, idx) => {
    const cleanMembers = (t.members || []).filter(m => !lockedIds.has(m.id));
    cleanMembers.forEach(m => lockedIds.add(m.id));
    return {
      team_id: idx + 1,
      name: t.name || `Team ${idx + 1}`,
      locked: true,
      members: cleanMembers,
    };
  });

  const unlockedPool = students.filter(s => !lockedIds.has(s.id));
  const targetSkillSet = new Set(reqSkills.map(s => s.toLowerCase()));
  if (targetSkillSet.size === 0) {
    students.forEach(s => normalizeSkills(s.skills).forEach(sk => targetSkillSet.add(sk.toLowerCase())));
  }

  if (unlockedPool.length === 0) {
    return {
      teams: normalizedLocked.map(t => ({
        ...t,
        ...buildTeamExplanation(t.members, reqSkills, minSize, maxSize, targetSkillSet),
      })),
      unassigned_ids: [],
    };
  }

  let newTeamsCount = reqTeams ? Math.max(1, reqTeams - normalizedLocked.length) : Math.max(1, Math.round(unlockedPool.length / targetSize));
  while (newTeamsCount * minSize > unlockedPool.length && newTeamsCount > 1) newTeamsCount -= 1;
  while (newTeamsCount * maxSize < unlockedPool.length) newTeamsCount += 1;

  const buckets = Array.from({ length: newTeamsCount }, () => []);
  const ordered = [...unlockedPool].sort((a, b) => {
    const diff = normalizeSkills(b.skills).length - normalizeSkills(a.skills).length;
    if (diff !== 0) return diff;
    return String(a.name).localeCompare(String(b.name));
  });

  const unassigned = [];

  for (const stu of ordered) {
    const sSkills = new Set(normalizeSkills(stu.skills).map(s => s.toLowerCase()));
    const sInterests = new Set(normalizeSkills(stu.interests).map(i => i.toLowerCase()));
    const sDept = String(stu.department || '').trim().toLowerCase();

    let bestIdx = -1;
    let bestScore = -1e9;

    for (let i = 0; i < buckets.length; i++) {
      const b = buckets[i];
      if (b.length >= maxSize) continue;
      if (enforceCohort && stu.cohort_id && b.some(m => m.cohort_id && m.cohort_id !== stu.cohort_id)) continue;
      if (deptRule === 'same_department' && sDept && b.some(m => String(m.department || '').trim().toLowerCase() && String(m.department).trim().toLowerCase() !== sDept)) {
        continue;
      }

      const bSkills = new Set(b.flatMap(m => normalizeSkills(m.skills).map(s => s.toLowerCase())));
      const bInterests = new Set(b.flatMap(m => normalizeSkills(m.interests).map(it => it.toLowerCase())));
      const bDepts = new Set(b.map(m => String(m.department || '').trim().toLowerCase()).filter(Boolean));

      let gain = 0;
      for (const sk of sSkills) if (!bSkills.has(sk)) gain += 15;
      for (const it of sInterests) if (bInterests.has(it)) gain += 4;
      if (deptRule === 'cross_department' && sDept && !bDepts.has(sDept)) gain += 3;

      const sizeScore = b.length < minSize ? (minSize - b.length) * 100 : -b.length * 10;
      const totalScore = sizeScore + gain;
      if (totalScore > bestScore) {
        bestScore = totalScore;
        bestIdx = i;
      }
    }

    if (bestIdx === -1) unassigned.push(stu.id);
    else buckets[bestIdx].push(stu);
  }

  const allTeams = [
    ...normalizedLocked,
    ...buckets
      .filter(b => b.length > 0)
      .map((members, i) => ({
        team_id: normalizedLocked.length + i + 1,
        name: `Team ${normalizedLocked.length + i + 1}`,
        locked: false,
        members,
      })),
  ].map(team => ({
    ...team,
    ...buildTeamExplanation(team.members, reqSkills, minSize, maxSize, targetSkillSet),
  }));

  return { teams: allTeams, unassigned_ids: unassigned };
}

function validateDraftTeams({ teams, unassignedIds = [], config, policy }) {
  const seen = new Set();
  const duplicates = [];
  const policyViolations = [];
  const minSize = Number(config.min_size || policy.minimum || 2);
  const maxSize = Number(config.max_size || policy.default_capacity || 4);

  for (const t of teams) {
    const members = t.members || [];
    if (members.length < minSize || members.length > maxSize) {
      policyViolations.push(`${t.name}: has ${members.length} members (allowed ${minSize}–${maxSize}).`);
    }
    if (config.enforce_cohort_match !== false) {
      const cohorts = new Set(members.map(m => m.cohort_id).filter(Boolean));
      if (cohorts.size > 1) {
        policyViolations.push(`${t.name}: spans multiple academic cohorts.`);
      }
    }
    for (const m of members) {
      if (seen.has(m.id)) duplicates.push(m.id);
      seen.add(m.id);
    }
  }

  if (duplicates.length) {
    policyViolations.push(`Duplicate student assignments detected (${duplicates.length}).`);
  }

  return {
    valid: teams.length > 0 && policyViolations.length === 0,
    team_count: teams.length,
    assigned_count: seen.size,
    unassigned_count: unassignedIds.length,
    violations: policyViolations,
  };
}

async function generateFormationDraft(user, body = {}) {
  const instWhere = institutionScope(user);
  const policy = await teamPolicy.forInstitution(user.institution_id);
  const selectedIds = Array.isArray(body.student_ids) ? Array.from(new Set(body.student_ids.map(String))) : [];

  // Retrieve authoritative active unassigned students scoped to institution
  const activeMembers = await GroupMember.findAll({
    where: { status: { [Op.in]: ['accepted', 'active', 'pending'] } },
    include: [{ model: Group, where: { ...instWhere, status: { [Op.ne]: 'archived' } }, attributes: [] }],
    attributes: ['student_id'],
    raw: true,
  });
  const alreadyAssignedSet = new Set(activeMembers.map(m => m.student_id));

  const studentWhere = { ...instWhere, role: 'student', is_active: true };
  if (selectedIds.length > 0) {
    studentWhere.id = { [Op.in]: selectedIds };
  } else if (alreadyAssignedSet.size > 0) {
    studentWhere.id = { [Op.notIn]: Array.from(alreadyAssignedSet) };
  }

  const dbStudents = await User.findAll({
    where: studentWhere,
    attributes: ['id', 'name', 'email', 'sap_id', 'roll_no', 'department', 'branch', 'skills', 'interests'],
    order: [['name', 'ASC']],
  });

  const eligibleStudents = dbStudents.filter(u => !alreadyAssignedSet.has(u.id));
  const cohortMap = await getCohortMap(eligibleStudents.map(u => u.id));
  const cohortProfiles = eligibleStudents.map(u => ({
    id: u.id,
    name: u.name,
    email: u.email,
    sap_id: u.sap_id,
    roll_no: u.roll_no,
    department: u.department || u.branch || 'Unspecified',
    cohort_id: cohortMap.get(u.id)?.cohort_id || null,
    academic_term: cohortMap.get(u.id)?.cohort_name || null,
    skills: normalizeSkills(u.skills),
    interests: normalizeSkills(u.interests),
  }));

  const validation = validateFormationConfig({
    cohortCount: cohortProfiles.length,
    config: body.config || body,
    policy,
  });
  if (!validation.valid) {
    throw httpError(400, validation.errors.join(' '), { details: validation });
  }

  const cfg = validation.normalizedConfig;
  let result = null;
  let algorithm = 'deterministic_skill_balance';

  // Optionally invoke AI service if enabled, falling back cleanly without blocking
  if (AI_INTERNAL_SECRET) {
    try {
      const aiRes = await axios.post(`${AI_SERVICE_URL}/api/ai/teams/form`, {
        students: cohortProfiles,
        team_size: cfg.team_size,
        constraints: cfg,
      }, {
        timeout: 8000,
        headers: { 'X-Internal-Token': AI_INTERNAL_SECRET, 'Content-Type': 'application/json' },
      });
      if (Array.isArray(aiRes.data?.teams) && aiRes.data.teams.length > 0 && !(aiRes.data.constraint_errors || []).length) {
        const aiTeams = aiRes.data.teams.map((t, idx) => ({
          team_id: idx + 1,
          name: t.name || `Team ${idx + 1}`,
          locked: false,
          members: (t.members || []).map(m => cohortProfiles.find(p => p.id === (m.id || m.student_id))).filter(Boolean),
          skill_coverage: t.skill_coverage ?? null,
          skills_missing_count: t.skills_missing_count ?? 0,
          composition_explanation: t.composition_explanation || '',
          policy_issues: t.weaknesses || [],
          valid: t.valid !== false,
        }));
        const assignedByAi = new Set(aiTeams.flatMap(t => t.members.map(m => m.id)));
        const unassignedByAi = cohortProfiles.filter(p => !assignedByAi.has(p.id)).map(p => p.id);
        result = { teams: aiTeams, unassigned_ids: unassignedByAi };
        algorithm = aiRes.data.algorithm || 'ai_skill_balance';
      }
    } catch {
      // Deterministic balancer runs seamlessly below
    }
  }

  if (!result) {
    result = formBalancedTeamsDeterministic(cohortProfiles, cfg);
  }

  const summary = validateDraftTeams({
    teams: result.teams,
    unassignedIds: result.unassigned_ids,
    config: cfg,
    policy,
  });

  const draft = await TeamFormationDraft.create({
    institution_id: user.institution_id,
    created_by: user.id,
    title: String(body.title || `Team Plan (${new Date().toLocaleDateString()})`).slice(0, 240),
    academic_term_id: cfg.academic_term_id,
    status: 'draft',
    algorithm,
    policy_snapshot_json: { minimum: Number(policy.minimum || 2), default_capacity: Number(policy.default_capacity || 4) },
    config_json: cfg,
    teams_json: result.teams,
    unassigned_ids_json: result.unassigned_ids,
    validation_summary_json: summary,
  });

  await createAuditLog({
    userId: user.id,
    institutionId: user.institution_id,
    action: 'team_formation.draft_created',
    entityType: 'team_formation_draft',
    entityId: draft.id,
    metadata: { team_count: result.teams.length, student_count: cohortProfiles.length, algorithm },
  });

  return draft;
}

async function listDrafts(user) {
  return TeamFormationDraft.findAll({
    where: institutionScope(user),
    include: [
      { model: User, as: 'creator', attributes: ['id', 'name', 'email'] },
      { model: User, as: 'finalizer', attributes: ['id', 'name', 'email'] },
    ],
    order: [['updated_at', 'DESC']],
    limit: 30,
  });
}

async function getDraft(user, draftId) {
  const draft = await TeamFormationDraft.findOne({
    where: { id: draftId, ...institutionScope(user) },
    include: [
      { model: User, as: 'creator', attributes: ['id', 'name', 'email'] },
      { model: User, as: 'finalizer', attributes: ['id', 'name', 'email'] },
    ],
  });
  if (!draft) throw httpError(404, 'Team formation draft not found.');
  return draft;
}

async function updateFormationDraft(user, draftId, body = {}) {
  const draft = await getDraft(user, draftId);
  if (draft.status === 'finalized') {
    throw httpError(409, 'Finalized allocations cannot be modified.');
  }
  const policy = draft.policy_snapshot_json || await teamPolicy.forInstitution(user.institution_id);
  const cfg = draft.config_json || {};
  const targetSkillSet = new Set((cfg.required_skills || []).map(s => s.toLowerCase()));
  const allMembersPool = [
    ...(draft.teams_json || []).flatMap(t => t.members || []),
    ...(Array.isArray(body.extra_students) ? body.extra_students : []),
  ];
  const memberById = new Map(allMembersPool.map(m => [m.id, m]));

  let nextTeams = Array.isArray(body.teams) ? body.teams : draft.teams_json;
  let nextUnassigned = Array.isArray(body.unassigned_ids) ? body.unassigned_ids : draft.unassigned_ids_json;

  // Regenerate unlocked teams if requested
  if (body.regenerate_unlocked) {
    const locked = (nextTeams || []).filter(t => t.locked);
    const allStudents = Array.from(memberById.values());
    const regenerated = formBalancedTeamsDeterministic(allStudents, cfg, locked);
    nextTeams = regenerated.teams;
    nextUnassigned = regenerated.unassigned_ids;
  }

  if (targetSkillSet.size === 0) {
    memberById.forEach(m => normalizeSkills(m.skills).forEach(sk => targetSkillSet.add(sk.toLowerCase())));
  }

  const enrichedTeams = (nextTeams || []).map((team, idx) => {
    const cleanMembers = (team.members || []).map(m => memberById.get(m.id) || m);
    return {
      team_id: idx + 1,
      name: String(team.name || `Team ${idx + 1}`).slice(0, 80),
      locked: Boolean(team.locked),
      members: cleanMembers,
      ...buildTeamExplanation(
        cleanMembers,
        cfg.required_skills || [],
        Number(cfg.min_size || policy.minimum || 2),
        Number(cfg.max_size || policy.default_capacity || 4),
        targetSkillSet,
      ),
    };
  });

  const assignedSet = new Set(enrichedTeams.flatMap(t => t.members.map(m => m.id)));
  const finalUnassigned = Array.from(new Set(nextUnassigned.filter(id => !assignedSet.has(id))));
  const summary = validateDraftTeams({ teams: enrichedTeams, unassignedIds: finalUnassigned, config: cfg, policy });

  await draft.update({
    ...(body.title ? { title: String(body.title).slice(0, 240) } : {}),
    teams_json: enrichedTeams,
    unassigned_ids_json: finalUnassigned,
    validation_summary_json: summary,
  });

  return getDraft(user, draft.id);
}

async function finalizeFormationDraft(user, draftId, { idempotency_key = null } = {}) {
  const result = await sequelize.transaction(async transaction => {
    const draft = await TeamFormationDraft.findOne({
      where: { id: draftId, ...institutionScope(user) },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!draft) throw httpError(404, 'Team formation draft not found.');

    if (draft.status === 'finalized') {
      if (idempotency_key && draft.idempotency_key === idempotency_key) {
        const groups = await Group.findAll({
          where: { id: { [Op.in]: draft.finalized_group_ids || [] } },
          transaction,
        });
        return { draft, groups, deduplicated: true };
      }
      throw httpError(409, 'This team plan has already been finalized.');
    }

    const policy = await teamPolicy.forInstitution(user.institution_id, transaction);
    const minPolicy = Number(policy.minimum || 2);
    const maxPolicy = Number(policy.default_capacity || 4);
    const teams = draft.teams_json || [];
    const summary = validateDraftTeams({
      teams,
      unassignedIds: draft.unassigned_ids_json || [],
      config: draft.config_json || {},
      policy,
    });
    if (!summary.valid) {
      throw httpError(400, `Cannot finalize invalid team plan: ${summary.violations.join(' ')}`);
    }

    const allStudentIds = teams.flatMap(t => (t.members || []).map(m => m.id));
    if (new Set(allStudentIds).size !== allStudentIds.length) {
      throw httpError(400, 'Duplicate student assignments detected.');
    }

    // Lock eligible students & verify active + unassigned inside transaction
    const dbStudents = await User.findAll({
      where: { id: { [Op.in]: allStudentIds }, institution_id: user.institution_id, role: 'student', is_active: true },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (dbStudents.length !== allStudentIds.length) {
      throw httpError(409, 'One or more students are no longer active or eligible in this institution.');
    }

    const conflictingMembership = await GroupMember.findOne({
      where: { student_id: { [Op.in]: allStudentIds }, status: { [Op.in]: ['accepted', 'active'] } },
      include: [{ model: Group, where: { institution_id: user.institution_id, status: { [Op.ne]: 'archived' } }, attributes: ['name'] }],
      transaction,
    });
    if (conflictingMembership) {
      throw httpError(409, `One or more students already joined an active group (${conflictingMembership.group?.name || ''}). Refresh the draft before finalizing.`);
    }

    const cohortMap = await getCohortMap(allStudentIds, transaction);
    const createdGroups = [];

    for (const team of teams) {
      const members = team.members || [];
      if (members.length < minPolicy || members.length > maxPolicy) {
        throw httpError(400, `${team.name} violates institutional team size limits (${minPolicy}–${maxPolicy}).`);
      }

      const cohorts = Array.from(new Set(members.map(m => cohortMap.get(m.id)?.cohort_id).filter(Boolean)));
      if (draft.config_json?.enforce_cohort_match !== false && cohorts.length > 1) {
        throw httpError(409, `${team.name} mixes students from multiple academic cohorts.`);
      }

      const depts = Array.from(new Set(members.map(m => m.department).filter(Boolean)));
      const joinCode = crypto.randomBytes(4).toString('hex').toUpperCase();

      const group = await Group.create({
        name: String(team.name || 'Capstone Team').slice(0, 240),
        institution_id: user.institution_id,
        cohort_id: cohorts[0] || draft.academic_term_id || null,
        join_code: joinCode,
        department: depts.length === 1 ? depts[0] : (depts[0] || user.department || 'Interdisciplinary'),
        status: 'pending_approval',
        min_members: minPolicy,
        max_members: maxPolicy,
      }, { transaction });

      await GroupMember.bulkCreate(
        members.map((m, idx) => ({
          group_id: group.id,
          student_id: m.id,
          role_in_group: idx === 0 ? 'leader' : 'member',
          status: 'accepted',
        })),
        { transaction },
      );

      createdGroups.push(group);
    }

    await draft.update({
      status: 'finalized',
      idempotency_key: idempotency_key || draft.idempotency_key,
      finalized_group_ids: createdGroups.map(g => g.id),
      finalized_by: user.id,
      finalized_at: new Date(),
    }, { transaction });

    await createAuditLog({
      transaction,
      userId: user.id,
      institutionId: user.institution_id,
      action: 'team_formation.finalized',
      entityType: 'team_formation_draft',
      entityId: draft.id,
      outcome: 'decision',
      metadata: {
        groups_created: createdGroups.length,
        group_ids: createdGroups.map(g => g.id),
        students_assigned: allStudentIds.length,
      },
    });

    return { draft, groups: createdGroups, deduplicated: false };
  });

  return result;
}

async function exportFormationDraftCsv(user, draftId) {
  const draft = await getDraft(user, draftId);
  const allocationLabel = draft.status === 'finalized' ? 'FINALIZED' : 'DRAFT';
  const rows = [];
  for (const team of (draft.teams_json || [])) {
    for (const member of (team.members || [])) {
      rows.push([
        allocationLabel,
        team.name,
        member.name,
        member.sap_id || member.roll_no || member.email || member.id,
        member.department || '',
        normalizeSkills(member.skills).join('; '),
        team.skill_coverage != null ? `${team.skill_coverage}%` : 'Missing skills',
      ]);
    }
  }
  await createAuditLog({
    userId: user.id,
    institutionId: user.institution_id,
    action: 'team_formation.exported',
    entityType: 'team_formation_draft',
    entityId: draft.id,
    metadata: { row_count: rows.length, status: draft.status },
  });
  return buildCsv(
    ['Allocation Status', 'Team Name', 'Student Name', 'Identifier', 'Department', 'Skills', 'Team Skill Coverage'],
    rows,
  );
}

module.exports = {
  getFormationOverview,
  listEligibleRoster,
  validateFormationConfig,
  formBalancedTeamsDeterministic,
  generateFormationDraft,
  listDrafts,
  getDraft,
  updateFormationDraft,
  finalizeFormationDraft,
  exportFormationDraftCsv,
};
