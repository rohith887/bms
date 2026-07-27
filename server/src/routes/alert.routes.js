const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const ctrl = require('../controllers/alert.controller');

// GET /api/v1/alerts — Administrator + Manager (with optional query filters)
router.get('/', authenticate, authorize('Administrator', 'Manager'), ctrl.getAlerts);

// GET /api/v1/alerts/counts — Administrator + Manager severity counts
router.get('/counts', authenticate, authorize('Administrator', 'Manager'), ctrl.getSeverityCounts);

// PATCH /api/v1/alerts/:alertId/acknowledge
router.patch('/:alertId/acknowledge', authenticate, authorize('Administrator'), ctrl.acknowledgeAlert);

// PATCH /api/v1/alerts/:alertId/assign
router.patch('/:alertId/assign', authenticate, authorize('Administrator'), ctrl.assignAlert);

// PATCH /api/v1/alerts/:alertId/resolve
router.patch('/:alertId/resolve', authenticate, authorize('Administrator'), ctrl.resolveAlert);

module.exports = router;