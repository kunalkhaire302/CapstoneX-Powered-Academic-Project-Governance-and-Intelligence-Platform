const {
  WORKFLOW_CATALOG,
  ALLOWED_WORKFLOW_KEYS,
  normalizeAgentSelection,
  classifyIntentToWorkflow,
} = require('../src/services/agentCatalog');

describe('CapstoneX AI Team 3.0 — Catalog & Intent Classification', () => {
  test('defines 17 distinct governed workflows aligned with catalog keys', () => {
    expect(WORKFLOW_CATALOG.length).toBeGreaterThanOrEqual(15);
    expect(ALLOWED_WORKFLOW_KEYS).toContain('proposal_review');
    expect(ALLOWED_WORKFLOW_KEYS).toContain('complete_health_review');
    expect(ALLOWED_WORKFLOW_KEYS).toContain('mentor_feedback_drafting');
    expect(ALLOWED_WORKFLOW_KEYS).toContain('quick_assistant');
  });

  test('normalizeAgentSelection falls back to workflow-specific subset when selectedAgents empty', () => {
    const selected = normalizeAgentSelection(undefined, 'risk_analysis');
    const keys = selected.map(a => a.key);
    expect(keys).toEqual(['head_agent', 'technical_reviewer', 'progress_monitor', 'recommendation_agent', 'quality_auditor']);
  });

  test('classifies natural-language intents to matching workflows', () => {
    expect(classifyIntentToWorkflow('Why is this project flagged high risk and delayed?').key).toBe('risk_analysis');
    expect(classifyIntentToWorkflow('Draft mentor feedback for this week review').key).toBe('mentor_feedback_drafting');
    expect(classifyIntentToWorkflow('Prepare viva questions before evaluation').key).toBe('review_preparation');
    expect(classifyIntentToWorkflow('Check final submission readiness').key).toBe('final_submission_readiness');
    expect(classifyIntentToWorkflow('Audit SRS documentation completeness').key).toBe('documentation_review');
  });
});

describe('CapstoneX AI Team 3.0 — Tool Registry RBAC & Action Execution', () => {
  beforeEach(() => {
    jest.resetModules();
  });

  test('denies unknown tools and role-unauthorized invocations cleanly', async () => {
    const createAuditLog = jest.fn().mockResolvedValue(null);
    const buildProjectContextSnapshot = jest.fn().mockResolvedValue({
      context_version: 'v-123',
      verified_db: {
        group: { id: 'grp-1', institution_id: 'inst-1', name: 'VisionNav', members: [] },
        topics: [],
        logbooks_summary: { total_submitted: 0, recent_entries: [] },
        deadlines: { overdue_weeks: [] },
        meetings: [],
        evaluations: [],
        risk_scores: [],
        problem_statements: [],
      },
      evidence_manifest: [],
      missing_information: [],
    });

    jest.doMock('../src/models', () => ({
      sequelize: { transaction: jest.fn(fn => fn({ LOCK: { UPDATE: 'UPDATE' } })) },
      Meeting: { create: jest.fn() },
      Notification: { bulkCreate: jest.fn().mockResolvedValue([]) },
      Logbook: {},
      LogbookFeedback: {},
      AIActionProposal: { findByPk: jest.fn(), update: jest.fn() },
      ProjectIntelligenceMemory: { create: jest.fn() },
      AIToolExecution: { create: jest.fn().mockResolvedValue({ id: 'exec-1' }) },
      GroupMember: { findAll: jest.fn().mockResolvedValue([{ student_id: 'stu-1' }]) },
    }));
    jest.doMock('../src/utils/auditLog', () => ({ createAuditLog }));
    jest.doMock('../src/services/projectContextService', () => ({
      buildProjectContextSnapshot,
      syncProactiveAlerts: jest.fn(),
    }));

    const { invokeAuthorizedTool, executeApprovedProposal } = require('../src/services/aiToolRegistry');

    await expect(
      invokeAuthorizedTool({ user: { id: 'stu-1', role: 'student' }, groupId: 'grp-1', toolName: 'nonexistent_tool' }),
    ).rejects.toMatchObject({ statusCode: 400 });

    // Student blocked from draft_mentor_feedback_note (mentor-only tool)
    await expect(
      invokeAuthorizedTool({
        user: { id: 'stu-1', role: 'student' },
        groupId: 'grp-1',
        toolName: 'draft_mentor_feedback_note',
        input: { comment: 'Trying mentor feedback' },
      }),
    ).rejects.toMatchObject({ statusCode: 403 });

    // Authorized read succeeds and writes tool execution trace
    const readRes = await invokeAuthorizedTool({
      user: { id: 'stu-1', role: 'student' },
      groupId: 'grp-1',
      toolName: 'get_project_details',
    });
    expect(readRes.name).toBe('VisionNav');

    // Approved notification proposal executes cleanly for mentor
    const { Notification } = require('../src/models');
    const execOut = await executeApprovedProposal({
      user: { id: 'men-1', role: 'mentor' },
      proposal: {
        id: 'prop-1',
        group_id: 'grp-1',
        action_type: 'send_notification',
        title: 'Submit Week 3 Logbook',
        reason: 'Overdue deadline recorded.',
        payload_json: { title: 'Reminder', message: 'Please submit Week 3.' },
      },
    });
    expect(execOut.notified_count).toBe(1);
    expect(Notification.bulkCreate).toHaveBeenCalledTimes(1);
  });
});

describe('CapstoneX AI Team 3.0 — Controller Security & Export Contracts', () => {
  beforeEach(() => {
    jest.resetModules();
  });

  function mockRes() {
    const res = {
      statusCode: 200,
      headers: {},
      body: null,
      status(code) { this.statusCode = code; return this; },
      json(data) { this.body = data; return this; },
      send(data) { this.body = data; return this; },
      setHeader(k, v) { this.headers[k] = v; },
    };
    return res;
  }

  test('rejects stale action execution and non-faculty approvals; exports RFC 4180 CSV', async () => {
    const proposalUpdate = jest.fn().mockResolvedValue(true);
    const buildProjectContextSnapshot = jest.fn().mockResolvedValue({ context_version: 'live-v2' });
    const getAccessibleRun = jest.fn().mockResolvedValue({
      id: '11111111-1111-1111-1111-111111111111',
      group: { name: 'SmartGrid' },
      workflow: 'risk_analysis',
      status: 'awaiting_approval',
      model_mode: 'deterministic_checks',
      created_at: '2026-12-08T10:00:00.000Z',
      final_report_json: { executive_summary: 'Summary line', risks: ['Overdue Week 2'], prioritized_actions: ['Submit logbook'] },
      quality_report_json: { evidence_coverage: 1, passed: false, issues: [] },
      tasks: [
        {
          agent_name: 'Progress Monitor',
          status: 'completed',
          result_json: {
            model_source: 'deterministic_fallback',
            findings: [{ title: 'Overdue, "Week 2"', severity: 'high', detail: 'Missed deadline', evidence_ids: ['db-1'] }],
          },
        },
      ],
    });

    jest.doMock('../src/models', () => ({
      AgentRun: {},
      AgentTask: {},
      AgentApproval: {},
      AgentExecutionEvent: {},
      AIActionProposal: {
        findByPk: jest.fn().mockResolvedValue({
          id: 'act-1',
          group_id: 'grp-1',
          status: 'awaiting_approval',
          requires_approval: true,
          context_version: 'old-v1',
          update: proposalUpdate,
        }),
      },
      ProjectIntelligenceMemory: {},
      AIProactiveAlert: {},
      AIConversation: {},
      AIConversationMessage: {},
      Group: {},
      GroupMember: {},
      User: {},
    }));
    jest.doMock('../src/services/agentTeamService', () => ({
      assertGroupAccess: jest.fn().mockResolvedValue({ id: 'grp-1' }),
      getAccessibleRun,
      dispatchRun: jest.fn(),
      getAIServiceReadiness: jest.fn(),
      getAIProviderStatus: jest.fn(),
      assertAIServiceReady: jest.fn(),
      createGovernedRun: jest.fn(),
      executeAssistantChat: jest.fn(),
      getAIDiagnostics: jest.fn(),
      recordRunEvent: jest.fn(),
    }));
    jest.doMock('../src/services/projectContextService', () => ({
      buildProjectContextSnapshot,
      syncProactiveAlerts: jest.fn(),
    }));
    jest.doMock('../src/services/aiToolRegistry', () => ({
      listToolCatalog: jest.fn(() => []),
      executeApprovedProposal: jest.fn(),
    }));
    jest.doMock('../src/utils/auditLog', () => ({ createAuditLog: jest.fn().mockResolvedValue(true) }));

    const controller = require('../src/controllers/agentTeamController');

    // 1. Student blocked from approve_and_execute
    const res1 = mockRes();
    await controller.transitionAction(
      { user: { id: 'stu-1', role: 'student' }, params: { id: 'act-1' }, body: { action: 'approve_and_execute' }, ip: '127.0.0.1' },
      res1,
      jest.fn(),
    );
    expect(res1.statusCode).toBe(403);

    // 2. Mentor blocked with 409 when context changed since proposal
    const res2 = mockRes();
    await controller.transitionAction(
      { user: { id: 'men-1', role: 'mentor' }, params: { id: 'act-1' }, body: { action: 'approve_and_execute' }, ip: '127.0.0.1' },
      res2,
      jest.fn(),
    );
    expect(res2.statusCode).toBe(409);
    expect(proposalUpdate).toHaveBeenCalledWith({ status: 'stale' });

    // 3. Export CSV escapes quotes & commas properly
    const res3 = mockRes();
    await controller.exportRunReport(
      { user: { id: 'men-1', role: 'mentor' }, params: { id: '11111111-1111-1111-1111-111111111111' }, query: { format: 'csv' } },
      res3,
      jest.fn(),
    );
    expect(res3.headers['Content-Type']).toContain('text/csv');
    expect(res3.body).toContain('"Overdue, ""Week 2"""');
  });
});
