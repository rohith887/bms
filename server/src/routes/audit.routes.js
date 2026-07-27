const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const ctrl = require('../controllers/audit.controller');

// GET /api/v1/audit/history — Administrator + Manager
router.get('/history', authenticate, authorize('Administrator', 'Manager'), ctrl.getAuditHistory);

// GET /api/v1/audit/log — Administrator + Manager (frontend audit trail page)
router.get('/log', authenticate, authorize('Administrator', 'Manager'), ctrl.getAuditLog);

// GET /api/v1/audit/bin-history — Administrator + Manager (frontend bin history page)
router.get('/bin-history', authenticate, authorize('Administrator', 'Manager'), ctrl.getBinHistory);

// GET /api/v1/audit/action-types — Administrator + Manager (filter dropdown)
router.get('/action-types', authenticate, authorize('Administrator', 'Manager'), ctrl.getActionTypes);

// GET /api/v1/audit/actors — Administrator + Manager (filter dropdown)
router.get('/actors', authenticate, authorize('Administrator', 'Manager'), ctrl.getActors);

module.exports = router;