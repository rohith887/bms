const { validationResult } = require('express-validator');
const changeControlService = require('../services/changeControl.service');
const { success } = require('../utils/responseBuilder');
const applicationLogService = require('../services/applicationLog.service');

function log(req, action, entityId) {
  applicationLogService.logCrud({
    action,
    entity: 'CHANGE_CONTROL',
    entityId: String(entityId),
    userId: req.user.userId,
    username: req.user.fullName,
    requestId: req.requestId,
  });
}

function validate(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false, data: null,
      error: { code: 'VALIDATION_ERROR', message: 'Validation failed', fields: errors.array() },
    });
  }
  return null;
}

function ipua(req) {
  return [req.ip, req.get('user-agent') || ''];
}

const changeControlController = {
  async createChangeRequest(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await changeControlService.createChangeRequest(req.body, req.user.userId);
      log(req, 'CHANGE_CREATED', result.changeId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },

  async getChangeRequest(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await changeControlService.getChangeRequest(parseInt(req.params.changeId));
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async listChangeRequests(req, res, next) {
    try {
      const result = await changeControlService.listChangeRequests(req.query);
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async updateChangeRequest(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await changeControlService.updateChangeRequest(parseInt(req.params.changeId), req.body, req.user.userId);
      log(req, 'CHANGE_UPDATED', req.params.changeId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async deleteChangeRequest(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await changeControlService.deleteChangeRequest(parseInt(req.params.changeId), req.user.userId);
      log(req, 'CHANGE_DELETED', req.params.changeId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async submitChangeRequest(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await changeControlService.submitChangeRequest(parseInt(req.params.changeId), req.user.userId, req.body, ip, ua);
      log(req, 'CHANGE_SUBMITTED', req.params.changeId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async performImpactAssessment(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await changeControlService.performImpactAssessment(parseInt(req.params.changeId), req.user.userId, req.body, ip, ua);
      log(req, 'CHANGE_IMPACT_ASSESSED', req.params.changeId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async performRiskAssessment(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await changeControlService.performRiskAssessment(parseInt(req.params.changeId), req.user.userId, req.body, ip, ua);
      log(req, 'CHANGE_RISK_ASSESSED', req.params.changeId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async submitForApproval(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await changeControlService.submitForApproval(parseInt(req.params.changeId), req.user.userId, req.body, ip, ua);
      log(req, 'CHANGE_SUBMITTED_FOR_APPROVAL', req.params.changeId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async startImplementation(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await changeControlService.startImplementation(parseInt(req.params.changeId), req.user.userId, req.body, ip, ua);
      log(req, 'CHANGE_IMPLEMENTATION_STARTED', req.params.changeId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async completeImplementation(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await changeControlService.completeImplementation(parseInt(req.params.changeId), req.user.userId, req.body, ip, ua);
      log(req, 'CHANGE_IMPLEMENTATION_COMPLETED', req.params.changeId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async completeVerification(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await changeControlService.completeVerification(parseInt(req.params.changeId), req.user.userId, req.body, ip, ua);
      log(req, 'CHANGE_VERIFICATION_COMPLETED', req.params.changeId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async completeEffectivenessReview(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await changeControlService.completeEffectivenessReview(parseInt(req.params.changeId), req.user.userId, req.body, ip, ua);
      log(req, 'CHANGE_EFFECTIVENESS_CONFIRMED', req.params.changeId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async cancelChangeRequest(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await changeControlService.cancelChangeRequest(parseInt(req.params.changeId), req.user.userId, req.body, ip, ua);
      log(req, 'CHANGE_CANCELLED', req.params.changeId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async getTimeline(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const items = await changeControlService.getTimeline(parseInt(req.params.changeId));
      res.json(success(items));
    } catch (e) { next(e); }
  },

  async addRelatedRecord(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await changeControlService.addRelatedRecord(parseInt(req.params.changeId), req.body);
      log(req, 'ADD_RELATED_RECORD', result.relatedRecordId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },

  async removeRelatedRecord(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await changeControlService.removeRelatedRecord(parseInt(req.params.relatedRecordId));
      log(req, 'REMOVE_RELATED_RECORD', req.params.relatedRecordId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async getDashboardKpis(req, res, next) {
    try {
      const kpis = await changeControlService.getDashboardKpis();
      res.json(success(kpis));
    } catch (e) { next(e); }
  },
};

module.exports = changeControlController;
