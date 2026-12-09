const { Op } = require('sequelize');
const { institutionScope } = require('../utils/authorization');
const { AuditLog, User } = require('../models');
const { parsePagination, paginatedResponse, parseSort } = require('../utils/pagination');
const { sanitizeAuditMetadata, createAuditLog } = require('../utils/auditLog');
const { buildCsv } = require('../utils/csv');

const ACTION_DESCRIPTIONS = Object.freeze({
  'auth.login': 'Signed in to CapstoneX',
  'auth.logout': 'Signed out of session',
  'auth.enroll': 'Completed institutional enrollment invitation',
  'auth.password_reset': 'Completed password recovery reset',
  'user.created': 'Created user account',
  'user.updated': 'Updated user profile or permissions',
  'user.deactivated': 'Deactivated user account',
  'user.bulk_import': 'Imported student cohort CSV',
  'group.created': 'Created project group',
  'group.updated': 'Updated group configuration or mentor',
  'group.locked': 'Locked project group roster',
  'topics.submitted': 'Submitted project topic proposals',
  'topic.approved': 'Approved project proposal',
  'topic.rejected': 'Rejected project proposal',
  'topic.revision_requested': 'Requested proposal revision',
  'logbook.submitted': 'Submitted weekly progress logbook',
  'logbook.feedback': 'Submitted mentor feedback on logbook',
  'evaluation.created': 'Recorded academic evaluation score',
  'evaluation.published': 'Published evaluation result',
  'group.archived': 'Archived finalized project group',
  'team_formation.draft_created': 'Generated balanced team formation draft',
  'team_formation.finalized': 'Finalized balanced teams into project groups',
  'team_formation.exported': 'Exported team allocation CSV',
  'risk_assessment.refreshed': 'Refreshed project risk assessment',
  'risk_intervention.created': 'Created risk intervention plan',
  'risk_intervention.updated': 'Updated risk intervention status',
  'agent_run.created': 'Started AI Team workflow run',
  'agent_run.approved': 'Approved AI Team run output',
  'agent_run.rejected': 'Rejected AI Team run output',
  'audit_log.exported': 'Exported institutional audit log CSV',
});

function describeAction(action = '') {
  if (ACTION_DESCRIPTIONS[action]) return ACTION_DESCRIPTIONS[action];
  return String(action || 'platform.event')
    .replaceAll('.', ' — ')
    .replaceAll('_', ' ')
    .replace(/^\w/, c => c.toUpperCase());
}

function buildScopedWhere(req) {
  const scope = institutionScope(req.user);
  const where = {};
  if (scope.institution_id) {
    where[Op.or] = [
      { institution_id: scope.institution_id },
      { institution_id: null, '$user.institution_id$': scope.institution_id },
    ];
  }

  const { action, user_id, entity_type, outcome, category, from_date, to_date, search } = req.query;
  if (action) where.action = { [Op.iLike]: `%${String(action).trim()}%` };
  if (user_id) where.user_id = user_id;
  if (entity_type) where.entity_type = entity_type;
  if (outcome) where.outcome = outcome;
  if (category) where.category = category;

  if (from_date) {
    const d = new Date(from_date);
    if (Number.isNaN(d.getTime())) {
      throw Object.assign(new Error('Invalid from_date filter.'), { statusCode: 400 });
    }
    where.created_at = { ...where.created_at, [Op.gte]: d };
  }
  if (to_date) {
    const d = new Date(to_date);
    if (Number.isNaN(d.getTime())) {
      throw Object.assign(new Error('Invalid to_date filter.'), { statusCode: 400 });
    }
    where.created_at = { ...where.created_at, [Op.lte]: d };
  }

  if (search && String(search).trim()) {
    const q = `%${String(search).trim()}%`;
    where[Op.and] = where[Op.and] || [];
    where[Op.and].push({
      [Op.or]: [
        { action: { [Op.iLike]: q } },
        { entity_type: { [Op.iLike]: q } },
        { request_id: { [Op.iLike]: q } },
        { '$user.name$': { [Op.iLike]: q } },
        { '$user.email$': { [Op.iLike]: q } },
      ],
    });
  }

  return where;
}

const listAuditLogs = async (req, res, next) => {
  try {
    const { page, limit, offset } = parsePagination({ page: req.query.page, limit: req.query.limit || 20, maxLimit: 100 });
    const where = buildScopedWhere(req);
    const sortCols = parseSort(req.query.sortBy, req.query.order, ['created_at', 'action', 'entity_type', 'outcome']);
    const order = [...sortCols, ['id', 'DESC']];

    const userInclude = [{
      model: User,
      attributes: ['id', 'name', 'email', 'role', 'is_active', 'institution_id'],
      where: req.query.actor_role ? { role: req.query.actor_role } : undefined,
      required: Boolean(req.query.actor_role),
    }];

    const startOfToday = new Date();
    startOfToday.setUTCHours(0, 0, 0, 0);

    const [{ rows, count }, eventsToday, failedOrDenied, decisionsCount, actorRows] = await Promise.all([
      AuditLog.findAndCountAll({
        where,
        include: userInclude,
        order,
        limit,
        offset,
        distinct: true,
        subQuery: false,
      }),
      AuditLog.count({
        where: { ...where, created_at: { [Op.gte]: startOfToday } },
        include: userInclude,
        distinct: true,
      }),
      AuditLog.count({
        where: { ...where, outcome: { [Op.in]: ['failed', 'denied'] } },
        include: userInclude,
        distinct: true,
      }),
      AuditLog.count({
        where: { ...where, outcome: 'decision' },
        include: userInclude,
        distinct: true,
      }),
      AuditLog.findAll({
        where,
        include: userInclude.map(include=>({...include,attributes:[]})),
        attributes: ['user_id'],
        group: ['audit_logs.user_id'],
        raw: true,
      }),
    ]);

    const mapped = rows.map(row => {
      const plain = row.toJSON();
      return {
        ...plain, User: plain.user, created_at: plain.createdAt,
        description: (plain.metadata_json?.source==='demo_fixture'?'Demo fixture · ':'') + describeAction(plain.action),
        metadata_json: sanitizeAuditMetadata(plain.metadata_json || {}),
        outcome: plain.outcome || 'success',
        category: plain.category || 'admin_action',
      };
    });

    res.json({
      ...paginatedResponse(mapped, count, page, limit),
      retrievedAt: new Date().toISOString(),
      summary: {
        totalMatching: count,
        eventsToday,
        failedOrDenied,
        decisionsCount,
        uniqueActors: actorRows.filter(a => a.user_id).length,
      },
    });
  } catch (error) { next(error); }
};

const exportAuditLogs = async (req, res, next) => {
  try {
    const where = buildScopedWhere(req);
    const userInclude = [{
      model: User,
      attributes: ['id', 'name', 'email', 'role', 'institution_id'],
      where: req.query.actor_role ? { role: req.query.actor_role } : undefined,
      required: Boolean(req.query.actor_role),
    }];

    const rows = await AuditLog.findAll({
      where,
      include: userInclude,
      order: [['created_at', 'DESC'], ['id', 'DESC']],
      limit: 2000,
      subQuery: false,
    });

    await createAuditLog({
      userId: req.user.id,
      institutionId: req.user.institution_id,
      action: 'audit_log.exported',
      entityType: 'audit_log',
      ipAddress: req.ip,
      requestId: req.id,
      metadata: { row_count: rows.length, filters: sanitizeAuditMetadata(req.query) },
    });

    const csv = buildCsv(
      ['Timestamp', 'Actor', 'Role', 'Action', 'Description', 'Entity Type', 'Entity ID', 'Outcome', 'Request ID'],
      rows.map(r => [
        r.createdAt ? new Date(r.createdAt).toISOString() : '',
        r.user ? `${r.user.name} (${r.user.email})` : 'System / Removed Actor',
        r.user?.role || 'system',
        r.action,
        describeAction(r.action),
        r.entity_type || '',
        r.entity_id || '',
        r.outcome || 'success',
        r.request_id || '',
      ]),
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="capstonex-audit-log-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.send(csv);
  } catch (error) { next(error); }
};

module.exports = { listAuditLogs, exportAuditLogs, describeAction };
