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

const calibrationCreateValidation = [
  body('templateId').isInt({ min: 1 }).withMessage('Valid template ID is required'),
  body('equipmentType').trim().notEmpty().withMessage('Equipment type is required').isLength({ max: 50 }),
  body('equipmentId').isInt({ min: 1 }).withMessage('Valid equipment ID is required'),
  body('equipmentCriticality').optional().isIn(['LOW', 'MEDIUM', 'HIGH', 'GMP_CRITICAL']).withMessage('Valid criticality is required'),
  body('title').trim().notEmpty().withMessage('Title is required').isLength({ max: 300 }),
  body('description').optional().trim(),
  body('assignedTo').optional().isInt({ min: 1 }).withMessage('Valid user ID is required'),
  body('referenceStandardInfo').optional().isObject().withMessage('Reference standard info must be a JSON object'),
  body('calibrationIntervalDays').optional().isInt({ min: 1 }).withMessage('Calibration interval must be a positive integer'),
];

const calibrationIdParam = [
  param('calibrationId').isInt({ min: 1 }).withMessage('Valid calibration ID is required'),
];

const calSubmitValidation = [
  param('calibrationId').isInt({ min: 1 }),
  body('scheduledDate').optional().isISO8601().withMessage('Valid date is required'),
  reasonForChangeValidation,
];

const calStartValidation = [
  param('calibrationId').isInt({ min: 1 }),
  reasonForChangeValidation,
];

const calSubmitApprovalValidation = [
  param('calibrationId').isInt({ min: 1 }),
  body('signaturePassword').notEmpty().withMessage('Signature password is required for submission'),
  reasonForChangeValidation,
];

const calCompleteValidation = [
  param('calibrationId').isInt({ min: 1 }),
  body('approvalRequestId').isInt({ min: 1 }).withMessage('Valid approval request ID is required'),
];

const calRejectValidation = [
  param('calibrationId').isInt({ min: 1 }),
  body('reason').trim().notEmpty().withMessage('Rejection reason is required').isLength({ max: 500 }),
];

const calEffectiveValidation = [
  param('calibrationId').isInt({ min: 1 }),
  reasonForChangeValidation,
];

const calCancelValidation = [
  param('calibrationId').isInt({ min: 1 }),
  reasonForChangeValidation,
];

const calReopenValidation = [
  param('calibrationId').isInt({ min: 1 }),
  reasonForChangeValidation,
];

const calRecalValidation = [
  param('calibrationId').isInt({ min: 1 }),
  body('scheduledDate').isISO8601().withMessage('Valid scheduled date is required'),
  reasonForChangeValidation,
];

const criterionResultUpdateValidation = [
  param('resultId').isInt({ min: 1 }).withMessage('Valid result ID is required'),
  body('resultValue').optional().trim().isLength({ max: 500 }),
  body('resultBoolean').optional().isBoolean().toBoolean(),
  body('resultPassFail').optional().isIn(['PASS', 'FAIL', 'NOT_APPLICABLE']).withMessage('Valid pass/fail value is required'),
  body('comments').optional().trim(),
  body('verifiedBy').optional().isInt({ min: 1 }),
  body('asFoundValue').optional().trim().isLength({ max: 500 }),
  body('asLeftValue').optional().trim().isLength({ max: 500 }),
  body('correctionApplied').optional().trim().isLength({ max: 500 }),
];

const bulkCriteriaValidation = [
  param('calibrationId').isInt({ min: 1 }),
  body('results').isArray({ min: 1 }).withMessage('Results array is required'),
  body('results.*.resultId').isInt({ min: 1 }),
  body('results.*.resultValue').optional().trim().isLength({ max: 500 }),
  body('results.*.resultBoolean').optional().isBoolean().toBoolean(),
  body('results.*.resultPassFail').optional().isIn(['PASS', 'FAIL', 'NOT_APPLICABLE']),
  body('results.*.comments').optional().trim(),
  body('results.*.asFoundValue').optional().trim().isLength({ max: 500 }),
  body('results.*.asLeftValue').optional().trim().isLength({ max: 500 }),
  body('results.*.correctionApplied').optional().trim().isLength({ max: 500 }),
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

module.exports = {
  templateCreateValidation,
  templateUpdateValidation,
  templateDeactivateValidation,
  templateIdParam,
  calibrationCreateValidation,
  calibrationIdParam,
  calSubmitValidation,
  calStartValidation,
  calSubmitApprovalValidation,
  calCompleteValidation,
  calRejectValidation,
  calEffectiveValidation,
  calCancelValidation,
  calReopenValidation,
  calRecalValidation,
  criterionResultUpdateValidation,
  bulkCriteriaValidation,
  attachmentCreateValidation,
};
