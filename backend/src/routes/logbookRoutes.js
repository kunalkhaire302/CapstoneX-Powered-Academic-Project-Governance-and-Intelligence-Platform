const router = require('express').Router();
const { createLogbook, submitLogbook, listLogbooks, updateLogbook, addFeedback } = require('../controllers/logbookController');
const { verifyToken } = require('../middleware/auth');
const { checkRole } = require('../middleware/rbac');
const Joi = require('joi');
const { validate } = require('../middleware/validator');
const schemas = require('../utils/schemas');

const { secureUpload } = require('../middleware/uploadValidation');

router.use(verifyToken);
router.post('/', checkRole('student'), secureUpload('file'), validate(schemas.createLogbook), createLogbook);
router.get('/', listLogbooks);
router.put('/:id', checkRole('student'), updateLogbook);
router.put('/:id/submit', checkRole('student'), submitLogbook);
router.post('/:id/feedback', checkRole('mentor'), validate(Joi.object({comment:Joi.string().trim().min(1).max(5000).required(),status:Joi.string().valid('approved','rejected','revision_requested').required()})), addFeedback);

module.exports = router;
