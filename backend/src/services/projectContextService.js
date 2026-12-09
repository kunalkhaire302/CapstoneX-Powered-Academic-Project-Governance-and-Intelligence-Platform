const crypto = require('crypto');
const { Op, QueryTypes } = require('sequelize');
const {
  sequelize,
  Institution,
  Group,
  GroupMember,
  User,
  Topic,
  Logbook,
  LogbookFeedback,
  Meeting,
  Evaluation,
  RiskScore,
  ProblemStatement,
  Recommendation,
  AgentRun,
  ProjectIntelligenceMemory,
  AIActionProposal,
  AIProactiveAlert,
  AuditLog,
} = require('../models');
const { institutionScope } = require('../utils/authorization');

function sha256(obj) {
  return crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex');
}

async function buildProjectContextSnapshot(user, groupId, userSuppliedContext = {}) {
  const group = await Group.findOne({
    where: { id: groupId, ...institutionScope(user) },
    include: [
      { model: User, as: 'mentor', attributes: ['id', 'name', 'email', 'department'] },
      {
        model: GroupMember,
        as: 'members',
        include: [{ model: User, as: 'student', attributes: ['id', 'name', 'email', 'department', 'skills'] }],
      },
    ],
  });

  if (!group) {
    const error = new Error('Project group not found.');
    error.statusCode = 404;
    throw error;
  }

  const [
    institution,
    topics,
    logbooks,
    meetings,
    evaluations,
    riskScores,
    problemStatements,
    deadlines,
    previousRuns,
    memories,
    openActions,
    recentAudits,
    milestones,
  ] = await Promise.all([
    group.institution_id ? Institution.findByPk(group.institution_id, { attributes: ['id', 'name', 'domain', 'settings_json'] }) : null,
    Topic.findAll({ where: { group_id: groupId }, order: [['created_at', 'DESC']], limit: 10 }),
    Logbook.findAll({
      where: { group_id: groupId },
      include: [
        { model: User, as: 'student', attributes: ['id', 'name'] },
        { model: LogbookFeedback, as: 'feedback', include: [{ model: User, as: 'mentor', attributes: ['id', 'name'] }] },
      ],
      order: [['week_number', 'DESC'], ['created_at', 'DESC']],
      limit: 20,
    }),
    Meeting.findAll({ where: { group_id: groupId }, order: [['scheduled_at', 'DESC']], limit: 10 }),
    Evaluation.findAll({
      where: {
        group_id: groupId,
        ...(user.role === 'student' ? { published_at: { [Op.ne]: null }, [Op.or]: [{ student_id: null }, { student_id: user.id }] } : {}),
      },
      order: [['submitted_at', 'DESC']],
      limit: 15,
    }),
    RiskScore.findAll({ where: { group_id: groupId }, order: [['predicted_at', 'DESC']], limit: 5 }),
    ProblemStatement.findAll({
      where: { group_id: groupId },
      include: [{ model: Recommendation, as: 'recommendations', limit: 2, order: [['version', 'DESC']] }],
      order: [['updated_at', 'DESC']],
      limit: 5,
    }),
    sequelize.query(
      'SELECT week_number, due_at FROM logbook_deadlines WHERE group_id = :groupId ORDER BY week_number ASC',
      { replacements: { groupId }, type: QueryTypes.SELECT }
    ).catch(() => []),
    AgentRun.findAll({
      where: { group_id: groupId, status: { [Op.in]: ['awaiting_approval', 'approved', 'revision_requested'] } },
      attributes: ['id', 'workflow', 'status', 'context_version', 'final_report_json', 'created_at', 'completed_at'],
      order: [['created_at', 'DESC']],
      limit: 5,
    }),
    ProjectIntelligenceMemory.findAll({
      where: { group_id: groupId, is_active: true },
      order: [['updated_at', 'DESC']],
      limit: 15,
    }),
    AIActionProposal.findAll({
      where: { group_id: groupId, status: { [Op.in]: ['pending', 'awaiting_approval', 'in_progress', 'approved'] } },
      order: [['created_at', 'DESC']],
      limit: 20,
    }),
    AuditLog.findAll({
      where: { entity_type: 'group', entity_id: groupId },
      attributes: ['id', 'action', 'createdAt'],
      order: [['createdAt', 'DESC']],
      limit: 10,
    }),
    sequelize.query('SELECT id,title,due_at,completed_at,evidence FROM project_deliverables WHERE group_id=:groupId ORDER BY due_at LIMIT 40',{replacements:{groupId},type:QueryTypes.SELECT}),
  ]);

  const approvedTopic = topics.find(t => t.status === 'approved') || null;
  const activeTopic = approvedTopic || topics[0] || null;
  const acceptedMembers = (group.members || []).filter(m => ['accepted', 'active'].includes(m.status));

  const now = new Date();
  const submittedWeeks = new Set(logbooks.map(l => l.week_number));
  const overdueDeadlines = deadlines.filter(d => new Date(d.due_at) < now && !submittedWeeks.has(d.week_number));
  const upcomingDeadlines = deadlines.filter(d => {
    const due = new Date(d.due_at);
    return due >= now && due <= new Date(now.getTime() + 7 * 86400000) && !submittedWeeks.has(d.week_number);
  });

  const missingInformation = [];
  if (!group.mentor_id) missingInformation.push('No mentor is currently assigned to this group.');
  if (!approvedTopic && topics.length === 0) missingInformation.push('No project topics have been submitted yet.');
  if (!approvedTopic && topics.length > 0) missingInformation.push('No topic has been approved yet.');
  if (logbooks.length === 0) missingInformation.push('No weekly logbooks have been submitted.');
  if (overdueDeadlines.length > 0) missingInformation.push(`Missing logbook submission for overdue week(s): ${overdueDeadlines.map(d => d.week_number).join(', ')}.`);
  if (evaluations.length === 0) missingInformation.push('No academic evaluations have been recorded yet.');
  if (riskScores.length === 0) missingInformation.push('No stored ML risk assessment exists for this project.');
  if (!userSuppliedContext.sources?.length) missingInformation.push('No external research papers or source URLs were supplied.');

  const evidenceManifest = [
    {
      id: `db-group-${group.id.slice(0, 8)}`,
      type: 'project_context',
      title: `Group Record: ${group.name}`,
      detail: `Status: ${group.status}; Members: ${acceptedMembers.length}; Mentor: ${group.mentor?.name || 'Unassigned'}; Department: ${group.department || 'Unspecified'}.`,
      record_type: 'group',
      record_id: group.id,
      timestamp: group.updatedAt || group.createdAt,
    },
  ];

  for(const item of milestones || []) {
    evidenceManifest.push({id:'db-milestone-'+item.id, type:'project_context',record_type:'milestone',record_id:item.id,title:item.title,detail:item.evidence || 'Open milestone due '+new Date(item.due_at).toISOString(),timestamp:item.completed_at || item.due_at});
  }

  if (activeTopic) {
    evidenceManifest.push({
      id: `db-topic-${activeTopic.id.slice(0, 8)}`,
      type: 'project_context',
      title: `Topic (${activeTopic.status}): ${activeTopic.title}`,
      detail: (activeTopic.abstract || '').slice(0, 900) || 'No abstract recorded.',
      record_type: 'topic',
      record_id: activeTopic.id,
      timestamp: activeTopic.updatedAt || activeTopic.submitted_at,
    });
  }

  for (const logbook of logbooks.slice(0, 5)) {
    const fbCount = logbook.feedback?.length || 0;
    evidenceManifest.push({
      id: `db-logbook-w${logbook.week_number}-${logbook.id.slice(0, 6)}`,
      type: 'project_context',
      title: `Week ${logbook.week_number} Logbook (${logbook.status}): ${logbook.title || 'Untitled'}`,
      detail: `${(logbook.content || '').slice(0, 400)} | Mentor feedback entries: ${fbCount}`,
      record_type: 'logbook',
      record_id: logbook.id,
      timestamp: logbook.submitted_at || logbook.createdAt,
    });
  }

  for (const deadline of overdueDeadlines.slice(0, 4)) {
    evidenceManifest.push({
      id: `db-deadline-w${deadline.week_number}`,
      type: 'derived_check',
      title: `Overdue Logbook Deadline: Week ${deadline.week_number}`,
      detail: `Due ${new Date(deadline.due_at).toISOString()} with no recorded submission.`,
      record_type: 'logbook_deadline',
      record_id: String(deadline.week_number),
      timestamp: deadline.due_at,
    });
  }

  if (riskScores[0]) {
    evidenceManifest.push({
      id: `db-risk-${riskScores[0].id.slice(0, 8)}`,
      type: 'project_context',
      title: `Stored Risk Score: ${riskScores[0].label.toUpperCase()} (${Math.round(riskScores[0].score * 100)}%)`,
      detail: `Predicted at ${riskScores[0].predicted_at}.`,
      record_type: 'risk_score',
      record_id: riskScores[0].id,
      timestamp: riskScores[0].predicted_at,
    });
  }

  if (evaluations.length > 0) {
    evidenceManifest.push({
      id: `db-eval-summary`,
      type: 'project_context',
      title: `Academic Evaluations (${evaluations.length} recorded)`,
      detail: evaluations.slice(0, 4).map(e => `${e.type}: ${e.total_score}/${e.max_score}`).join('; '),
      record_type: 'evaluation',
      record_id: evaluations[0].id,
      timestamp: evaluations[0].submitted_at || evaluations[0].updatedAt,
    });
  }

  const verifiedDb = {
    milestones,
    institution: institution ? { id: institution.id, name: institution.name, domain: institution.domain } : null,
    group: {
      id: group.id,
      name: group.name,
      status: group.status,
      department: group.department,
      batch_year: group.batch_year,
      mentor: group.mentor ? { id: group.mentor.id, name: group.mentor.name } : null,
      member_count: acceptedMembers.length,
      members: acceptedMembers.map(m => ({
        id: m.student?.id,
        name: m.student?.name,
        role_in_group: m.role_in_group,
        skills: m.student?.skills || [],
      })),
    },
    topics: topics.map(t => ({
      id: t.id,
      title: t.title,
      abstract: t.abstract,
      status: t.status,
      domain_tags: t.domain_tags || [],
      technology_tags: t.technology_tags || [],
      ai_scores: t.ai_scores || {},
      rejection_reason: t.rejection_reason || null,
      submitted_at: t.submitted_at,
    })),
    logbooks_summary: {
      total_submitted: logbooks.length,
      late_count: logbooks.filter(l => l.status === 'late').length,
      draft_count: logbooks.filter(l => l.status === 'draft').length,
      revision_requested_count: logbooks.filter(l => l.status === 'revision_requested').length,
      feedback_count: logbooks.reduce((sum, l) => sum + (l.feedback?.length || 0), 0),
      recent_entries: logbooks.slice(0, 6).map(l => ({
        id: l.id,
        week_number: l.week_number,
        title: l.title,
        status: l.status,
        has_file: Boolean(l.file_url),
        submitted_at: l.submitted_at,
        feedback: (l.feedback || []).map(f => ({
          status: f.status,
          comment: f.comment,
          mentor: f.mentor?.name,
        })),
      })),
    },
    deadlines: {
      total_configured: deadlines.length,
      overdue_weeks: overdueDeadlines.map(d => ({ week_number: d.week_number, due_at: d.due_at })),
      upcoming_weeks: upcomingDeadlines.map(d => ({ week_number: d.week_number, due_at: d.due_at })),
    },
    meetings: meetings.slice(0, 5).map(m => ({
      id: m.id,
      title: m.title,
      status: m.status,
      scheduled_at: m.scheduled_at,
    })),
    evaluations: evaluations.map(e => ({
      id: e.id,
      type: e.type,
      total_score: e.total_score,
      max_score: e.max_score,
      published: Boolean(e.published_at),
      submitted_at: e.submitted_at,
    })),
    latest_risk: riskScores[0]
      ? { id: riskScores[0].id, score: riskScores[0].score, label: riskScores[0].label, predicted_at: riskScores[0].predicted_at }
      : null,
    problem_statements: problemStatements.map(p => ({
      id: p.id,
      title: p.title,
      domain: p.domain,
      tech_stack: p.tech_stack || [],
      status: p.status,
      latest_scores: p.recommendations?.[0]?.scores_json || null,
    })),
    open_actions: openActions.map(a => ({
      id: a.id,
      title: a.title,
      status: a.status,
      priority: a.priority,
      dedupe_key: a.dedupe_key,
    })),
    project_memory: memories.map(m => ({
      id: m.id,
      type: m.memory_type,
      title: m.title,
      content: m.content,
      updated_at: m.updatedAt,
    })),
    previous_ai_reviews: previousRuns.map(r => ({
      id: r.id,
      workflow: r.workflow,
      status: r.status,
      created_at: r.created_at,
      summary: r.final_report_json?.executive_summary || null,
    })),
    recent_audit_actions: recentAudits.map(a => ({ action: a.action, at: a.createdAt })),
  };

  const contextVersion = sha256({
    group_status: group.status,
    mentor_id: group.mentor_id,
    topic_id: group.topic_id,
    topics: topics.map(t => `${t.id}:${t.status}:${t.updatedAt}`),
    logbooks: logbooks.map(l => `${l.id}:${l.status}:${l.updatedAt}`),
    evaluations: evaluations.map(e => `${e.id}:${e.total_score}:${e.published_at}`),
    deadlines,
    risk: riskScores[0]?.id || null,
  });

  // Merge user-supplied supplementary context safely without overwriting verified_db
  const sanitizedUserNotes = {
    project_title: userSuppliedContext.project_title || activeTopic?.title || group.name,
    project_summary: userSuppliedContext.project_summary || activeTopic?.abstract || '',
    technology_stack: Array.isArray(userSuppliedContext.technology_stack) && userSuppliedContext.technology_stack.length
      ? userSuppliedContext.technology_stack
      : (activeTopic?.technology_tags || []),
    sources: Array.isArray(userSuppliedContext.sources) ? userSuppliedContext.sources : [],
    additional_notes: userSuppliedContext.additional_notes || '',
  };

  return {
    context_version: contextVersion,
    retrieved_at: now.toISOString(),
    verified_db: verifiedDb,
    user_supplied: sanitizedUserNotes,
    missing_information: missingInformation,
    evidence_manifest: evidenceManifest,
    // Keep top-level legacy convenience fields so existing AI schemas/tests continue working seamlessly
    project_title: sanitizedUserNotes.project_title,
    project_summary: sanitizedUserNotes.project_summary,
    technology_stack: sanitizedUserNotes.technology_stack,
    sources: sanitizedUserNotes.sources,
  };
}

/**
 * Deterministic proactive project checks with deduplication and cooldown.
 */
async function syncProactiveAlerts(groupId, institutionId, verifiedDb) {
  const candidates = [];
  const now = new Date();

  if (verifiedDb.deadlines.overdue_weeks.length > 0) {
    const weeks = verifiedDb.deadlines.overdue_weeks.map(w => w.week_number).join(', ');
    candidates.push({
      alert_key: `overdue_logbook:${weeks}`,
      category: 'missing_logbook',
      severity: 'critical',
      title: `Overdue weekly logbook(s): Week ${weeks}`,
      detail: `Configured deadline(s) passed with no recorded logbook submission for week(s) ${weeks}.`,
      recommended_action: 'Submit the overdue weekly logbook(s) or run a Progress Review to plan recovery.',
    });
  }

  if (verifiedDb.deadlines.upcoming_weeks.length > 0) {
    const next = verifiedDb.deadlines.upcoming_weeks[0];
    candidates.push({
      alert_key: `upcoming_deadline:w${next.week_number}`,
      category: 'upcoming_deadline',
      severity: 'warning',
      title: `Upcoming logbook deadline: Week ${next.week_number}`,
      detail: `Week ${next.week_number} logbook is due on ${new Date(next.due_at).toLocaleDateString()}.`,
      recommended_action: 'Prepare and submit your Week ' + next.week_number + ' progress evidence.',
    });
  }

  if (!verifiedDb.group.mentor && ['topics_submitted', 'project_active', 'pending_approval'].includes(verifiedDb.group.status)) {
    candidates.push({
      alert_key: 'missing_mentor',
      category: 'governance_blocker',
      severity: 'warning',
      title: 'No mentor allocated to project group',
      detail: 'Topic approval, logbook feedback, and evaluations require an assigned mentor or admin review.',
      recommended_action: 'Request administrator mentor allocation.',
    });
  }

  if (verifiedDb.latest_risk?.label === 'high') {
    candidates.push({
      alert_key: `high_risk:${verifiedDb.latest_risk.id}`,
      category: 'high_risk',
      severity: 'critical',
      title: `High project risk signal (${Math.round(verifiedDb.latest_risk.score * 100)}%)`,
      detail: 'The latest stored ML risk evaluation flagged this group as high risk.',
      recommended_action: 'Run Risk Analysis and schedule a mentor intervention meeting.',
    });
  }

  if (verifiedDb.logbooks_summary.revision_requested_count > 0) {
    candidates.push({
      alert_key: `logbook_revision:${verifiedDb.logbooks_summary.revision_requested_count}`,
      category: 'revision_requested',
      severity: 'warning',
      title: 'Mentor requested logbook revision',
      detail: `${verifiedDb.logbooks_summary.revision_requested_count} logbook entry has revision requested.`,
      recommended_action: 'Update the flagged logbook draft and resubmit for mentor review.',
    });
  }

  for (const item of candidates) {
    const existing = await AIProactiveAlert.findOne({ where: { group_id: groupId, alert_key: item.alert_key } });
    if (!existing) {
      await AIProactiveAlert.create({
        group_id: groupId,
        institution_id: institutionId,
        ...item,
        status: 'open',
      });
    } else if (existing.status === 'acknowledged' && existing.cooldown_until && new Date(existing.cooldown_until) < now) {
      await existing.update({ status: 'open', detail: item.detail });
    }
  }

  return AIProactiveAlert.findAll({
    where: { group_id: groupId, status: { [Op.in]: ['open', 'acknowledged'] } },
    order: [['created_at', 'DESC']],
    limit: 10,
  });
}

module.exports = {
  buildProjectContextSnapshot,
  syncProactiveAlerts,
};
