/**
 * Recommendation & Project Advisor Controller
 * Coordinates problem discovery, draft persistence, versioned recommendations,
 * deterministic fallback readiness checks, and integration with Group Topic Proposals.
 */
const axios = require('axios');
const { Op } = require('sequelize');
const {
  sequelize,
  User,
  ProblemStatement,
  Recommendation,
  RecommendationHistory,
  Group,
  GroupMember,
  Topic,
} = require('../models');
const { createAuditLog } = require('../utils/auditLog');
const logger = require('../utils/logger');

const AI_SERVICE_URL = process.env.AI_MODEL_SERVICE_URL || process.env.AI_SERVICE_URL || 'http://localhost:8000';
const AI_INTERNAL_SECRET = process.env.AI_INTERNAL_SECRET;

const getAiHeaders = () => ({
  headers: {
    'X-Internal-Token': AI_INTERNAL_SECRET,
    'Content-Type': 'application/json',
  },
});

function computeDeterministicAdvisorReport(input) {
  const title = String(input.title || '').trim();
  const problem = String(input.problem_statement || '').trim();
  const desc = String(input.description || '').trim();
  const domain = String(input.domain || '').trim();
  const skills = Array.isArray(input.skills) ? input.skills : [];
  const tech = Array.isArray(input.tech_stack) ? input.tech_stack : [];

  const clarityPts = Math.min(100, (problem.split(/\s+/).filter(Boolean).length >= 20 ? 55 : 30) + (desc.length >= 80 ? 35 : 10) + (title.length >= 10 ? 10 : 0));
  const skillOverlap = tech.length > 0 && skills.length > 0
    ? Math.round((tech.filter(t => skills.some(s => s.toLowerCase() === t.toLowerCase())).length / tech.length) * 100)
    : 50;
  const feasibility = Math.min(100, Math.round(clarityPts * 0.5 + skillOverlap * 0.5));
  const impact = (input.expected_impact || input.target_audience) ? 65 : 40;
  const uniqueness = 50; // Cannot measure uniqueness without FAISS/corpus search
  const overall = Math.round((feasibility + impact + clarityPts) / 3);

  const missing = [];
  if (desc.length < 40) missing.push('Detailed system workflow or architecture description.');
  if (tech.length === 0) missing.push('Target technology stack.');
  if (!input.expected_impact) missing.push('Measurable evaluation outcome or expected impact.');

  return {
    analysis_mode: 'deterministic_checks',
    model_version: 'deterministic-rules-v3',
    total_projects_compared: 0,
    scores: {
      domain_match: domain ? 70 : 50,
      uniqueness,
      innovation: 50,
      impact,
      feasibility,
      skill_match: skillOverlap,
      commercial_potential: null,
      overall,
    },
    score_methodology: {
      rule_based: 'Clarity, feasibility, and skill coverage are rule-derived from submitted text length and declared skill overlap.',
      uniqueness_limitation: 'AI vector search service was offline; repository similarity could not be checked.',
    },
    similar_projects: [],
    sdg_alignment: [],
    keywords: title.toLowerCase().split(/\s+/).filter(w => w.length > 3).slice(0, 8),
    domain_analysis: { primary_domain: domain || 'Unspecified' },
    warnings: [
      {
        type: 'ai_offline',
        severity: 'warning',
        message: 'Semantic similarity and LLM suggestions are unavailable because the AI service is offline. Showing deterministic readiness checks only.',
      },
    ],
    ai_suggestions: {
      overall_verdict: 'AI reasoning is currently offline. Deterministic checks evaluated completeness and skill coverage.',
      problem_statement_rewrite: `Address "${title}" for ${input.target_audience || 'target users'} by solving: ${problem.slice(0, 220)}.`,
      improvement_suggestions: missing.length ? missing.map(m => `Add: ${m}`) : ['Verify milestone deliverables and baseline tests with your mentor.'],
      missing_features: missing,
      tech_recommendations: tech,
      recommended_frameworks: tech,
      risks: ['Corpus novelty check was not executed while AI service is offline.'],
      model_mode: 'deterministic_checks',
    },
  };
}

/**
 * GET /api/student/advisor-context
 * Retrieves authenticated student profile, active group, team skills, drafts, and recommendation history.
 */
const getAdvisorContext = async (req, res, next) => {
  try {
    const [student, membership, drafts, recommendations, history] = await Promise.all([
      User.findByPk(req.user.id, {
        attributes: ['id', 'name', 'email', 'department', 'branch', 'skills', 'interests'],
        raw: true,
      }),
      GroupMember.findOne({
        where: { student_id: req.user.id, status: { [Op.in]: ['accepted', 'active'] } },
        include: [{
          model: Group,
          where: { institution_id: req.user.institution_id, status: { [Op.ne]: 'archived' } },
          include: [
            { model: GroupMember, as: 'members', where: { status: { [Op.in]: ['accepted', 'active'] } }, required: false, include: [{ model: User, as: 'student', attributes: ['id', 'name', 'department', 'skills', 'interests'] }] },
            { model: Topic, as: 'topics', attributes: ['id', 'title', 'status', 'submitted_at'], required: false },
          ],
        }],
      }),
      ProblemStatement.findAll({
        where: { student_id: req.user.id },
        order: [['updated_at', 'DESC']],
        limit: 30,
      }),
      Recommendation.findAll({
        where: { student_id: req.user.id },
        include: [{ model: ProblemStatement, attributes: ['id', 'title', 'domain', 'status', 'updated_at'] }],
        order: [['updated_at', 'DESC']],
        limit: 25,
      }),
      RecommendationHistory.findAll({
        where: { student_id: req.user.id },
        order: [['created_at', 'DESC']],
        limit: 40,
      }),
    ]);

    const group = membership?.group || null;
    const teamMembers = (group?.members || []).map(m => ({
      id: m.student?.id,
      name: m.student?.name,
      department: m.student?.department,
      skills: Array.isArray(m.student?.skills) ? m.student.skills : [],
      interests: Array.isArray(m.student?.interests) ? m.student.interests : [],
    }));

    const teamSkills = Array.from(new Set([
      ...(Array.isArray(student?.skills) ? student.skills : []),
      ...teamMembers.flatMap(m => m.skills),
    ]));

    res.json({
      data: {
        profile: {
          id: student?.id,
          name: student?.name,
          department: student?.department || student?.branch || '',
          skills: Array.isArray(student?.skills) ? student.skills : [],
          interests: Array.isArray(student?.interests) ? student.interests : [],
        },
        active_group: group ? {
          id: group.id,
          name: group.name,
          status: group.status,
          department: group.department,
          can_submit_proposal: group.status === 'pending_approval' && (!group.topics || group.topics.length === 0),
          existing_topics_count: group.topics?.length || 0,
          members: teamMembers,
          combined_skills: teamSkills,
        } : null,
        drafts,
        recommendations: recommendations.map(rec => ({
          id: rec.id,
          problem_statement_id: rec.problem_statement_id,
          title: rec.problem_statement?.title || 'Untitled',
          domain: rec.problem_statement?.domain || '',
          status: rec.problem_statement?.status || 'analyzed',
          overall_score: rec.scores_json?.overall ?? null,
          scores: rec.scores_json,
          similar_projects: rec.similar_projects_json,
          ai_suggestions: rec.ai_suggestions_json,
          sdg_alignment: rec.sdg_alignment,
          keywords: rec.keywords,
          domain_analysis: rec.domain_analysis_json,
          warnings: rec.warnings_json,
          version: rec.version,
          model_version: rec.model_version,
          updated_at: rec.updated_at,
        })),
        history,
      },
    });
  } catch (error) { next(error); }
};

/**
 * POST /api/student/advisor/discover
 * Suggests tailored project ideas from AI service or deterministic domain templates,
 * clearly labeled as AI-generated suggestions vs verified institutional catalog projects.
 */
const discoverProjectIdeas = async (req, res, next) => {
  try {
    const profile = await User.findByPk(req.user.id, { attributes: ['department', 'skills', 'interests'], raw: true });
    const skills = Array.isArray(req.body.skills) && req.body.skills.length ? req.body.skills : (profile?.skills || []);
    const interests = Array.isArray(req.body.interests) && req.body.interests.length ? req.body.interests : (profile?.interests || []);
    const domain = String(req.body.domain || '').trim();
    const technologies = Array.isArray(req.body.tech_stack) ? req.body.tech_stack : [];

    let ideas = [];
    let sourceMode = 'deterministic_templates';

    if (AI_INTERNAL_SECRET) {
      try {
        const aiRes = await axios.post(`${AI_SERVICE_URL}/api/ai/recommend`, {
          student_id: req.user.id,
          skills,
          interests: domain ? [domain, ...interests] : interests,
          technologies,
          department: req.body.department || profile?.department || '',
          top_k: 8,
        }, { timeout: 9000, ...getAiHeaders() });
        if (Array.isArray(aiRes.data?.recommendations) && aiRes.data.recommendations.length > 0) {
          sourceMode = 'ai_semantic_discovery';
          ideas = aiRes.data.recommendations.map((item, idx) => ({
            id: item.project_id || `idea-${idx + 1}`,
            title: item.title || 'Project Idea',
            description: item.description || item.reason || '',
            domain: item.domain || domain || 'Interdisciplinary',
            difficulty: item.difficulty || 'Moderate',
            suggested_technologies: item.tech_stack || item.technologies || technologies,
            required_skills: item.required_skills || skills.slice(0, 4),
            fit_reason: item.reason || 'Matched to stated interests and technology stack.',
            learning_outcomes: ['System design', 'API & persistence engineering', 'Testing & evaluation'],
            source_type: 'catalog_or_corpus_match',
          }));
        }
      } catch {
        // Fallback to clean domain templates below
      }
    }

    if (ideas.length === 0) {
      const targetDomain = domain || profile?.department || 'Applied Software Systems';
      ideas = [
        {
          id: 'tpl-workflow-audit',
          title: `Workflow Reliability & Evidence Tracker for ${targetDomain}`,
          description: `Build an operational portal that tracks milestones, detects missed handoffs early, and links deliverables directly to review checklists in ${targetDomain}.`,
          domain: targetDomain,
          difficulty: 'Moderate (1–2 terms)',
          suggested_technologies: technologies.length ? technologies : ['React', 'Node.js', 'PostgreSQL'],
          required_skills: skills.length ? skills.slice(0, 4) : ['REST APIs', 'SQL Schema Design', 'UI Components'],
          fit_reason: 'High feasibility for a 2–4 member team with clear measurable evaluation metrics.',
          learning_outcomes: ['Transactional APIs', 'Role-based authorization', 'Automated test suites'],
          source_type: 'ai_discovery_template',
        },
        {
          id: 'tpl-assistant-triage',
          title: `Document & Citation Verification Assistant in ${targetDomain}`,
          description: `Design a domain assistant that parses structured submissions, checks missing requirements against rubric rules, and generates editable revision checklists.`,
          domain: targetDomain,
          difficulty: 'Moderate-High',
          suggested_technologies: technologies.length ? technologies : ['Python', 'FastAPI', 'PostgreSQL'],
          required_skills: skills.length ? skills.slice(0, 4) : ['Python', 'NLP / TF-IDF', 'Structured Validation'],
          fit_reason: `Combines ${targetDomain} domain rules with verifiable evidence extraction without relying on black-box scoring.`,
          learning_outcomes: ['Deterministic validation pipelines', 'Information retrieval', 'Explainable UI reporting'],
          source_type: 'ai_discovery_template',
        },
        {
          id: 'tpl-analytics-ops',
          title: `Cohort Telemetry & Bottleneck Visualizer for ${targetDomain}`,
          description: `Aggregate operational submissions, deadline compliance, and cohort anomalies into interactive drill-down charts and actionable review queues.`,
          domain: targetDomain,
          difficulty: 'Moderate',
          suggested_technologies: technologies.length ? technologies : ['Next.js', 'TypeScript', 'Recharts', 'SQL'],
          required_skills: skills.length ? skills.slice(0, 4) : ['SQL Aggregations', 'Data Visualization', 'Responsive UI'],
          fit_reason: 'Delivers tangible stakeholder value with accessible charts and exportable reports.',
          learning_outcomes: ['SQL window/group queries', 'Accessible visualizations', 'CSV security'],
          source_type: 'ai_discovery_template',
        },
      ];
    }

    res.json({
      source_mode: sourceMode,
      corpus_note: 'Generated ideas are starting templates rather than verified globally unique inventions. Always inspect similar institutional records before submitting.',
      ideas,
    });
  } catch (error) { next(error); }
};

/**
 * POST /api/recommend  or  POST /api/problem/analyze
 */
const analyzeProblem = async (req, res, next) => {
  try {
    const {
      problem_statement_id,
      title, problem_statement, description, domain, department,
      skills, tech_stack, team_members, hackathon_theme,
      expected_users, target_audience, expected_impact, duration,
      group_id,
    } = req.body;

    if (!title || !problem_statement) {
      return res.status(400).json({ error: 'Title and problem statement are required.' });
    }

    if (group_id) {
      const isMember = await GroupMember.findOne({
        where: { group_id, student_id: req.user.id, status: { [Op.in]: ['accepted', 'active'] } },
        include: [{ model: Group, where: { institution_id: req.user.institution_id }, attributes: [] }],
      });
      if (!isMember) {
        return res.status(403).json({ error: 'Access denied: You are not an accepted member of this group.' });
      }
    }

    const stmtData = {
      student_id: req.user.id,
      group_id: group_id || null,
      title: String(title).trim().slice(0, 480),
      problem_statement: String(problem_statement).trim(),
      description: description || '',
      domain: domain || '',
      department: department || req.user.department || '',
      skills: skills || [],
      tech_stack: tech_stack || [],
      team_members: team_members || [],
      hackathon_theme: hackathon_theme || '',
      expected_users: expected_users || '',
      target_audience: target_audience || '',
      expected_impact: expected_impact || '',
      duration: duration || '',
      status: 'analyzed',
    };

    let report = null;
    if (AI_INTERNAL_SECRET) {
      try {
        const aiResponse = await axios.post(
          `${AI_SERVICE_URL}/api/ai/problem/analyze`,
          { ...stmtData, student_id: req.user.id },
          { timeout: 25000, ...getAiHeaders() },
        );
        const raw = aiResponse.data;
        if (
          typeof raw?.model_version === 'string'
          && raw.model_version.trim()
          && ['overall', 'impact', 'feasibility', 'uniqueness'].every(
            key => Number.isFinite(raw.scores?.[key]) && raw.scores[key] >= 0 && raw.scores[key] <= 100,
          )
        ) {
          report = { ...raw, analysis_mode: raw.analysis_mode || 'model_backed' };
        } else {
          return res.status(502).json({ error: 'The analysis service returned an incomplete score report. Please retry.' });
        }
      } catch (aiErr) {
        logger.warn(`AI problem analysis unavailable, using deterministic checks: ${aiErr.message}`);
      }
    }

    if (!report) {
      report = computeDeterministicAdvisorReport(stmtData);
    }

    const { problemStmt, recommendation } = await sequelize.transaction(async transaction => {
      const student = await User.findOne({
        where: { id: req.user.id, institution_id: req.user.institution_id, is_active: true },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!student) throw Object.assign(new Error('Account unavailable.'), { statusCode: 403 });

      let problemStmt = null;
      if (problem_statement_id) {
        problemStmt = await ProblemStatement.findOne({ where: { id: problem_statement_id, student_id: student.id }, transaction });
      }
      if (!problemStmt) {
        problemStmt = await ProblemStatement.findOne({ where: { student_id: student.id, title: stmtData.title }, transaction });
      }
      if (problemStmt) await problemStmt.update(stmtData, { transaction });
      else problemStmt = await ProblemStatement.create(stmtData, { transaction });

      const existingRec = await Recommendation.findOne({
        where: { problem_statement_id: problemStmt.id },
        order: [['created_at', 'DESC']],
        transaction,
      });

      const recData = {
        problem_statement_id: problemStmt.id,
        student_id: req.user.id,
        scores_json: report.scores || {},
        similar_projects_json: report.similar_projects || [],
        ai_suggestions_json: report.ai_suggestions || {},
        sdg_alignment: report.sdg_alignment || [],
        keywords: report.keywords || [],
        domain_analysis_json: report.domain_analysis || {},
        warnings_json: report.warnings || [],
        model_version: report.model_version,
      };

      let recommendation;
      if (existingRec) {
        recData.version = (existingRec.version || 1) + 1;
        await existingRec.update(recData, { transaction });
        recommendation = existingRec;
      } else {
        recData.version = 1;
        recommendation = await Recommendation.create(recData, { transaction });
      }

      await RecommendationHistory.create({
        recommendation_id: recommendation.id,
        problem_statement_id: problemStmt.id,
        student_id: req.user.id,
        action: 'analyzed',
        scores_snapshot: report.scores,
        payload_snapshot: { title: problemStmt.title, problem_statement: problemStmt.problem_statement, domain: problemStmt.domain, version: recommendation.version },
      }, { transaction });

      await createAuditLog({
        userId: req.user.id,
        institutionId: req.user.institution_id,
        action: 'problem.analyzed',
        entityType: 'problem_statement',
        entityId: problemStmt.id,
        ipAddress: req.ip,
        transaction,
      });

      return { problemStmt, recommendation };
    });

    res.json({
      ...report,
      problem_statement_id: problemStmt.id,
      recommendation_id: recommendation.id,
      version: recommendation.version,
    });
  } catch (error) {
    logger.error('Problem analysis error:', error.message);
    next(error);
  }
};

async function visibleStatement(user, id) {
  if (user.role === 'student') return ProblemStatement.findOne({ where: { id, student_id: user.id } });
  if (!user.institution_id) return null;
  return ProblemStatement.findOne({
    where: { id },
    include: [{ model: Group, where: { institution_id: user.institution_id, mentor_id: user.id }, attributes: [] }],
  });
}

const getProblemSimilar = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!await visibleStatement(req.user, id)) return res.status(404).json({ error: 'Project statement not found.' });

    const recommendation = await Recommendation.findOne({
      where: { problem_statement_id: id },
      order: [['created_at', 'DESC']],
    });

    if (recommendation && recommendation.similar_projects_json?.length > 0) {
      return res.json({
        similar_projects: recommendation.similar_projects_json,
        cached: true,
        dataset_note: 'Comparison covers CapstoneX indexed corpus only; does not establish global uniqueness or plagiarism.',
      });
    }

    const aiResponse = await axios.get(`${AI_SERVICE_URL}/api/ai/problem/similar/${id}`, { timeout: 12000, ...getAiHeaders() });
    res.json(aiResponse.data);
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      return res.json({
        similar_projects: [],
        dataset_note: 'Similarity index service is offline; novelty comparison could not be executed.',
      });
    }
    next(error);
  }
};

const getRecommendation = async (req, res, next) => {
  try {
    const recommendation = await Recommendation.findOne({
      where: { id: req.params.id, ...(req.user.role === 'student' && { student_id: req.user.id }) },
      include: [{ model: ProblemStatement, attributes: ['id', 'title', 'problem_statement', 'description', 'domain', 'tech_stack', 'status'] }],
    });

    if (!recommendation || !await visibleStatement(req.user, recommendation.problem_statement_id)) {
      return res.status(404).json({ error: 'Recommendation not found.' });
    }

    res.json({
      recommendation: {
        id: recommendation.id,
        problem_statement_id: recommendation.problem_statement_id,
        title: recommendation.problem_statement?.title,
        problem_statement_text: recommendation.problem_statement?.problem_statement,
        description: recommendation.problem_statement?.description,
        domain: recommendation.problem_statement?.domain,
        tech_stack: recommendation.problem_statement?.tech_stack || [],
        status: recommendation.problem_statement?.status,
        scores: recommendation.scores_json,
        similar_projects: recommendation.similar_projects_json,
        ai_suggestions: recommendation.ai_suggestions_json,
        sdg_alignment: recommendation.sdg_alignment,
        keywords: recommendation.keywords,
        domain_analysis: recommendation.domain_analysis_json,
        warnings: recommendation.warnings_json,
        version: recommendation.version,
        model_version: recommendation.model_version,
        created_at: recommendation.created_at,
        updated_at: recommendation.updated_at,
      },
    });
  } catch (error) { next(error); }
};

const improveProblem = async (req, res, next) => {
  try {
    const { title, problem_statement, description, domain, tech_stack, scores, similar_projects, problem_statement_id } = req.body;
    if (problem_statement_id && !await visibleStatement(req.user, problem_statement_id)) {
      return res.status(404).json({ error: 'Project statement not found.' });
    }

    let improvementData = null;
    if (AI_INTERNAL_SECRET) {
      try {
        const aiResponse = await axios.post(
          `${AI_SERVICE_URL}/api/ai/problem/improve`,
          { title, problem_statement, description, domain, tech_stack, scores, similar_projects },
          { timeout: 15000, ...getAiHeaders() },
        );
        improvementData = aiResponse.data;
      } catch {
        // Fallback cleanly to deterministic suggestions below
      }
    }

    if (!improvementData) {
      const det = computeDeterministicAdvisorReport(req.body);
      improvementData = det.ai_suggestions;
    }

    if (problem_statement_id) {
      await RecommendationHistory.create({
        problem_statement_id,
        student_id: req.user.id,
        action: 'improved',
        scores_snapshot: scores || {},
        payload_snapshot: { title, problem_statement, description },
      }).catch(() => {});
    }

    res.json(improvementData);
  } catch (error) { next(error); }
};

const rescoreProblem = async (req, res, next) => analyzeProblem(req, res, next);

const getStudentRecommendations = async (req, res, next) => {
  try {
    const recommendations = await Recommendation.findAll({
      where: { student_id: req.user.id },
      include: [{
        model: ProblemStatement,
        attributes: ['id', 'title', 'domain', 'status', 'created_at', 'problem_statement', 'description', 'tech_stack'],
      }],
      order: [['updated_at', 'DESC']],
      limit: parseInt(req.query.limit, 10) || 25,
    });

    res.json({
      data: recommendations.map(rec => ({
        id: rec.id,
        title: rec.problem_statement?.title || 'Untitled',
        domain: rec.problem_statement?.domain || '',
        status: rec.problem_statement?.status || 'draft',
        overall_score: rec.scores_json?.overall ?? null,
        scores: rec.scores_json,
        version: rec.version,
        model_version: rec.model_version,
        created_at: rec.created_at,
        updated_at: rec.updated_at,
        problem_statement_id: rec.problem_statement_id,
      })),
      total: recommendations.length,
    });
  } catch (error) { next(error); }
};

const saveDraft = async (req, res, next) => {
  try {
    const {
      title, problem_statement, description, domain, department,
      skills, tech_stack, team_members, hackathon_theme,
      expected_users, target_audience, expected_impact, duration,
      group_id, id,
    } = req.body;

    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Title is required to save a draft.' });
    }

    if (group_id) {
      const isMember = await GroupMember.findOne({ where: { group_id, student_id: req.user.id, status: { [Op.in]: ['accepted', 'active'] } } });
      if (!isMember) {
        return res.status(403).json({ error: 'Access denied: You are not an accepted member of this group.' });
      }
    }

    const draftData = {
      student_id: req.user.id,
      group_id: group_id || null,
      title: String(title).trim().slice(0, 480),
      problem_statement: problem_statement || '',
      description: description || '',
      domain: domain || '',
      department: department || req.user.department || '',
      skills: skills || [],
      tech_stack: tech_stack || [],
      team_members: team_members || [],
      hackathon_theme: hackathon_theme || '',
      expected_users: expected_users || '',
      target_audience: target_audience || '',
      expected_impact: expected_impact || '',
      duration: duration || '',
      status: 'draft',
    };

    let draft;
    if (id) {
      draft = await ProblemStatement.findOne({ where: { id, student_id: req.user.id } });
      if (!draft) return res.status(404).json({ error: 'Draft not found.' });
      await draft.update(draftData);
    } else {
      draft = await ProblemStatement.create(draftData);
    }

    res.json({ message: 'Draft saved.', problem_statement: draft });
  } catch (error) { next(error); }
};

const deleteDraft = async (req, res, next) => {
  try {
    const draft = await ProblemStatement.findOne({ where: { id: req.params.id, student_id: req.user.id } });
    if (!draft) return res.status(404).json({ error: 'Draft not found.' });
    if (draft.status === 'submitted') {
      return res.status(409).json({ error: 'Submitted proposals cannot be deleted from advisor drafts.' });
    }
    await RecommendationHistory.destroy({ where: { problem_statement_id: draft.id } });
    await Recommendation.destroy({ where: { problem_statement_id: draft.id } });
    await draft.destroy();
    res.json({ message: 'Draft removed.' });
  } catch (error) { next(error); }
};

const convertToProposal = async (req, res, next) => {
  try {
    const stmt = await ProblemStatement.findOne({ where: { id: req.params.id, student_id: req.user.id } });
    if (!stmt) return res.status(404).json({ error: 'Problem statement draft not found.' });

    const membership = await GroupMember.findOne({
      where: { student_id: req.user.id, status: { [Op.in]: ['accepted', 'active'] } },
      include: [{ model: Group, where: { institution_id: req.user.institution_id, status: { [Op.ne]: 'archived' } } }],
    });
    if (!membership?.group) {
      return res.status(409).json({ error: 'Join and finalize a project group before submitting a formal topic proposal.' });
    }
    const group = membership.group;
    if (group.status !== 'pending_approval') {
      return res.status(409).json({ error: `Your group (${group.name}) status is '${group.status}'. Proposals can only be submitted when status is pending_approval.` });
    }
    const existingTopics = await Topic.count({ where: { group_id: group.id } });
    if (existingTopics > 0) {
      return res.status(409).json({ error: 'This group already has submitted topic proposals.' });
    }

    const topicPayload = {
      title: String(req.body.title || stmt.title).trim(),
      abstract: String(req.body.abstract || `${stmt.problem_statement}\n\n${stmt.description || ''}`.trim()),
      domain_tags: Array.isArray(req.body.domain_tags) ? req.body.domain_tags : (stmt.domain ? [stmt.domain] : []),
      technology_tags: Array.isArray(req.body.technology_tags) ? req.body.technology_tags : (Array.isArray(stmt.tech_stack) ? stmt.tech_stack : []),
    };

    if (!req.body.submit_now) {
      return res.json({ group_id: group.id, group_name: group.name, proposal_preview: topicPayload });
    }

    const createdTopic = await sequelize.transaction(async transaction => {
      const lockedGroup = await Group.findOne({
        where: { id: group.id, institution_id: req.user.institution_id },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (lockedGroup.status !== 'pending_approval' || await Topic.count({ where: { group_id: group.id }, transaction }) > 0) {
        throw Object.assign(new Error('Group is no longer accepting initial proposals.'), { statusCode: 409 });
      }
      const topicRow = await Topic.create({
        ...topicPayload,
        group_id: group.id,
        submitted_at: new Date(),
        status: 'submitted',
        analysis_state: 'queued',
      }, { transaction });

      await lockedGroup.update({ status: 'topics_submitted' }, { transaction });
      await stmt.update({ status: 'submitted', group_id: group.id }, { transaction });
      await RecommendationHistory.create({
        problem_statement_id: stmt.id,
        student_id: req.user.id,
        action: 'submitted',
        scores_snapshot: {},
        payload_snapshot: topicPayload,
      }, { transaction });
      await createAuditLog({
        transaction,
        userId: req.user.id,
        institutionId: req.user.institution_id,
        action: 'topics.submitted',
        entityType: 'group',
        entityId: group.id,
        outcome: 'decision',
        metadata: { source: 'project_advisor', topic_id: topicRow.id },
      });
      return topicRow;
    });

    res.status(201).json({ message: 'Proposal submitted to faculty review!', topic: createdTopic });
  } catch (error) { next(error); }
};

module.exports = {
  getAdvisorContext,
  discoverProjectIdeas,
  analyzeProblem,
  getProblemSimilar,
  getRecommendation,
  improveProblem,
  rescoreProblem,
  getStudentRecommendations,
  saveDraft,
  deleteDraft,
  convertToProposal,
};
