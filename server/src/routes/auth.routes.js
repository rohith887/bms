const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const { loginValidation } = require('../validators/auth.validator');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const rateLimiter = require('../middleware/rateLimiter');

router.use(rateLimiter);

router.post('/login', loginValidation, authController.login);
router.post('/refresh', authController.refresh);
router.post('/logout', authenticate, authController.logout);
router.post('/change-password', authenticate, require('../validators/auth.validator').changePasswordValidation, authController.changePassword);
router.post('/logout-all', authenticate, authController.logoutAll);

router.post('/sessions/list', authenticate, authorize('Administrator'), require('../validators/auth.validator').listSessionsValidation, authController.listSessions);
router.get('/sessions/stats', authenticate, authorize('Administrator'), authController.getSessionStats);
router.get('/sessions/:id', authenticate, authorize('Administrator'), authController.getSession);
router.post('/sessions/:id/revoke', authenticate, authorize('Administrator'), require('../validators/auth.validator').revokeSessionValidation, authController.revokeSession);
router.post('/sessions/revoke-others', authenticate, authorize('Administrator'), require('../validators/auth.validator').revokeOtherSessionsValidation, authController.revokeOtherSessions);

module.exports = router;