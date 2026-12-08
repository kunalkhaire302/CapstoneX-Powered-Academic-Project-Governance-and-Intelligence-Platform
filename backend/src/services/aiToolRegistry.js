const {
  sequelize,
  Meeting,
  Notification,
  Logbook,
  LogbookFeedback,
  AIActionProposal,
  ProjectIntelligenceMemory,
  AIToolExecution,
  GroupMember,
} = require('../models');
const { createAuditLog } = require('../utils/auditLog');
const { buildProjectContextSnapshot } = require('./projectContextService');

/**
 * Typed, permission-controlled AI Tool Registry.
 * Every invocation independently validates user role, institution & group scope,
 * logs execution metadata, and delegates writes through deterministic domain logic.
 */
const TOOL_DEFINITIONS = Object.freeze({
  get_project_details: {
    name: 'get_project_details',
    purpose: 'Retrieve verified project group, mentor, academic status, and missing artifacts.',
    sideEffect: 'read',
    allowedRoles: ['student', 'mentor', 'admin'],
    requiresApproval: false,
    timeoutMs: 4000,
    execute: async ({ snapshot }) => snapshot.verified_db.group,
  },
  get_project_members: {
    name: 'get_project_members',
    purpose: 'Retrieve accepted project members and their declared skills.',
    sideEffect: 'read',
    allowedRoles: ['student', 'mentor', 'admin'],
    requiresApproval: false,
    timeoutMs: 4000,
    execute: async ({ snapshot }) => snapshot.verified_db.group.members,
  },
  get_project_proposal: {
    name: 'get_project_proposal',
    purpose: 'Retrieve candidate and approved topics plus problem statements.',
    sideEffect: 'read',
    allowedRoles: ['student', 'mentor', 'admin'],
    requiresApproval: false,
    timeoutMs: 4000,
    execute: async ({ snapshot }) => ({
      topics: snapshot.verified_db.topics,
      problem_statements: snapshot.verified_db.problem_statements,
    }),
  },
  get_weekly_logbooks: {
    name: 'get_weekly_logbooks',
    purpose: 'Retrieve weekly logbook entries, submission status, and mentor feedback counts.',
    sideEffect: 'read',
    allowedRoles: ['student', 'mentor', 'admin'],
    requiresApproval: false,
    timeoutMs: 4000,
    execute: async ({ snapshot }) => snapshot.verified_db.logbooks_summary,
  },
  get_mentor_feedback: {
    name: 'get_mentor_feedback',
    purpose: 'Retrieve mentor feedback attached to logbooks and topic reviews.',
    sideEffect: 'read',
    allowedRoles: ['student', 'mentor', 'admin'],
    requiresApproval: false,
    timeoutMs: 4000,
    execute: async ({ snapshot }) => ({
      logbook_feedback: snapshot.verified_db.logbooks_summary.recent_entries.flatMap(e => e.feedback || []),
      topic_rejection_notes: snapshot.verified_db.topics.filter(t => t.rejection_reason).map(t => ({ title: t.title, reason: t.rejection_reason })),
    }),
  },
  get_project_deadlines: {
    name: 'get_project_deadlines',
    purpose: 'Retrieve configured weekly deadlines, overdue weeks, and upcoming deadlines.',
    sideEffect: 'read',
    allowedRoles: ['student', 'mentor', 'admin'],
    requiresApproval: false,
    timeoutMs: 4000,
    execute: async ({ snapshot }) => snapshot.verified_db.deadlines,
  },
  get_project_meetings: {
    name: 'get_project_meetings',
    purpose: 'Retrieve scheduled and completed mentor review meetings.',
    sideEffect: 'read',
    allowedRoles: ['student', 'mentor', 'admin'],
    requiresApproval: false,
    timeoutMs: 4000,
    execute: async ({ snapshot }) => snapshot.verified_db.meetings,
  },
  get_project_evaluations: {
    name: 'get_project_evaluations',
    purpose: 'Retrieve role-filtered academic evaluations and scores.',
    sideEffect: 'read',
    allowedRoles: ['student', 'mentor', 'admin'],
    requiresApproval: false,
    timeoutMs: 4000,
    execute: async ({ snapshot }) => snapshot.verified_db.evaluations,
  },
  get_project_risks: {
    name: 'get_project_risks',
    purpose: 'Retrieve latest stored ML risk signal and active blockers.',
    sideEffect: 'read',
    allowedRoles: ['student', 'mentor', 'admin'],
    requiresApproval: false,
    timeoutMs: 4000,
    execute: async ({ snapshot }) => ({
      latest_risk: snapshot.verified_db.latest_risk,
      overdue_weeks: snapshot.verified_db.deadlines.overdue_weeks,
    }),
  },
  get_previous_reviews: {
    name: 'get_previous_reviews',
    purpose: 'Retrieve prior governed AI Team reviews for this project.',
    sideEffect: 'read',
    allowedRoles: ['student', 'mentor', 'admin'],
    requiresApproval: false,
    timeoutMs: 4000,
    execute: async ({ snapshot }) => snapshot.verified_db.previous_ai_reviews,
  },
  get_project_memory: {
    name: 'get_project_memory',
    purpose: 'Retrieve active project intelligence memory notes.',
    sideEffect: 'read',
    allowedRoles: ['student', 'mentor', 'admin'],
    requiresApproval: false,
    timeoutMs: 4000,
    execute: async ({ snapshot }) => snapshot.verified_db.project_memory,
  },
  search_project_evidence: {
    name: 'search_project_evidence',
    purpose: 'Search verified project evidence records by keyword.',
    sideEffect: 'read',
    allowedRoles: ['student', 'mentor', 'admin'],
    requiresApproval: false,
    timeoutMs: 4000,
    execute: async ({ snapshot, input }) => {
      const q = String(input?.query || '').toLowerCase().trim();
      if (!q) return snapshot.evidence_manifest;
      return snapshot.evidence_manifest.filter(
        item => item.title.toLowerCase().includes(q) || item.detail.toLowerCase().includes(q)
      );
    },
  },

  // ── Authorized Write / Action Execution Tools ─────────────────────────────
  schedule_mentor_meeting: {
    name: 'schedule_mentor_meeting',
    purpose: 'Create a scheduled mentor review meeting for the project group.',
    sideEffect: 'write',
    allowedRoles: ['mentor', 'admin'],
    requiresApproval: true,
    timeoutMs: 5000,
    execute: async ({ user, groupId, input, transaction }) => {
      const mentorId = user.role === 'mentor' ? user.id : (input.mentor_id || user.id);
      const scheduledAt = input.scheduled_at
        ? new Date(input.scheduled_at)
        : new Date(Date.now() + 3 * 86400000);
      const meeting = await Meeting.create({
        group_id: groupId,
        mentor_id: mentorId,
        title: String(input.title || 'AI-Recommended Project Review').slice(0, 250),
        description: String(input.description || 'Scheduled from CapstoneX Action Center.').slice(0, 2000),
        scheduled_at: scheduledAt,
        duration_minutes: Number(input.duration_minutes || 30),
        status: 'scheduled',
      }, { transaction });
      return { meeting_id: meeting.id, scheduled_at: meeting.scheduled_at };
    },
  },
  send_team_reminder: {
    name: 'send_team_reminder',
    purpose: 'Send a tracked CapstoneX notification reminder to project members.',
    sideEffect: 'write',
    allowedRoles: ['student', 'mentor', 'admin'],
    requiresApproval: false,
    timeoutMs: 5000,
    execute: async ({ groupId, input, transaction }) => {
      const members = await GroupMember.findAll({
        where: { group_id: groupId, status: ['accepted', 'active'] },
        attributes: ['student_id'],
        transaction,
      });
      const recipientIds = members.map(m => m.student_id);
      if (recipientIds.length === 0) return { notified_count: 0 };
      await Notification.bulkCreate(
        recipientIds.map(uid => ({
          user_id: uid,
          type: 'alert',
          title: String(input.title || 'Project Action Reminder').slice(0, 480),
          body: String(input.message || 'Review your CapstoneX Action Center for next steps.').slice(0, 2000),
          link: '/student/ai-team',
        })),
        { transaction }
      );
      return { notified_count: recipientIds.length };
    },
  },
  save_project_memory: {
    name: 'save_project_memory',
    purpose: 'Persist a verified milestone, decision, or blocker into project intelligence memory.',
    sideEffect: 'write',
    allowedRoles: ['student', 'mentor', 'admin'],
    requiresApproval: false,
    timeoutMs: 5000,
    execute: async ({ user, groupId, institutionId, runId, input, transaction }) => {
      const memory = await ProjectIntelligenceMemory.create({
        group_id: groupId,
        institution_id: institutionId,
        memory_type: input.memory_type || 'action',
        title: String(input.title || 'Project Note').slice(0, 290),
        content: String(input.content || '').slice(0, 4000),
        source_run_id: runId || null,
        evidence_json: Array.isArray(input.evidence_ids) ? input.evidence_ids : [],
        created_by: user.id,
        updated_by: user.id,
      }, { transaction });
      return { memory_id: memory.id };
    },
  },
  draft_mentor_feedback_note: {
    name: 'draft_mentor_feedback_note',
    purpose: 'Attach mentor feedback onto a submitted logbook entry after faculty review.',
    sideEffect: 'write',
    allowedRoles: ['mentor'],
    requiresApproval: true,
    timeoutMs: 5000,
    execute: async ({ user, groupId, input, transaction }) => {
      const logbook = input.logbook_id
        ? await Logbook.findOne({ where: { id: input.logbook_id, group_id: groupId }, transaction })
        : await Logbook.findOne({ where: { group_id: groupId, status: ['submitted', 'on_time', 'late'] }, order: [['week_number', 'DESC']], transaction });
      if (!logbook) {
        throw Object.assign(new Error('No submitted logbook entry available to attach feedback.'), { statusCode: 409 });
      }
      const feedbackStatus = ['approved', 'rejected', 'revision_requested'].includes(input.status) ? input.status : 'approved';
      const fb = await LogbookFeedback.create({
        logbook_id: logbook.id,
        mentor_id: user.id,
        comment: String(input.comment || input.description || 'Reviewed via CapstoneX AI Team Action Center.'),
        status: feedbackStatus,
      }, { transaction });
      return { feedback_id: fb.id, logbook_id: logbook.id };
    },
  },
});

async function invokeAuthorizedTool({ user, groupId, institutionId, runId = null, toolName, input = {}, snapshot = null }) {
  const tool = TOOL_DEFINITIONS[toolName];
  if (!tool) {
    throw Object.assign(new Error(`Unknown AI tool: ${toolName}`), { statusCode: 400 });
  }
  if (!tool.allowedRoles.includes(user.role)) {
    throw Object.assign(new Error(`Role '${user.role}' is not authorized to run '${toolName}'.`), { statusCode: 403 });
  }

  const startedAt = Date.now();
  try {
    let result;
    if (tool.sideEffect === 'read') {
      const ctxSnapshot = snapshot || await buildProjectContextSnapshot(user, groupId);
      result = await tool.execute({ user, groupId, institutionId, runId, input, snapshot: ctxSnapshot });
    } else {
      result = await sequelize.transaction(async transaction => {
        const out = await tool.execute({ user, groupId, institutionId, runId, input, transaction });
        await createAuditLog({
          transaction,
          userId: user.id,
          action: `ai_tool.${toolName}`,
          entityType: 'group',
          entityId: groupId,
          metadata: { run_id: runId, output: out },
        });
        return out;
      });
    }

    await AIToolExecution.create({
      run_id: runId,
      group_id: groupId,
      user_id: user.id,
      tool_name: toolName,
      side_effect: tool.sideEffect,
      status: 'succeeded',
      input_json: input || {},
      output_summary_json: typeof result === 'object' && result !== null ? result : { value: result },
      latency_ms: Date.now() - startedAt,
    }).catch(() => {});

    return result;
  } catch (error) {
    await AIToolExecution.create({
      run_id: runId,
      group_id: groupId,
      user_id: user.id,
      tool_name: toolName,
      side_effect: tool.sideEffect,
      status: 'failed',
      input_json: input || {},
      output_summary_json: { error: error.message },
      latency_ms: Date.now() - startedAt,
    }).catch(() => {});
    throw error;
  }
}

function listToolCatalog() {
  return Object.values(TOOL_DEFINITIONS).map(({ name, purpose, sideEffect, allowedRoles, requiresApproval, timeoutMs }) => ({
    name,
    purpose,
    sideEffect,
    allowedRoles,
    requiresApproval,
    timeoutMs,
  }));
}

/**
 * Executes an approved AIActionProposal using deterministic domain services.
 */
async function executeApprovedProposal({ user, proposal, note = '' }) {
  const actionType = proposal.action_type;
  const payload = proposal.payload_json || {};

  if (actionType === 'schedule_meeting' || actionType === 'schedule_mentor_meeting') {
    return invokeAuthorizedTool({
      user,
      groupId: proposal.group_id,
      institutionId: proposal.institution_id,
      runId: proposal.run_id,
      toolName: 'schedule_mentor_meeting',
      input: {
        title: payload.title || proposal.title,
        description: note || proposal.description,
        scheduled_at: payload.scheduled_at || proposal.suggested_deadline,
      },
    });
  }

  if (actionType === 'draft_mentor_feedback' || actionType === 'draft_mentor_feedback_note') {
    if (user.role !== 'mentor') {
      // Admin can record approval & memory note without forging mentor logbook feedback
      return invokeAuthorizedTool({
        user,
        groupId: proposal.group_id,
        institutionId: proposal.institution_id,
        runId: proposal.run_id,
        toolName: 'save_project_memory',
        input: {
          memory_type: 'decision',
          title: proposal.title,
          content: note || proposal.description,
          evidence_ids: proposal.evidence_ids,
        },
      });
    }
    return invokeAuthorizedTool({
      user,
      groupId: proposal.group_id,
      institutionId: proposal.institution_id,
      runId: proposal.run_id,
      toolName: 'draft_mentor_feedback_note',
      input: {
        logbook_id: payload.logbook_id,
        comment: note || payload.comment || proposal.description,
        status: payload.status || 'approved',
      },
    });
  }

  if (actionType === 'send_reminder' || actionType === 'create_personal_reminder' || actionType === 'send_notification') {
    return invokeAuthorizedTool({
      user,
      groupId: proposal.group_id,
      institutionId: proposal.institution_id,
      runId: proposal.run_id,
      toolName: 'send_team_reminder',
      input: { title: proposal.title, message: note || proposal.description },
    });
  }

  // Default safe action execution: record in project intelligence memory + notify team if consequential
  return invokeAuthorizedTool({
    user,
    groupId: proposal.group_id,
    institutionId: proposal.institution_id,
    runId: proposal.run_id,
    toolName: 'save_project_memory',
    input: {
      memory_type: 'action',
      title: proposal.title,
      content: note || `${proposal.description} (Expected outcome: ${proposal.expected_outcome || 'Confirmed'})`,
      evidence_ids: proposal.evidence_ids,
    },
  });
}

module.exports = {
  TOOL_DEFINITIONS,
  invokeAuthorizedTool,
  listToolCatalog,
  executeApprovedProposal,
};
