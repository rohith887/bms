const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/auditIntegrity.controller');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const { verifyChainValidation, reportValidation, exportValidation } = require('../validators/auditIntegrity.validator');

router.get('/stats', authenticate, authorize('audit:integrity'), ctrl.getStats);
router.post('/verify', authenticate, authorize('audit:integrity'), verifyChainValidation, ctrl.verifyChain);
router.get('/report', authenticate, authorize('audit:integrity'), reportValidation, ctrl.getComplianceReport);
router.get('/export', authenticate, authorize('audit:integrity'), exportValidation, ctrl.exportWithIntegrity);

module.exports = router;
