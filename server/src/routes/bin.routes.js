const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const ctrl = require('../controllers/bin.controller');
const { binRegistrationValidation, binUpdateValidation, binDeactivateValidation } = require('../validators/bin.validator');

router.get('/', authenticate, ctrl.listBins);
router.get('/scan/:qrCode', authenticate, ctrl.scanBin);
router.get('/by-code/:binCode', authenticate, ctrl.getBinByCode);
router.get('/by-code/:binCode/qr', authenticate, ctrl.getBinQr);
router.get('/:binId/last-qa-result', authenticate, ctrl.getLastQaResult);
router.post('/:binId/reject', authenticate, ctrl.rejectBin);
router.get('/:binId', authenticate, ctrl.getBin);
router.get('/:binId/current-loading', authenticate, ctrl.getCurrentLoading);
router.post('/', authenticate, authorize('Administrator'), binRegistrationValidation, ctrl.registerBin);
router.put('/:binId', authenticate, authorize('Administrator'), binUpdateValidation, ctrl.updateBin);
router.delete('/:binId', authenticate, authorize('Administrator'), binDeactivateValidation, ctrl.deactivateBin);
router.post('/:binId/regenerate-qr', authenticate, authorize('Administrator'), ctrl.regenerateQr);

module.exports = router;
