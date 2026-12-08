/**
 * Recommendation & Project Advisor Routes
 */
const router = require('express').Router();
const {
  getAdvisorContext,
  discoverProjectIdeas,
  analyzeProblem,
  getProblemSimilar,
  getRecommendation,
  improveProblem,
  rescoreProblem,
  getStudentRecommendations,
  saveDraft,
  deleteDraft,
  convertToProposal,
} = require('../controllers/recommendationController');
const { verifyToken } = require('../middleware/auth');
const { checkRole } = require('../middleware/rbac');

router.use(verifyToken);

router.get('/student/advisor-context', checkRole('student'), getAdvisorContext);
router.post('/student/advisor/discover', checkRole('student'), discoverProjectIdeas);
router.get('/student/recommendations', checkRole('student'), getStudentRecommendations);

router.post('/recommend', checkRole('student'), analyzeProblem);
router.post('/problem/analyze', checkRole('student'), analyzeProblem);
router.post('/problem/rescore', checkRole('student'), rescoreProblem);
router.post('/problem/improve', checkRole('student'), improveProblem);
router.post('/problem/draft', checkRole('student'), saveDraft);
router.delete('/problem/draft/:id', checkRole('student'), deleteDraft);
router.post('/problem/:id/convert-proposal', checkRole('student'), convertToProposal);

router.get('/problem/similar/:id', checkRole('student', 'mentor'), getProblemSimilar);
router.get('/recommendation/:id', checkRole('student', 'mentor'), getRecommendation);

module.exports = router;
