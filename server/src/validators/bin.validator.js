const { body } = require('express-validator');

// RFC rule reused across all GMP-critical update/deactivate validators
const reasonForChangeValidation = body('reasonForChange')
  .trim()
  .notEmpty().withMessage('Reason for change is required')
  .isLength({ max: 500 }).withMessage('Reason for change must not exceed 500 characters');

const binRegistrationValidation = [
  body('binTypeId').isInt({ min: 1 }).withMessage('Valid bin type is required'),
  body('binCategoryId').isInt({ min: 1 }).withMessage('Valid bin category is required'),
  body('capacity').isFloat({ gt: 0 }).withMessage('Capacity must be greater than zero'),
  body('capacityUnit').trim().notEmpty().isString().withMessage('Capacity unit is required'),
];

const binUpdateValidation = [
  body('binTypeId').isInt({ min: 1 }).withMessage('Valid bin type is required'),
  body('binCategoryId').isInt({ min: 1 }).withMessage('Valid bin category is required'),
  body('capacity').isFloat({ gt: 0 }).withMessage('Capacity must be greater than zero'),
  body('capacityUnit').trim().notEmpty().isString().withMessage('Capacity unit is required'),
  reasonForChangeValidation,
];

const binDeactivateValidation = [
  reasonForChangeValidation,
  body('signaturePassword').notEmpty().withMessage('Electronic signature password is required').isString().withMessage('Signature password must be a string'),
];

module.exports = { binRegistrationValidation, binUpdateValidation, binDeactivateValidation };
