const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const ctrl = require('../controllers/qualification.controller');
const {
  templateCreateValidation, templateUpdateValidation, templateDeactivateValidation, templateIdParam,
  criterionValidation, criterionUpdateValidation, criterionIdParam,
  qualificationCreateValidation, qualificationIdParam,
  qualSubmitValidation, qualStartValidation, qualSubmitApprovalValidation,
  qualEffectiveValidation, qualCancelValidation, qualReopenValidation, qualRequalValidation,
  criterionResultUpdateValidation, bulkCriteriaValidation,
  attachmentCreateValidation, attachmentListValidation, attachmentDeleteValidation,
} = require('../validators/qualification.validator');

// --- Templates ---
router.get('/templates', authenticate, ctrl.listTemplates);
router.post('/templates', authenticate, authorize('Administrator'), templateCreateValidation, ctrl.createTemplate);
router.get('/templates/:templateId', authenticate, templateIdParam, ctrl.getTemplate);
router.put('/templates/:templateId', authenticate, authorize('Administrator'), templateUpdateValidation, ctrl.updateTemplate);
router.delete('/templates/:templateId', authenticate, authorize('Administrator'), templateDeactivateValidation, ctrl.deactivateTemplate);

// --- Template Criteria ---
router.post('/templates/:templateId/criteria', authenticate, authorize('Administrator'), criterionValidation, ctrl.addCriterion);
router.put('/criteria/:criterionId', authenticate, authorize('Administrator'), criterionUpdateValidation, ctrl.updateCriterion);
router.delete('/criteria/:criterionId', authenticate, authorize('Administrator'), criterionIdParam, ctrl.removeCriterion);

// --- Qualifications ---
router.get('/', authenticate, ctrl.listQualifications);
router.post('/', authenticate, authorize('Administrator'), qualificationCreateValidation, ctrl.createQualification);

router.get('/dashboard/kpis', authenticate, ctrl.getDashboardKpis);
router.get('/dashboard/expiring', authenticate, ctrl.getQualificationsDueForExpiry);
router.post('/dashboard/auto-expire', authenticate, authorize('Administrator'), ctrl.autoExpireQualifications);

router.get('/equipment/:equipType/:equipId/history', authenticate, ctrl.getEquipmentQualHistory);

router.get('/:qualificationId', authenticate, qualificationIdParam, ctrl.getQualification);
router.post('/:qualificationId/submit', authenticate, authorize('Administrator'), qualSubmitValidation, ctrl.submitQualification);
router.post('/:qualificationId/start', authenticate, authorize('Administrator'), qualStartValidation, ctrl.startQualification);
router.post('/:qualificationId/submit-for-approval', authenticate, authorize('Administrator'), qualSubmitApprovalValidation, ctrl.submitForApproval);
router.post('/:qualificationId/make-effective', authenticate, authorize('Administrator'), qualEffectiveValidation, ctrl.makeEffective);
router.post('/:qualificationId/cancel', authenticate, authorize('Administrator'), qualCancelValidation, ctrl.cancelQualification);
router.post('/:qualificationId/reopen', authenticate, authorize('Administrator'), qualReopenValidation, ctrl.reopenQualification);
router.post('/:qualificationId/schedule-requal', authenticate, authorize('Administrator'), qualRequalValidation, ctrl.scheduleRequal);

// --- Criteria Results ---
router.put('/criteria-results/:resultId', authenticate, authorize('Administrator'), criterionResultUpdateValidation, ctrl.updateCriterionResult);
router.post('/:qualificationId/criteria-results/bulk', authenticate, authorize('Administrator'), bulkCriteriaValidation, ctrl.bulkUpdateCriteriaResults);

// --- Attachments (reusable across modules) ---
router.post('/attachments', authenticate, authorize('Administrator'), attachmentCreateValidation, ctrl.createAttachment);
router.get('/attachments/:entityType/:entityId', authenticate, authorize('Administrator'), attachmentListValidation, ctrl.listAttachments);
router.delete('/attachments/:attachmentId', authenticate, authorize('Administrator'), attachmentDeleteValidation, ctrl.deleteAttachment);
router.post(
  '/:qualificationId/complete',
  authenticate,
  authorize('Administrator'),
  ctrl.completeQualification
);

router.post(
  '/:qualificationId/reject',
  authenticate,
  authorize('Administrator'),
  ctrl.rejectQualification
);
module.exports = router;
