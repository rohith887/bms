const { body, param, query } = require('express-validator');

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
body('lowerLimit')
  .optional({ nullable: true })
  .isFloat()
  .withMessage('Lower limit must be a valid number'),

body('upperLimit')
  .optional({ nullable: true })
  .isFloat()
  .withMessage('Upper limit must be a valid number'),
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

const qualificationCreateValidation = [
  body('templateId').isInt({ min: 1 }).withMessage('Valid template ID is required'),
  body('equipmentType').trim().notEmpty().withMessage('Equipment type is required').isLength({ max: 50 }),
  body('equipmentId').isInt({ min: 1 }).withMessage('Valid equipment ID is required'),
  body('equipmentCriticality').optional().isIn(['LOW', 'MEDIUM', 'HIGH', 'GMP_CRITICAL']).withMessage('Valid criticality is required'),
  body('title').trim().notEmpty().withMessage('Title is required').isLength({ max: 300 }),
  body('description').optional().trim(),
  body('assignedTo').optional().isInt({ min: 1 }).withMessage('Valid user ID is required'),
];

const qualificationIdParam = [
  param('qualificationId').isInt({ min: 1 }).withMessage('Valid qualification ID is required'),
];

const qualSubmitValidation = [
  param('qualificationId').isInt({ min: 1 }),
  body('scheduledDate').optional().isISO8601().withMessage('Valid date is required'),
  reasonForChangeValidation,
];

const qualStartValidation = [
  param('qualificationId').isInt({ min: 1 }),
  reasonForChangeValidation,
];

const qualSubmitApprovalValidation = [
  param('qualificationId').isInt({ min: 1 }),
  body('signaturePassword').notEmpty().withMessage('Signature password is required for submission'),
  reasonForChangeValidation,
];

const qualCompleteValidation = [
  param('qualificationId').isInt({ min: 1 }),
  body('approvalRequestId').isInt({ min: 1 }).withMessage('Valid approval request ID is required'),
];

const qualRejectValidation = [
  param('qualificationId').isInt({ min: 1 }),
  body('reason').trim().notEmpty().withMessage('Rejection reason is required').isLength({ max: 500 }),
];

const qualEffectiveValidation = [
  param('qualificationId').isInt({ min: 1 }),
  reasonForChangeValidation,
];

const qualCancelValidation = [
  param('qualificationId').isInt({ min: 1 }),
  reasonForChangeValidation,
];

const qualReopenValidation = [
  param('qualificationId').isInt({ min: 1 }),
  reasonForChangeValidation,
];

const qualRequalValidation = [
  param('qualificationId').isInt({ min: 1 }),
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
];

const bulkCriteriaValidation = [
  param('qualificationId').isInt({ min: 1 }),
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

const attachmentListValidation = [
  param('entityType').trim().notEmpty().withMessage('Entity type is required'),
  param('entityId').isInt({ min: 1 }).withMessage('Valid entity ID is required'),
  query('moduleType').optional().trim(),
];

const attachmentDeleteValidation = [
  param('attachmentId').isInt({ min: 1 }).withMessage('Valid attachment ID is required'),
];



module.exports = {
  templateCreateValidation,
  templateUpdateValidation,
  templateDeactivateValidation,
  templateIdParam,
  criterionValidation,
  criterionUpdateValidation,
  criterionIdParam,
  qualificationCreateValidation,
  qualificationIdParam,
  qualSubmitValidation,
  qualStartValidation,
  qualSubmitApprovalValidation,
  qualCompleteValidation,
  qualRejectValidation,
  qualEffectiveValidation,
  qualCancelValidation,
  qualReopenValidation,
  qualRequalValidation,
  criterionResultUpdateValidation,
  bulkCriteriaValidation,
  attachmentCreateValidation,
  attachmentListValidation,
  attachmentDeleteValidation,
};
