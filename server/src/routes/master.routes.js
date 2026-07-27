const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const ctrl = require('../controllers/master.controller');
const {
  bayValidation, bayUpdateValidation, bayDeactivateValidation,
  tankValidation, tankUpdateValidation, tankDeactivateValidation,
  materialValidation, materialUpdateValidation, materialDeactivateValidation,
  deviationCategoryValidation, deviationCategoryUpdateValidation, deviationCategoryDeactivateValidation,
  capaTypeValidation, capaTypeUpdateValidation, capaTypeDeactivateValidation,
  riskTypeValidation, riskTypeUpdateValidation, riskTypeDeactivateValidation,
  riskThresholdValidation, riskThresholdUpdateValidation, riskThresholdDeactivateValidation,
} = require('../validators/master.validator');

// Bays
router.get('/bays', authenticate, ctrl.listBays);
router.post('/bays', authenticate, authorize('Administrator'), bayValidation, ctrl.createBay);
router.put('/bays/:bayId', authenticate, authorize('Administrator'), bayUpdateValidation, ctrl.updateBay);
router.delete('/bays/:bayId', authenticate, authorize('Administrator'), bayDeactivateValidation, ctrl.deactivateBay);

// Tanks
router.get('/bays/:bayId/tanks', authenticate, ctrl.listTanks);
router.get('/tanks', authenticate, ctrl.listTanks);
router.post('/tanks', authenticate, authorize('Administrator'), tankValidation, ctrl.createTank);
router.put('/tanks/:tankId', authenticate, authorize('Administrator'), tankUpdateValidation, ctrl.updateTank);
router.delete('/tanks/:tankId', authenticate, authorize('Administrator'), tankDeactivateValidation, ctrl.deactivateTank);

// Materials
router.get('/materials', authenticate, ctrl.listMaterials);
router.post('/materials', authenticate, authorize('Administrator'), materialValidation, ctrl.createMaterial);
router.put('/materials/:materialId', authenticate, authorize('Administrator'), materialUpdateValidation, ctrl.updateMaterial);
router.delete('/materials/:materialId', authenticate, authorize('Administrator'), materialDeactivateValidation, ctrl.deactivateMaterial);

// Deviation Categories (with CRUD for administrators)
router.get('/deviation-categories', authenticate, ctrl.listDeviationCategories);
router.post('/deviation-categories', authenticate, authorize('Administrator'), deviationCategoryValidation, ctrl.createDeviationCategory);
router.put('/deviation-categories/:categoryId', authenticate, authorize('Administrator'), deviationCategoryUpdateValidation, ctrl.updateDeviationCategory);
router.delete('/deviation-categories/:categoryId', authenticate, authorize('Administrator'), deviationCategoryDeactivateValidation, ctrl.deactivateDeviationCategory);

// CAPA Types (with CRUD for administrators)
router.get('/capa-types', authenticate, ctrl.listCapaTypes);
router.post('/capa-types', authenticate, authorize('Administrator'), capaTypeValidation, ctrl.createCapaType);
router.put('/capa-types/:typeId', authenticate, authorize('Administrator'), capaTypeUpdateValidation, ctrl.updateCapaType);
router.delete('/capa-types/:typeId', authenticate, authorize('Administrator'), capaTypeDeactivateValidation, ctrl.deactivateCapaType);

// Risk Types (with CRUD for administrators)
router.get('/risk-types', authenticate, ctrl.listRiskTypes);
router.post('/risk-types', authenticate, authorize('Administrator'), riskTypeValidation, ctrl.createRiskType);
router.put('/risk-types/:typeId', authenticate, authorize('Administrator'), riskTypeUpdateValidation, ctrl.updateRiskType);
router.delete('/risk-types/:typeId', authenticate, authorize('Administrator'), riskTypeDeactivateValidation, ctrl.deactivateRiskType);

// Risk Threshold Config (with CRUD for administrators)
router.get('/risk-thresholds', authenticate, ctrl.listRiskThresholds);
router.post('/risk-thresholds', authenticate, authorize('Administrator'), riskThresholdValidation, ctrl.createRiskThreshold);
router.put('/risk-thresholds/:configId', authenticate, authorize('Administrator'), riskThresholdUpdateValidation, ctrl.updateRiskThreshold);
router.delete('/risk-thresholds/:configId', authenticate, authorize('Administrator'), riskThresholdDeactivateValidation, ctrl.deactivateRiskThreshold);

// Lookups (read-only, any authenticated)
router.get('/bin-types', authenticate, ctrl.listBinTypes);
router.get('/bin-categories', authenticate, ctrl.listBinCategories);

module.exports = router;
