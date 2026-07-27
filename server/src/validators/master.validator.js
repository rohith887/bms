const { body } = require('express-validator');

// RFC rule reused across all GMP-critical master update/deactivate validators
const reasonForChangeValidation = body('reasonForChange')
  .trim()
  .notEmpty().withMessage('Reason for change is required')
  .isLength({ max: 500 }).withMessage('Reason for change must not exceed 500 characters');

const bayValidation = [
  body('bayCode').trim().notEmpty().isString().withMessage('Bay code is required'),
  body('bayName').trim().notEmpty().isString().withMessage('Bay name is required'),
  body('locationDescription').optional({ nullable: true }).isString(),
];

const bayUpdateValidation = [
  body('bayName').trim().notEmpty().isString().withMessage('Bay name is required'),
  body('locationDescription').optional({ nullable: true }).isString(),
  reasonForChangeValidation,
];

const bayDeactivateValidation = [
  reasonForChangeValidation,
];

const tankValidation = [
  body('bayId').isInt({ min: 1 }).withMessage('Valid Bay ID is required'),
  body('tankCode').trim().notEmpty().isString().withMessage('Tank code is required'),
  body('tankName').trim().notEmpty().isString().withMessage('Tank name is required'),
  body('tankCapacity').optional({ nullable: true }).isFloat({ min: 0 }),
];

const tankUpdateValidation = [
  body('tankName').trim().notEmpty().isString().withMessage('Tank name is required'),
  body('tankCapacity').optional({ nullable: true }).isFloat({ min: 0 }),
  reasonForChangeValidation,
];

const tankDeactivateValidation = [
  reasonForChangeValidation,
];

const materialValidation = [
  body('materialCode').trim().notEmpty().isString().withMessage('Material code is required'),
  body('materialName').trim().notEmpty().isString().withMessage('Material name is required'),
  body('materialCategory').optional({ nullable: true }).isString(),
  body('hazardLevel').isIn(['Low', 'Medium', 'High']).withMessage('Hazard level must be Low, Medium, or High'),
  body('tempMin').optional({ nullable: true }).isFloat(),
  body('tempMax').optional({ nullable: true }).isFloat(),
  body('handlingInstructions').optional({ nullable: true }).isString().isLength({ max: 1000 }),
];

const materialUpdateValidation = [
  body('materialName').trim().notEmpty().isString().withMessage('Material name is required'),
  body('materialCategory').optional({ nullable: true }).isString(),
  body('hazardLevel').isIn(['Low', 'Medium', 'High']).withMessage('Hazard level must be Low, Medium, or High'),
  body('tempMin').optional({ nullable: true }).isFloat(),
  body('tempMax').optional({ nullable: true }).isFloat(),
  body('handlingInstructions').optional({ nullable: true }).isString().isLength({ max: 1000 }),
  reasonForChangeValidation,
];

const materialDeactivateValidation = [
  reasonForChangeValidation,
];

const deviationCategoryValidation = [
  body('categoryName').trim().notEmpty().isString().withMessage('Category name is required').isLength({ max: 50 }),
  body('categoryCode').trim().notEmpty().isString().withMessage('Category code is required').isLength({ max: 20 }),
  body('description').optional({ nullable: true }).isString().isLength({ max: 500 }),
];

const deviationCategoryUpdateValidation = [
  body('categoryName').trim().notEmpty().isString().withMessage('Category name is required').isLength({ max: 50 }),
  body('description').optional({ nullable: true }).isString().isLength({ max: 500 }),
  reasonForChangeValidation,
];

const deviationCategoryDeactivateValidation = [
  reasonForChangeValidation,
];

const capaTypeValidation = [
  body('typeName').trim().notEmpty().isString().withMessage('Type name is required').isLength({ max: 50 }),
  body('typeCode').trim().notEmpty().isString().withMessage('Type code is required').isLength({ max: 20 }),
  body('description').optional({ nullable: true }).isString().isLength({ max: 500 }),
];

const capaTypeUpdateValidation = [
  body('typeName').trim().notEmpty().isString().withMessage('Type name is required').isLength({ max: 50 }),
  body('description').optional({ nullable: true }).isString().isLength({ max: 500 }),
  reasonForChangeValidation,
];

const capaTypeDeactivateValidation = [
  reasonForChangeValidation,
];

const riskTypeValidation = [
  body('typeName').trim().notEmpty().isString().withMessage('Type name is required').isLength({ max: 100 }),
  body('typeCode').trim().notEmpty().isString().withMessage('Type code is required').isLength({ max: 30 }),
  body('description').optional({ nullable: true }).isString().isLength({ max: 500 }),
  body('displayOrder').optional({ nullable: true }).isInt({ min: 0 }),
];

const riskTypeUpdateValidation = [
  body('typeName').trim().notEmpty().isString().withMessage('Type name is required').isLength({ max: 100 }),
  body('description').optional({ nullable: true }).isString().isLength({ max: 500 }),
  body('displayOrder').optional({ nullable: true }).isInt({ min: 0 }),
  reasonForChangeValidation,
];

const riskTypeDeactivateValidation = [
  reasonForChangeValidation,
];

const riskThresholdValidation = [
  body('riskLevel').trim().notEmpty().isIn(['LOW', 'MEDIUM', 'HIGH']).withMessage('Risk level must be LOW, MEDIUM, or HIGH'),
  body('minRpn').isInt({ min: 0 }).withMessage('Min RPN is required'),
  body('maxRpn').isInt({ min: 0 }).withMessage('Max RPN is required'),
  body('color').optional({ nullable: true }).isString(),
  body('requiresMitigation').optional({ nullable: true }).isBoolean(),
  body('requiresApproval').optional({ nullable: true }).isBoolean(),
  body('defaultReviewDays').optional({ nullable: true }).isInt({ min: 1 }),
  body('description').optional({ nullable: true }).isString().isLength({ max: 500 }),
];

const riskThresholdUpdateValidation = [
  body('riskLevel').optional({ nullable: true }).isIn(['LOW', 'MEDIUM', 'HIGH']),
  body('minRpn').optional({ nullable: true }).isInt({ min: 0 }),
  body('maxRpn').optional({ nullable: true }).isInt({ min: 0 }),
  body('color').optional({ nullable: true }).isString(),
  body('requiresMitigation').optional({ nullable: true }).isBoolean(),
  body('requiresApproval').optional({ nullable: true }).isBoolean(),
  body('defaultReviewDays').optional({ nullable: true }).isInt({ min: 1 }),
  body('description').optional({ nullable: true }).isString().isLength({ max: 500 }),
  reasonForChangeValidation,
];

const riskThresholdDeactivateValidation = [
  reasonForChangeValidation,
];

module.exports = {
  bayValidation, bayUpdateValidation, bayDeactivateValidation,
  tankValidation, tankUpdateValidation, tankDeactivateValidation,
  materialValidation, materialUpdateValidation, materialDeactivateValidation,
  deviationCategoryValidation, deviationCategoryUpdateValidation, deviationCategoryDeactivateValidation,
  capaTypeValidation, capaTypeUpdateValidation, capaTypeDeactivateValidation,
  riskTypeValidation, riskTypeUpdateValidation, riskTypeDeactivateValidation,
  riskThresholdValidation, riskThresholdUpdateValidation, riskThresholdDeactivateValidation,
};
