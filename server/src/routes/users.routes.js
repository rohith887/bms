const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const ctrl = require('../controllers/user.controller');
const { createUserValidation, updateUserValidation, deactivateUserValidation } = require('../validators/user.validator');

router.get('/', authenticate, authorize('users:list'), ctrl.listUsers);
router.get('/roles', authenticate, ctrl.getRoles);
router.get('/:userId', authenticate, authorize('users:read'), ctrl.getUserById);
router.post('/', authenticate, authorize('users:create'), createUserValidation, ctrl.createUser);
router.put('/:userId', authenticate, authorize('users:update'), updateUserValidation, ctrl.updateUser);
router.patch('/:userId/deactivate', authenticate, authorize('users:deactivate'), deactivateUserValidation, ctrl.deactivateUser);
router.patch('/:userId/activate', authenticate, authorize('users:activate'), ctrl.activateUser);
router.post('/:userId/unlock', authenticate, authorize('users:unlock'), ctrl.unlockUser);
router.post('/:userId/reset-password', authenticate, authorize('users:reset-password'), ctrl.resetPassword);
router.delete('/:userId', authenticate, authorize('users:delete'), ctrl.deleteUser);

module.exports = router;
