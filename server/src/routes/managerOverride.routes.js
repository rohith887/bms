const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const managerOverrideService = require('../services/managerOverride.service');
const { success } = require('../utils/responseBuilder');

router.post('/start', authenticate, authorize('Manager'), async (req, res, next) => {
  try {
    const { targetRole, binId, reason } = req.body;
    const { userId } = req.user;

    const result = await managerOverrideService.startOverride({
      managerId: userId,
      targetRole,
      binId: binId || null,
      reason: reason || null,
      ipAddress: req.ip,
      userAgent: req.get('user-agent') || null,
    });

    // 200 for idempotent resume, 201 for new creation
    const statusCode = result.resumed ? 200 : 201;
    res.status(statusCode).json(success(result));
  } catch (err) {
    // For ACTIVE_OVERRIDE_EXISTS, include the conflict data in the error response
    if (err.code === 'ACTIVE_OVERRIDE_EXISTS' && err.data) {
      return res.status(err.statusCode || 409).json({
        success: false,
        data: err.data,
        error: { code: err.code, message: err.message },
      });
    }
    next(err);
  }
});

router.post('/end', authenticate, authorize('Manager'), async (req, res, next) => {
  try {
    const { overrideId } = req.body;
    const { userId } = req.user;

    const result = await managerOverrideService.endOverride({
      managerId: userId,
      overrideId,
      ipAddress: req.ip,
      userAgent: req.get('user-agent') || null,
    });

    res.status(200).json(success(result));
  } catch (err) {
    next(err);
  }
});

router.get('/active', authenticate, authorize('Manager'), async (req, res, next) => {
  try {
    const { userId } = req.user;
    const overrides = await managerOverrideService.getActiveOverrides({ managerId: userId });
    res.status(200).json(success(overrides));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
