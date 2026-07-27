const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const ctrl = require('../controllers/approval.controller');
const { createRequestValidation, approveRequestValidation, rejectRequestValidation } = require('../validators/approval.validator');

router.post('/requests', authenticate, authorize('approval:create'), createRequestValidation, ctrl.createRequest);
router.get('/requests', authenticate, authorize('approval:list'), ctrl.listRequests);
router.get('/requests/:id', authenticate, authorize('approval:read'), ctrl.getRequest);
router.post('/requests/:id/approve', authenticate, authorize('approval:approve'), approveRequestValidation, ctrl.approveRequest);
router.post('/requests/:id/reject', authenticate, authorize('approval:reject'), rejectRequestValidation, ctrl.rejectRequest);
router.post('/requests/:id/cancel', authenticate, authorize('approval:cancel'), ctrl.cancelRequest);

module.exports = router;
