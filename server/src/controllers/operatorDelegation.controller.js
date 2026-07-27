const { validationResult } = require('express-validator');
const operatorDelegationService = require('../services/operatorDelegation.service');
const { success } = require('../utils/responseBuilder');

const operatorDelegationController = {
  /**
   * POST /v1/delegation — Create a new delegation
   */
  async createDelegation(req, res, next) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false, data: null,
          error: { code: 'VALIDATION_ERROR', message: 'Validation failed', fields: errors.array() },
        });
      }

      const { operatorId, actualRole, delegatedRole, source, reason, startsAt, expiresAt } = req.body;
      const { userId } = req.user;

      const result = await operatorDelegationService.createDelegation({
        managerId: userId,
        operatorId,
        actualRole,
        delegatedRole,
        source: source || 'MANUAL',
        reason,
        startsAt: startsAt || new Date().toISOString(),
        expiresAt,
        ipAddress: req.ip,
        userAgent: req.get('user-agent') || null,
      });

      res.status(201).json(success(result));
    } catch (err) {
      next(err);
    }
  },

  /**
   * PUT /v1/delegation/:id — Update an existing delegation
   */
  async updateDelegation(req, res, next) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false, data: null,
          error: { code: 'VALIDATION_ERROR', message: 'Validation failed', fields: errors.array() },
        });
      }

      const { id } = req.params;
      const { delegatedRole, reason, expiresAt } = req.body;
      const { userId } = req.user;

      const result = await operatorDelegationService.updateDelegation({
        delegationId: parseInt(id, 10),
        managerId: userId,
        delegatedRole,
        reason,
        expiresAt,
        ipAddress: req.ip,
        userAgent: req.get('user-agent') || null,
      });

      res.status(200).json(success(result));
    } catch (err) {
      next(err);
    }
  },

  /**
   * DELETE /v1/delegation/:id — Cancel an active delegation
   */
  async cancelDelegation(req, res, next) {
    try {
      const { id } = req.params;
      const { userId } = req.user;

      const result = await operatorDelegationService.cancelDelegation({
        delegationId: parseInt(id, 10),
        managerId: userId,
        ipAddress: req.ip,
        userAgent: req.get('user-agent') || null,
      });

      res.status(200).json(success(result));
    } catch (err) {
      next(err);
    }
  },

  /**
   * GET /v1/delegation — List all delegations
   */
  async listDelegations(req, res, next) {
    try {
      const { status, operatorId, managerId } = req.query;
      const result = await operatorDelegationService.listDelegations({ status, operatorId, managerId });
      res.status(200).json(success(result));
    } catch (err) {
      next(err);
    }
  },


  async getActiveDelegations(req, res, next) {
    try {
      const result = await operatorDelegationService.getActiveDelegations();
      res.status(200).json(success(result));
    } catch (err) {
      next(err);
    }
  },

  /**
   * GET /v1/delegation/summary — Dashboard stats
   */
  async getDelegationSummary(req, res, next) {
    try {
      const result = await operatorDelegationService.getDelegationSummary();
      res.status(200).json(success(result));
    } catch (err) {
      next(err);
    }
  },

  /**
   * GET /v1/delegation/operators — Get operators by role
   */
  async getOperatorsByRole(req, res, next) {
    try {
      const { role } = req.query;
      const result = await operatorDelegationService.getOperatorsByRole(role);
      res.status(200).json(success(result));
    } catch (err) {
      next(err);
    }
  },
};

module.exports = operatorDelegationController;
