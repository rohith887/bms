const { body, param } = require('express-validator');

const reasonForChangeValidation = body('reasonForChange')
  .trim()
  .notEmpty().withMessage('Reason for change is required')
  .isLength({ max: 500 }).withMessage('Reason for change must not exceed 500 characters');

const templateCreateValidation = [
  body('templateName').trim().notEmpty().withMessage('Template name is required').isLength({ max: 200 }),
  body('moduleType').trim().notEmpty().isIn(['QUALIFICATION', 'CALIBRATION', 'PM']).withMessage('Valid module type is required'),
  body('equipmentType').trim().notEmpty().withMessage('Equipment type is required').isLength({ max: 50 }),
  body('activityType').trim().notEmpty().isIn(['IQ', 'OQ', 'PQ', 'CAL', 'PM']).withMessage('Valid activity type is required'),
  body('description').optional().trim(),
  body('protocolContent').optional().isObject().withMessage('Protocol content must be a JSON object'),
  body('effectivePeriodDays').optional().isInt({ min: 1 }).withMessage('Effective period must be a positive integer'),
  body('requiresSignature').optional().isBoolean().toBoolean(),
  body('requiresDualApproval').optional().isBoolean().toBoolean(),
];

const templateUpdateValidation = [
  param('templateId').isInt({ min: 1 }).withMessage('Valid template ID is required'),
  ...templateCreateValidation,
  reasonForChangeValidation,
];

const templateDeactivateValidation = [
  param('templateId').isInt({ min: 1 }).withMessage('Valid template ID is required'),
  reasonForChangeValidation,
];

const templateIdParam = [
  param('templateId').isInt({ min: 1 }).withMessage('Valid template ID is required'),
];

const criterionValidation = [
  param('templateId').isInt({ min: 1 }).withMessage('Valid template ID is required'),
  body('sectionName').trim().notEmpty().withMessage('Section name is required').isLength({ max: 100 }),
  body('criterionOrder').isInt({ min: 0 }).withMessage('Valid criterion order is required'),
  body('description').trim().notEmpty().withMessage('Description is required'),
  body('expectedResult').optional().trim().isLength({ max: 500 }),
  body('criterionType').trim().notEmpty().isIn(['PASS_FAIL', 'NUMERIC', 'TEXT', 'BOOLEAN']).withMessage('Valid criterion type is required'),
  body('lowerLimit').optional().isFloat(),
  body('upperLimit').optional().isFloat(),
  body('unitOfMeasure').optional().trim().isLength({ max: 50 }),
  body('referenceDocument').optional().trim().isLength({ max: 500 }),
  body('isRequired').optional().isBoolean().toBoolean(),
];

const criterionUpdateValidation = [
  param('criterionId').isInt({ min: 1 }).withMessage('Valid criterion ID is required'),
  ...criterionValidation.slice(1),
];

const criterionIdParam = [
  param('criterionId').isInt({ min: 1 }).withMessage('Valid criterion ID is required'),
];

const pmCreateValidation = [
  body('templateId').isInt({ min: 1 }).withMessage('Valid template ID is required'),
  body('equipmentType').trim().notEmpty().withMessage('Equipment type is required').isLength({ max: 50 }),
  body('equipmentId').isInt({ min: 1 }).withMessage('Valid equipment ID is required'),
  body('equipmentCriticality').optional().isIn(['LOW', 'MEDIUM', 'HIGH', 'GMP_CRITICAL']).withMessage('Valid criticality is required'),
  body('title').trim().notEmpty().withMessage('Title is required').isLength({ max: 300 }),
  body('description').optional().trim(),
  body('assignedTo').optional().isInt({ min: 1 }).withMessage('Valid user ID is required'),
  body('technicianNotes').optional().trim(),
  body('downtimeMinutes').optional().isInt({ min: 0 }).withMessage('Downtime must be a non-negative integer'),
  body('maintenanceType').optional().isIn(['PREVENTIVE', 'CORRECTIVE', 'PREDICTIVE']).withMessage('Valid maintenance type is required'),
];

const pmIdParam = [
  param('pmId').isInt({ min: 1 }).withMessage('Valid PM ID is required'),
];

const pmSubmitValidation = [
  param('pmId').isInt({ min: 1 }),
  body('scheduledDate').optional().isISO8601().withMessage('Valid date is required'),
  reasonForChangeValidation,
];

const pmStartValidation = [
  param('pmId').isInt({ min: 1 }),
  reasonForChangeValidation,
];

const pmSubmitApprovalValidation = [
  param('pmId').isInt({ min: 1 }),
  body('signaturePassword').notEmpty().withMessage('Signature password is required for submission'),
  reasonForChangeValidation,
];

const pmCompleteValidation = [
  param('pmId').isInt({ min: 1 }),
  body('approvalRequestId').isInt({ min: 1 }).withMessage('Valid approval request ID is required'),
];

const pmRejectValidation = [
  param('pmId').isInt({ min: 1 }),
  body('reason').trim().notEmpty().withMessage('Rejection reason is required').isLength({ max: 500 }),
];

const pmCancelValidation = [
  param('pmId').isInt({ min: 1 }),
  reasonForChangeValidation,
];

const pmReopenValidation = [
  param('pmId').isInt({ min: 1 }),
  reasonForChangeValidation,
];

const criterionResultUpdateValidation = [
  param('resultId').isInt({ min: 1 }).withMessage('Valid result ID is required'),
  body('resultValue').optional().trim().isLength({ max: 500 }),
  body('resultBoolean').optional().isBoolean().toBoolean(),
  body('resultPassFail').optional().isIn(['PASS', 'FAIL', 'NOT_APPLICABLE']).withMessage('Valid pass/fail value is required'),
  body('comments').optional().trim(),
  body('verifiedBy').optional().isInt({ min: 1 }),
];

const bulkCriteriaValidation = [
  param('pmId').isInt({ min: 1 }),
  body('results').isArray({ min: 1 }).withMessage('Results array is required'),
  body('results.*.resultId').isInt({ min: 1 }),
  body('results.*.resultValue').optional().trim().isLength({ max: 500 }),
  body('results.*.resultBoolean').optional().isBoolean().toBoolean(),
  body('results.*.resultPassFail').optional().isIn(['PASS', 'FAIL', 'NOT_APPLICABLE']),
  body('results.*.comments').optional().trim(),
];

const attachmentCreateValidation = [
  body('moduleType').trim().notEmpty().isIn(['QUALIFICATION', 'CALIBRATION', 'PM', 'CAPA', 'DEVIATION', 'CHANGE_CONTROL', 'RISK_MANAGEMENT']),
  body('entityType').trim().notEmpty().withMessage('Entity type is required'),
  body('entityId').isInt({ min: 1 }).withMessage('Valid entity ID is required'),
  body('fileName').trim().notEmpty().withMessage('File name is required').isLength({ max: 255 }),
  body('filePath').trim().notEmpty().withMessage('File path is required').isLength({ max: 500 }),
  body('mimeType').optional().trim().isLength({ max: 100 }),
  body('fileSize').optional().isInt({ min: 0 }),
  body('sha256').optional().trim().isLength({ max: 64 }),
];

const partCreateValidation = [
  param('pmId').isInt({ min: 1 }).withMessage('Valid PM ID is required'),
  body('partName').trim().notEmpty().withMessage('Part name is required').isLength({ max: 200 }),
  body('partNumber').optional().trim().isLength({ max: 100 }),
  body('serialNumber').optional().trim().isLength({ max: 100 }),
  body('lotNumber').optional().trim().isLength({ max: 100 }),
  body('quantity').optional().isFloat({ min: 0 }),
  body('unit').optional().trim().isLength({ max: 50 }),
  body('supplier').optional().trim().isLength({ max: 200 }),
  body('replaced').optional().isBoolean().toBoolean(),
];

const partIdParam = [
  param('partId').isInt({ min: 1 }).withMessage('Valid part ID is required'),
];

const consumableCreateValidation = [
  param('pmId').isInt({ min: 1 }).withMessage('Valid PM ID is required'),
  body('materialName').trim().notEmpty().withMessage('Material name is required').isLength({ max: 200 }),
  body('quantity').isFloat({ min: 0 }).withMessage('Valid quantity is required'),
  body('unit').optional().trim().isLength({ max: 50 }),
  body('lotNumber').optional().trim().isLength({ max: 100 }),
];

const consumableIdParam = [
  param('consumableId').isInt({ min: 1 }).withMessage('Valid consumable ID is required'),
];

module.exports = {
  templateCreateValidation,
  templateUpdateValidation,
  templateDeactivateValidation,
  templateIdParam,
  criterionValidation,
  criterionUpdateValidation,
  criterionIdParam,
  pmCreateValidation,
  pmIdParam,
  pmSubmitValidation,
  pmStartValidation,
  pmSubmitApprovalValidation,
  pmCompleteValidation,
  pmRejectValidation,
  pmCancelValidation,
  pmReopenValidation,
  criterionResultUpdateValidation,
  bulkCriteriaValidation,
  attachmentCreateValidation,
  partCreateValidation,
  partIdParam,
  consumableCreateValidation,
  consumableIdParam,
};
