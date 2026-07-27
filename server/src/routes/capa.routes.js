const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const ctrl = require('../controllers/capa.controller');
const {
  capaCreateValidation, capaUpdateValidation, capaIdParam,
  capaAssignValidation, capaRootCauseValidation,
  capaActionPlanValidation, capaSubmitApprovalValidation,
  capaStartImplementationValidation, capaCompleteImplementationValidation,
  capaVerificationValidation, capaEffectivenessReviewValidation,
  capaCloseValidation, capaCancelValidation,
  taskCreateValidation, taskUpdateValidation, taskIdParam,
  relatedRecordCreateValidation, relatedRecordIdParam,
} = require('../validators/capa.validator');

router.get('/dashboard/kpis', authenticate, ctrl.getDashboardKpis);

router.get('/', authenticate, ctrl.listCapas);
router.post('/', authenticate, authorize('Administrator'), capaCreateValidation, ctrl.createCapa);

router.get('/:capaId', authenticate, capaIdParam, ctrl.getCapa);
router.put('/:capaId', authenticate, authorize('Administrator'), capaUpdateValidation, ctrl.updateCapa);
router.delete('/:capaId', authenticate, authorize('Administrator'), capaIdParam, ctrl.deleteCapa);

router.post('/:capaId/assign', authenticate, authorize('Administrator'), capaAssignValidation, ctrl.assignCapa);
router.post('/:capaId/confirm-root-cause', authenticate, authorize('Administrator'), capaRootCauseValidation, ctrl.confirmRootCause);
router.post('/:capaId/define-action-plan', authenticate, authorize('Administrator'), capaActionPlanValidation, ctrl.defineActionPlan);
router.post('/:capaId/submit-for-approval', authenticate, authorize('Administrator'), capaSubmitApprovalValidation, ctrl.submitForApproval);
router.post('/:capaId/start-implementation', authenticate, authorize('Administrator'), capaStartImplementationValidation, ctrl.startImplementation);
router.post('/:capaId/complete-implementation', authenticate, authorize('Administrator'), capaCompleteImplementationValidation, ctrl.completeImplementation);
router.post('/:capaId/complete-verification', authenticate, authorize('Administrator'), capaVerificationValidation, ctrl.completeVerification);
router.post('/:capaId/effectiveness-review', authenticate, authorize('Administrator'), capaEffectivenessReviewValidation, ctrl.effectivenessReview);
router.post('/:capaId/close', authenticate, authorize('Administrator'), capaCloseValidation, ctrl.closeCapa);
router.post('/:capaId/cancel', authenticate, authorize('Administrator'), capaCancelValidation, ctrl.cancelCapa);

router.get('/:capaId/timeline', authenticate, capaIdParam, ctrl.getTimeline);

router.get('/:capaId/tasks', authenticate, capaIdParam, ctrl.getTasks);
router.post('/:capaId/tasks', authenticate, authorize('Administrator'), taskCreateValidation, ctrl.createTask);
router.put('/tasks/:taskId', authenticate, authorize('Administrator'), taskUpdateValidation, ctrl.updateTask);
router.delete('/tasks/:taskId', authenticate, authorize('Administrator'), taskIdParam, ctrl.deleteTask);

router.post('/:capaId/related-records', authenticate, authorize('Administrator'), relatedRecordCreateValidation, ctrl.addRelatedRecord);
router.delete('/related-records/:relatedRecordId', authenticate, authorize('Administrator'), relatedRecordIdParam, ctrl.removeRelatedRecord);

module.exports = router;
