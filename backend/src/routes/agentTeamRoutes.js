const router = require('express').Router();
const Joi = require('joi');
const { verifyToken } = require('../middleware/auth');
const { validate } = require('../middleware/validator');
const { checkRole } = require('../middleware/rbac');
const { ALLOWED_WORKFLOW_KEYS } = require('../services/agentCatalog');
const {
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
} = require('../controllers/agentTeamController');

const agentKeys = [
  'head_agent', 'project_analyst', 'technical_reviewer', 'research_agent',
  'documentation_agent', 'progress_monitor', 'quality_auditor',
  'recommendation_agent', 'communication_agent',
];

const createSchema = Joi.object({
  group_id: Joi.string().uuid().required(),
  workflow: Joi.string().valid(...ALLOWED_WORKFLOW_KEYS).default('proposal_review'),
  objective: Joi.string().trim().min(10).max(4000).allow('').default(''),
  context: Joi.object().max(60).default({}),
  constraints: Joi.array().items(Joi.string().trim().max(500)).max(20).default([]),
  selected_agents: Joi.array().items(Joi.string().valid(...agentKeys)).unique().min(2).max(agentKeys.length),
  idempotency_key: Joi.string().trim().max(120).allow(null, ''),
});

const reviewSchema = Joi.object({
  decision: Joi.string().valid('approved', 'rejected', 'revision_requested').required(),
  comment: Joi.string().allow('').max(2000).default(''),
});

const chatSchema = Joi.object({
  group_id: Joi.string().uuid().required(),
  conversation_id: Joi.string().uuid().allow(null),
  message: Joi.string().trim().min(2).max(4000).required(),
});

const actionTransitionSchema = Joi.object({
  action: Joi.string().valid('accept', 'edit', 'assign', 'request_approval', 'approve_and_execute', 'dismiss', 'complete', 'reject').required(),
  title: Joi.string().trim().max(290),
  description: Joi.string().trim().max(4000),
  assigned_to: Joi.string().uuid().allow(null),
  reason: Joi.string().trim().max(1000).allow(''),
  note: Joi.string().trim().max(2000).allow(''),
});

router.use(verifyToken);
router.get('/catalog', getCatalog);
router.get('/status', getStatus);
router.get('/diagnostics', checkRole('admin'), getDiagnostics);

router.get('/projects/:groupId/context', getProjectContext);
router.post('/alerts/:id/acknowledge', acknowledgeAlert);

router.post('/assistant/chat', validate(chatSchema), assistantChat);
router.get('/conversations', listConversations);
router.get('/conversations/:id', getConversation);

router.get('/actions', listActions);
router.post('/actions/:id/transition', validate(actionTransitionSchema), transitionAction);

router.get('/memory', listMemory);
router.put('/memory/:id', updateMemory);
router.delete('/memory/:id', deleteMemory);

router.get('/runs', listRuns);
router.post('/runs', validate(createSchema), createRun);
router.get('/runs/:id', getRun);
router.get('/runs/:id/stream', streamRun);
router.get('/runs/:id/export', exportRunReport);
router.post('/runs/:id/cancel', cancelRun);
router.post('/runs/:id/retry', retryRun);
router.post('/runs/:id/review', checkRole('mentor', 'admin'), validate(reviewSchema), reviewRun);

module.exports = router;
