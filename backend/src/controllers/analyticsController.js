const { Op } = require('sequelize');
const { institutionScope } = require('../utils/authorization');
const {
  sequelize,
  User,
  Group,
  GroupMember,
  Topic,
  Logbook,
  LogbookFeedback,
  Evaluation,
  RiskScore,
  AgentRun,
} = require('../models');

const METRIC_DICTIONARY = Object.freeze([
  { key: 'activeGroups', label: 'Active Project Groups', definition: 'Count of scoped project groups excluding archived groups.', source: 'groups' },
  { key: 'onTimeSubmissionRate', label: 'On-Time Logbook Rate', definition: 'Logbooks marked on_time or approved divided by total scoped logbooks; null when denominator is zero.', source: 'logbooks' },
  { key: 'pendingReviews', label: 'Pending Faculty Reviews', definition: 'Submitted project topics awaiting approval plus submitted logbooks lacking mentor feedback.', source: 'topics + logbooks + logbook_feedback' },
  { key: 'groupsNeedingAttention', label: 'Projects Flagged High Risk', definition: 'Distinct active project groups whose latest persisted RiskScore is high.', source: 'risk_scores' },
  { key: 'aiAvailabilityMode', label: 'AI Operational Availability', definition: 'Execution runtime completion rate and latency across AgentRun records; separate from model predictive accuracy.', source: 'agent_runs' },
]);

function buildDateFilter(fromDate, toDate) {
  const filter = {};
  if (fromDate) {
    const d = new Date(fromDate);
    if (!Number.isNaN(d.getTime())) filter[Op.gte] = d;
  }
  if (toDate) {
    const d = new Date(toDate);
    if (!Number.isNaN(d.getTime())) filter[Op.lte] = d;
  }
  return Object.keys(filter).length ? filter : null;
}

const getSystemAnalytics = async (req, res, next) => {
  try {
    const scope = institutionScope(req.user);
    const { department, status, mentor_id, academic_term, from_date, to_date } = req.query;

    const groupWhere = { ...scope };
    if (department) groupWhere.department = department;
    if (status) groupWhere.status = status;
    if (mentor_id) groupWhere.mentor_id = mentor_id;
    if (academic_term) groupWhere.cohort_id = academic_term;

    const createdRange = buildDateFilter(from_date, to_date);
    const childGroupInclude = [{ model: Group, attributes: [], where: groupWhere, required: true }];

    const [
      scopedGroups,
      activeUsersCount,
      usersByRole,
      mentorsList,
      allInstGroups,
    ] = await Promise.all([
      Group.findAll({
        where: groupWhere,
        attributes: ['id', 'name', 'department', 'status', 'mentor_id', 'created_at'],
        raw: true,
      }),
      User.count({ where: { ...scope, ...(department ? { department } : {}), is_active: true } }),
      User.findAll({
        attributes: ['role', [sequelize.fn('COUNT', sequelize.col('id')), 'count']],
        where: { ...scope, ...(department ? { department } : {}), is_active: true },
        group: ['role'],
        raw: true,
      }),
      User.findAll({
        where: { ...scope, role: 'mentor', is_active: true },
        attributes: ['id', 'name', 'department'],
        order: [['name', 'ASC']],
        raw: true,
      }),
      Group.findAll({ where: scope, attributes: ['department', 'status'], raw: true }),
    ]);

    const groupIds = scopedGroups.map(g => g.id);
    const hasGroups = groupIds.length > 0;
    const groupIdWhere = hasGroups ? { group_id: { [Op.in]: groupIds } } : { group_id: '00000000-0000-0000-0000-000000000000' };

    const topicWhere = { ...groupIdWhere, ...(createdRange ? { created_at: createdRange } : {}) };
    const logbookWhere = { ...groupIdWhere, ...(createdRange ? { created_at: createdRange } : {}) };
    const evalWhere = { ...groupIdWhere, ...(createdRange ? { created_at: createdRange } : {}) };

    const [
      topics,
      logbooks,
      feedbackRows,
      evaluations,
      riskRows,
      agentRuns,
    ] = await Promise.all([
      Topic.findAll({ where: topicWhere, attributes: ['id', 'group_id', 'status', 'created_at'], raw: true }),
      Logbook.findAll({ where: logbookWhere, attributes: ['id', 'group_id', 'week_number', 'status', 'submitted_at', 'created_at'], raw: true }),
      LogbookFeedback.findAll({
        include: [{ model: Logbook, where: logbookWhere, attributes: [] }],
        attributes: ['logbook_id'],
        raw: true,
      }).catch(() => []),
      Evaluation.findAll({ where: evalWhere, attributes: ['id', 'group_id', 'type', 'total_score', 'max_score', 'published_at', 'created_at'], raw: true }),
      RiskScore.findAll({ where: groupIdWhere, attributes: ['group_id', 'label', 'score', 'predicted_at'], order: [['predicted_at', 'DESC']], raw: true }),
      AgentRun.findAll({
        where: { ...groupIdWhere, ...(createdRange ? { created_at: createdRange } : {}) },
        attributes: ['id', 'status', 'model_mode', 'quality_report_json', 'started_at', 'completed_at', 'created_at'],
        order: [['created_at', 'DESC']],
        limit: 500,
        raw: true,
      }).catch(() => []),
    ]);

    // Latest risk per scoped group
    const latestRiskByGroup = new Map();
    for (const r of riskRows) {
      if (!latestRiskByGroup.has(r.group_id)) latestRiskByGroup.set(r.group_id, r);
    }

    const activeGroupsCount = scopedGroups.filter(g => g.status !== 'archived').length;
    const pendingTopics = topics.filter(t => ['submitted', 'pending', 'revision_requested'].includes(t.status)).length;
    const reviewedLogbookIds = new Set(feedbackRows.map(f => f.logbook_id));
    const unreviewedLogbooks = logbooks.filter(l => !reviewedLogbookIds.has(l.id)).length;
    const pendingReviews = pendingTopics + unreviewedLogbooks;

    const onTimeCount = logbooks.filter(l => ['on_time', 'approved'].includes(l.status)).length;
    const onTimeSubmissionRate = logbooks.length > 0 ? Number(((onTimeCount / logbooks.length) * 100).toFixed(1)) : null;

    const highRiskGroups = Array.from(latestRiskByGroup.values()).filter(r => r.label === 'high').length;

    // Group & Topic distributions
    const groupStatusCounts = {};
    scopedGroups.forEach(g => {
      groupStatusCounts[g.status] = (groupStatusCounts[g.status] || 0) + 1;
    });
    const groupsByStatus = Object.entries(groupStatusCounts).map(([st, cnt]) => ({ status: st, count: cnt }));

    const topicStatusCounts = {};
    topics.forEach(t => {
      topicStatusCounts[t.status] = (topicStatusCounts[t.status] || 0) + 1;
    });
    const topicsByStatus = Object.entries(topicStatusCounts).map(([st, cnt]) => ({ status: st, count: cnt }));

    // Weekly logbook submission trend
    const weekMap = new Map();
    for (const l of logbooks) {
      const w = Number(l.week_number || 0);
      if (!weekMap.has(w)) weekMap.set(w, { week: `Week ${w}`, week_number: w, total: 0, on_time: 0, late: 0 });
      const entry = weekMap.get(w);
      entry.total += 1;
      if (l.status === 'late') entry.late += 1;
      else entry.on_time += 1;
    }
    const weeklyLogbookTrend = Array.from(weekMap.values()).sort((a, b) => a.week_number - b.week_number);

    // Department performance breakdown (without arbitrary ranking score)
    const deptMap = new Map();
    for (const g of scopedGroups) {
      const dName = g.department || 'Unspecified';
      if (!deptMap.has(dName)) {
        deptMap.set(dName, {
          department: dName,
          totalGroups: 0,
          activeGroups: 0,
          approvedTopics: 0,
          logbooksSubmitted: 0,
          evaluationsCount: 0,
          highRiskCount: 0,
        });
      }
      const d = deptMap.get(dName);
      d.totalGroups += 1;
      if (g.status !== 'archived') d.activeGroups += 1;
      if (latestRiskByGroup.get(g.id)?.label === 'high') d.highRiskCount += 1;
    }
    const groupDeptLookup = new Map(scopedGroups.map(g => [g.id, g.department || 'Unspecified']));
    for (const t of topics) {
      if (t.status === 'approved') {
        const d = deptMap.get(groupDeptLookup.get(t.group_id));
        if (d) d.approvedTopics += 1;
      }
    }
    for (const l of logbooks) {
      const d = deptMap.get(groupDeptLookup.get(l.group_id));
      if (d) d.logbooksSubmitted += 1;
    }
    for (const ev of evaluations) {
      const d = deptMap.get(groupDeptLookup.get(ev.group_id));
      if (d) d.evaluationsCount += 1;
    }
    const departmentPerformance = Array.from(deptMap.values()).sort((a, b) => b.totalGroups - a.totalGroups);

    // Mentor workload breakdown
    const mentorLoadMap = new Map();
    for (const g of scopedGroups) {
      if (!g.mentor_id) continue;
      mentorLoadMap.set(g.mentor_id, (mentorLoadMap.get(g.mentor_id) || 0) + 1);
    }
    const mentorWorkload = mentorsList.map(m => ({
      id: m.id,
      name: m.name,
      department: m.department || 'Unspecified',
      assigned_groups: mentorLoadMap.get(m.id) || 0,
    })).filter(m => !department || m.department === department || m.assigned_groups > 0);

    // AI Operations (strictly operational metrics, NOT fabricated prediction accuracy)
    let completedRuns = 0;
    let failedRuns = 0;
    let fallbackRuns = 0;
    let latencySum = 0;
    let latencyCount = 0;
    let coverageSum = 0;
    let coverageCount = 0;

    for (const r of agentRuns) {
      if (['awaiting_approval', 'approved', 'rejected', 'revision_requested'].includes(r.status)) completedRuns += 1;
      if (r.status === 'failed') failedRuns += 1;
      if (r.model_mode === 'deterministic_checks') fallbackRuns += 1;
      if (r.started_at && r.completed_at) {
        latencySum += Math.max(0, new Date(r.completed_at).getTime() - new Date(r.started_at).getTime());
        latencyCount += 1;
      }
      const cov = r.quality_report_json?.evidence_coverage;
      if (typeof cov === 'number') {
        coverageSum += cov;
        coverageCount += 1;
      }
    }

    const availableDepartments = Array.from(new Set(allInstGroups.map(g => g.department).filter(Boolean))).sort();
    const availableStatuses = Array.from(new Set(allInstGroups.map(g => g.status).filter(Boolean))).sort();

    res.json({
      generatedAt: new Date().toISOString(),
      filtersApplied: { department: department || null, status: status || null, mentor_id: mentor_id || null, from_date: from_date || null, to_date: to_date || null },
      filterOptions: {
        departments: availableDepartments,
        statuses: availableStatuses,
        mentors: mentorsList.map(m => ({ id: m.id, name: m.name })),
      },
      overview: {
        activeUsers: activeUsersCount,
        totalGroups: scopedGroups.length,
        activeGroups: activeGroupsCount,
        topicsSubmitted: topics.length,
        totalLogbooks: logbooks.length,
        totalEvaluations: evaluations.length,
        pendingReviews,
        onTimeSubmissionRate,
        highRiskGroups,
      },
      usersByRole,
      groupsByStatus,
      topicsByStatus,
      weeklyLogbookTrend,
      departmentPerformance,
      mentorWorkload,
      aiOperations: {
        totalRuns: agentRuns.length,
        successfulRuns: completedRuns,
        failedRuns,
        deterministicFallbackRuns: fallbackRuns,
        avgLatencyMs: latencyCount ? Math.round(latencySum / latencyCount) : null,
        avgEvidenceCoverage: coverageCount ? Number((coverageSum / coverageCount).toFixed(2)) : null,
        predictiveAccuracyNote: 'Operational metrics measure runtime execution and evidence citation coverage, not predictive model accuracy.',
      },
      metricDictionary: METRIC_DICTIONARY,
      // Keep recentActivity key for legacy unit contract compatibility if referenced
      recentActivity: {
        submissionsLast7Days: logbooks.filter(l => l.submitted_at && new Date(l.submitted_at) >= new Date(Date.now() - 7 * 86400000)).length,
        evaluationsThisMonth: evaluations.filter(e => e.published_at && new Date(e.published_at) >= new Date(new Date().getFullYear(), new Date().getMonth(), 1)).length,
      },
      _scopeCountCheck: childGroupInclude.length,
    });
  } catch (error) { next(error); }
};

const getDepartmentAnalytics = async (req, res, next) => {
  try {
    const department = req.query.department || req.user.department;
    const groups = await Group.findAll({
      where: { ...institutionScope(req.user), ...(department && { department }), ...(req.user.role === 'mentor' && { mentor_id: req.user.id }) },
      include: [
        { model: Topic, as: 'topics', attributes: ['id', 'status'] },
        { model: GroupMember, as: 'members', attributes: ['id'] },
      ],
    });

    const stats = {
      totalGroups: groups.length,
      byStatus: {},
      topicsApproved: 0,
      topicsPending: 0,
      avgGroupSize: null,
    };

    let totalMembers = 0;
    groups.forEach(g => {
      stats.byStatus[g.status] = (stats.byStatus[g.status] || 0) + 1;
      const selected = (g.topics || []).find(t => t.id === g.topic_id);
      if (selected) {
        if (selected.status === 'approved') stats.topicsApproved++;
        else stats.topicsPending++;
      }
      totalMembers += g.members ? g.members.length : 0;
    });
    stats.avgGroupSize = groups.length ? Number((totalMembers / groups.length).toFixed(1)) : null;

    res.json({ department, stats });
  } catch (error) { next(error); }
};

module.exports = { getSystemAnalytics, getDepartmentAnalytics, METRIC_DICTIONARY };
