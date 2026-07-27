const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const ctrl = require('../controllers/calibration.controller');
const {
  templateCreateValidation, templateUpdateValidation, templateDeactivateValidation, templateIdParam,
  calibrationCreateValidation, calibrationIdParam,
  calSubmitValidation, calStartValidation, calSubmitApprovalValidation,
  calCompleteValidation, calRejectValidation, calEffectiveValidation,
  calCancelValidation, calReopenValidation, calRecalValidation,
  criterionResultUpdateValidation, bulkCriteriaValidation,
  attachmentCreateValidation,
} = require('../validators/calibration.validator');

router.get('/templates', authenticate, ctrl.listTemplates);
router.post('/templates', authenticate, authorize('Administrator'), templateCreateValidation, ctrl.createTemplate);
router.get('/templates/:templateId', authenticate, templateIdParam, ctrl.getTemplate);
router.put('/templates/:templateId', authenticate, authorize('Administrator'), templateUpdateValidation, ctrl.updateTemplate);
router.delete('/templates/:templateId', authenticate, authorize('Administrator'), templateDeactivateValidation, ctrl.deactivateTemplate);

router.get('/', authenticate, ctrl.listCalibrations);
router.post('/', authenticate, authorize('Administrator'), calibrationCreateValidation, ctrl.createCalibration);

router.get('/dashboard/kpis', authenticate, ctrl.getDashboardKpis);
router.get('/dashboard/expiring', authenticate, ctrl.getCalibrationsDueForExpiry);
router.get('/dashboard/due', authenticate, ctrl.getCalibrationsDue);
router.post('/dashboard/auto-expire', authenticate, authorize('Administrator'), ctrl.autoExpireCalibrations);

router.get('/equipment/:equipType/:equipId/history', authenticate, ctrl.getEquipmentCalHistory);

router.get('/:calibrationId', authenticate, calibrationIdParam, ctrl.getCalibration);
router.post('/:calibrationId/submit', authenticate, authorize('Administrator'), calSubmitValidation, ctrl.submitCalibration);
router.post('/:calibrationId/start', authenticate, authorize('Administrator'), calStartValidation, ctrl.startCalibration);
router.post('/:calibrationId/submit-for-approval', authenticate, authorize('Administrator'), calSubmitApprovalValidation, ctrl.submitForApproval);
router.post('/:calibrationId/complete', authenticate, authorize('Administrator'), calCompleteValidation, ctrl.completeCalibration);
router.post('/:calibrationId/reject', authenticate, authorize('Administrator'), calRejectValidation, ctrl.rejectCalibration);
router.post('/:calibrationId/make-effective', authenticate, authorize('Administrator'), calEffectiveValidation, ctrl.makeEffective);
router.post('/:calibrationId/cancel', authenticate, authorize('Administrator'), calCancelValidation, ctrl.cancelCalibration);
router.post('/:calibrationId/reopen', authenticate, authorize('Administrator'), calReopenValidation, ctrl.reopenCalibration);
router.post('/:calibrationId/schedule-recal', authenticate, authorize('Administrator'), calRecalValidation, ctrl.scheduleRecal);
router.post('/:calibrationId/schedule-next', authenticate, authorize('Administrator'), ctrl.scheduleNextCalibration);

router.put('/criteria-results/:resultId', authenticate, authorize('Administrator'), criterionResultUpdateValidation, ctrl.updateCriterionResult);
router.post('/:calibrationId/criteria-results/bulk', authenticate, authorize('Administrator'), bulkCriteriaValidation, ctrl.bulkUpdateCriteriaResults);

router.post('/attachments', authenticate, authorize('Administrator'), attachmentCreateValidation, ctrl.createAttachment);
router.get('/attachments/:entityType/:entityId', authenticate, authorize('Administrator'), ctrl.listAttachments);
router.delete('/attachments/:attachmentId', authenticate, authorize('Administrator'), ctrl.deleteAttachment);

module.exports = router;
