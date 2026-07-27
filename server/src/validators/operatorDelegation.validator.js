const { body, param, query } = require('express-validator');

const VALID_DELEGATED_ROLES = ['Loader', 'Unloader', 'Cleaner', 'QA_Inspector'];
const VALID_SOURCES = ['MANUAL', 'SHIFT', 'EMERGENCY', 'SYSTEM'];

const createDelegationValidation = [
  body('operatorId').isString().notEmpty().withMessage('Operator ID is required'),
  body('actualRole').isString().notEmpty().withMessage('Actual role is required'),
  body('delegatedRole').isIn(VALID_DELEGATED_ROLES).withMessage(`Delegated role must be one of: ${VALID_DELEGATED_ROLES.join(', ')}`),
  body('source').optional().isIn(VALID_SOURCES).withMessage(`Source must be one of: ${VALID_SOURCES.join(', ')}`),
  body('reason').optional({ nullable: true }).isString().isLength({ max: 500 }),
  body('startsAt').optional({ nullable: true }).isISO8601().withMessage('Valid start date is required'),
  body('expiresAt').isISO8601().withMessage('Valid expiry date is required'),
];

const updateDelegationValidation = [
  param('id').isInt({ min: 1 }).withMessage('Valid delegation ID is required'),
  body('delegatedRole').optional().isIn(VALID_DELEGATED_ROLES).withMessage(`Delegated role must be one of: ${VALID_DELEGATED_ROLES.join(', ')}`),
  body('reason').optional({ nullable: true }).isString().isLength({ max: 500 }),
  body('expiresAt').optional().isISO8601().withMessage('Valid expiry date is required'),
];

const cancelDelegationValidation = [
  param('id').isInt({ min: 1 }).withMessage('Valid delegation ID is required'),
];

module.exports = { createDelegationValidation, updateDelegationValidation, cancelDelegationValidation };
