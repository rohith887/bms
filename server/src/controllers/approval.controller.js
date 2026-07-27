const { validationResult } = require('express-validator');
const approvalService = require('../services/approval.service');
const { success } = require('../utils/responseBuilder');
const AppError = require('../utils/AppError');

const approvalController = {
  async createRequest(req, res, next) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, data: null, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', fields: errors.array() } });
      }

      const { operationType, targetEntity, targetId, requestPayload, reasonForChange } = req.body;
      const result = await approvalService.createRequest({
        requesterUserId: req.user.userId,
        operationType,
        targetEntity,
        targetId: targetId != null ? String(targetId) : null,
        requestPayload: requestPayload || {},
        reasonForChange: reasonForChange || null,
        ipAddress: req.ip,
        userAgent: req.get('user-agent') || '',
      });

      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },

  async getRequest(req, res, next) {
    try {
      const result = await approvalService.getRequest(parseInt(req.params.id, 10));
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async listRequests(req, res, next) {
    try {
      const { status, operationType, requestedBy, fromDate, toDate, search, page, pageSize } = req.query;
      const result = await approvalService.listRequests({
        status: status || null,
        operationType: operationType || null,
        requestedBy: requestedBy ? parseInt(requestedBy, 10) : null,
        fromDate: fromDate || null,
        toDate: toDate || null,
        search: search || null,
        page: page ? parseInt(page, 10) : 1,
        pageSize: pageSize ? parseInt(pageSize, 10) : 25,
      });
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async approveRequest(req, res, next) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, data: null, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', fields: errors.array() } });
      }

      const { signaturePassword, approvalReason } = req.body;
      const result = await approvalService.approveRequest({
        approvalRequestId: parseInt(req.params.id, 10),
        approverUserId: req.user.userId,
        signaturePassword,
        approvalReason: approvalReason || null,
        ipAddress: req.ip,
        userAgent: req.get('user-agent') || '',
      });

      res.json(success(result));
    } catch (e) { next(e); }
  },

  async rejectRequest(req, res, next) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, data: null, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', fields: errors.array() } });
      }

      const { approvalReason } = req.body;
      const result = await approvalService.rejectRequest({
        approvalRequestId: parseInt(req.params.id, 10),
        approverUserId: req.user.userId,
        approvalReason,
        ipAddress: req.ip,
        userAgent: req.get('user-agent') || '',
      });

      res.json(success(result));
    } catch (e) { next(e); }
  },

  async cancelRequest(req, res, next) {
    try {
      const result = await approvalService.cancelRequest({
        approvalRequestId: parseInt(req.params.id, 10),
        requesterUserId: req.user.userId,
        ipAddress: req.ip,
        userAgent: req.get('user-agent') || '',
      });

      res.json(success(result));
    } catch (e) { next(e); }
  },
};

module.exports = approvalController;
