const { body, param } = require('express-validator');

const VALID_DOC_TYPES = ['SOP','WORK_INSTRUCTION','FORM','TEMPLATE','SPECIFICATION','VALIDATION_PROTOCOL','VALIDATION_REPORT','MANUAL','POLICY','CERTIFICATE','DRAWING','CONTROLLED_DOCUMENT','EXTERNAL_REFERENCE'];
const VALID_CONFIDENTIALITY = ['PUBLIC','INTERNAL','CONFIDENTIAL','RESTRICTED'];

const docIdParam = [param('documentId').isInt({ min: 1 })];
const versionIdParam = [param('versionId').isInt({ min: 1 })];

const createValidation = [
  body('title').trim().notEmpty().withMessage('Title is required').isLength({ max: 500 }),
  body('documentType').trim().notEmpty().isIn(VALID_DOC_TYPES).withMessage('Valid document type is required'),
  body('categoryId').optional({ nullable: true }).isInt({ min: 1 }),
  body('department').optional().trim().isLength({ max: 100 }),
  body('description').optional().trim(),
  body('purpose').optional().trim(),
  body('scope').optional().trim(),
  body('ownerUserId').optional({ nullable: true }).isInt({ min: 1 }),
  body('confidentiality').optional().isIn(VALID_CONFIDENTIALITY),
  body('reviewPeriodDays').optional({ nullable: true }).isInt({ min: 1 }),
];

const updateValidation = [
  ...docIdParam,
  body('title').optional().trim().isLength({ max: 500 }),
  body('description').optional().trim(),
  body('confidentiality').optional().isIn(VALID_CONFIDENTIALITY),
];

const lifecycleValidation = [
  ...docIdParam,
  body('reason').optional().trim().isLength({ max: 500 }),
];

const approvalValidation = [
  ...docIdParam,
  body('signaturePassword').notEmpty().withMessage('Electronic signature password is required'),
  body('reason').optional().trim().isLength({ max: 500 }),
];

const categoryValidation = [
  body('action').trim().notEmpty().isIn(['CREATE','UPDATE','DEACTIVATE']),
  body('categoryName').optional().trim().isLength({ max: 100 }),
  body('categoryCode').optional().trim().isLength({ max: 30 }),
];

// --- Version Control Validators ---
const createVersionValidation = [
  ...docIdParam,
  body('isMajor').optional().isBoolean().withMessage('isMajor must be boolean'),
  body('changeDescription').optional().trim().isLength({ max: 2000 }),
  body('revisionReason').optional().trim().isLength({ max: 2000 }),
];

const restoreVersionValidation = [
  ...docIdParam,
  body('restoreVersionId').isInt({ min: 1 }).withMessage('Valid version ID to restore is required'),
  body('reason').optional().trim().isLength({ max: 2000 }),
];

const compareVersionsValidation = [
  ...docIdParam,
  body('versionIdA').isInt({ min: 1 }).withMessage('Valid version A ID is required'),
  body('versionIdB').isInt({ min: 1 }).withMessage('Valid version B ID is required'),
];

const supersedeVersionValidation = [
  ...versionIdParam,
  body('supersededByVersionId').optional({ nullable: true }).isInt({ min: 1 }),
  body('reason').optional().trim().isLength({ max: 2000 }),
];

// --- Review Validators ---
const VALID_REVIEW_TYPES = ['TECHNICAL','QA','REGULATORY','DEPARTMENT_HEAD','SME'];
const VALID_REVIEW_DECISIONS = ['APPROVED','REJECTED','RETURNED_FOR_REVISION','SKIPPED'];

const assignReviewerValidation = [
  ...docIdParam,
  body('reviewerUserId').isInt({ min: 1 }).withMessage('Valid reviewer user ID is required'),
  body('reviewType').optional().isIn(VALID_REVIEW_TYPES).withMessage('Valid review type is required'),
  body('reviewOrder').optional({ nullable: true }).isInt({ min: 1 }),
  body('dueDate').optional({ nullable: true }).isDate().withMessage('Valid due date is required'),
  body('versionId').optional({ nullable: true }).isInt({ min: 1 }),
];

const reviewDecisionValidation = [
  body('reviewerId').isInt({ min: 1 }).withMessage('Valid reviewer ID is required'),
  body('decision').trim().notEmpty().isIn(VALID_REVIEW_DECISIONS).withMessage('Valid decision is required'),
  body('comments').optional().trim().isLength({ max: 2000 }),
  body('signaturePassword').notEmpty().withMessage('Electronic signature password is required'),
];

const listPendingReviewsValidation = [
  body('status').optional().trim().isLength({ max: 30 }),
];

const removeReviewerValidation = [
  body('reviewerId').isInt({ min: 1 }).withMessage('Valid reviewer ID is required'),
];

module.exports = {
  docIdParam, versionIdParam, createValidation, updateValidation,
  lifecycleValidation, approvalValidation, categoryValidation,
  createVersionValidation, restoreVersionValidation,
  compareVersionsValidation, supersedeVersionValidation,
  assignReviewerValidation, reviewDecisionValidation,
  listPendingReviewsValidation, removeReviewerValidation,
};
