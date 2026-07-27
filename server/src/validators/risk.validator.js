const { body, param, query } = require('express-validator');

const RISK_LIFECYCLE = ['DRAFT','ASSESSMENT','MITIGATION_PLANNED','MITIGATION_IMPLEMENTED','RESIDUAL_RISK_REVIEW','APPROVED','MONITORING','CLOSED','CANCELLED'];
const SOURCE_MODULES = ['MANUAL','EQUIPMENT','QUALIFICATION','CALIBRATION','PM','CHANGE_CONTROL','DEVIATION','CAPA'];
const BUSINESS_PROCESSES = ['Warehouse','Manufacturing','Packaging','Laboratory','Engineering','QA','IT'];
const TASK_STATUSES = ['PENDING','IN_PROGRESS','COMPLETED','SKIPPED'];

const intParam = (name) => param(name).trim().isInt({ min: 1 }).toInt().withMessage(`${name} must be a positive integer`);
const optStr = (field) => body(field).optional({ values: 'null' }).trim().escape();
const reqStr = (field, label) => body(field).trim().notEmpty().withMessage(`${label} is required`);

const validateCreateRisk = [
  reqStr('title', 'Title'),
  body('riskTypeId').trim().isInt({ min: 1 }).toInt().withMessage('Risk type is required'),
  optStr('description'),
  body('businessProcess').optional({ values: 'null' }).trim().isIn(BUSINESS_PROCESSES).withMessage(`Business process must be one of: ${BUSINESS_PROCESSES.join(', ')}`),
  body('sourceModule').optional({ values: 'null' }).trim().isIn(SOURCE_MODULES).withMessage(`Source module must be one of: ${SOURCE_MODULES.join(', ')}`),
  body('sourceModuleId').optional({ values: 'null' }).trim().isInt({ min: 1 }).toInt(),
  optStr('hazardDescription'),
  optStr('hazardLocation'),
  optStr('potentialConsequence'),
  body('initialSeverity').trim().isInt({ min: 1, max: 5 }).toInt().withMessage('Initial severity must be 1-5'),
  body('initialOccurrence').trim().isInt({ min: 1, max: 5 }).toInt().withMessage('Initial occurrence must be 1-5'),
  body('initialDetectability').trim().isInt({ min: 1, max: 5 }).toInt().withMessage('Initial detectability must be 1-5'),
  optStr('currentControls'),
  body('riskOwner').trim().isInt({ min: 1 }).toInt().withMessage('Risk owner is required'),
  body('assignedReviewer').optional({ values: 'null' }).trim().isInt({ min: 1 }).toInt(),
  optStr('department'),
];

const validateUpdateRisk = [
  intParam('riskId'),
  optStr('title'),
  body('riskTypeId').optional({ values: 'null' }).trim().isInt({ min: 1 }).toInt(),
  optStr('description'),
  body('businessProcess').optional({ values: 'null' }).trim().isIn(BUSINESS_PROCESSES),
  body('sourceModule').optional({ values: 'null' }).trim().isIn(SOURCE_MODULES),
  body('sourceModuleId').optional({ values: 'null' }).trim().isInt({ min: 1 }).toInt(),
  optStr('hazardDescription'),
  optStr('hazardLocation'),
  optStr('potentialConsequence'),
  body('initialSeverity').optional({ values: 'null' }).trim().isInt({ min: 1, max: 5 }).toInt(),
  body('initialOccurrence').optional({ values: 'null' }).trim().isInt({ min: 1, max: 5 }).toInt(),
  body('initialDetectability').optional({ values: 'null' }).trim().isInt({ min: 1, max: 5 }).toInt(),
  optStr('currentControls'),
  body('riskOwner').optional({ values: 'null' }).trim().isInt({ min: 1 }).toInt(),
  body('assignedReviewer').optional({ values: 'null' }).trim().isInt({ min: 1 }).toInt(),
  optStr('department'),
];

const validateRiskId = [intParam('riskId')];

const validateSubmitAssessment = [
  intParam('riskId'),
  optStr('reason'),
];

const validatePlanMitigation = [
  intParam('riskId'),
  reqStr('mitigationStrategy', 'Mitigation strategy'),
  optStr('mitigationPlan'),
  optStr('reason'),
];

const validateImplementMitigation = [
  intParam('riskId'),
  optStr('reason'),
];

const validateReviewResidualRisk = [
  intParam('riskId'),
  body('residualSeverity').trim().isInt({ min: 1, max: 5 }).toInt().withMessage('Residual severity must be 1-5'),
  body('residualOccurrence').trim().isInt({ min: 1, max: 5 }).toInt().withMessage('Residual occurrence must be 1-5'),
  body('residualDetectability').trim().isInt({ min: 1, max: 5 }).toInt().withMessage('Residual detectability must be 1-5'),
  optStr('acceptanceJustification'),
  optStr('reason'),
];

const validateAcceptRisk = [
  intParam('riskId'),
  reqStr('signaturePassword', 'Electronic signature password'),
  optStr('acceptanceJustification'),
  body('reviewFrequency').optional({ values: 'null' }).trim().isInt({ min: 1 }).toInt(),
];

const validateStartMonitoring = [
  intParam('riskId'),
  body('reviewFrequency').optional({ values: 'null' }).trim().isInt({ min: 1 }).toInt(),
  optStr('reason'),
];

const validatePerformReview = [
  intParam('riskId'),
  body('residualSeverity').trim().isInt({ min: 1, max: 5 }).toInt(),
  body('residualOccurrence').trim().isInt({ min: 1, max: 5 }).toInt(),
  body('residualDetectability').trim().isInt({ min: 1, max: 5 }).toInt(),
  optStr('reviewNotes'),
  body('isAccepted').optional({ values: 'null' }).trim().isIn(['0','1','true','false']),
  optStr('acceptanceJustification'),
  body('reviewFrequency').optional({ values: 'null' }).trim().isInt({ min: 1 }).toInt(),
];

const validateCloseRisk = [
  intParam('riskId'),
  reqStr('signaturePassword', 'Electronic signature password'),
  optStr('closingNotes'),
];

const validateCancelRisk = [
  intParam('riskId'),
  reqStr('reason', 'Cancellation reason'),
];

const validateReopenRisk = [
  intParam('riskId'),
  reqStr('reason', 'Reopen justification'),
];

const validateRiskTaskCreate = [
  intParam('riskId'),
  reqStr('taskTitle', 'Task title'),
  optStr('description'),
  body('assignedTo').trim().isInt({ min: 1 }).toInt().withMessage('Assigned user is required'),
  body('dueDate').optional({ values: 'null' }).trim().isISO8601().withMessage('Invalid due date'),
];

const validateRiskTaskUpdate = [
  intParam('taskId').withMessage('taskId is required'),
  optStr('taskTitle'),
  optStr('description'),
  body('assignedTo').optional({ values: 'null' }).trim().isInt({ min: 1 }).toInt(),
  body('dueDate').optional({ values: 'null' }).trim().isISO8601(),
];

const validateRiskTaskComplete = [
  param('taskId').trim().isInt({ min: 1 }).toInt().withMessage('taskId must be a positive integer'),
  optStr('completionNotes'),
];

const validateRiskTaskSkip = [
  param('taskId').trim().isInt({ min: 1 }).toInt().withMessage('taskId must be a positive integer'),
  reqStr('reason', 'Skip reason'),
];

const validateRiskRelatedRecordCreate = [
  intParam('riskId'),
  reqStr('relatedModule', 'Related module'),
  body('relatedEntityId').trim().isInt({ min: 1 }).toInt().withMessage('Related entity ID is required'),
  body('relationshipType').optional({ values: 'null' }).trim().escape(),
  optStr('notes'),
];

const validateRiskRelatedRecordRemove = [
  param('relatedRecordId').trim().isInt({ min: 1 }).toInt().withMessage('relatedRecordId must be a positive integer'),
];

const validateListRisks = [
  query('page').optional().trim().isInt({ min: 1 }).toInt(),
  query('pageSize').optional().trim().isInt({ min: 1, max: 100 }).toInt(),
  query('riskTypeId').optional({ values: 'null' }).trim().isInt({ min: 1 }).toInt(),
  query('riskOwner').optional({ values: 'null' }).trim().isInt({ min: 1 }).toInt(),
  query('status').optional({ values: 'null' }).trim().isIn(RISK_LIFECYCLE),
  query('sourceModule').optional({ values: 'null' }).trim(),
  query('riskLevel').optional({ values: 'null' }).trim().isIn(['LOW','MEDIUM','HIGH']),
  query('businessProcess').optional({ values: 'null' }).trim(),
];

module.exports = {
  validateCreateRisk,
  validateUpdateRisk,
  validateRiskId,
  validateSubmitAssessment,
  validatePlanMitigation,
  validateImplementMitigation,
  validateReviewResidualRisk,
  validateAcceptRisk,
  validateStartMonitoring,
  validatePerformReview,
  validateCloseRisk,
  validateCancelRisk,
  validateReopenRisk,
  validateRiskTaskCreate,
  validateRiskTaskUpdate,
  validateRiskTaskComplete,
  validateRiskTaskSkip,
  validateRiskRelatedRecordCreate,
  validateRiskRelatedRecordRemove,
  validateListRisks,
};
