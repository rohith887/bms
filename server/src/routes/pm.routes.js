const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const ctrl = require('../controllers/pm.controller');
const {
  templateCreateValidation, templateUpdateValidation, templateDeactivateValidation, templateIdParam,
  criterionValidation, criterionUpdateValidation, criterionIdParam,
  pmCreateValidation, pmIdParam,
  pmSubmitValidation, pmStartValidation, pmSubmitApprovalValidation,
  pmCompleteValidation, pmRejectValidation,
  pmCancelValidation, pmReopenValidation,
  criterionResultUpdateValidation, bulkCriteriaValidation,
  attachmentCreateValidation,
  partCreateValidation, partIdParam,
  consumableCreateValidation, consumableIdParam,
} = require('../validators/pm.validator');

router.get('/templates', authenticate, ctrl.listTemplates);
router.post('/templates', authenticate, authorize('Administrator'), templateCreateValidation, ctrl.createTemplate);
router.get('/templates/:templateId', authenticate, templateIdParam, ctrl.getTemplate);
router.put('/templates/:templateId', authenticate, authorize('Administrator'), templateUpdateValidation, ctrl.updateTemplate);
router.delete('/templates/:templateId', authenticate, authorize('Administrator'), templateDeactivateValidation, ctrl.deactivateTemplate);

router.get('/', authenticate, ctrl.listPms);
router.post('/', authenticate, authorize('Administrator'), pmCreateValidation, ctrl.createPm);

router.get('/dashboard/kpis', authenticate, ctrl.getDashboardKpis);
router.get('/dashboard/due', authenticate, ctrl.getPmsDue);

router.get('/equipment/:equipType/:equipId/history', authenticate, ctrl.getEquipmentPmHistory);

router.get('/:pmId', authenticate, pmIdParam, ctrl.getPm);
router.post('/:pmId/submit', authenticate, authorize('Administrator'), pmSubmitValidation, ctrl.submitPm);
router.post('/:pmId/start', authenticate, authorize('Administrator'), pmStartValidation, ctrl.startPm);
router.post('/:pmId/submit-for-approval', authenticate, authorize('Administrator'), pmSubmitApprovalValidation, ctrl.submitForApproval);
router.post('/:pmId/complete', authenticate, authorize('Administrator'), pmCompleteValidation, ctrl.completePm);
router.post('/:pmId/reject', authenticate, authorize('Administrator'), pmRejectValidation, ctrl.rejectPm);
router.post('/:pmId/cancel', authenticate, authorize('Administrator'), pmCancelValidation, ctrl.cancelPm);
router.post('/:pmId/reopen', authenticate, authorize('Administrator'), pmReopenValidation, ctrl.reopenPm);
router.post('/:pmId/schedule-next', authenticate, authorize('Administrator'), ctrl.scheduleNextPm);

router.put('/criteria-results/:resultId', authenticate, authorize('Administrator'), criterionResultUpdateValidation, ctrl.updateCriterionResult);
router.post('/:pmId/criteria-results/bulk', authenticate, authorize('Administrator'), bulkCriteriaValidation, ctrl.bulkUpdateCriteriaResults);

router.get('/:pmId/parts', authenticate, pmIdParam, ctrl.getPmPartsAndConsumables);
router.post('/:pmId/parts', authenticate, authorize('Administrator'), partCreateValidation, ctrl.addPart);
router.delete('/parts/:partId', authenticate, authorize('Administrator'), partIdParam, ctrl.removePart);

router.get('/:pmId/consumables', authenticate, pmIdParam, ctrl.getPmPartsAndConsumables);
router.post('/:pmId/consumables', authenticate, authorize('Administrator'), consumableCreateValidation, ctrl.addConsumable);
router.delete('/consumables/:consumableId', authenticate, authorize('Administrator'), consumableIdParam, ctrl.removeConsumable);

router.post('/attachments', authenticate, authorize('Administrator'), attachmentCreateValidation, ctrl.createAttachment);
router.get('/attachments/:entityType/:entityId', authenticate, authorize('Administrator'), ctrl.listAttachments);
router.delete('/attachments/:attachmentId', authenticate, authorize('Administrator'), ctrl.deleteAttachment);

module.exports = router;
