const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const ctrl = require('../controllers/securityDashboard.controller');

router.get('/', authenticate, authorize('security:dashboard'), ctrl.getDashboard);

module.exports = router;
