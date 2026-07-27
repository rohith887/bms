const { body, param, query } = require('express-validator');

const verifyChainValidation = [
  body('auditId')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Audit ID must be a positive integer'),
  body('fromDate')
    .optional()
    .isISO8601()
    .withMessage('fromDate must be a valid ISO 8601 date'),
  body('toDate')
    .optional()
    .isISO8601()
    .withMessage('toDate must be a valid ISO 8601 date'),
];

const reportValidation = [
  query('fromDate')
    .optional()
    .isISO8601()
    .withMessage('fromDate must be a valid ISO 8601 date'),
  query('toDate')
    .optional()
    .isISO8601()
    .withMessage('toDate must be a valid ISO 8601 date'),
];

const exportValidation = [
  query('format')
    .optional()
    .isIn(['xlsx', 'pdf', 'json'])
    .withMessage('Format must be xlsx, pdf, or json'),
  query('fromDate')
    .optional()
    .isISO8601()
    .withMessage('fromDate must be a valid ISO 8601 date'),
  query('toDate')
    .optional()
    .isISO8601()
    .withMessage('toDate must be a valid ISO 8601 date'),
  query('includeIntegrity')
    .optional()
    .isBoolean()
    .withMessage('includeIntegrity must be a boolean'),
];

module.exports = { verifyChainValidation, reportValidation, exportValidation };
