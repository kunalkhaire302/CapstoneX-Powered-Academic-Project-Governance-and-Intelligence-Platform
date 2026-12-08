const router = require('express').Router();
const { createEvaluation, listEvaluations, updateEvaluation } = require('../controllers/evaluationController');
const { verifyToken } = require('../middleware/auth');
const { checkRole } = require('../middleware/rbac');

const Joi = require('joi');
const { validate } = require('../middleware/validator');
const grades = {
  rubric_json: Joi.object(), total_score: Joi.number().min(0),
};

router.use(verifyToken);
router.post('/', checkRole('mentor'), validate(Joi.object({
  ...grades, group_id: Joi.string().uuid().required(), student_id: Joi.string().uuid().allow(null),
  type: Joi.string().valid('mid_term','final','viva','presentation','report').required(),
  rubric_id: Joi.string().uuid(), marks: Joi.when('rubric_id',{ is:Joi.exist(),then:Joi.array().items(Joi.number().integer().min(0)).min(1).required(),otherwise:Joi.forbidden() }),
  max_score: Joi.number().positive().default(100), total_score: Joi.when('rubric_id',{is:Joi.exist(),then:Joi.forbidden(),otherwise:Joi.number().min(0).max(Joi.ref('max_score')).required()}),
})), createEvaluation);
router.get('/', listEvaluations);
router.put('/:id', checkRole('mentor'), validate(Joi.object({ ...grades, ai_feedback: Joi.string().max(5000) }).min(1)), updateEvaluation);

module.exports = router;
