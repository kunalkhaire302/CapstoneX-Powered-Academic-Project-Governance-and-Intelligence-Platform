const { randomUUID, createHash } = require('crypto');
const axios = require('axios');
const { Op } = require('sequelize');
const {
  sequelize,
  AgentRun,
  AgentTask,
  AgentApproval,
  AgentExecutionEvent,
  AIActionProposal,
  ProjectIntelligenceMemory,
  AIToolExecution,
  AIConversation,
  AIConversationMessage,
  Group,
  GroupMember,
  User,
} = require('../models');
const { institutionScope } = require('../utils/authorization');
const { buildProjectContextSnapshot, syncProactiveAlerts } = require('./projectContextService');
const { classifyIntentToWorkflow, getWorkflowDefinition, normalizeAgentSelection } = require('./agentCatalog');
const { invokeAuthorizedTool } = require('./aiToolRegistry');
const logger = require('../utils/logger');

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:8000');
const AI_INTERNAL_SECRET = process.env.AI_INTERNAL_SECRET;
const EXECUTION_TIMEOUT_MS = Number(process.env.AGENT_TEAM_TIMEOUT_MS || 120000);
const LEASE_DURATION_MS = Math.max(EXECUTION_TIMEOUT_MS + 30000, 150000);
const MAX_ACTIVE_RUNS_PER_PROJECT = Number(process.env.AGENT_MAX_ACTIVE_PER_PROJECT || 2);
let readinessCache = { checkedAt: 0, value: null };

function isRetryableAgentError(error) {
  return error.code === 'ECONNABORTED' || [429, 502, 503, 504].includes(error.response?.status);
}

async function recordRunEvent(runId, stage, eventType, message, agentKey = null, metadata = {}) {
  try {
    await AgentExecutionEvent.create({
      run_id: runId,
      stage,
      agent_key: agentKey,
      event_type: eventType,
      message: String(message || '').slice(0, 2000),
      metadata_json: metadata,
    });
  } catch (err) {
    logger.warn(`Failed to record agent execution event for run ${runId}: ${err.message}`);
  }
}

async function getAIServiceReadiness({ refresh = false } = {}) {
  if (!AI_SERVICE_URL) {
    return { available: false, reason: 'AI service is not configured. Set AI_SERVICE_URL to a deployed service.' };
  }
  if (process.env.CAPSTONEX_SANDBOX !== '1' && process.env.NODE_ENV === 'production' && /localhost|127\.0\.0\.1|\[?::1\]?/i.test(AI_SERVICE_URL)) {
    return { available: false, reason: 'AI_SERVICE_URL points to localhost, which is not the deployed AI service.' };
  }
  if (!AI_INTERNAL_SECRET) {
    return { available: false, reason: 'AI service authentication is not configured.' };
  }
  if (!refresh && readinessCache.value && Date.now() - readinessCache.checkedAt < 30000) return readinessCache.value;
  try {
    await axios.get(`${AI_SERVICE_URL}/api/ai/health`, { timeout: 5000 });
    readinessCache = { checkedAt: Date.now(), value: { available: true, reason: null } };
  } catch (error) {
    const reason = error.code === 'ECONNABORTED'
      ? 'AI service health check timed out.'
      : 'AI service is currently unreachable.';
    readinessCache = { checkedAt: Date.now(), value: { available: false, reason } };
  }
  return readinessCache.value;
}

async function getAIProviderStatus() {
  const readiness = await getAIServiceReadiness({ refresh: false });
  if (!readiness.available) return { ...readiness, provider: null, mode: 'unavailable' };
  try {
    const { data } = await axios.get(`${AI_SERVICE_URL}/api/ai/health`, { timeout: 3000 });
    return { ...readiness, provider: data.provider || null, mode: data.mode || 'fallback', circuit_state: data.circuit_state || 'closed' };
  } catch {
    return { ...readiness, provider: null, mode: 'unknown' };
  }
}

async function assertAIServiceReady() {
  const readiness = await getAIServiceReadiness({ refresh: true });
  if (!readiness.available) {
    const error = new Error(readiness.reason);
    error.statusCode = 503;
    error.code = 'AI_SERVICE_UNAVAILABLE';
    throw error;
  }
}

async function assertGroupAccess(user, groupId, { reviewer = false } = {}) {
  const group = await Group.findOne({ where: { id: groupId, ...institutionScope(user) } });
  if (!group) {
    const error = new Error('Project group not found.');
    error.statusCode = 404;
    throw error;
  }

  if (user.role === 'admin') return group;
  if (user.role === 'mentor') {
    if (group.mentor_id === user.id) return group;
  } else if (!reviewer && user.role === 'student') {
    const membership = await GroupMember.findOne({
      where: { group_id: groupId, student_id: user.id, status: { [Op.in]: ['accepted', 'active'] } },
    });
    if (membership) return group;
  }

  const error = new Error(reviewer
    ? 'Only the assigned mentor or an administrator can review this AI run.'
    : 'You do not have access to this project group.');
  error.statusCode = 403;
  throw error;
}

async function getAccessibleRun(user, runId, reviewer = false) {
  const run = await AgentRun.findByPk(runId, {
    include: [
      { model: AgentTask, as: 'tasks', separate: true, order: [['sequence', 'ASC']] },
      { model: AgentApproval, as: 'approvals', separate: true, order: [['created_at', 'DESC']], include: [{ model: User, as: 'reviewer', attributes: ['id', 'name', 'role'] }] },
      { model: AgentExecutionEvent, as: 'events', separate: true, order: [['created_at', 'ASC']] },
      { model: AIActionProposal, as: 'action_proposals', separate: true, order: [['created_at', 'DESC']] },
      { model: Group, as: 'group', attributes: ['id', 'name', 'mentor_id', 'department', 'status', 'institution_id'] },
      { model: User, as: 'creator', attributes: ['id', 'name', 'role'] },
      { model: User, as: 'approver', attributes: ['id', 'name', 'role'] },
    ],
  });
  if (!run) {
    const error = new Error('AI agent run not found.');
    error.statusCode = 404;
    throw error;
  }
  await assertGroupAccess(user, run.group_id, { reviewer });
  return run;
}

function makeDedupeKey(groupId, title) {
  return createHash('sha256').update(`${groupId}:${String(title || '').trim().toLowerCase()}`).digest('hex').slice(0, 40);
}

async function persistStructuredOutcomes({ run, payload }) {
  const actions = Array.isArray(payload.final_report?.recommended_actions)
    ? payload.final_report.recommended_actions
    : [];

  for (const act of actions.slice(0, 8)) {
    const title = String(act.title || '').trim().slice(0, 290);
    if (!title) continue;
    const dedupeKey = makeDedupeKey(run.group_id, title);
    const existingActive = await AIActionProposal.findOne({
      where: {
        group_id: run.group_id,
        dedupe_key: dedupeKey,
        status: { [Op.in]: ['pending', 'awaiting_approval', 'in_progress'] },
      },
    });
    if (existingActive) continue;

    const requiresApproval = Boolean(act.requires_approval);
    await AIActionProposal.create({
      run_id: run.id,
      group_id: run.group_id,
      institution_id: run.group?.institution_id || null,
      created_by: run.created_by,
      title,
      description: String(act.reason || act.expected_outcome || title),
      reason: String(act.reason || 'Recommended from governed AI project analysis.'),
      priority: ['low', 'medium', 'high', 'critical'].includes(act.priority) ? act.priority : 'medium',
      action_type: String(act.action_type || 'recommendation'),
      payload_json: act.payload || {},
      evidence_ids: Array.isArray(act.evidence_ids) ? act.evidence_ids : [],
      responsible_role: ['student', 'mentor', 'admin'].includes(act.responsible_role) ? act.responsible_role : 'student',
      expected_outcome: act.expected_outcome || null,
      requires_approval: requiresApproval,
      status: requiresApproval ? 'awaiting_approval' : 'pending',
      context_version: run.context_version || null,
      dedupe_key: dedupeKey,
    }).catch(() => {});
  }

  // Persist concise assessment highlight in ProjectIntelligenceMemory (never overwrites official records)
  if (payload.final_report?.executive_summary) {
    await ProjectIntelligenceMemory.create({
      group_id: run.group_id,
      institution_id: run.group?.institution_id || null,
      memory_type: 'assessment',
      title: `${run.workflow.replaceAll('_', ' ')} (${new Date().toISOString().slice(0, 10)})`,
      content: String(payload.final_report.executive_summary).slice(0, 3000),
      source_run_id: run.id,
      evidence_json: payload.final_report.evidence_ids || [],
      created_by: run.created_by,
      updated_by: run.created_by,
    }).catch(() => {});
  }
}

async function executeRun(runId) {
  const claimToken = randomUUID();
  const startedAt = new Date();
  const leaseExpiresAt = new Date(startedAt.getTime() + LEASE_DURATION_MS);

  const [claimed] = await AgentRun.update(
    {
      status: 'running',
      started_at: startedAt,
      heartbeat_at: startedAt,
      lease_expires_at: leaseExpiresAt,
      claim_token: claimToken,
      current_stage: 'gathering_context',
      error_message: null,
    },
    { where: { id: runId, status: 'queued' } },
  );
  if (!claimed) return;

  const run = await AgentRun.findByPk(runId, {
    include: [
      { model: AgentTask, as: 'tasks', separate: true, order: [['sequence', 'ASC']] },
      { model: Group, as: 'group', attributes: ['id', 'institution_id', 'name', 'mentor_id'] },
      { model: User, as: 'creator', attributes: ['id', 'role', 'institution_id'] },
    ],
  });
  if (!run) return;

  await recordRunEvent(runId, 'gathering_context', 'stage_started', 'Gathering verified project records from PostgreSQL.', 'head_agent');

  // Refresh authoritative project context if missing or empty
  let contextPayload = run.context_snapshot_json && Object.keys(run.context_snapshot_json).length
    ? { ...run.context_snapshot_json, ...(run.context_json || {}) }
    : (run.context_json || {});

  if (!contextPayload.verified_db && run.creator) {
    try {
      const snapshot = await buildProjectContextSnapshot(run.creator, run.group_id, run.context_json || {});
      contextPayload = snapshot;
      await run.update({ context_version: snapshot.context_version, context_snapshot_json: snapshot });
    } catch (ctxErr) {
      logger.warn(`Context retrieval fallback for run ${runId}: ${ctxErr.message}`);
    }
  }

  // Mark only Head Agent working during planning phase (not all 9 agents simultaneously)
  await AgentTask.update(
    { status: 'working', started_at: new Date(), attempt: sequelize.literal('attempt + 1') },
    { where: { run_id: runId, agent_key: 'head_agent', status: 'queued' } },
  );
  await run.update({ current_stage: 'executing_specialists' });
  await recordRunEvent(runId, 'executing_specialists', 'stage_started', 'Head Agent planned specialist execution.', 'head_agent');

  const heartbeatTimer = setInterval(() => {
    const now = new Date();
    AgentRun.update(
      { heartbeat_at: now, lease_expires_at: new Date(now.getTime() + LEASE_DURATION_MS) },
      { where: { id: runId, status: 'running', claim_token: claimToken } },
    ).catch(() => {});
  }, 15000);
  if (typeof heartbeatTimer.unref === 'function') heartbeatTimer.unref();

  try {
    const response = await axios.post(`${AI_SERVICE_URL}/api/ai/agent-team/execute`, {
      run_id: run.id,
      project_id: run.group_id,
      workflow: run.workflow,
      objective: run.objective,
      context: contextPayload,
      constraints: run.constraints_json,
      selected_agents: run.selected_agents,
      max_revisions: 1,
    }, {
      timeout: EXECUTION_TIMEOUT_MS,
      headers: { 'X-Internal-Token': AI_INTERNAL_SECRET, 'Content-Type': 'application/json' },
    });

    const payload = response.data;

    // Fencing check: verify this worker still owns the active uncancelled run
    const currentRun = await AgentRun.findOne({
      where: { id: runId, status: 'running', claim_token: claimToken },
      attributes: ['id', 'status', 'claim_token'],
    });
    if (!currentRun) {
      logger.info(`Discarding stale or cancelled AI agent response for run ${runId}`);
      return;
    }

    await recordRunEvent(runId, 'quality_audit', 'stage_completed', 'Specialists and Quality Auditor completed checks.', 'quality_auditor', {
      evidence_coverage: payload.quality?.evidence_coverage,
      passed: payload.quality?.passed,
      model_mode: payload.model_mode,
    });

    const taskResults = Array.isArray(payload.tasks) ? payload.tasks : [];
    await sequelize.transaction(async transaction => {
      const locked = await AgentRun.findOne({
        where: { id: runId, status: 'running', claim_token: claimToken },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!locked) return;

      await Promise.all(run.tasks.map(async task => {
        const result = taskResults.find(item => item.agent === task.agent_key);
        if (!result) {
          return task.update({
            status: 'skipped',
            error_message: 'Not selected by Head Agent for this workflow.',
            completed_at: new Date(),
          }, { transaction });
        }
        return task.update({
          status: result.status || 'completed',
          confidence: result.confidence,
          result_json: result,
          token_usage_json: result.usage || {},
          latency_ms: result.latency_ms,
          error_message: result.error || null,
          started_at: task.started_at || startedAt,
          completed_at: new Date(),
          attempt: task.agent_key === 'head_agent' ? task.attempt : task.attempt + 1,
        }, { transaction });
      }));

      const finalStatus = payload.status === 'failed' ? 'failed' : 'awaiting_approval';
      await locked.update({
        status: finalStatus,
        current_stage: finalStatus === 'failed' ? 'failed' : 'awaiting_approval',
        confidence: payload.confidence,
        execution_plan_json: { steps: payload.plan || [] },
        final_report_json: payload.final_report || {},
        quality_report_json: payload.quality || {},
        token_usage_json: payload.usage || {},
        estimated_cost: payload.estimated_cost || 0,
        model_mode: payload.model_mode || 'deterministic_checks',
        requires_human_approval: true,
        lease_expires_at: null,
        completed_at: new Date(),
        error_message: payload.error || null,
      }, { transaction });
    });

    await persistStructuredOutcomes({ run, payload });
    await recordRunEvent(runId, 'awaiting_approval', 'run_completed', 'Report and action proposals are ready for human review.');
  } catch (error) {
    const message = error.response?.data?.error || error.message || 'AI agent execution failed.';
    logger.error(`AI agent run ${runId} failed: ${message}`);

    const currentRun = await AgentRun.findOne({
      where: { id: runId, status: 'running', claim_token: claimToken },
      attributes: ['id', 'status', 'claim_token'],
    });
    if (!currentRun) return;

    if (isRetryableAgentError(error) && run.tasks.some(task => task.attempt + 1 < task.max_attempts)) {
      await AgentTask.update(
        { status: 'queued', error_message: `Automatic retry scheduled: ${message}`, started_at: null },
        { where: { run_id: runId, status: { [Op.in]: ['working', 'queued'] } } },
      );
      await AgentRun.update(
        { status: 'queued', current_stage: 'queued', claim_token: null, lease_expires_at: null, error_message: `Temporary AI-service error; retrying once: ${message}`, completed_at: null },
        { where: { id: runId, status: 'running', claim_token: claimToken } },
      );
      await recordRunEvent(runId, 'queued', 'retry_scheduled', `Temporary error; retrying: ${message}`);
      setTimeout(() => dispatchRun(runId), 2000);
      return;
    }

    await AgentTask.update(
      { status: 'failed', error_message: message, completed_at: new Date() },
      { where: { run_id: runId, status: { [Op.in]: ['working', 'queued'] } } },
    );
    await AgentRun.update(
      { status: 'failed', current_stage: 'failed', lease_expires_at: null, error_message: message, completed_at: new Date() },
      { where: { id: runId, status: 'running', claim_token: claimToken } },
    );
    await recordRunEvent(runId, 'failed', 'run_failed', message);
  } finally {
    clearInterval(heartbeatTimer);
  }
}

function dispatchRun(runId) {
  if (process.env.AGENT_WORKER_MODE === 'external') return;
  setImmediate(() => executeRun(runId).catch(error => logger.error(`Agent dispatcher failed: ${error.message}`)));
}

async function resumePendingRuns() {
  const now = new Date();
  const staleBefore = new Date(Date.now() - EXECUTION_TIMEOUT_MS * 2);
  await AgentRun.update(
    { status: 'queued', current_stage: 'queued', claim_token: null, lease_expires_at: null, error_message: 'Recovered after an interrupted worker process.' },
    {
      where: {
        status: 'running',
        [Op.or]: [
          { lease_expires_at: { [Op.lt]: now } },
          { lease_expires_at: null, started_at: { [Op.lt]: staleBefore } },
        ],
      },
    },
  );
  const queued = await AgentRun.findAll({ where: { status: 'queued' }, attributes: ['id'], limit: 25, order: [['created_at', 'ASC']] });
  queued.forEach(run => dispatchRun(run.id));
}

async function createGovernedRun({ user, groupId, workflow, objective, context = {}, constraints = [], selectedAgents, idempotencyKey = null }) {
  await assertGroupAccess(user, groupId);

  if (idempotencyKey) {
    const existing = await AgentRun.findOne({ where: { group_id: groupId, idempotency_key: idempotencyKey } });
    if (existing) {
      return { run: await getAccessibleRun(user, existing.id), deduplicated: true };
    }
  }

  const activeCount = await AgentRun.count({
    where: { group_id: groupId, status: { [Op.in]: ['queued', 'running'] } },
  });
  if (activeCount >= MAX_ACTIVE_RUNS_PER_PROJECT) {
    const err = new Error('Too many active AI runs for this project. Wait for the current run to finish or cancel it.');
    err.statusCode = 429;
    throw err;
  }

  const localCheck = process.env.CAPSTONEX_SANDBOX === '1' && !(await getAIServiceReadiness({refresh:false})).available;
  if (!localCheck) await assertAIServiceReady();

  const resolvedWorkflow = workflow ? getWorkflowDefinition(workflow) : classifyIntentToWorkflow(objective);
  const effectiveObjective = objective && objective.trim().length >= 10
    ? objective.trim()
    : resolvedWorkflow.defaultObjective;

  const agents = normalizeAgentSelection(selectedAgents, resolvedWorkflow.key);
  if (!agents.some(agent => agent.key === 'head_agent') || !agents.some(agent => agent.key === 'quality_auditor')) {
    const err = new Error('Head Agent and Quality Auditor are required for every run.');
    err.statusCode = 400;
    throw err;
  }

  const snapshot = await buildProjectContextSnapshot(user, groupId, context);

  // Execute authorized read tools for the selected workflow
  const toolFindings = {};
  for (const toolName of (resolvedWorkflow.tools || []).slice(0, 4)) {
    try {
      toolFindings[toolName] = await invokeAuthorizedTool({
        user,
        groupId,
        institutionId: snapshot.verified_db.institution?.id || user.institution_id,
        toolName,
        snapshot,
      });
    } catch (toolErr) {
      logger.warn(`Pre-run tool ${toolName} skipped: ${toolErr.message}`);
    }
  }

  if (localCheck) {
    const evidence = snapshot.evidence_manifest;
    const summary = snapshot.verified_db;
    const report = {
      executive_summary: `Deterministic project check for ${summary.group.name}. The project is ${summary.group.status}, with ${summary.logbooks_summary.total_submitted} recorded submissions.`,
      strengths: evidence.filter(e => e.record_type === 'topic' || e.record_type === 'logbook').slice(0,3).map(e => e.title),
      risks: snapshot.missing_information, missing_evidence: snapshot.missing_information, citations: evidence.slice(0,8),
      decision: 'awaiting_review', recommended_actions: [],
    };
    const check = await AgentRun.create({group_id:groupId,created_by:user.id,workflow:resolvedWorkflow.key,objective:effectiveObjective,
      status:'awaiting_approval',current_stage:'human_review',model_mode:'deterministic_checks',selected_agents:[],
      idempotency_key:idempotencyKey,context_version:snapshot.context_version,context_snapshot_json:snapshot,final_report_json:report,
      completed_at:new Date()});
    await recordRunEvent(check.id,'human_review','checks_completed','Completed database evidence checks. Available for human review.');
    return { run:await getAccessibleRun(user,check.id),deduplicated:false };
  }
  const run = await AgentRun.create({
    group_id: groupId,
    created_by: user.id,
    workflow: resolvedWorkflow.key,
    workflow_version: '3.0',
    objective: effectiveObjective,
    context_json: context,
    context_version: snapshot.context_version,
    context_snapshot_json: { ...snapshot, tool_outputs: toolFindings },
    constraints_json: constraints,
    selected_agents: agents.map(agent => agent.key),
    status: 'queued',
    current_stage: 'queued',
    idempotency_key: idempotencyKey || null,
  });

  await AgentTask.bulkCreate(agents.map(agent => ({
    run_id: run.id,
    agent_key: agent.key,
    agent_name: agent.name,
    objective: agent.objective,
    sequence: agent.sequence,
    status: 'queued',
    max_attempts: 2,
  })));

  await recordRunEvent(run.id, 'queued', 'run_created', `Queued '${resolvedWorkflow.label}' with ${agents.length} governed agents.`);
  dispatchRun(run.id);

  return { run: await getAccessibleRun(user, run.id), deduplicated: false };
}

/**
 * Natural-language conversational project assistant.
 * Routes intent, loads live DB context & conversation history, calls FastAPI assistant/team,
 * persists conversation turns & optional proposed actions.
 */
async function executeAssistantChat({ user, groupId, conversationId = null, message }) {
  const group = await assertGroupAccess(user, groupId);
  const snapshot = await buildProjectContextSnapshot(user, groupId, { additional_notes: message });
  const alerts = await syncProactiveAlerts(groupId, group.institution_id, snapshot.verified_db);
  const workflowDef = classifyIntentToWorkflow(message);

  let conversation = conversationId
    ? await AIConversation.findOne({ where: { id: conversationId, group_id: groupId, user_id: user.id } })
    : null;

  if (!conversation) {
    conversation = await AIConversation.create({
      group_id: groupId,
      user_id: user.id,
      institution_id: group.institution_id,
      title: String(message).trim().slice(0, 120),
      last_workflow: workflowDef.key,
    });
  } else {
    await conversation.update({ last_workflow: workflowDef.key });
  }

  await AIConversationMessage.create({
    conversation_id: conversation.id,
    role: 'user',
    content: String(message).trim(),
    structured_json: { workflow_routed: workflowDef.key },
  });

  const history = await AIConversationMessage.findAll({
    where: { conversation_id: conversation.id },
    order: [['created_at', 'DESC']],
    limit: 8,
  });

  let assistantPayload = null;
  const readiness = await getAIServiceReadiness({ refresh: false });
  if (readiness.available) {
    try {
      const { data } = await axios.post(`${AI_SERVICE_URL}/api/ai/agent-team/chat`, {
        project_id: groupId,
        user_role: user.role,
        message: String(message).trim(),
        workflow: workflowDef.key,
        context: {
          ...snapshot,
          proactive_alerts: alerts.map(a => ({ title: a.title, severity: a.severity, detail: a.detail })),
        },
        history: history.reverse().map(m => ({ role: m.role, content: m.content })),
      }, {
        timeout: Math.min(EXECUTION_TIMEOUT_MS, 45000),
        headers: { 'X-Internal-Token': AI_INTERNAL_SECRET, 'Content-Type': 'application/json' },
      });
      assistantPayload = data;
    } catch (err) {
      logger.warn(`Assistant AI service call failed, building deterministic grounded reply: ${err.message}`);
    }
  }

  if (!assistantPayload) {
    // Grounded deterministic summary directly from verified PostgreSQL records
    const db = snapshot.verified_db;
    const overdue = db.deadlines.overdue_weeks.map(w => `Week ${w.week_number}`);
    const approvedTopic = db.topics.find(t => t.status === 'approved');
    const summaryParts = [
      `Project **${db.group.name}** is currently \`${db.group.status}\` with ${db.group.member_count} accepted member(s) and mentor ${db.group.mentor?.name || 'unassigned'}.`,
      approvedTopic ? `Approved topic: "${approvedTopic.title}".` : `Topics submitted: ${db.topics.length} (no approved topic yet).`,
      `Weekly logbooks recorded: ${db.logbooks_summary.total_submitted} (feedback entries: ${db.logbooks_summary.feedback_count}).`,
      overdue.length ? `Attention needed: missing logbook(s) for overdue ${overdue.join(', ')}.` : 'No overdue logbook deadlines detected.',
      readiness.available ? 'AI model inference was unavailable; this briefing uses deterministic database checks.' : 'AI inference service is offline; this briefing uses deterministic database checks.',
    ];

    assistantPayload = {
      reply: summaryParts.join(' '),
      workflow_used: workflowDef.key,
      model_mode: 'deterministic_checks',
      citations: snapshot.evidence_manifest.slice(0, 5),
      missing_information: snapshot.missing_information,
      proposed_actions: alerts.slice(0, 3).map(a => ({
        title: a.title,
        reason: a.detail,
        priority: a.severity === 'critical' ? 'high' : 'medium',
        action_type: 'recommendation',
        responsible_role: user.role,
        requires_approval: false,
      })),
    };
  }

  const savedMsg = await AIConversationMessage.create({
    conversation_id: conversation.id,
    role: 'assistant',
    content: assistantPayload.reply,
    structured_json: assistantPayload,
  });

  return {
    conversation_id: conversation.id,
    message: savedMsg,
    response: assistantPayload,
    context_version: snapshot.context_version,
  };
}

async function getAIDiagnostics(user) {
  const scope = institutionScope(user);
  const groupWhere = scope.institution_id ? { institution_id: scope.institution_id } : {};
  const runs = await AgentRun.findAll({
    include: [{ model: Group, as: 'group', where: groupWhere, attributes: [] }],
    attributes: ['status', 'model_mode', 'token_usage_json', 'estimated_cost', 'created_at', 'started_at', 'completed_at'],
    order: [['created_at', 'DESC']],
    limit: 200,
    raw: true,
  });

  const byStatus = {};
  const byModelMode = {};
  let totalTokens = 0;
  let totalCost = 0;
  let latencySum = 0;
  let latencyCount = 0;

  for (const r of runs) {
    byStatus[r.status] = (byStatus[r.status] || 0) + 1;
    byModelMode[r.model_mode || 'unknown'] = (byModelMode[r.model_mode || 'unknown'] || 0) + 1;
    totalTokens += Number(r.token_usage_json?.total_tokens || 0);
    totalCost += Number(r.estimated_cost || 0);
    if (r.started_at && r.completed_at) {
      latencySum += Math.max(0, new Date(r.completed_at).getTime() - new Date(r.started_at).getTime());
      latencyCount += 1;
    }
  }

  const toolCallsCount = await AIToolExecution.count().catch(() => 0);
  const providerStatus = await getAIProviderStatus();

  return {
    provider: providerStatus,
    totals: {
      runs_sampled: runs.length,
      total_tokens: totalTokens,
      estimated_cost: Number(totalCost.toFixed(6)),
      avg_latency_ms: latencyCount ? Math.round(latencySum / latencyCount) : null,
      tool_executions: toolCallsCount,
    },
    by_status: byStatus,
    by_model_mode: byModelMode,
  };
}

module.exports = {
  assertGroupAccess,
  getAccessibleRun,
  executeRun,
  dispatchRun,
  resumePendingRuns,
  getAIServiceReadiness,
  getAIProviderStatus,
  assertAIServiceReady,
  isRetryableAgentError,
  createGovernedRun,
  executeAssistantChat,
  getAIDiagnostics,
  recordRunEvent,
};
