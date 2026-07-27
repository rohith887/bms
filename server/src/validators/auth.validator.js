/**
 * PBLMS — Auth Request Validators
 * Pharmaceutical Bin Lifecycle Management System
 *
 * Express-validator schemas for authentication endpoints.
 */

const { body } = require('express-validator');
const { config: securityConfig } = require('../config/security');

const loginValidation = [
  body('username')
    .trim()
    .notEmpty()
    .withMessage('Username is required')
    .isString()
    .withMessage('Username must be a string'),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
    .isString()
    .withMessage('Password must be a string'),
];

const changePasswordValidation = [
  body('currentPassword')
    .notEmpty()
    .withMessage('Current password is required'),
  body('newPassword')
    .notEmpty()
    .withMessage('New password is required')
    .isLength({ min: securityConfig.password.minLength, max: securityConfig.password.maxLength })
    .withMessage(`Password must be ${securityConfig.password.minLength}-${securityConfig.password.maxLength} characters`)
    .custom((value, { req }) => {
      if (value === req.body?.currentPassword) {
        throw new Error('New password must be different from current password');
      }
      if (securityConfig.password.requireUpper && !/[A-Z]/.test(value)) {
        throw new Error('Password must contain an uppercase letter');
      }
      if (securityConfig.password.requireLower && !/[a-z]/.test(value)) {
        throw new Error('Password must contain a lowercase letter');
      }
      if (securityConfig.password.requireDigit && !/\d/.test(value)) {
        throw new Error('Password must contain a number');
      }
      if (securityConfig.password.requireSpecial) {
        const specialRegex = new RegExp(`[${securityConfig.password.specialChars}]`);
        if (!specialRegex.test(value)) {
          throw new Error('Password must contain a special character');
        }
      }
      return true;
    }),
];

const listSessionsValidation = [
  body('scope')
    .optional()
    .isIn(['admin', 'self'])
    .withMessage('Scope must be "admin" or "self"'),
  body('status')
    .optional()
    .isIn(['active', 'expired', 'revoked'])
    .withMessage('Status must be active, expired, or revoked'),
  body('search')
    .optional()
    .isString()
    .trim(),
  body('fromDate')
    .optional()
    .isISO8601()
    .withMessage('fromDate must be a valid ISO 8601 date'),
  body('toDate')
    .optional()
    .isISO8601()
    .withMessage('toDate must be a valid ISO 8601 date'),
  body('includeArchived')
    .optional()
    .isBoolean()
    .withMessage('includeArchived must be a boolean'),
  body('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  body('pageSize')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Page size must be between 1 and 100'),
];

const revokeSessionValidation = [
  body('reason')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Reason must be under 500 characters'),
  body('signaturePassword')
    .notEmpty()
    .withMessage('Electronic signature password is required'),
];

const revokeOtherSessionsValidation = [
  body('reason')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Reason must be under 500 characters'),
  body('signaturePassword')
    .notEmpty()
    .withMessage('Electronic signature password is required'),
];

module.exports = { loginValidation, changePasswordValidation, listSessionsValidation, revokeSessionValidation, revokeOtherSessionsValidation };