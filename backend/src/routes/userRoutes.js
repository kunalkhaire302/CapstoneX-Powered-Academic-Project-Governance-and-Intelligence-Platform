const router = require('express').Router();
const { listUsers, getUser, updateUser, deleteUser, bulkImport, updateProfile, adminCreateUser } = require('../controllers/userController');
const { getStudentDashboard } = require('../controllers/dashboardController');
const { verifyToken } = require('../middleware/auth');
const { checkRole } = require('../middleware/rbac');

const { secureUpload } = require('../middleware/uploadValidation');

router.use(verifyToken);
router.get('/dashboard/student', checkRole('student'), getStudentDashboard);
const Joi = require('joi');
const {validate}=require('../middleware/validator');
router.put('/profile',validate(Joi.object({
  name:Joi.string().trim().min(1).max(255), bio:Joi.string().max(2000).allow(''),
  avatar_url:Joi.string().uri({scheme:['http','https']}).max(500).allow(null,''),
  skills:Joi.array().items(Joi.string().max(100)).max(100), interests:Joi.array().items(Joi.string().max(100)).max(100),
}).min(1)),updateProfile);
router.get('/', checkRole('admin', 'mentor'), listUsers);
router.get('/:id', getUser);
router.post('/admin-create', checkRole('admin'), adminCreateUser);
router.put('/:id', checkRole('admin'), updateUser);
router.delete('/:id', checkRole('admin'), deleteUser);
router.post('/bulk-import', checkRole('admin'), secureUpload('file'), bulkImport);

module.exports = router;
