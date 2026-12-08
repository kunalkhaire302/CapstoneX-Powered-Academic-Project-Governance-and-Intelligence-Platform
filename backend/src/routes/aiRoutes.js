const router = require('express').Router();
const { 
  getRecommendations, 
  getRiskScore, 
  analyzeFeedback, 
  formTeams, 
  listRiskScores,
  checkPlagiarism,
  analyzeProblemStatement,
  generateDepartmentReport,
  generateAccreditationReport,
  checkDetailedHealth
} = require('../controllers/aiController');
const teamFormation = require('../controllers/teamFormationController');
const riskCenter = require('../controllers/riskController');
const { verifyToken } = require('../middleware/auth');
const { checkRole } = require('../middleware/rbac');

router.use(verifyToken);

// Project Risk Center & Intervention endpoints
router.get('/risk/center', checkRole('mentor', 'admin'), riskCenter.listCenter);
router.get('/risk/groups/:groupId', checkRole('mentor', 'admin'), riskCenter.getGroupDetail);
router.post('/risk/groups/:groupId/assess', checkRole('mentor', 'admin'), riskCenter.refreshAssessment);
router.post('/risk/interventions', checkRole('mentor', 'admin'), riskCenter.createIntervention);
router.patch('/risk/interventions/:id', checkRole('mentor', 'admin'), riskCenter.updateIntervention);

// Team Formation Enterprise Workspace endpoints (admin only)
router.get('/teams/overview', checkRole('admin'), teamFormation.overview);
router.get('/teams/roster', checkRole('admin'), teamFormation.roster);
router.get('/teams/drafts', checkRole('admin'), teamFormation.listDrafts);
router.post('/teams/drafts', checkRole('admin'), teamFormation.createDraft);
router.get('/teams/drafts/:id', checkRole('admin'), teamFormation.getDraft);
router.put('/teams/drafts/:id', checkRole('admin'), teamFormation.updateDraft);
router.post('/teams/drafts/:id/finalize', checkRole('admin'), teamFormation.finalizeDraft);
router.get('/teams/drafts/:id/export', checkRole('admin'), teamFormation.exportDraft);

// Core student/mentor endpoints
router.get('/health/detailed', checkDetailedHealth);
router.post('/recommend', checkRole('student'), getRecommendations);
router.post('/problem/analyze', checkRole('student', 'mentor'), analyzeProblemStatement);
router.post('/plagiarism/check', checkRole('mentor', 'admin'), checkPlagiarism);

// Mentor/Coordinator/Admin endpoints
router.post('/risk-score', checkRole('mentor', 'admin'), getRiskScore);
router.get('/risk-scores', checkRole('mentor', 'admin'), listRiskScores);
router.post('/feedback/analyze', checkRole('mentor'), analyzeFeedback);
router.post('/teams/form', checkRole('admin'), formTeams);

// Reports endpoints
router.post('/reports/department/pdf', checkRole('admin'), generateDepartmentReport);
router.post('/reports/accreditation', checkRole('admin'), generateAccreditationReport);

module.exports = router;
