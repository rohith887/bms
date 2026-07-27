const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const riskController = require('../controllers/risk.controller');
const {
  validateCreateRisk, validateUpdateRisk, validateRiskId,
  validateSubmitAssessment, validatePlanMitigation, validateImplementMitigation,
  validateReviewResidualRisk, validateAcceptRisk, validateStartMonitoring,
  validatePerformReview, validateCloseRisk, validateCancelRisk, validateReopenRisk,
  validateRiskTaskCreate, validateRiskTaskUpdate, validateRiskTaskComplete, validateRiskTaskSkip,
  validateRiskRelatedRecordCreate, validateRiskRelatedRecordRemove,
  validateListRisks,
} = require('../validators/risk.validator');

// Dashboard & Reports (no riskId required)
router.get('/dashboard/kpis', authenticate, authorize('risk:read'), riskController.getDashboardKpis);
router.get('/dashboard/heatmap', authenticate, authorize('risk:read'), riskController.getHeatMap);
router.get('/dashboard/trends', authenticate, authorize('risk:read'), riskController.getTrendReport);
router.get('/dashboard/upcoming-reviews', authenticate, authorize('risk:read'), riskController.getUpcomingReviews);

// CRUD
router.post('/', authenticate, authorize('risk:create'), validateCreateRisk, riskController.createRisk);
router.get('/', authenticate, authorize('risk:read'), validateListRisks, riskController.listRisks);
router.get('/:riskId', authenticate, authorize('risk:read'), validateRiskId, riskController.getRisk);
router.put('/:riskId', authenticate, authorize('risk:update'), validateUpdateRisk, riskController.updateRisk);

// Lifecycle Transitions
router.post('/:riskId/submit-assessment', authenticate, authorize('risk:update'), validateSubmitAssessment, riskController.submitAssessment);
router.post('/:riskId/plan-mitigation', authenticate, authorize('risk:update'), validatePlanMitigation, riskController.planMitigation);
router.post('/:riskId/implement-mitigation', authenticate, authorize('risk:update'), validateImplementMitigation, riskController.implementMitigation);
router.post('/:riskId/review-residual', authenticate, authorize('risk:update'), validateReviewResidualRisk, riskController.reviewResidualRisk);
router.post('/:riskId/accept', authenticate, authorize('risk:approve'), validateAcceptRisk, riskController.acceptRisk);
router.post('/:riskId/reject', authenticate, authorize('risk:approve'), validateRiskId, riskController.rejectRisk);
router.post('/:riskId/start-monitoring', authenticate, authorize('risk:update'), validateStartMonitoring, riskController.startMonitoring);
router.post('/:riskId/perform-review', authenticate, authorize('risk:update'), validatePerformReview, riskController.performReview);
router.post('/:riskId/close', authenticate, authorize('risk:approve'), validateCloseRisk, riskController.closeRisk);
router.post('/:riskId/cancel', authenticate, authorize('risk:update'), validateCancelRisk, riskController.cancelRisk);
router.post('/:riskId/reopen', authenticate, authorize('risk:update'), validateReopenRisk, riskController.reopenRisk);

// Review History
router.get('/:riskId/review-history', authenticate, authorize('risk:read'), validateRiskId, riskController.getReviewHistory);

// Mitigation Tasks
router.post('/:riskId/tasks', authenticate, authorize('risk:update'), validateRiskTaskCreate, riskController.createTask);
router.put('/tasks/:taskId', authenticate, authorize('risk:update'), validateRiskTaskUpdate, riskController.updateTask);
router.post('/tasks/:taskId/complete', authenticate, authorize('risk:update'), validateRiskTaskComplete, riskController.completeTask);
router.post('/tasks/:taskId/skip', authenticate, authorize('risk:update'), validateRiskTaskSkip, riskController.skipTask);

// Related Records
router.post('/:riskId/related-records', authenticate, authorize('risk:update'), validateRiskRelatedRecordCreate, riskController.addRelatedRecord);
router.delete('/related-records/:relatedRecordId', authenticate, authorize('risk:update'), validateRiskRelatedRecordRemove, riskController.removeRelatedRecord);

module.exports = router;
