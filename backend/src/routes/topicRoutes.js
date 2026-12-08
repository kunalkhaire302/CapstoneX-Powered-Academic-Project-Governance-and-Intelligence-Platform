const router = require('express').Router();
const { submitTopic, listTopics, approveTopic, rejectTopic, reviseTopic } = require('../controllers/topicController');
const { verifyToken } = require('../middleware/auth');
const { checkRole } = require('../middleware/rbac');
const { validate } = require('../middleware/validator');
const Joi = require('joi');
const schemas = require('../utils/schemas');

router.use(verifyToken);
router.post('/', checkRole('student'), validate(schemas.submitTopic), submitTopic);
router.get('/review-inbox', checkRole('mentor','admin'), require('../services/proposalReview').inbox);
router.get('/', listTopics);
router.put('/:id/revise',checkRole('student'),validate(Joi.object({
  title:Joi.string().trim().min(5).max(300).required(),abstract:Joi.string().trim().min(20).max(10000).required(),
})),reviseTopic);
router.put('/:id/approve', checkRole('mentor', 'admin'), approveTopic);
router.put('/:id/reject', checkRole('mentor', 'admin'), validate(Joi.object({ reason: Joi.string().trim().min(1).max(4000).required(), request_revision: Joi.boolean() })), rejectTopic);

module.exports = router;
