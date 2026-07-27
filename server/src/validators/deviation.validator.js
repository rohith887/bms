const { body, param } = require('express-validator');

const reasonValidation = body('reason')
  .trim()
  .notEmpty().withMessage('Reason is required')
  .isLength({ max: 500 }).withMessage('Reason must not exceed 500 characters');

const VALID_CATEGORIES = ['EQUIPMENT', 'CALIBRATION', 'QUALIFICATION', 'PREVENTIVE_MAINTENANCE', 'WAREHOUSE', 'BIN_MANAGEMENT', 'MATERIAL', 'CLEANING', 'QA_INSPECTION', 'MANUFACTURING', 'SOFTWARE', 'DOCUMENTATION', 'TRAINING', 'SECURITY', 'GENERAL', 'OTHER'];
const VALID_SEVERITY_PRIORITY = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const VALID_RISK_LEVELS = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const VALID_SOURCE_MODULES = ['QA', 'QUALIFICATION', 'CALIBRATION', 'PM', 'WAREHOUSE', 'MANUAL', 'SYSTEM'];
const VALID_ROOT_CAUSE_CATEGORIES = ['HUMAN', 'MACHINE', 'MATERIAL', 'METHOD', 'MEASUREMENT', 'ENVIRONMENT', 'SOFTWARE', 'SUPPLIER', 'TRAINING', 'UNKNOWN'];
const VALID_RELATED_MODULES = ['QUALIFICATION', 'CALIBRATION', 'PM', 'CHANGE_CONTROL'];

const deviationCreateValidation = [
  body('title').trim().notEmpty().withMessage('Title is required').isLength({ max: 300 }),
  body('description').optional().trim(),
  body('deviationCategory').trim().notEmpty().isIn(VALID_CATEGORIES).withMessage('Valid deviation category is required'),
  body('severity').optional().isIn(VALID_SEVERITY_PRIORITY).withMessage('Valid severity is required'),
  body('priority').optional().isIn(VALID_SEVERITY_PRIORITY).withMessage('Valid priority is required'),
  body('sourceModule').optional().isIn(VALID_SOURCE_MODULES).withMessage('Valid source module is required'),
  body('department').optional().trim().isLength({ max: 100 }),
  body('affectedBatch').optional().trim().isLength({ max: 100 }),
  body('affectedProduct').optional().trim().isLength({ max: 200 }),
];

const deviationUpdateValidation = [
  param('deviationId').isInt({ min: 1 }).withMessage('Valid deviation ID is required'),
  ...deviationCreateValidation,
  reasonValidation,
];

const deviationIdParam = [
  param('deviationId').isInt({ min: 1 }).withMessage('Valid deviation ID is required'),
];

const deviationReportValidation = [
  param('deviationId').isInt({ min: 1 }),
  body('signaturePassword').notEmpty().withMessage('Electronic signature password is required'),
  body('immediateAction').optional().trim(),
  reasonValidation,
];

const deviationQAReviewValidation = [
  param('deviationId').isInt({ min: 1 }),
  body('impactAssessment').optional().trim(),
  body('assignedInvestigator').optional({ nullable: true }).isInt({ min: 1 }).withMessage('Valid investigator user ID is required'),
  reasonValidation,
];

const deviationStartInvestigationValidation = [
  param('deviationId').isInt({ min: 1 }),
  body('signaturePassword').notEmpty().withMessage('Electronic signature password is required'),
  reasonValidation,
];

const deviationRcaValidation = [
  param('deviationId').isInt({ min: 1 }),
  body('investigationNotes').optional().trim(),
  body('rootCause').optional().trim(),
  body('rootCauseCategory').optional().isIn(VALID_ROOT_CAUSE_CATEGORIES).withMessage('Valid root cause category is required'),
  body('containmentAction').optional().trim(),
  reasonValidation,
];

const deviationCorrectiveActionValidation = [
  param('deviationId').isInt({ min: 1 }),
  body('correctiveAction').optional().trim(),
  body('preventiveAction').optional().trim(),
  body('disposition').optional().trim(),
  body('riskLevel').optional().isIn(VALID_RISK_LEVELS).withMessage('Valid risk level is required'),
  body('capaRequired').optional().isBoolean().withMessage('CAPA required must be boolean'),
  reasonValidation,
];

const deviationCapaCreatedValidation = [
  param('deviationId').isInt({ min: 1 }),
  body('capaId').optional({ nullable: true }).isInt({ min: 1 }).withMessage('Valid CAPA ID is required'),
  reasonValidation,
];

const deviationSubmitVerificationValidation = [
  param('deviationId').isInt({ min: 1 }),
  reasonValidation,
];

const deviationApproveValidation = [
  param('deviationId').isInt({ min: 1 }),
];

const deviationCloseValidation = [
  param('deviationId').isInt({ min: 1 }),
  body('signaturePassword').notEmpty().withMessage('Electronic signature password is required'),
  body('effectivenessCheck').optional().trim(),
  body('closureReport').optional().trim(),
  reasonValidation,
];

const deviationCancelValidation = [
  param('deviationId').isInt({ min: 1 }),
  reasonValidation,
];

const relatedRecordCreateValidation = [
  param('deviationId').isInt({ min: 1 }),
  body('relatedModuleType').trim().notEmpty().isIn(VALID_RELATED_MODULES).withMessage('Valid module type is required (QUALIFICATION, CALIBRATION, PM, CHANGE_CONTROL)'),
  body('relatedEntityId').isInt({ min: 1 }).withMessage('Valid entity ID is required'),
  body('relationshipType').optional().trim().isLength({ max: 50 }),
  body('notes').optional().trim(),
];

const relatedRecordIdParam = [
  param('relatedRecordId').isInt({ min: 1 }).withMessage('Valid related record ID is required'),
];

module.exports = {
  deviationCreateValidation,
  deviationUpdateValidation,
  deviationIdParam,
  deviationReportValidation,
  deviationQAReviewValidation,
  deviationStartInvestigationValidation,
  deviationRcaValidation,
  deviationCorrectiveActionValidation,
  deviationCapaCreatedValidation,
  deviationSubmitVerificationValidation,
  deviationApproveValidation,
  deviationCloseValidation,
  deviationCancelValidation,
  relatedRecordCreateValidation,
  relatedRecordIdParam,
};
