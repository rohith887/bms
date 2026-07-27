const { body, param } = require('express-validator');

const reasonValidation = body('reason')
  .trim()
  .notEmpty().withMessage('Reason is required')
  .isLength({ max: 500 }).withMessage('Reason must not exceed 500 characters');

const VALID_CAPA_TYPES = ['CORRECTIVE', 'PREVENTIVE', 'CAPA', 'DEV_CAPA', 'COMP_CAPA', 'REGULATORY', 'AUDIT_CAPA', 'RISK_CAPA'];
const VALID_SEVERITY_PRIORITY = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const VALID_RISK_LEVELS = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const VALID_SOURCE_MODULES = ['DEVIATION', 'CHANGE_CONTROL', 'QUALIFICATION', 'CALIBRATION', 'PM', 'AUDIT', 'RISK', 'MANUAL'];
const VALID_RELATED_MODULES = ['DEVIATION', 'CHANGE_CONTROL', 'QUALIFICATION', 'CALIBRATION', 'PM', 'AUDIT', 'RISK'];
const VALID_EFFECTIVENESS_OUTCOMES = ['EFFECTIVE', 'PARTIALLY_EFFECTIVE', 'NOT_EFFECTIVE', 'REOPEN'];
const VALID_TASK_STATUSES = ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'SKIPPED'];

const capaCreateValidation = [
  body('title').trim().notEmpty().withMessage('Title is required').isLength({ max: 300 }),
  body('description').optional().trim(),
  body('capaType').trim().notEmpty().isIn(VALID_CAPA_TYPES).withMessage('Valid CAPA type is required'),
  body('severity').optional().isIn(VALID_SEVERITY_PRIORITY).withMessage('Valid severity is required'),
  body('priority').optional().isIn(VALID_SEVERITY_PRIORITY).withMessage('Valid priority is required'),
  body('sourceModule').optional().isIn(VALID_SOURCE_MODULES).withMessage('Valid source module is required'),
  body('sourceRecordId').optional({ nullable: true }).isInt({ min: 1 }).withMessage('Valid source record ID is required'),
  body('department').optional().trim().isLength({ max: 100 }),
  body('owner').optional({ nullable: true }).isInt({ min: 1 }).withMessage('Valid owner user ID is required'),
  body('targetCompletionDate').optional({ nullable: true }).isISO8601().withMessage('Valid date is required'),
];

const capaUpdateValidation = [
  param('capaId').isInt({ min: 1 }).withMessage('Valid CAPA ID is required'),
  ...capaCreateValidation,
  reasonValidation,
];

const capaIdParam = [
  param('capaId').isInt({ min: 1 }).withMessage('Valid CAPA ID is required'),
];

const capaAssignValidation = [
  param('capaId').isInt({ min: 1 }),
  body('owner').isInt({ min: 1 }).withMessage('Valid owner user ID is required'),
  reasonValidation,
];

const capaRootCauseValidation = [
  param('capaId').isInt({ min: 1 }),
  body('rootCauseSummary').optional().trim(),
  reasonValidation,
];

const capaActionPlanValidation = [
  param('capaId').isInt({ min: 1 }),
  body('correctiveActionPlan').optional().trim(),
  body('preventiveActionPlan').optional().trim(),
  reasonValidation,
];

const capaSubmitApprovalValidation = [
  param('capaId').isInt({ min: 1 }),
  body('signaturePassword').notEmpty().withMessage('Electronic signature password is required'),
  reasonValidation,
];

const capaStartImplementationValidation = [
  param('capaId').isInt({ min: 1 }),
  reasonValidation,
];

const capaCompleteImplementationValidation = [
  param('capaId').isInt({ min: 1 }),
  body('actualCompletionDate').optional({ nullable: true }).isISO8601().withMessage('Valid date is required'),
  reasonValidation,
];

const capaVerificationValidation = [
  param('capaId').isInt({ min: 1 }),
  reasonValidation,
];

const capaEffectivenessReviewValidation = [
  param('capaId').isInt({ min: 1 }),
  body('effectivenessCheck').optional().trim(),
  body('effectivenessOutcome').trim().notEmpty().isIn(VALID_EFFECTIVENESS_OUTCOMES).withMessage('Valid effectiveness outcome is required'),
  body('newCapaId').if(body('effectivenessOutcome').equals('REOPEN')).isInt({ min: 1 }).withMessage('New CAPA ID is required for reopen'),
  reasonValidation,
];

const capaCloseValidation = [
  param('capaId').isInt({ min: 1 }),
  body('signaturePassword').notEmpty().withMessage('Electronic signature password is required'),
  body('closureReport').optional().trim(),
  reasonValidation,
];

const capaCancelValidation = [
  param('capaId').isInt({ min: 1 }),
  reasonValidation,
];

const capaApproveValidation = [
  param('capaId').isInt({ min: 1 }),
];

const taskCreateValidation = [
  param('capaId').isInt({ min: 1 }),
  body('description').trim().notEmpty().withMessage('Task description is required'),
  body('assignedTo').optional({ nullable: true }).isInt({ min: 1 }).withMessage('Valid assignee user ID is required'),
  body('dueDate').optional({ nullable: true }).isISO8601().withMessage('Valid date is required'),
];

const taskUpdateValidation = [
  param('taskId').isInt({ min: 1 }).withMessage('Valid task ID is required'),
  body('description').optional().trim(),
  body('assignedTo').optional({ nullable: true }).isInt({ min: 1 }),
  body('dueDate').optional({ nullable: true }).isISO8601(),
  body('completionDate').optional({ nullable: true }).isISO8601(),
  body('status').optional().isIn(VALID_TASK_STATUSES).withMessage('Valid task status is required'),
  body('evidence').optional().trim(),
  body('verificationNotes').optional().trim(),
  body('verifiedBy').optional({ nullable: true }).isInt({ min: 1 }),
];

const taskIdParam = [
  param('taskId').isInt({ min: 1 }).withMessage('Valid task ID is required'),
];

const relatedRecordCreateValidation = [
  param('capaId').isInt({ min: 1 }),
  body('relatedModuleType').trim().notEmpty().isIn(VALID_RELATED_MODULES).withMessage('Valid module type is required'),
  body('relatedEntityId').isInt({ min: 1 }).withMessage('Valid entity ID is required'),
  body('relationshipType').optional().trim().isLength({ max: 50 }),
  body('notes').optional().trim(),
];

const relatedRecordIdParam = [
  param('relatedRecordId').isInt({ min: 1 }).withMessage('Valid related record ID is required'),
];

module.exports = {
  capaCreateValidation,
  capaUpdateValidation,
  capaIdParam,
  capaAssignValidation,
  capaRootCauseValidation,
  capaActionPlanValidation,
  capaSubmitApprovalValidation,
  capaStartImplementationValidation,
  capaCompleteImplementationValidation,
  capaVerificationValidation,
  capaEffectivenessReviewValidation,
  capaCloseValidation,
  capaCancelValidation,
  capaApproveValidation,
  taskCreateValidation,
  taskUpdateValidation,
  taskIdParam,
  relatedRecordCreateValidation,
  relatedRecordIdParam,
};
