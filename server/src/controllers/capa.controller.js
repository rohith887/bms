const { validationResult } = require('express-validator');
const capaService = require('../services/capa.service');
const { success } = require('../utils/responseBuilder');
const applicationLogService = require('../services/applicationLog.service');

function log(req, action, entityId) {
  applicationLogService.logCrud({
    action,
    entity: 'CAPA',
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

const capaController = {
  async createCapa(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await capaService.createCapa(req.body, req.user.userId);
      log(req, 'CAPA_CREATED', result.capaId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },

  async getCapa(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await capaService.getCapa(parseInt(req.params.capaId));
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async listCapas(req, res, next) {
    try {
      const result = await capaService.listCapas(req.query);
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async updateCapa(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await capaService.updateCapa(parseInt(req.params.capaId), req.body, req.user.userId);
      log(req, 'CAPA_UPDATED', req.params.capaId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async deleteCapa(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await capaService.deleteCapa(parseInt(req.params.capaId), req.user.userId);
      log(req, 'CAPA_DELETED', req.params.capaId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async assignCapa(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await capaService.assignCapa(parseInt(req.params.capaId), req.user.userId, req.body, ip, ua);
      log(req, 'CAPA_ASSIGNED', req.params.capaId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async confirmRootCause(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await capaService.confirmRootCause(parseInt(req.params.capaId), req.user.userId, req.body, ip, ua);
      log(req, 'CAPA_ROOT_CAUSE_CONFIRMED', req.params.capaId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async defineActionPlan(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await capaService.defineActionPlan(parseInt(req.params.capaId), req.user.userId, req.body, ip, ua);
      log(req, 'CAPA_ACTION_PLAN_DEFINED', req.params.capaId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async submitForApproval(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await capaService.submitForApproval(parseInt(req.params.capaId), req.user.userId, req.body, ip, ua);
      log(req, 'CAPA_SUBMITTED_FOR_APPROVAL', req.params.capaId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async startImplementation(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await capaService.startImplementation(parseInt(req.params.capaId), req.user.userId, req.body, ip, ua);
      log(req, 'CAPA_IMPLEMENTATION_STARTED', req.params.capaId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async completeImplementation(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await capaService.completeImplementation(parseInt(req.params.capaId), req.user.userId, req.body, ip, ua);
      log(req, 'CAPA_IMPLEMENTATION_COMPLETED', req.params.capaId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async completeVerification(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await capaService.completeVerification(parseInt(req.params.capaId), req.user.userId, req.body, ip, ua);
      log(req, 'CAPA_VERIFICATION_COMPLETED', req.params.capaId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async effectivenessReview(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await capaService.effectivenessReview(parseInt(req.params.capaId), req.user.userId, req.body, ip, ua);
      log(req, 'CAPA_EFFECTIVENESS_REVIEWED', req.params.capaId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async closeCapa(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await capaService.closeCapa(parseInt(req.params.capaId), req.user.userId, req.body, ip, ua);
      log(req, 'CAPA_CLOSED', req.params.capaId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async cancelCapa(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await capaService.cancelCapa(parseInt(req.params.capaId), req.user.userId, req.body, ip, ua);
      log(req, 'CAPA_CANCELLED', req.params.capaId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async getTimeline(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const items = await capaService.getTimeline(parseInt(req.params.capaId));
      res.json(success(items));
    } catch (e) { next(e); }
  },

  async getTasks(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const items = await capaService.getTasks(parseInt(req.params.capaId));
      res.json(success(items));
    } catch (e) { next(e); }
  },

  async createTask(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      req.body.userId = req.user.userId;
      const result = await capaService.createTask(parseInt(req.params.capaId), req.body);
      log(req, 'CAPA_TASK_CREATED', result.taskId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },

  async updateTask(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      req.body.userId = req.user.userId;
      await capaService.updateTask(parseInt(req.params.taskId), req.body);
      log(req, 'CAPA_TASK_UPDATED', req.params.taskId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async deleteTask(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await capaService.deleteTask(parseInt(req.params.taskId));
      log(req, 'CAPA_TASK_DELETED', req.params.taskId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async addRelatedRecord(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await capaService.addRelatedRecord(parseInt(req.params.capaId), req.body);
      log(req, 'CAPA_RELATED_RECORD_ADDED', result.relatedRecordId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },

  async removeRelatedRecord(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await capaService.removeRelatedRecord(parseInt(req.params.relatedRecordId));
      log(req, 'CAPA_RELATED_RECORD_REMOVED', req.params.relatedRecordId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async getDashboardKpis(req, res, next) {
    try {
      const kpis = await capaService.getDashboardKpis();
      res.json(success(kpis));
    } catch (e) { next(e); }
  },
};

module.exports = capaController;
