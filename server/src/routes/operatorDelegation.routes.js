const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const ctrl = require('../controllers/operatorDelegation.controller');
const { createDelegationValidation, updateDelegationValidation, cancelDelegationValidation } = require('../validators/operatorDelegation.validator');

// POST /v1/delegation — Create a new delegation (Manager only)
router.post('/', authenticate, authorize('Manager'), createDelegationValidation, ctrl.createDelegation);

// PUT /v1/delegation/:id — Update an existing delegation (Manager only)
router.put('/:id', authenticate, authorize('Manager'), updateDelegationValidation, ctrl.updateDelegation);

// DELETE /v1/delegation/:id — Cancel an active delegation (Manager only)
router.delete('/:id', authenticate, authorize('Manager'), cancelDelegationValidation, ctrl.cancelDelegation);

// GET /v1/delegation/active — Get active delegations (Manager + Administrator)
router.get('/active', authenticate, authorize('Manager', 'Administrator'), ctrl.getActiveDelegations);

// GET /v1/delegation/summary — Dashboard stats (Manager + Administrator)
router.get('/summary', authenticate, authorize('Manager', 'Administrator'), ctrl.getDelegationSummary);

// GET /v1/delegation/operators — Get operators by role (Manager only)
router.get('/operators', authenticate, authorize('Manager'), ctrl.getOperatorsByRole);

// GET /v1/delegation — List all delegations (Manager only)
router.get('/', authenticate, authorize('Manager'), ctrl.listDelegations);

module.exports = router;
