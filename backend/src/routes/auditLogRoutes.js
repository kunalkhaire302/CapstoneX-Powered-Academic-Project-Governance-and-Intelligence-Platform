const router = require('express').Router();
const { listAuditLogs, exportAuditLogs } = require('../controllers/auditLogController');
const { verifyToken } = require('../middleware/auth');
const { checkRole } = require('../middleware/rbac');

router.use(verifyToken);
router.get('/', checkRole('admin'), listAuditLogs);
router.get('/export', checkRole('admin'), exportAuditLogs);

module.exports = router;
