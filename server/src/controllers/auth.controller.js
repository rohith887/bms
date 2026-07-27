const { validationResult } = require('express-validator');
const authService = require('../services/auth.service');
const { success } = require('../utils/responseBuilder');
const AppError = require('../utils/AppError');
const applicationLogService = require('../services/applicationLog.service');

const authController = {
  async login(req, res, next) {
    const username = req.body?.username || 'unknown';
    const requestId = req.requestId;
    const ipAddress = req.ip;
    const userAgent = req.get('user-agent') || '';
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        applicationLogService.logAuth({
          action: 'LOGIN', username, success: false, requestId, ipAddress, userAgent,
          metadata: { reason: 'VALIDATION_ERROR' },
        });
        const err = new AppError(400, 'VALIDATION_ERROR', 'Validation failed');
        err.errors = errors.array();
        throw err;
      }
      const { password } = req.body;
      const result = await authService.login(username, password, ipAddress, userAgent);

      applicationLogService.logAuth({
        action: 'LOGIN',
        userId: result.user?.userId,
        username: result.user?.fullName || username,
        success: true,
        requestId,
        ipAddress,
        userAgent,
      });

      res.cookie('refreshToken', result.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 24 * 60 * 60 * 1000,
        path: '/api/v1/auth',
      });
      res.status(200).json(success({ accessToken: result.accessToken, user: result.user }));
    } catch (err) {
      if (err.statusCode !== 400) {
        const action = err.code === 'AUTH_ACCOUNT_LOCKED' ? 'ACCOUNT_LOCKED' : 'LOGIN';
        applicationLogService.logAuth({
          action, username, success: false, requestId, ipAddress, userAgent,
          metadata: { error: err.message, errorCode: err.code },
        });
      }
      next(err);
    }
  },

  async refresh(req, res, next) {
    try {
      const tokenHash = req.cookies?.refreshToken;
      if (!tokenHash) {
          throw new AppError(401, 'AUTH_UNAUTHORIZED', 'No refresh token provided');
      }
      const result = await authService.refresh(tokenHash);
      res.cookie('refreshToken', result.refreshToken, {
        httpOnly: true, secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict', maxAge: 24 * 60 * 60 * 1000, path: '/api/v1/auth',
      });
      res.status(200).json(success({ accessToken: result.accessToken }));
    } catch (err) { next(err); }
  },

  async changePassword(req, res, next) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        const err = new AppError(400, 'VALIDATION_ERROR', 'Validation failed');
        err.errors = errors.array();
        throw err;
      }
      const { currentPassword, newPassword } = req.body;
      const result = await authService.changePassword(
        req.user.userId, currentPassword, newPassword, req.ip, req.get('user-agent') || ''
      );

      applicationLogService.logAuth({
        action: 'PASSWORD_CHANGE',
        userId: req.user.userId,
        username: req.user.fullName,
        success: true,
        requestId: req.requestId,
        ipAddress: req.ip,
        userAgent: req.get('user-agent') || '',
      });

      res.status(200).json(success({ accessToken: result.accessToken }));
    } catch (err) { next(err); }
  },

  async logout(req, res, next) {
    try {
      const userId = req.user.userId;
      const username = req.user.fullName || req.user.username || null;
      const tokenHash = req.cookies?.refreshToken;
      if (tokenHash) {
          await authService.logout(userId, tokenHash);
        } else {
        }

      applicationLogService.logAuth({
        action: 'LOGOUT',
        userId,
        username,
        success: true,
        requestId: req.requestId,
        ipAddress: req.ip,
        userAgent: req.get('user-agent') || '',
      });

      res.clearCookie('refreshToken', { path: '/api/v1/auth' });
      res.status(200).json(success({ message: 'Logged out successfully' }));
    } catch (err) { next(err); }
  },

  async logoutAll(req, res, next) {
    try {
      const userId = req.user.userId;
      const result = await authService.logoutAll(userId);

      applicationLogService.logAuth({
        action: 'LOGOUT_ALL',
        userId,
        username: req.user.fullName,
        success: true,
        requestId: req.requestId,
        ipAddress: req.ip,
        userAgent: req.get('user-agent') || '',
      });

      res.clearCookie('refreshToken', { path: '/api/v1/auth' });
      res.status(200).json(success({ message: 'Logged out of all sessions', sessionsRevoked: result.count }));
    } catch (err) { next(err); }
  },

  async listSessions(req, res, next) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        const err = new AppError(400, 'VALIDATION_ERROR', 'Validation failed');
        err.errors = errors.array();
        throw err;
      }
      const { scope, status, search, fromDate, toDate, includeArchived, page, pageSize } = req.body;
      const effectiveScope = scope === 'self' ? 'self' : 'admin';
      const effectiveUserId = effectiveScope === 'self' ? req.user.userId : undefined;
      const result = await authService.listAuthSessions({
        userId: effectiveUserId,
        scope: effectiveScope,
        status,
        search,
        fromDate,
        toDate,
        includeArchived,
        page,
        pageSize,
      });
      res.status(200).json(success(result));
    } catch (err) { next(err); }
  },

  async getSession(req, res, next) {
    try {
      const { id } = req.params;
      if (!id) throw new AppError(400, 'VALIDATION_ERROR', 'Session ID is required');
      const session = await authService.getAuthSessionDetail(id, req.user.userId);
      res.status(200).json(success(session));
    } catch (err) { next(err); }
  },

  async revokeSession(req, res, next) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        const err = new AppError(400, 'VALIDATION_ERROR', 'Validation failed');
        err.errors = errors.array();
        throw err;
      }
      const { id } = req.params;
      if (!id) throw new AppError(400, 'VALIDATION_ERROR', 'Session ID is required');
      const { reason, signaturePassword } = req.body;
      const result = await authService.revokeAuthSession(id, req.user.userId, {
        reason,
        signaturePassword,
        ipAddress: req.ip,
        userAgent: req.get('user-agent') || '',
      });
      res.status(200).json(success(result));
    } catch (err) { next(err); }
  },

  async revokeOtherSessions(req, res, next) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        const err = new AppError(400, 'VALIDATION_ERROR', 'Validation failed');
        err.errors = errors.array();
        throw err;
      }
      const tokenHash = req.cookies?.refreshToken;
      const { reason, signaturePassword } = req.body;
      const result = await authService.revokeOtherAuthSessions(req.user.userId, tokenHash, {
        reason,
        signaturePassword,
        ipAddress: req.ip,
        userAgent: req.get('user-agent') || '',
      });
      res.status(200).json(success(result));
    } catch (err) { next(err); }
  },

  async getSessionStats(req, res, next) {
    try {
      const stats = await authService.getAuthSessionStats();
      res.status(200).json(success(stats));
    } catch (err) { next(err); }
  },
};

module.exports = authController;