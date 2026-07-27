const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const ctrl = require('../controllers/changeControl.controller');
const {
  ccCreateValidation, ccUpdateValidation, ccIdParam,
  ccSubmitValidation, ccImpactAssessmentValidation, ccRiskAssessmentValidation,
  ccSubmitApprovalValidation, ccStartImplementationValidation,
  ccCompleteImplementationValidation, ccCompleteVerificationValidation,
  ccEffectivenessReviewValidation, ccCancelValidation,
  relatedRecordCreateValidation, relatedRecordIdParam,
} = require('../validators/changeControl.validator');

router.get('/dashboard/kpis', authenticate, ctrl.getDashboardKpis);

router.get('/', authenticate, ctrl.listChangeRequests);
router.post('/', authenticate, authorize('Administrator'), ccCreateValidation, ctrl.createChangeRequest);

router.get('/:changeId', authenticate, ccIdParam, ctrl.getChangeRequest);
router.put('/:changeId', authenticate, authorize('Administrator'), ccUpdateValidation, ctrl.updateChangeRequest);
router.delete('/:changeId', authenticate, authorize('Administrator'), ccIdParam, ctrl.deleteChangeRequest);

router.post('/:changeId/submit', authenticate, authorize('Administrator'), ccSubmitValidation, ctrl.submitChangeRequest);
router.post('/:changeId/impact-assessment', authenticate, authorize('Administrator'), ccImpactAssessmentValidation, ctrl.performImpactAssessment);
router.post('/:changeId/risk-assessment', authenticate, authorize('Administrator'), ccRiskAssessmentValidation, ctrl.performRiskAssessment);
router.post('/:changeId/submit-for-approval', authenticate, authorize('Administrator'), ccSubmitApprovalValidation, ctrl.submitForApproval);
router.post('/:changeId/start-implementation', authenticate, authorize('Administrator'), ccStartImplementationValidation, ctrl.startImplementation);
router.post('/:changeId/complete-implementation', authenticate, authorize('Administrator'), ccCompleteImplementationValidation, ctrl.completeImplementation);
router.post('/:changeId/complete-verification', authenticate, authorize('Administrator'), ccCompleteVerificationValidation, ctrl.completeVerification);
router.post('/:changeId/effectiveness-review', authenticate, authorize('Administrator'), ccEffectivenessReviewValidation, ctrl.completeEffectivenessReview);
router.post('/:changeId/cancel', authenticate, authorize('Administrator'), ccCancelValidation, ctrl.cancelChangeRequest);

router.get('/:changeId/timeline', authenticate, ccIdParam, ctrl.getTimeline);

router.post('/:changeId/related-records', authenticate, authorize('Administrator'), relatedRecordCreateValidation, ctrl.addRelatedRecord);
router.delete('/related-records/:relatedRecordId', authenticate, authorize('Administrator'), relatedRecordIdParam, ctrl.removeRelatedRecord);

module.exports = router;
