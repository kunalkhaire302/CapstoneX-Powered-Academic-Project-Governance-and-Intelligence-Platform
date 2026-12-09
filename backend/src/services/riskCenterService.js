const { createHash } = require('crypto');
const axios = require('axios');
const { Op } = require('sequelize');
const {
  Group,
  GroupMember,
  Topic,
  Logbook,
  LogbookFeedback,
  Evaluation,
  Meeting,
  RiskScore,
  RiskIntervention,
  User,
} = require('../models');
const { institutionScope } = require('../utils/authorization');
const { createAuditLog } = require('../utils/auditLog');
const { parsePagination, paginatedResponse } = require('../utils/pagination');

const AI_SERVICE_URL = process.env.AI_MODEL_SERVICE_URL || process.env.AI_SERVICE_URL || 'http://localhost:8000';
const AI_INTERNAL_SECRET = process.env.AI_INTERNAL_SECRET;

function httpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

const PRIORITY_RANK = { high: 0, medium: 1, unassessed: 2, low: 3 };

async function computeGroupIndicators(group, institutionId) {
  const [membersCount, topics, logbooks, evaluations, meetings] = await Promise.all([
    GroupMember.count({ where: { group_id: group.id, status: { [Op.in]: ['accepted', 'active'] } } }),
    Topic.findAll({ where: { group_id: group.id }, attributes: ['id', 'title', 'status', 'submitted_at', 'approved_at'], raw: true }),
    Logbook.findAll({
      where: { group_id: group.id },
      attributes: ['id', 'week_number', 'status', 'submitted_at'],
      order: [['week_number', 'ASC']],
      raw: true,
    }),
    Evaluation.findAll({ where: { group_id: group.id }, attributes: ['id', 'total_score', 'max_score'], raw: true }),
    Meeting.findAll({ where: { group_id: group.id }, attributes: ['id', 'status', 'scheduled_at'], raw: true }),
  ]);

  let feedbackApproved = 0;
  let feedbackCount = 0;
  if (logbooks.length > 0) {
    const fb = await LogbookFeedback.findAll({
      where: { logbook_id: { [Op.in]: logbooks.map(l => l.id) } },
      attributes: ['id', 'status'],
      raw: true,
    }).catch(() => []);
    feedbackCount = fb.length;
    feedbackApproved = fb.filter(f => f.status === 'approved').length;
  }

  let overdueWeeks = [];
  let deadlinesTotal = 0;
  try {
    const { sequelize } = require('../models');
    const [dlRows] = await sequelize.query(
      'SELECT week_number, due_at AS deadline FROM logbook_deadlines WHERE group_id = :gid ORDER BY week_number ASC',
      { replacements: { gid: group.id, iid: institutionId } },
    );
    const submittedWeeks = new Set(logbooks.map(l => l.week_number));
    const now = Date.now();
    deadlinesTotal = (dlRows || []).length;
    overdueWeeks = (dlRows || []).filter(d => new Date(d.deadline).getTime() < now && !submittedWeeks.has(d.week_number));
  } catch {
    overdueWeeks = [];
  }

  const approvedTopic = topics.find(t => t.status === 'approved');
  const lateLogbooks = logbooks.filter(l => l.status === 'late').length;
  const completedMeetings = meetings.filter(m => m.status === 'completed').length;
  const evalAvg = evaluations.length > 0
    ? evaluations.reduce((sum, e) => sum + (Number(e.total_score || 0) / Math.max(1, Number(e.max_score || 100))) * 100, 0) / evaluations.length
    : null;

  const submissionRate = deadlinesTotal > 0
    ? Number((Math.max(0, deadlinesTotal - overdueWeeks.length) / deadlinesTotal).toFixed(2))
    : logbooks.length > 0 ? 1.0 : null;

  const factors = [];
  const missingInfo = [];

  if (!group.mentor_id) {
    factors.push({ factor: 'No mentor assigned', severity: 'high', detail: 'Group currently lacks a supervising faculty mentor.', evidence_type: 'group' });
  }
  if (!approvedTopic) {
    factors.push({
      factor: topics.length > 0 ? 'Topic pending approval' : 'No topic submitted',
      severity: topics.length > 0 ? 'medium' : 'high',
      detail: `${topics.length} topic(s) submitted; none approved yet.`,
      evidence_type: 'topic',
    });
  }
  if (overdueWeeks.length > 0) {
    factors.push({
      factor: `${overdueWeeks.length} overdue weekly deadline(s)`,
      severity: overdueWeeks.length >= 2 ? 'high' : 'medium',
      detail: `Missing submissions for Week(s): ${overdueWeeks.map(w => w.week_number).join(', ')}.`,
      evidence_type: 'logbook_deadline',
    });
  }
  const [overdueMilestones] = await require('../models').sequelize.query(
    'SELECT id,title,due_at FROM project_deliverables WHERE group_id=:group AND completed_at IS NULL AND due_at<now() ORDER BY due_at LIMIT 8',
    {replacements:{group:group.id}}
  );
  if(overdueMilestones.length) factors.push({factor:'Overdue project milestones',severity:'medium',
    detail:overdueMilestones.map(m=>m.title).join(', '),evidence_type:'milestone',evidence_ids:overdueMilestones.map(m=>m.id)});
  if (lateLogbooks > 0) {
    factors.push({
      factor: `${lateLogbooks} late logbook submission(s)`,
      severity: lateLogbooks >= 2 ? 'medium' : 'low',
      detail: 'Late logbooks indicate submission cadence friction.',
      evidence_type: 'logbook',
    });
  }
  if (logbooks.length === 0) missingInfo.push('Zero weekly logbooks submitted so far.');
  if (evaluations.length === 0) missingInfo.push('No formal evaluation marks recorded yet.');
  if (deadlinesTotal === 0) missingInfo.push('No weekly logbook deadlines configured for cohort/group.');

  const fingerprintPayload = {
    overdueMilestones:overdueMilestones.map(m=>m.id),
    status: group.status,
    mentor_id: group.mentor_id,
    membersCount,
    approvedTopicId: approvedTopic?.id || null,
    logbookCount: logbooks.length,
    lateLogbooks,
    overdueCount: overdueWeeks.length,
    feedbackApproved,
    evaluationsCount: evaluations.length,
  };
  const contextVersion = createHash('sha256').update(JSON.stringify(fingerprintPayload)).digest('hex').slice(0, 16);

  return {
    contextVersion,
    factors,
    missingInfo,
    rawFeatures: {
      submission_rate: submissionRate ?? 0.5,
      avg_days_late: lateLogbooks > 0 ? lateLogbooks * 2 : 0,
      mentor_feedback_score: feedbackCount > 0 ? Math.round((feedbackApproved / feedbackCount) * 10) : 5,
      login_frequency_7d: null, // Not used as an academic ability proxy
      evaluation_score_avg: evalAvg ?? 50,
      group_size: membersCount,
      total_logbooks: logbooks.length,
      total_meetings: meetings.length,
      completed_meetings: completedMeetings,
      mentor_meeting_frequency: meetings.length > 0 ? Number((completedMeetings / meetings.length).toFixed(2)) : 0,
      task_completion_rate: submissionRate ?? 0.5,
      feedback_approval_rate: feedbackCount > 0 ? Number((feedbackApproved / feedbackCount).toFixed(2)) : 0.5,
      eval_count: evaluations.length,
      eval_min_score: evaluations.length > 0 ? Math.min(...evaluations.map(e => Number(e.total_score || 0))) : 0,
    },
    counts: {
      membersCount,
      topicsCount: topics.length,
      approvedTopicTitle: approvedTopic?.title || null,
      logbooksCount: logbooks.length,
      overdueCount: overdueWeeks.length,
      evaluationsCount: evaluations.length,
      meetingsCount: meetings.length,
    },
  };
}

async function listRiskCenter(user, query = {}) {
  const scope = institutionScope(user);
  const where = { ...scope, status: { [Op.ne]: 'archived' } };
  if (user.role === 'mentor') where.mentor_id = user.id;
  if (query.department) where.department = query.department;
  if (query.mentor_id) where.mentor_id = query.mentor_id;
  if (query.academic_term) where.cohort_id = query.academic_term;
  if (query.search && String(query.search).trim()) {
    where.name = { [Op.iLike]: `%${String(query.search).trim()}%` };
  }

  const groups = await Group.findAll({
    where,
    include: [{ model: User, as: 'mentor', attributes: ['id', 'name', 'email'], required: false }],
    order: [['name', 'ASC']],
  });

  const groupIds = groups.map(g => g.id);
  const hasGroups = groupIds.length > 0;
  const gWhere = hasGroups ? { group_id: { [Op.in]: groupIds } } : { group_id: '00000000-0000-0000-0000-000000000000' };

  const [riskRows, openInterventions, allMentors, allInstGroups] = await Promise.all([
    RiskScore.findAll({ where: gWhere, order: [['predicted_at', 'DESC']], raw: true }),
    RiskIntervention.findAll({
      where: { ...gWhere, status: { [Op.in]: ['open', 'acknowledged', 'in_progress', 'reassess_requested'] } },
      include: [{ model: User, as: 'assignee', attributes: ['id', 'name'] }],
      order: [['created_at', 'DESC']],
    }),
    User.findAll({ where: { ...scope, role: 'mentor', is_active: true }, attributes: ['id', 'name', 'department'], order: [['name', 'ASC']], raw: true }),
    Group.findAll({ where: { ...scope, status: { [Op.ne]: 'archived' } }, attributes: ['department'], raw: true }),
  ]);

  const latestRiskMap = new Map();
  for (const r of riskRows) {
    if (!latestRiskMap.has(r.group_id)) latestRiskMap.set(r.group_id, r);
  }

  const interventionMap = new Map();
  for (const inv of openInterventions) {
    if (!interventionMap.has(inv.group_id)) interventionMap.set(inv.group_id, []);
    interventionMap.get(inv.group_id).push(inv.toJSON());
  }

  let rows = groups.map(g => {
    const latest = latestRiskMap.get(g.id);
    const activeInvs = interventionMap.get(g.id) || [];
    const riskLevel = latest ? latest.label : 'unassessed';
    const primaryReason = latest?.contributing_factors_json?.[0]?.factor
      || latest?.summary
      || (latest ? 'Assessed with no major risk flags.' : 'Assessment pending — run assessment to inspect project records.');

    return {
      group_id: g.id,
      group_name: g.name,
      department: g.department || 'Unspecified',
      status: g.status,
      mentor: g.mentor ? { id: g.mentor.id, name: g.mentor.name } : null,
      risk_level: riskLevel,
      risk_score: latest ? Number(latest.score) : null,
      score_semantics: latest?.score_semantics || null,
      assessment_method: latest?.assessment_method || null,
      model_version: latest?.model_version || null,
      primary_reason: primaryReason,
      last_assessed_at: latest?.predicted_at || null,
      open_interventions_count: activeInvs.length,
      latest_intervention: activeInvs[0] ? {
        id: activeInvs[0].id,
        status: activeInvs[0].status,
        title: activeInvs[0].title,
        follow_up_date: activeInvs[0].follow_up_date,
        assignee: activeInvs[0].assignee || null,
      } : null,
    };
  });

  // Apply post-join filters accurately
  if (query.risk_level) {
    rows = rows.filter(r => r.risk_level === query.risk_level);
  }
  if (query.intervention_status === 'none') {
    rows = rows.filter(r => r.open_interventions_count === 0);
  } else if (query.intervention_status === 'active') {
    rows = rows.filter(r => r.open_interventions_count > 0);
  } else if (query.intervention_status) {
    rows = rows.filter(r => r.latest_intervention?.status === query.intervention_status);
  }

  // Compute summary counts over scoped groups BEFORE pagination
  const counts = {
    total_active_groups: groups.length,
    high: rows.filter(r => r.risk_level === 'high').length,
    medium: rows.filter(r => r.risk_level === 'medium').length,
    low: rows.filter(r => r.risk_level === 'low').length,
    unassessed: rows.filter(r => r.risk_level === 'unassessed').length,
    assessed_coverage_pct: groups.length ? Number((((groups.length - rows.filter(r => r.risk_level === 'unassessed').length) / groups.length) * 100).toFixed(1)) : 0,
  };

  // Priority sorting: highest priority intervention cases first (high -> medium -> unassessed -> low)
  const sortMode = query.sortBy || 'priority';
  rows.sort((a, b) => {
    if (sortMode === 'name') return a.group_name.localeCompare(b.group_name);
    const rankDiff = (PRIORITY_RANK[a.risk_level] ?? 9) - (PRIORITY_RANK[b.risk_level] ?? 9);
    if (rankDiff !== 0) return rankDiff;
    return (b.risk_score ?? -1) - (a.risk_score ?? -1);
  });

  const { page, limit, offset } = parsePagination({ page: query.page, limit: query.limit || 20, maxLimit: 100 });
  const paged = rows.slice(offset, offset + limit);

  return {
    ...paginatedResponse(paged, rows.length, page, limit),
    summary: counts,
    filterOptions: {
      departments: Array.from(new Set(allInstGroups.map(g => g.department).filter(Boolean))).sort(),
      mentors: allMentors,
    },
    retrievedAt: new Date().toISOString(),
  };
}

async function assessProjectRisk(user, groupId, { force = false } = {}) {
  const scope = institutionScope(user);
  if (user.role === 'mentor') scope.mentor_id = user.id;
  const group = await Group.findOne({ where: { id: groupId, ...scope } });
  if (!group) throw httpError(404, 'Project group not found or inaccessible.');

  const indicators = await computeGroupIndicators(group, group.institution_id);
  const existing = await RiskScore.findOne({ where: { group_id: group.id }, order: [['predicted_at', 'DESC']] });

  if (!force && existing && existing.context_version === indicators.contextVersion) {
    return { assessment: existing, deduplicated: true, indicators };
  }

  // Deterministic indicator risk evaluation (always valid baseline)
  let riskPoints = 0;
  for (const f of indicators.factors) {
    if (f.severity === 'high') riskPoints += 35;
    else if (f.severity === 'medium') riskPoints += 20;
    else riskPoints += 8;
  }
  const deterministicScore = Number(Math.min(1.0, riskPoints / 100).toFixed(4));
  let finalScore = deterministicScore;
  let finalLabel = deterministicScore >= 0.6 ? 'high' : deterministicScore >= 0.25 ? 'medium' : 'low';
  let assessmentMethod = 'deterministic_indicators';
  let scoreSemantics = 'indicator_weighted_risk_index';
  let modelVersion = 'deterministic-v3.0';
  let contributingFactors = [...indicators.factors];

  // Try AI service scoring if configured, merging AI drivers cleanly without discarding verified DB factors
  if (AI_INTERNAL_SECRET) {
    try {
      const resp = await axios.post(`${AI_SERVICE_URL}/api/ai/risk-score`, {
        group_id: group.id,
        features: indicators.rawFeatures,
      }, {
        timeout: 8000,
        headers: { 'X-Internal-Token': AI_INTERNAL_SECRET, 'Content-Type': 'application/json' },
      });
      if (resp.data && ['low', 'medium', 'high'].includes(resp.data.risk_label)) {
        const aiRiskScore = Number.isFinite(resp.data.risk_score) ? resp.data.risk_score : resp.data.probability;
        if (Number.isFinite(aiRiskScore)) {
          finalScore = Number(Math.min(1, Math.max(0, Math.max(deterministicScore, aiRiskScore))).toFixed(4));
          finalLabel = finalScore >= 0.65 ? 'high' : finalScore >= 0.35 ? 'medium' : 'low';
          assessmentMethod = resp.data.prediction_method === 'ml_model' ? 'ml_model' : 'heuristic_fallback';
          scoreSemantics = resp.data.score_semantics || scoreSemantics;
          modelVersion = resp.data.model_version || modelVersion;
        }
      }
    } catch {
      // Deterministic indicator score persists reliably even when AI service is unavailable
    }
  }

  const summaryText = contributingFactors.length > 0
    ? `Identified ${contributingFactors.length} risk indicator(s): ${contributingFactors.slice(0, 3).map(f => f.factor).join(', ')}.`
    : 'No overdue milestones, unassigned mentor gaps, or cadence risk indicators detected in current records.';

  const created = await RiskScore.create({
    group_id: group.id,
    score: finalScore,
    label: finalLabel,
    assessment_method: assessmentMethod,
    score_semantics: String(scoreSemantics).slice(0, 80),
    model_version: modelVersion,
    context_version: indicators.contextVersion,
    summary: summaryText,
    contributing_factors_json: contributingFactors,
    missing_information_json: indicators.missingInfo,
    features_json: {
      ...indicators.counts,
      submissionRate: indicators.rawFeatures.submission_rate,
      avgDaysLate: indicators.rawFeatures.avg_days_late,
    },
    predicted_at: new Date(),
  });

  await createAuditLog({
    userId: user.id,
    institutionId: group.institution_id,
    action: 'risk_assessment.refreshed',
    entityType: 'group',
    entityId: group.id,
    metadata: { label: finalLabel, score: finalScore, method: assessmentMethod, model_version: modelVersion },
  });

  return { assessment: created, deduplicated: false, indicators };
}

async function getGroupRiskDetail(user, groupId) {
  const scope = institutionScope(user);
  if (user.role === 'mentor') scope.mentor_id = user.id;
  const group = await Group.findOne({
    where: { id: groupId, ...scope },
    include: [{ model: User, as: 'mentor', attributes: ['id', 'name', 'email'] }],
  });
  if (!group) throw httpError(404, 'Project group not found or inaccessible.');

  const [history, interventions, liveIndicators, staff] = await Promise.all([
    RiskScore.findAll({ where: { group_id: group.id }, order: [['predicted_at', 'DESC']], limit: 20 }),
    RiskIntervention.findAll({
      where: { group_id: group.id },
      include: [
        { model: User, as: 'assignee', attributes: ['id', 'name', 'role'] },
        { model: User, as: 'creator', attributes: ['id', 'name', 'role'] },
      ],
      order: [['created_at', 'DESC']],
    }),
    computeGroupIndicators(group, group.institution_id),
    User.findAll({
      where: { institution_id: group.institution_id, role: { [Op.in]: ['mentor', 'admin'] }, is_active: true },
      attributes: ['id', 'name', 'role'],
      order: [['name', 'ASC']],
    }),
  ]);

  const latest = history[0] || null;
  const isStale = Boolean(latest?.context_version && latest.context_version !== liveIndicators.contextVersion);

  return {
    group: {
      id: group.id,
      name: group.name,
      department: group.department,
      status: group.status,
      mentor: group.mentor || null,
    },
    latest_assessment: latest,
    is_stale: isStale,
    live_indicators: liveIndicators,
    assessment_history: history,
    interventions,
    available_assignees: staff,
  };
}

async function createIntervention(user, body = {}) {
  const scope = institutionScope(user);
  if (user.role === 'mentor') scope.mentor_id = user.id;
  const group = await Group.findOne({ where: { id: body.group_id, ...scope } });
  if (!group) throw httpError(404, 'Project group not found.');

  let assigneeId = body.assigned_to || group.mentor_id || user.id;
  if (assigneeId) {
    const assignee = await User.findOne({
      where: { id: assigneeId, institution_id: group.institution_id, role: { [Op.in]: ['mentor', 'admin'] }, is_active: true },
    });
    if (!assignee) throw httpError(400, 'Assigned responsible person must be an active mentor or admin in this institution.');
  }

  const latestRisk = await RiskScore.findOne({ where: { group_id: group.id }, order: [['predicted_at', 'DESC']] });
  const intervention = await RiskIntervention.create({
    group_id: group.id,
    institution_id: group.institution_id,
    risk_score_id: latestRisk?.id || null,
    created_by: user.id,
    assigned_to: assigneeId,
    status: ['open', 'acknowledged', 'in_progress'].includes(body.status) ? body.status : 'open',
    priority: ['medium', 'high', 'critical'].includes(body.priority) ? body.priority : 'high',
    title: String(body.title || 'Project Support Intervention').trim().slice(0, 290),
    notes: body.notes ? String(body.notes).slice(0, 4000) : null,
    follow_up_date: body.follow_up_date ? new Date(body.follow_up_date) : null,
  });

  await createAuditLog({
    userId: user.id,
    institutionId: group.institution_id,
    action: 'risk_intervention.created',
    entityType: 'risk_intervention',
    entityId: intervention.id,
    outcome: 'decision',
    metadata: { group_id: group.id, assigned_to: assigneeId, title: intervention.title },
  });

  return intervention;
}

async function updateIntervention(user, interventionId, body = {}) {
  const scope = institutionScope(user);
  const intervention = await RiskIntervention.findOne({
    where: { id: interventionId, ...scope },
    include: [{ model: Group, as: 'group', attributes: ['id', 'mentor_id'] }],
  });
  if (!intervention) throw httpError(404, 'Intervention record not found.');
  if (user.role === 'mentor' && intervention.group?.mentor_id !== user.id) {
    throw httpError(403, 'You can only update interventions for groups assigned to you.');
  }

  const updates = {};
  if (body.status && ['open', 'acknowledged', 'in_progress', 'resolved', 'reassess_requested'].includes(body.status)) {
    updates.status = body.status;
    if (body.status === 'resolved') updates.resolved_at = new Date();
  }
  if (body.notes !== undefined) updates.notes = String(body.notes).slice(0, 4000);
  if (body.outcome_notes !== undefined) updates.outcome_notes = String(body.outcome_notes).slice(0, 4000);
  if (body.follow_up_date !== undefined) updates.follow_up_date = body.follow_up_date ? new Date(body.follow_up_date) : null;
  if (body.assigned_to) {
    const assignee = await User.findOne({
      where: { id: body.assigned_to, institution_id: intervention.institution_id, role: { [Op.in]: ['mentor', 'admin'] }, is_active: true },
    });
    if (!assignee) throw httpError(400, 'Assignee must be an active mentor or admin in this institution.');
    updates.assigned_to = body.assigned_to;
  }

  await intervention.update(updates);

  let reassessment = null;
  if (body.status === 'reassess_requested') {
    reassessment = await assessProjectRisk(user, intervention.group_id, { force: true }).catch(() => null);
  }

  await createAuditLog({
    userId: user.id,
    institutionId: intervention.institution_id,
    action: 'risk_intervention.updated',
    entityType: 'risk_intervention',
    entityId: intervention.id,
    outcome: 'decision',
    metadata: { status: intervention.status, group_id: intervention.group_id },
  });

  return { intervention, reassessment };
}

module.exports = {
  computeGroupIndicators,
  listRiskCenter,
  assessProjectRisk,
  getGroupRiskDetail,
  createIntervention,
  updateIntervention,
};
