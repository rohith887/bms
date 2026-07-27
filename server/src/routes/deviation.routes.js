const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const ctrl = require('../controllers/deviation.controller');
const {
  deviationCreateValidation, deviationUpdateValidation, deviationIdParam,
  deviationReportValidation, deviationQAReviewValidation,
  deviationStartInvestigationValidation, deviationRcaValidation,
  deviationCorrectiveActionValidation, deviationCapaCreatedValidation,
  deviationSubmitVerificationValidation, deviationCloseValidation,
  deviationCancelValidation,
  relatedRecordCreateValidation, relatedRecordIdParam,
} = require('../validators/deviation.validator');

router.get('/dashboard/kpis', authenticate, ctrl.getDashboardKpis);

router.get('/', authenticate, ctrl.listDeviations);
router.post('/', authenticate, authorize('Administrator'), deviationCreateValidation, ctrl.createDeviation);

router.get('/:deviationId', authenticate, deviationIdParam, ctrl.getDeviation);
router.put('/:deviationId', authenticate, authorize('Administrator'), deviationUpdateValidation, ctrl.updateDeviation);
router.delete('/:deviationId', authenticate, authorize('Administrator'), deviationIdParam, ctrl.deleteDeviation);

router.post('/:deviationId/report', authenticate, authorize('Administrator'), deviationReportValidation, ctrl.reportDeviation);
router.post('/:deviationId/qa-review', authenticate, authorize('Administrator'), deviationQAReviewValidation, ctrl.qaReviewDeviation);
router.post('/:deviationId/start-investigation', authenticate, authorize('Administrator'), deviationStartInvestigationValidation, ctrl.startInvestigation);
router.post('/:deviationId/complete-rca', authenticate, authorize('Administrator'), deviationRcaValidation, ctrl.completeRca);
router.post('/:deviationId/define-corrective-action', authenticate, authorize('Administrator'), deviationCorrectiveActionValidation, ctrl.defineCorrectiveAction);
router.post('/:deviationId/mark-capa-created', authenticate, authorize('Administrator'), deviationCapaCreatedValidation, ctrl.markCapaCreated);
router.post('/:deviationId/submit-for-verification', authenticate, authorize('Administrator'), deviationSubmitVerificationValidation, ctrl.submitForVerification);
router.post('/:deviationId/close', authenticate, authorize('Administrator'), deviationCloseValidation, ctrl.closeDeviation);
router.post('/:deviationId/cancel', authenticate, authorize('Administrator'), deviationCancelValidation, ctrl.cancelDeviation);

router.get('/:deviationId/timeline', authenticate, deviationIdParam, ctrl.getTimeline);

router.post('/:deviationId/related-records', authenticate, authorize('Administrator'), relatedRecordCreateValidation, ctrl.addRelatedRecord);
router.delete('/related-records/:relatedRecordId', authenticate, authorize('Administrator'), relatedRecordIdParam, ctrl.removeRelatedRecord);

module.exports = router;
