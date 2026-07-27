const { body } = require('express-validator');

const createRequestValidation = [
  body('operationType')
    .trim()
    .notEmpty().withMessage('Operation type is required')
    .isIn(['DEACTIVATE_USER', 'ACTIVATE_USER', 'UNLOCK_USER', 'RESET_PASSWORD', 'DEACTIVATE_BIN'])
    .withMessage('Invalid operation type'),

  body('targetEntity')
    .trim()
    .notEmpty().withMessage('Target entity is required'),

  body('requestPayload')
    .optional()
    .isObject().withMessage('Request payload must be an object'),

  body('reasonForChange')
    .optional()
    .trim()
    .isLength({ max: 500 }).withMessage('Reason for change must be at most 500 characters'),
];

const approveRequestValidation = [
  body('signaturePassword')
    .notEmpty().withMessage('Electronic signature password is required to approve'),

  body('approvalReason')
    .optional()
    .trim()
    .isLength({ max: 500 }).withMessage('Approval reason must be at most 500 characters'),
];

const rejectRequestValidation = [
  body('approvalReason')
    .trim()
    .notEmpty().withMessage('A reason is required to reject an approval request')
    .isLength({ max: 500 }).withMessage('Approval reason must be at most 500 characters'),
];

module.exports = {
  createRequestValidation,
  approveRequestValidation,
  rejectRequestValidation,
};
