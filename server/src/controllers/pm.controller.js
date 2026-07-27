const { validationResult } = require('express-validator');
const pmService = require('../services/pm.service');
const { success } = require('../utils/responseBuilder');
const applicationLogService = require('../services/applicationLog.service');

function log(req, action, entityId) {
  applicationLogService.logCrud({
    action,
    entity: 'PM',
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

const pmController = {

  async createTemplate(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await pmService.createTemplate(req.body, req.user.userId);
      log(req, 'CREATE_PM_TEMPLATE', result.templateId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },

  async updateTemplate(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await pmService.updateTemplate(parseInt(req.params.templateId), req.body, req.user.userId);
      log(req, 'UPDATE_PM_TEMPLATE', req.params.templateId);
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async listTemplates(req, res, next) {
    try {
      const result = await pmService.listTemplates(req.query);
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async getTemplate(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await pmService.getTemplate(parseInt(req.params.templateId));
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async deactivateTemplate(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await pmService.deactivateTemplate(parseInt(req.params.templateId), req.user.userId);
      log(req, 'DEACTIVATE_PM_TEMPLATE', req.params.templateId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async addCriterion(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await pmService.addCriterion(parseInt(req.params.templateId), req.body);
      log(req, 'ADD_PM_CRITERION', result.criterionId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },

  async updateCriterion(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await pmService.updateCriterion(parseInt(req.params.criterionId), req.body);
      log(req, 'UPDATE_PM_CRITERION', req.params.criterionId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async removeCriterion(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await pmService.removeCriterion(parseInt(req.params.criterionId));
      log(req, 'REMOVE_PM_CRITERION', req.params.criterionId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async createPm(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await pmService.createPm(req.body, req.user.userId);
      log(req, 'CREATE_PM', result.pmId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },

  async getPm(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await pmService.getPm(parseInt(req.params.pmId));
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async listPms(req, res, next) {
    try {
      const result = await pmService.listPms(req.query);
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async submitPm(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await pmService.submitPm(parseInt(req.params.pmId), req.user.userId, req.body, ip, ua);
      log(req, 'SUBMIT_PM', req.params.pmId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async startPm(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await pmService.startPm(parseInt(req.params.pmId), req.user.userId, req.body, ip, ua);
      log(req, 'START_PM', req.params.pmId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async submitForApproval(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await pmService.submitForApproval(parseInt(req.params.pmId), req.user.userId, req.body, ip, ua);
      log(req, 'SUBMIT_PM_FOR_APPROVAL', req.params.pmId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async completePm(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await pmService.completePm(
        parseInt(req.params.pmId), req.user.userId, req.body.approvalRequestId, ip, ua
      );
      log(req, 'COMPLETE_PM', req.params.pmId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async rejectPm(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await pmService.rejectPm(parseInt(req.params.pmId), req.user.userId, req.body.reason, ip, ua);
      log(req, 'REJECT_PM', req.params.pmId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async cancelPm(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await pmService.cancelPm(parseInt(req.params.pmId), req.user.userId, req.body, ip, ua);
      log(req, 'CANCEL_PM', req.params.pmId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async reopenPm(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await pmService.reopenPm(parseInt(req.params.pmId), req.user.userId, req.body, ip, ua);
      log(req, 'REOPEN_PM', req.params.pmId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async updateCriterionResult(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await pmService.updateCriterionResult(parseInt(req.params.resultId), req.body);
      log(req, 'UPDATE_PM_CRITERION_RESULT', req.params.resultId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async bulkUpdateCriteriaResults(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await pmService.bulkUpdateCriteriaResults(
        parseInt(req.params.pmId), req.body.results, req.user.userId
      );
      log(req, 'BULK_UPDATE_PM_RESULTS', req.params.pmId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async getDashboardKpis(req, res, next) {
    try {
      const kpis = await pmService.getDashboardKpis();
      res.json(success(kpis));
    } catch (e) { next(e); }
  },

  async getPmsDue(req, res, next) {
    try {
      const items = await pmService.getPmsDue(parseInt(req.query.days) || 30);
      res.json(success(items));
    } catch (e) { next(e); }
  },

  async getEquipmentPmHistory(req, res, next) {
    try {
      const items = await pmService.getEquipmentPmHistory(req.params.equipType, parseInt(req.params.equipId));
      res.json(success(items));
    } catch (e) { next(e); }
  },

  async scheduleNextPm(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      const result = await pmService.scheduleNextPm(
        parseInt(req.params.pmId), req.user.userId, ip, ua
      );
      log(req, 'SCHEDULE_NEXT_PM', req.params.pmId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },

  async createAttachment(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await pmService.createAttachment(req.body, req.user.userId);
      log(req, 'CREATE_PM_ATTACHMENT', result.attachmentId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },

  async listAttachments(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const items = await pmService.listAttachments(req.params.entityType, parseInt(req.params.entityId));
      res.json(success(items));
    } catch (e) { next(e); }
  },

  async deleteAttachment(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await pmService.deleteAttachment(parseInt(req.params.attachmentId));
      log(req, 'DELETE_PM_ATTACHMENT', req.params.attachmentId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async addPart(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await pmService.addPart(parseInt(req.params.pmId), req.body);
      log(req, 'ADD_PM_PART', result.partId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },

  async removePart(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await pmService.removePart(parseInt(req.params.partId));
      log(req, 'REMOVE_PM_PART', req.params.partId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async addConsumable(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await pmService.addConsumable(parseInt(req.params.pmId), req.body);
      log(req, 'ADD_PM_CONSUMABLE', result.consumableId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },

  async removeConsumable(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await pmService.removeConsumable(parseInt(req.params.consumableId));
      log(req, 'REMOVE_PM_CONSUMABLE', req.params.consumableId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async getPmPartsAndConsumables(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await pmService.getPmPartsAndConsumables(parseInt(req.params.pmId));
      res.json(success(result));
    } catch (e) { next(e); }
  },
};

module.exports = pmController;
