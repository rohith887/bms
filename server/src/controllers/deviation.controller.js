const { validationResult } = require('express-validator');
const deviationService = require('../services/deviation.service');
const { success } = require('../utils/responseBuilder');
const applicationLogService = require('../services/applicationLog.service');

function log(req, action, entityId) {
  applicationLogService.logCrud({
    action,
    entity: 'DEVIATION',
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

const deviationController = {
  async createDeviation(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await deviationService.createDeviation(req.body, req.user.userId);
      log(req, 'DEVIATION_CREATED', result.deviationId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },

  async getDeviation(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await deviationService.getDeviation(parseInt(req.params.deviationId));
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async listDeviations(req, res, next) {
    try {
      const result = await deviationService.listDeviations(req.query);
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async updateDeviation(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await deviationService.updateDeviation(parseInt(req.params.deviationId), req.body, req.user.userId);
      log(req, 'DEVIATION_UPDATED', req.params.deviationId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async deleteDeviation(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await deviationService.deleteDeviation(parseInt(req.params.deviationId), req.user.userId);
      log(req, 'DEVIATION_DELETED', req.params.deviationId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async reportDeviation(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await deviationService.reportDeviation(parseInt(req.params.deviationId), req.user.userId, req.body, ip, ua);
      log(req, 'DEVIATION_REPORTED', req.params.deviationId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async qaReviewDeviation(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await deviationService.qaReviewDeviation(parseInt(req.params.deviationId), req.user.userId, req.body, ip, ua);
      log(req, 'DEVIATION_QA_REVIEWED', req.params.deviationId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async startInvestigation(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await deviationService.startInvestigation(parseInt(req.params.deviationId), req.user.userId, req.body, ip, ua);
      log(req, 'DEVIATION_INVESTIGATION_STARTED', req.params.deviationId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async completeRca(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await deviationService.completeRca(parseInt(req.params.deviationId), req.user.userId, req.body, ip, ua);
      log(req, 'DEVIATION_RCA_COMPLETED', req.params.deviationId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async defineCorrectiveAction(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await deviationService.defineCorrectiveAction(parseInt(req.params.deviationId), req.user.userId, req.body, ip, ua);
      log(req, 'DEVIATION_CORRECTIVE_ACTION_DEFINED', req.params.deviationId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async markCapaCreated(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await deviationService.markCapaCreated(parseInt(req.params.deviationId), req.user.userId, req.body, ip, ua);
      log(req, 'DEVIATION_CAPA_CREATED', req.params.deviationId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async submitForVerification(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await deviationService.submitForVerification(parseInt(req.params.deviationId), req.user.userId, req.body, ip, ua);
      log(req, 'DEVIATION_SUBMITTED_FOR_VERIFICATION', req.params.deviationId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async closeDeviation(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await deviationService.closeDeviation(parseInt(req.params.deviationId), req.user.userId, req.body, ip, ua);
      log(req, 'DEVIATION_CLOSED', req.params.deviationId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async cancelDeviation(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await deviationService.cancelDeviation(parseInt(req.params.deviationId), req.user.userId, req.body, ip, ua);
      log(req, 'DEVIATION_CANCELLED', req.params.deviationId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async getTimeline(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const items = await deviationService.getTimeline(parseInt(req.params.deviationId));
      res.json(success(items));
    } catch (e) { next(e); }
  },

  async addRelatedRecord(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await deviationService.addRelatedRecord(parseInt(req.params.deviationId), req.body);
      log(req, 'DEVIATION_RELATED_RECORD_ADDED', result.relatedRecordId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },

  async removeRelatedRecord(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await deviationService.removeRelatedRecord(parseInt(req.params.relatedRecordId));
      log(req, 'DEVIATION_RELATED_RECORD_REMOVED', req.params.relatedRecordId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async getDashboardKpis(req, res, next) {
    try {
      const kpis = await deviationService.getDashboardKpis();
      res.json(success(kpis));
    } catch (e) { next(e); }
  },
};

module.exports = deviationController;
