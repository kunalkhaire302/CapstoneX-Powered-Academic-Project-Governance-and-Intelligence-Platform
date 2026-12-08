const { institutionScope } = require('../utils/authorization');
const { Op } = require('sequelize');
const {
  AgentRun,
  AgentTask,
  AgentApproval,
  AgentExecutionEvent,
  AIActionProposal,
  ProjectIntelligenceMemory,
  AIProactiveAlert,
  AIConversation,
  AIConversationMessage,
  Group,
  GroupMember,
  User,
} = require('../models');
const { createAuditLog } = require('../utils/auditLog');
const {
  assertGroupAccess,
  getAccessibleRun,
  dispatchRun,
  getAIServiceReadiness,
  getAIProviderStatus,
  assertAIServiceReady,
  createGovernedRun,
  executeAssistantChat,
  getAIDiagnostics,
  recordRunEvent,
} = require('../services/agentTeamService');
const { AGENT_CATALOG, WORKFLOW_CATALOG } = require('../services/agentCatalog');
const { buildProjectContextSnapshot, syncProactiveAlerts } = require('../services/projectContextService');
const { listToolCatalog, executeApprovedProposal } = require('../services/aiToolRegistry');

const createRun = async (req, res, next) => {
  try {
    const {
      group_id,
      objective,
      context = {},
      constraints = [],
      selected_agents,
      workflow,
      idempotency_key = null,
    } = req.body;
    const { run, deduplicated } = await createGovernedRun({
      user: req.user,
      groupId: group_id,
      workflow,
      objective,
      context,
      constraints,
      selectedAgents: selected_agents,
      idempotencyKey: idempotency_key,
    });
    if (!deduplicated) {
      await createAuditLog({
        userId: req.user.id,
        action: 'agent_run.created',
        entityType: 'agent_run',
        entityId: run.id,
        metadata: { group_id, workflow: run.workflow, selected_agents: run.selected_agents },
        ipAddress: req.ip,
      });
    }
    res.status(deduplicated ? 200 : 202).json({ data: run, deduplicated });
  } catch (error) { next(error); }
};

const listRuns = async (req, res, next) => {
  try {
    const where = {};
    if (req.query.group_id) {
      await assertGroupAccess(req.user, req.query.group_id);
      where.group_id = req.query.group_id;
    } else if (req.user.role === 'student') {
      const memberships = await GroupMember.findAll({
        where: { student_id: req.user.id, status: { [Op.in]: ['accepted', 'active'] } },
        attributes: ['group_id'],
        raw: true,
      });
      where.group_id = { [Op.in]: memberships.map(item => item.group_id) };
    } else if (req.user.role === 'mentor') {
      const groups = await Group.findAll({ where: { mentor_id: req.user.id }, attributes: ['id'], raw: true });
      where.group_id = { [Op.in]: groups.map(item => item.id) };
    }
    if (req.query.status) where.status = req.query.status;

    const limit = Math.min(Number(req.query.limit || 20), 50);
    const page = Math.max(Number(req.query.page || 1), 1);
    const offset = (page - 1) * limit;

    const { rows: runs, count } = await AgentRun.findAndCountAll({
      where,
      include: [
        { model: AgentTask, as: 'tasks', separate: true, order: [['sequence', 'ASC']] },
        { model: AgentExecutionEvent, as: 'events', separate: true, order: [['created_at', 'ASC']] },
        { model: Group, as: 'group', where: institutionScope(req.user), attributes: ['id', 'name', 'department', 'status'] },
        { model: User, as: 'creator', attributes: ['id', 'name', 'role'] },
      ],
      order: [['created_at', 'DESC']],
      limit,
      offset,
      distinct: true,
    });
    res.json({
      data: runs,
      pagination: { total: count, page, limit, totalPages: Math.ceil(count / limit) || 1 },
    });
  } catch (error) { next(error); }
};

const getRun = async (req, res, next) => {
  try {
    const run = await getAccessibleRun(req.user, req.params.id);
    let isStale = false;
    if (run.context_version) {
      const liveSnapshot = await buildProjectContextSnapshot(req.user, run.group_id).catch(() => null);
      if (liveSnapshot && liveSnapshot.context_version !== run.context_version) {
        isStale = true;
      }
    }
    const payload = run.toJSON();
    payload.is_stale = isStale;
    res.json({ data: payload });
  } catch (error) { next(error); }
};

const streamRun = async (req, res, next) => {
  try {
    await getAccessibleRun(req.user, req.params.id);
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    let closed = false;
    let lastEventCount = -1;
    let lastStage = '';

    const pushSnapshot = async () => {
      if (closed) return;
      try {
        const latest = await getAccessibleRun(req.user, req.params.id);
        const events = latest.events || [];
        if (events.length !== lastEventCount || latest.current_stage !== lastStage || !['queued', 'running'].includes(latest.status)) {
          lastEventCount = events.length;
          lastStage = latest.current_stage;
          res.write(`event: run_update\ndata: ${JSON.stringify({
            id: latest.id,
            status: latest.status,
            current_stage: latest.current_stage,
            tasks: latest.tasks,
            events,
            completed: !['queued', 'running'].includes(latest.status),
          })}\n\n`);
        }
        if (!['queued', 'running'].includes(latest.status)) {
          clearInterval(timer);
          res.end();
        }
      } catch {
        clearInterval(timer);
        if (!closed) res.end();
      }
    };

    const timer = setInterval(pushSnapshot, 1500);
    req.on('close', () => {
      closed = true;
      clearInterval(timer);
    });
    await pushSnapshot();
  } catch (error) { next(error); }
};

const cancelRun = async (req, res, next) => {
  try {
    const run = await getAccessibleRun(req.user, req.params.id);
    if (req.user.role === 'student' && run.created_by !== req.user.id) {
      return res.status(403).json({ error: 'Students can only cancel agent runs they created.' });
    }
    if (!['queued', 'running'].includes(run.status)) {
      return res.status(409).json({ error: 'Only queued or running runs can be cancelled.' });
    }
    await run.update({ status: 'cancelled', current_stage: 'cancelled', claim_token: null, lease_expires_at: null, canceled_at: new Date() });
    await AgentTask.update({ status: 'cancelled', completed_at: new Date() }, { where: { run_id: run.id, status: { [Op.in]: ['queued', 'working'] } } });
    await recordRunEvent(run.id, 'cancelled', 'run_cancelled', `Cancelled by ${req.user.name || req.user.role}.`);
    await createAuditLog({ userId: req.user.id, action: 'agent_run.cancelled', entityType: 'agent_run', entityId: run.id, ipAddress: req.ip });
    res.json({ data: await getAccessibleRun(req.user, run.id) });
  } catch (error) { next(error); }
};

const retryRun = async (req, res, next) => {
  try {
    const run = await getAccessibleRun(req.user, req.params.id);
    if (req.user.role === 'student' && run.created_by !== req.user.id) {
      return res.status(403).json({ error: 'Students can only retry agent runs they created.' });
    }
    if (!['failed', 'revision_requested', 'cancelled'].includes(run.status)) {
      return res.status(409).json({ error: 'This run is not eligible for retry.' });
    }
    if (run.tasks.some(task => task.attempt >= task.max_attempts)) {
      return res.status(409).json({ error: 'Maximum retry limit reached. Create a new run with revised project context.' });
    }
    await assertAIServiceReady();
    await run.update({
      status: 'queued',
      current_stage: 'queued',
      claim_token: null,
      lease_expires_at: null,
      error_message: null,
      completed_at: null,
      canceled_at: null,
      approved_at: null,
      approved_by: null,
    });
    await AgentTask.update(
      { status: 'queued', result_json: null, confidence: null, error_message: null, started_at: null, completed_at: null, latency_ms: null },
      { where: { run_id: run.id } },
    );
    await recordRunEvent(run.id, 'queued', 'run_retried', 'Run queued for retry.');
    await createAuditLog({ userId: req.user.id, action: 'agent_run.retried', entityType: 'agent_run', entityId: run.id, ipAddress: req.ip });
    dispatchRun(run.id);
    res.status(202).json({ data: await getAccessibleRun(req.user, run.id) });
  } catch (error) { next(error); }
};

const reviewRun = async (req, res, next) => {
  try {
    const run = await getAccessibleRun(req.user, req.params.id, true);
    if (!['awaiting_approval', 'approved', 'rejected', 'revision_requested'].includes(run.status)) {
      return res.status(409).json({ error: 'This run is not ready for human review.' });
    }
    // Check if context changed since run was generated
    if (run.context_version) {
      const liveSnapshot = await buildProjectContextSnapshot(req.user, run.group_id).catch(() => null);
      if (liveSnapshot && liveSnapshot.context_version !== run.context_version && req.body.decision === 'approved') {
        await AIActionProposal.update(
          { status: 'stale' },
          { where: { run_id: run.id, status: { [Op.in]: ['pending', 'awaiting_approval'] } } },
        );
        return res.status(409).json({
          error: 'Underlying project records changed since this AI review was generated. Re-run analysis before approving.',
          code: 'STALE_CONTEXT_APPROVAL',
        });
      }
    }

    const { decision, comment = '' } = req.body;
    const status = decision === 'approved' ? 'approved' : decision;
    await AgentApproval.create({ run_id: run.id, reviewer_id: req.user.id, decision, comment });
    await run.update({
      status,
      current_stage: status,
      approved_by: decision === 'approved' ? req.user.id : null,
      approved_at: decision === 'approved' ? new Date() : null,
    });
    await recordRunEvent(run.id, status, `human_${decision}`, `Faculty decision recorded: ${decision}. ${comment ? `Note: ${comment}` : ''}`);
    await createAuditLog({
      userId: req.user.id,
      action: `agent_run.${decision}`,
      entityType: 'agent_run',
      entityId: run.id,
      metadata: { comment },
      ipAddress: req.ip,
    });
    res.json({ data: await getAccessibleRun(req.user, run.id) });
  } catch (error) { next(error); }
};

const getProjectContext = async (req, res, next) => {
  try {
    const group = await assertGroupAccess(req.user, req.params.groupId);
    const snapshot = await buildProjectContextSnapshot(req.user, req.params.groupId);
    const alerts = await syncProactiveAlerts(req.params.groupId, group.institution_id, snapshot.verified_db);
    res.json({ data: { snapshot, alerts } });
  } catch (error) { next(error); }
};

const assistantChat = async (req, res, next) => {
  try {
    const { group_id, conversation_id = null, message } = req.body;
    const result = await executeAssistantChat({
      user: req.user,
      groupId: group_id,
      conversationId: conversation_id,
      message,
    });
    res.json({ data: result });
  } catch (error) { next(error); }
};

const listConversations = async (req, res, next) => {
  try {
    const { group_id } = req.query;
    const where = { user_id: req.user.id };
    if (group_id) {
      await assertGroupAccess(req.user, group_id);
      where.group_id = group_id;
    }
    const items = await AIConversation.findAll({
      where,
      include: [{ model: Group, as: 'group', where: institutionScope(req.user), attributes: ['id', 'name'] }],
      order: [['updated_at', 'DESC']],
      limit: 20,
    });
    res.json({ data: items });
  } catch (error) { next(error); }
};

const getConversation = async (req, res, next) => {
  try {
    const conv = await AIConversation.findOne({
      where: { id: req.params.id, user_id: req.user.id },
      include: [{ model: AIConversationMessage, as: 'messages', separate: true, order: [['created_at', 'ASC']] }],
    });
    if (!conv) return res.status(404).json({ error: 'Conversation not found.' });
    await assertGroupAccess(req.user, conv.group_id);
    res.json({ data: conv });
  } catch (error) { next(error); }
};

const listActions = async (req, res, next) => {
  try {
    const where = {};
    if (req.query.group_id) {
      await assertGroupAccess(req.user, req.query.group_id);
      where.group_id = req.query.group_id;
    } else if (req.user.role === 'student') {
      const memberships = await GroupMember.findAll({
        where: { student_id: req.user.id, status: { [Op.in]: ['accepted', 'active'] } },
        attributes: ['group_id'],
        raw: true,
      });
      where.group_id = { [Op.in]: memberships.map(m => m.group_id) };
    } else if (req.user.role === 'mentor') {
      const groups = await Group.findAll({ where: { mentor_id: req.user.id }, attributes: ['id'], raw: true });
      where.group_id = { [Op.in]: groups.map(g => g.id) };
    }
    if (req.query.status) where.status = req.query.status;

    const actions = await AIActionProposal.findAll({
      where,
      include: [
        { model: Group, as: 'group', where: institutionScope(req.user), attributes: ['id', 'name'] },
        { model: User, as: 'assignee', attributes: ['id', 'name', 'role'] },
        { model: User, as: 'approver', attributes: ['id', 'name', 'role'] },
      ],
      order: [['created_at', 'DESC']],
      limit: 60,
    });
    res.json({ data: actions });
  } catch (error) { next(error); }
};

const transitionAction = async (req, res, next) => {
  try {
    const proposal = await AIActionProposal.findByPk(req.params.id);
    if (!proposal) return res.status(404).json({ error: 'Action proposal not found.' });
    const isFaculty = ['mentor', 'admin'].includes(req.user.role);
    await assertGroupAccess(req.user, proposal.group_id);

    const { action, title, description, assigned_to, reason = '', note = '' } = req.body;

    if (['approve_and_execute', 'reject'].includes(action) && !isFaculty) {
      return res.status(403).json({ error: 'Only the assigned mentor or an administrator can approve or reject consequential actions.' });
    }
    if (proposal.status === 'stale' && action === 'approve_and_execute') {
      return res.status(409).json({ error: 'This action proposal is stale because project records changed. Re-analyse the project first.', code: 'STALE_CONTEXT_APPROVAL' });
    }

    if (action === 'edit') {
      await proposal.update({
        ...(title ? { title: String(title).trim().slice(0, 290) } : {}),
        ...(description ? { description: String(description).trim() } : {}),
      });
    } else if (action === 'assign') {
      await proposal.update({ assigned_to: assigned_to || null });
    } else if (action === 'accept') {
      if (proposal.requires_approval && !isFaculty) {
        await proposal.update({ status: 'awaiting_approval' });
      } else {
        await proposal.update({ status: 'in_progress' });
      }
    } else if (action === 'request_approval') {
      await proposal.update({ status: 'awaiting_approval', requires_approval: true });
    } else if (action === 'dismiss') {
      await proposal.update({ status: 'dismissed', dismiss_reason: reason || 'Dismissed by project member' });
    } else if (action === 'reject') {
      await proposal.update({ status: 'rejected', dismiss_reason: reason || 'Rejected by reviewer', approved_by: req.user.id, approved_at: new Date() });
    } else if (action === 'complete') {
      if (proposal.requires_approval && !proposal.approved_at && !isFaculty) {
        return res.status(403).json({ error: 'This action requires faculty approval before completion.' });
      }
      await proposal.update({ status: 'completed' });
    } else if (action === 'approve_and_execute') {
      // Stale context check before consequential execution
      if (proposal.context_version) {
        const snap = await buildProjectContextSnapshot(req.user, proposal.group_id);
        if (snap.context_version !== proposal.context_version) {
          await proposal.update({ status: 'stale' });
          return res.status(409).json({ error: 'Project context changed since this proposal was generated. Re-analyse before executing.', code: 'STALE_CONTEXT_APPROVAL' });
        }
      }
      const execOut = await executeApprovedProposal({ user: req.user, proposal, note });
      await proposal.update({
        status: 'completed',
        approved_by: req.user.id,
        approved_at: new Date(),
        executed_result_json: execOut,
      });
    } else {
      return res.status(400).json({ error: `Unsupported action transition: ${action}` });
    }

    await createAuditLog({
      userId: req.user.id,
      action: `ai_action.${action}`,
      entityType: 'ai_action_proposal',
      entityId: proposal.id,
      metadata: { group_id: proposal.group_id, status: proposal.status },
      ipAddress: req.ip,
    });

    res.json({ data: proposal });
  } catch (error) { next(error); }
};

const listMemory = async (req, res, next) => {
  try {
    const { group_id } = req.query;
    await assertGroupAccess(req.user, group_id);
    const items = await ProjectIntelligenceMemory.findAll({
      where: { group_id, is_active: true },
      order: [['updated_at', 'DESC']],
      limit: 50,
    });
    res.json({ data: items });
  } catch (error) { next(error); }
};

const updateMemory = async (req, res, next) => {
  try {
    const item = await ProjectIntelligenceMemory.findByPk(req.params.id);
    if (!item) return res.status(404).json({ error: 'Memory record not found.' });
    await assertGroupAccess(req.user, item.group_id);
    await item.update({
      ...(req.body.title ? { title: String(req.body.title).slice(0, 290) } : {}),
      ...(req.body.content ? { content: String(req.body.content).slice(0, 4000) } : {}),
      updated_by: req.user.id,
    });
    res.json({ data: item });
  } catch (error) { next(error); }
};

const deleteMemory = async (req, res, next) => {
  try {
    const item = await ProjectIntelligenceMemory.findByPk(req.params.id);
    if (!item) return res.status(404).json({ error: 'Memory record not found.' });
    await assertGroupAccess(req.user, item.group_id);
    await item.update({ is_active: false, updated_by: req.user.id });
    res.json({ message: 'Memory item archived.' });
  } catch (error) { next(error); }
};

const acknowledgeAlert = async (req, res, next) => {
  try {
    const alert = await AIProactiveAlert.findByPk(req.params.id);
    if (!alert) return res.status(404).json({ error: 'Alert not found.' });
    await assertGroupAccess(req.user, alert.group_id);
    const cooldownHours = Number(req.body.cooldown_hours || 24);
    await alert.update({
      status: 'acknowledged',
      acknowledged_by: req.user.id,
      acknowledged_at: new Date(),
      cooldown_until: new Date(Date.now() + cooldownHours * 3600000),
    });
    res.json({ data: alert });
  } catch (error) { next(error); }
};

const exportRunReport = async (req, res, next) => {
  try {
    const run = await getAccessibleRun(req.user, req.params.id);
    const format = String(req.query.format || 'markdown').toLowerCase();
    const report = run.final_report_json || {};
    const quality = run.quality_report_json || {};

    if (format === 'json') {
      res.setHeader('Content-Disposition', `attachment; filename="capstonex-ai-report-${run.id.slice(0, 8)}.json"`);
      return res.json({ run_id: run.id, group: run.group?.name, workflow: run.workflow, status: run.status, model_mode: run.model_mode, report, quality, tasks: run.tasks });
    }

    if (format === 'csv') {
      const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const rows = [['Agent', 'Status', 'Model Source', 'Finding Title', 'Severity', 'Detail', 'Evidence IDs'].map(esc).join(',')];
      for (const task of (run.tasks || [])) {
        const findings = task.result_json?.findings || [];
        if (findings.length === 0) {
          rows.push([task.agent_name, task.status, task.result_json?.model_source || '', 'Summary', 'info', task.result_json?.summary || '', ''].map(esc).join(','));
        } else {
          for (const f of findings) {
            rows.push([task.agent_name, task.status, task.result_json?.model_source || '', f.title, f.severity, f.detail, (f.evidence_ids || []).join('; ')].map(esc).join(','));
          }
        }
      }
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="capstonex-ai-report-${run.id.slice(0, 8)}.csv"`);
      return res.send(rows.join('\n'));
    }

    const mdLines = [
      `# CapstoneX AI Project Review Report`,
      `- **Project:** ${run.group?.name || run.group_id}`,
      `- **Workflow:** ${run.workflow}`,
      `- **Run Status:** ${run.status}`,
      `- **Analysis Mode:** ${run.model_mode || 'deterministic_checks'}`,
      `- **Created:** ${new Date(run.created_at).toISOString()}`,
      ``,
      `## Executive Summary`,
      report.executive_summary || 'No summary generated.',
      ``,
      `## Needs Attention / Risks`,
      ...(report.risks || []).map(r => `- ${r}`),
      ``,
      `## Recommended Next Steps`,
      ...(report.prioritized_actions || []).map((a, i) => `${i + 1}. ${a}`),
      ``,
      `## Project Strengths`,
      ...(report.strengths || []).map(s => `- ${s}`),
      ``,
      `## Quality Audit`,
      `- **Evidence Coverage:** ${Math.round((quality.evidence_coverage || 0) * 100)}%`,
      `- **Audit Passed:** ${quality.passed ? 'Yes' : 'No (requires review)'}`,
      ...(quality.issues || []).map(issue => `- Issue: ${issue}`),
      ``,
      `> Note: CapstoneX AI reports are advisory decision-support briefs. Official academic approvals remain under faculty authority.`,
    ];
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="capstonex-ai-report-${run.id.slice(0, 8)}.md"`);
    return res.send(mdLines.join('\n'));
  } catch (error) { next(error); }
};

const getCatalog = (req, res) => res.json({
  data: AGENT_CATALOG,
  workflows: WORKFLOW_CATALOG,
  tools: listToolCatalog(),
});

const getStatus = async (req, res, next) => {
  try {
    const detailed = req.query.detailed === '1';
    res.json({ data: detailed ? await getAIProviderStatus() : await getAIServiceReadiness() });
  } catch (error) { next(error); }
};

const getDiagnostics = async (req, res, next) => {
  try {
    res.json({ data: await getAIDiagnostics(req.user) });
  } catch (error) { next(error); }
};

module.exports = {
  createRun,
  listRuns,
  getRun,
  streamRun,
  cancelRun,
  retryRun,
  reviewRun,
  getCatalog,
  getStatus,
  getProjectContext,
  assistantChat,
  listConversations,
  getConversation,
  listActions,
  transitionAction,
  listMemory,
  updateMemory,
  deleteMemory,
  acknowledgeAlert,
  exportRunReport,
  getDiagnostics,
};
