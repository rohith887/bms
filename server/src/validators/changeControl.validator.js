const { body, param } = require('express-validator');

const reasonForChangeValidation = body('reasonForChange')
  .trim()
  .notEmpty().withMessage('Reason for change is required')
  .isLength({ max: 500 }).withMessage('Reason for change must not exceed 500 characters');

const VALID_CATEGORIES = ['EQUIPMENT', 'PROCESS', 'SOFTWARE', 'PROCEDURE', 'DOCUMENT', 'MATERIAL', 'FACILITY', 'VALIDATION', 'CALIBRATION', 'MAINTENANCE', 'SECURITY', 'CONFIGURATION', 'GENERAL'];
const VALID_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const VALID_RISK_LEVELS = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const VALID_RELATED_MODULES = ['QUALIFICATION', 'CALIBRATION', 'PM'];

const ccCreateValidation = [
  body('title').trim().notEmpty().withMessage('Title is required').isLength({ max: 300 }),
  body('description').optional().trim(),
  body('reasonForChange').optional().trim().isLength({ max: 500 }),
  body('category').trim().notEmpty().isIn(VALID_CATEGORIES).withMessage('Valid category is required'),
  body('priority').optional().isIn(VALID_PRIORITIES).withMessage('Valid priority is required'),
];

const ccUpdateValidation = [
  param('changeId').isInt({ min: 1 }).withMessage('Valid change ID is required'),
  ...ccCreateValidation,
  reasonForChangeValidation,
];

const ccIdParam = [
  param('changeId').isInt({ min: 1 }).withMessage('Valid change ID is required'),
];

const ccSubmitValidation = [
  param('changeId').isInt({ min: 1 }),
  body('signaturePassword').notEmpty().withMessage('Electronic signature password is required'),
  reasonForChangeValidation,
];

const ccImpactAssessmentValidation = [
  param('changeId').isInt({ min: 1 }),
  body('impactAssessment').notEmpty().withMessage('Impact assessment is required'),
  reasonForChangeValidation,
];

const ccRiskAssessmentValidation = [
  param('changeId').isInt({ min: 1 }),
  body('riskAssessment').notEmpty().withMessage('Risk assessment is required'),
  body('riskLevel').trim().notEmpty().isIn(VALID_RISK_LEVELS).withMessage('Valid risk level is required'),
  reasonForChangeValidation,
];

const ccSubmitApprovalValidation = [
  param('changeId').isInt({ min: 1 }),
  body('signaturePassword').notEmpty().withMessage('Electronic signature password is required'),
  body('implementationPlan').optional().trim(),
  body('rollbackPlan').optional().trim(),
  reasonForChangeValidation,
];

const ccStartImplementationValidation = [
  param('changeId').isInt({ min: 1 }),
  body('signaturePassword').notEmpty().withMessage('Electronic signature password is required'),
  body('verificationPlan').optional().trim(),
  reasonForChangeValidation,
];

const ccCompleteImplementationValidation = [
  param('changeId').isInt({ min: 1 }),
  reasonForChangeValidation,
];

const ccCompleteVerificationValidation = [
  param('changeId').isInt({ min: 1 }),
  reasonForChangeValidation,
];

const ccEffectivenessReviewValidation = [
  param('changeId').isInt({ min: 1 }),
  body('effectivenessCheck').notEmpty().withMessage('Effectiveness check is required'),
  body('closureReport').optional().trim(),
  reasonForChangeValidation,
];

const ccCancelValidation = [
  param('changeId').isInt({ min: 1 }),
  reasonForChangeValidation,
];

const relatedRecordCreateValidation = [
  param('changeId').isInt({ min: 1 }),
  body('relatedModuleType').trim().notEmpty().isIn(VALID_RELATED_MODULES).withMessage('Valid module type is required'),
  body('relatedEntityId').isInt({ min: 1 }).withMessage('Valid entity ID is required'),
  body('relationshipType').optional().trim().isLength({ max: 50 }),
  body('notes').optional().trim(),
];

const relatedRecordIdParam = [
  param('relatedRecordId').isInt({ min: 1 }).withMessage('Valid related record ID is required'),
];

module.exports = {
  ccCreateValidation,
  ccUpdateValidation,
  ccIdParam,
  ccSubmitValidation,
  ccImpactAssessmentValidation,
  ccRiskAssessmentValidation,
  ccSubmitApprovalValidation,
  ccStartImplementationValidation,
  ccCompleteImplementationValidation,
  ccCompleteVerificationValidation,
  ccEffectivenessReviewValidation,
  ccCancelValidation,
  relatedRecordCreateValidation,
  relatedRecordIdParam,
};
