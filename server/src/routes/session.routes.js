const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const ctrl = require('../controllers/session.controller');

router.post('/check-recovery', authenticate, authorize('session:read'), ctrl.checkRecovery);
router.post('/update-status', authenticate, authorize('session:read'), ctrl.updateStatus);
router.post('/cancel', authenticate, authorize('session:read'), ctrl.cancelSession);
router.post('/heartbeat', authenticate, authorize('session:read'), ctrl.heartbeat);
router.post('/log-activity', authenticate, authorize('session:read'), ctrl.logActivity);

module.exports = router;
