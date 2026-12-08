const { sanitizeFormulaCell, buildCsv } = require('../src/utils/csv');
const { sanitizeAuditMetadata, inferCategoryAndOutcome } = require('../src/utils/auditLog');
const { validateFormationConfig, formBalancedTeamsDeterministic } = require('../src/services/teamFormationService');

describe('CapstoneX Enterprise Five — Security, CSV & Team Formation', () => {
  test('protects CSV exports against spreadsheet formula injection and escapes RFC 4180 quotes', () => {
    expect(sanitizeFormulaCell('=CMD("calc")')).toBe("'=CMD(\"calc\")");
    expect(sanitizeFormulaCell('+1+2')).toBe("'+1+2");
    expect(sanitizeFormulaCell('-SUM(A1)')).toBe("'-SUM(A1)");
    expect(sanitizeFormulaCell('@evil')).toBe("'@evil");
    const csv = buildCsv(['Name', 'Note'], [['=HYPERLINK("x")', 'Safe, "quoted"']]);
    expect(csv).toContain(`"'=HYPERLINK(""x"")","Safe, ""quoted"""`);
  });

  test('redacts sensitive secrets from audit metadata and distinguishes decisions from errors', () => {
    const cleaned = sanitizeAuditMetadata({
      password_hash: 'secret',
      nested: { apiKey: 'sk-123', access_token: 'jwt-abc', title: 'VisionNav' },
    });
    expect(cleaned.password_hash).toBe('[REDACTED]');
    expect(cleaned.nested.apiKey).toBe('[REDACTED]');
    expect(cleaned.nested.access_token).toBe('[REDACTED]');
    expect(cleaned.nested.title).toBe('VisionNav');

    expect(inferCategoryAndOutcome('topic.rejected')).toEqual({ category: 'business_decision', outcome: 'decision' });
    expect(inferCategoryAndOutcome('auth.denied')).toEqual({ category: 'security_auth', outcome: 'denied' });
  });

  test('enforces institutional team size policy and deterministically balances skills with zero duplicates', () => {
    const policy = { minimum: 2, default_capacity: 4 };
    const invalid = validateFormationConfig({
      cohortCount: 5,
      config: { min_size: 1, max_size: 6, team_size: 4 },
      policy,
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.length).toBeGreaterThanOrEqual(2);

    const students = [
      { id: 's1', name: 'Aarav', department: 'CS', skills: ['React', 'TypeScript'], interests: ['AI'] },
      { id: 's2', name: 'Diya', department: 'CS', skills: ['Python', 'FastAPI'], interests: ['AI'] },
      { id: 's3', name: 'Kabir', department: 'IT', skills: ['PostgreSQL', 'Docker'], interests: ['Cloud'] },
      { id: 's4', name: 'Meera', department: 'IT', skills: [], interests: [] },
      { id: 's5', name: 'Rohan', department: 'CS', skills: ['React'], interests: ['Cloud'] },
      { id: 's6', name: 'Tara', department: 'IT', skills: ['SQL'], interests: ['AI'] },
    ];

    const formed = formBalancedTeamsDeterministic(students, {
      min_size: 2,
      max_size: 4,
      team_size: 3,
      department_rule: 'cross_department',
      required_skills: ['React', 'Python'],
      enforce_cohort_match: true,
    });

    expect(formed.unassigned_ids).toHaveLength(0);
    expect(formed.teams).toHaveLength(2);
    const assignedIds = formed.teams.flatMap(t => t.members.map(m => m.id));
    expect(new Set(assignedIds).size).toBe(6);
    formed.teams.forEach(t => {
      expect(t.valid).toBe(true);
      expect(t.members.length).toBeGreaterThanOrEqual(2);
      expect(t.members.length).toBeLessThanOrEqual(4);
    });
    expect(formed.teams.some(t => t.skills_missing_count === 1)).toBe(true);
  });
});

describe('CapstoneX Enterprise Five — Analytics, Risk Center, Audit & Advisor Controllers', () => {
  beforeEach(() => jest.resetModules());

  function makeRes() {
    return {
      statusCode: 200,
      headers: {},
      body: null,
      status(c) { this.statusCode = c; return this; },
      json(d) { this.body = d; return this; },
      send(d) { this.body = d; return this; },
      setHeader(k, v) { this.headers[k] = v; },
    };
  }

  test('analytics controller separates null missing rates and includes metric dictionary', async () => {
    jest.doMock('../src/models', () => ({
      sequelize: { fn: jest.fn(), col: jest.fn() },
      User: { count: jest.fn().mockResolvedValue(12), findAll: jest.fn().mockResolvedValue([]) },
      Group: { findAll: jest.fn().mockResolvedValue([{ id: 'g1', name: 'Alpha', department: 'CS', status: 'project_active', mentor_id: null }]) },
      GroupMember: {},
      Topic: { findAll: jest.fn().mockResolvedValue([{ id: 't1', group_id: 'g1', status: 'submitted' }]) },
      Logbook: { findAll: jest.fn().mockResolvedValue([]) },
      LogbookFeedback: { findAll: jest.fn().mockResolvedValue([]) },
      Evaluation: { findAll: jest.fn().mockResolvedValue([]) },
      RiskScore: { findAll: jest.fn().mockResolvedValue([]) },
      AgentRun: { findAll: jest.fn().mockResolvedValue([]) },
    }));

    const { getSystemAnalytics } = require('../src/controllers/analyticsController');
    const res = makeRes();
    await getSystemAnalytics({ user: { id: 'admin-1', role: 'admin', institution_id: 'inst-1' }, query: {} }, res, jest.fn());

    expect(res.body.overview.activeGroups).toBe(1);
    expect(res.body.overview.onTimeSubmissionRate).toBeNull();
    expect(res.body.overview.pendingReviews).toBe(1);
    expect(res.body.metricDictionary.length).toBeGreaterThanOrEqual(4);
  });

  test('risk center ranks high -> medium -> unassessed -> low cleanly and separates interventions', async () => {
    jest.doMock('../src/models', () => ({
      Group: {
        findAll: jest.fn().mockResolvedValue([
          { id: 'g-low', name: 'Gamma', department: 'CS', status: 'active', mentor: null },
          { id: 'g-un', name: 'Beta', department: 'CS', status: 'active', mentor: null },
          { id: 'g-high', name: 'Alpha', department: 'CS', status: 'active', mentor: { id: 'm1', name: 'Dr. Rao' } },
        ]),
      },
      GroupMember: {},
      Topic: {},
      Logbook: {},
      LogbookFeedback: {},
      Evaluation: {},
      Meeting: {},
      RiskScore: {
        findAll: jest.fn().mockResolvedValue([
          { group_id: 'g-high', label: 'high', score: 0.85, predicted_at: new Date(), contributing_factors_json: [{ factor: '2 overdue weeks' }] },
          { group_id: 'g-low', label: 'low', score: 0.15, predicted_at: new Date(), contributing_factors_json: [] },
        ]),
      },
      RiskIntervention: { findAll: jest.fn().mockResolvedValue([]) },
      User: { findAll: jest.fn().mockResolvedValue([]) },
    }));
    jest.doMock('../src/utils/auditLog', () => ({ createAuditLog: jest.fn() }));

    const { listRiskCenter } = require('../src/services/riskCenterService');
    const out = await listRiskCenter({ id: 'admin-1', role: 'admin', institution_id: 'inst-1' }, {});
    expect(out.data.map(r => r.risk_level)).toEqual(['high', 'unassessed', 'low']);
    expect(out.summary.unassessed).toBe(1);
    expect(out.summary.high).toBe(1);
  });

  test('audit controller strips secrets and validates date filters', async () => {
    const nextFn = jest.fn();
    jest.doMock('../src/models', () => ({
      AuditLog: { findAndCountAll: jest.fn().mockResolvedValue({ rows: [], count: 0 }), count: jest.fn().mockResolvedValue(0), findAll: jest.fn().mockResolvedValue([]) },
      User: {},
    }));
    jest.doMock('../src/utils/auditLog', () => ({ sanitizeAuditMetadata: jest.fn(x => x), createAuditLog: jest.fn() }));

    const { listAuditLogs } = require('../src/controllers/auditLogController');
    await listAuditLogs({ user: { role: 'admin', institution_id: 'inst-1' }, query: { from_date: 'not-a-date' } }, makeRes(), nextFn);
    expect(nextFn.mock.calls[0][0].statusCode).toBe(400);
  });

  test('student recommendations controller uses deterministic advisor report when AI service offline', async () => {
    const stmtMock = { id: 'ps-1', title: 'Offline Clinic App', problem_statement: 'Long queue wait times at campus clinics.', update: jest.fn() };
    const recMock = { id: 'rec-1', version: 1, update: jest.fn() };

    jest.doMock('../src/models', () => ({
      sequelize: { transaction: jest.fn(fn => fn({ LOCK: { UPDATE: 'UPDATE' } })) },
      User: { findOne: jest.fn().mockResolvedValue({ id: 'stu-1', institution_id: 'inst-1', is_active: true }) },
      ProblemStatement: { findOne: jest.fn().mockResolvedValue(null), create: jest.fn().mockResolvedValue(stmtMock) },
      Recommendation: { findOne: jest.fn().mockResolvedValue(null), create: jest.fn().mockResolvedValue(recMock) },
      RecommendationHistory: { create: jest.fn().mockResolvedValue({}) },
      Group: {},
      GroupMember: {},
      Topic: {},
    }));
    jest.doMock('../src/utils/auditLog', () => ({ createAuditLog: jest.fn().mockResolvedValue(true) }));

    const { analyzeProblem } = require('../src/controllers/recommendationController');
    const res = makeRes();
    await analyzeProblem(
      {
        user: { id: 'stu-1', role: 'student', institution_id: 'inst-1', department: 'CS' },
        body: { title: 'Offline Clinic App', problem_statement: 'Long queue wait times at campus clinics for student appointments.', tech_stack: ['React'] },
        ip: '127.0.0.1',
      },
      res,
      jest.fn(),
    );
    expect(res.body.analysis_mode).toBe('deterministic_checks');
    expect(res.body.scores.commercial_potential).toBeNull();
    expect(res.body.problem_statement_id).toBe('ps-1');
  });
});
