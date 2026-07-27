const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const ctrl = require('../controllers/dashboard.controller');

// GET /api/v1/dashboard — any authenticated role
router.get('/', authenticate, ctrl.getMetrics);

// GET /api/v1/dashboard/admin — Administrator + Manager aggregated dashboard (single call)
router.get('/admin', authenticate, authorize('Administrator', 'Manager'), ctrl.getAdminDashboard);

// GET /api/v1/dashboard/operator — any operator role
router.get('/operator', authenticate, ctrl.getOperatorDashboard);

// GET /api/v1/dashboard/operator-performance — Administrator + Manager only
router.get('/operator-performance', authenticate, authorize('Administrator', 'Manager'), ctrl.getOperatorPerformance);

// GET /api/v1/dashboard/live-operations — Administrator + Manager only
router.get('/live-operations', authenticate, authorize('Administrator', 'Manager'), ctrl.getLiveOperations);

module.exports = router;