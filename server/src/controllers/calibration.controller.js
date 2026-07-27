const { validationResult } = require('express-validator');
const calService = require('../services/calibration.service');
const { success } = require('../utils/responseBuilder');
const applicationLogService = require('../services/applicationLog.service');

function log(req, action, entityId) {
  applicationLogService.logCrud({
    action,
    entity: 'Calibration',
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

const calController = {

  // --- Templates ---
  async createTemplate(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await calService.createTemplate(req.body, req.user.userId);
      log(req, 'CREATE_CAL_TEMPLATE', result.templateId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },

  async updateTemplate(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await calService.updateTemplate(parseInt(req.params.templateId), req.body, req.user.userId);
      log(req, 'UPDATE_CAL_TEMPLATE', req.params.templateId);
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async listTemplates(req, res, next) {
    try {
      const result = await calService.listTemplates(req.query);
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async getTemplate(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await calService.getTemplate(parseInt(req.params.templateId));
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async deactivateTemplate(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await calService.deactivateTemplate(parseInt(req.params.templateId), req.user.userId);
      log(req, 'DEACTIVATE_CAL_TEMPLATE', req.params.templateId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  // --- Calibrations ---
  async createCalibration(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await calService.createCalibration(req.body, req.user.userId);
      log(req, 'CREATE_CALIBRATION', result.calibrationId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },

  async getCalibration(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await calService.getCalibration(parseInt(req.params.calibrationId));
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async listCalibrations(req, res, next) {
    try {
      const result = await calService.listCalibrations(req.query);
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async submitCalibration(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await calService.submitCalibration(parseInt(req.params.calibrationId), req.user.userId, req.body, ip, ua);
      log(req, 'SUBMIT_CALIBRATION', req.params.calibrationId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async startCalibration(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await calService.startCalibration(parseInt(req.params.calibrationId), req.user.userId, req.body, ip, ua);
      log(req, 'START_CALIBRATION', req.params.calibrationId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async submitForApproval(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await calService.submitForApproval(parseInt(req.params.calibrationId), req.user.userId, req.body, ip, ua);
      log(req, 'SUBMIT_CALIBRATION_FOR_APPROVAL', req.params.calibrationId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async completeCalibration(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await calService.completeCalibration(
        parseInt(req.params.calibrationId), req.user.userId, req.body.approvalRequestId, ip, ua
      );
      log(req, 'COMPLETE_CALIBRATION', req.params.calibrationId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async rejectCalibration(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await calService.rejectCalibration(parseInt(req.params.calibrationId), req.user.userId, req.body.reason, ip, ua);
      log(req, 'REJECT_CALIBRATION', req.params.calibrationId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async makeEffective(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      const result = await calService.makeEffective(parseInt(req.params.calibrationId), req.user.userId, req.body, ip, ua);
      log(req, 'MAKE_CALIBRATION_EFFECTIVE', req.params.calibrationId);
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async cancelCalibration(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await calService.cancelCalibration(parseInt(req.params.calibrationId), req.user.userId, req.body, ip, ua);
      log(req, 'CANCEL_CALIBRATION', req.params.calibrationId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async reopenCalibration(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await calService.reopenCalibration(parseInt(req.params.calibrationId), req.user.userId, req.body, ip, ua);
      log(req, 'REOPEN_CALIBRATION', req.params.calibrationId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async scheduleRecal(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      const result = await calService.scheduleRecal(parseInt(req.params.calibrationId), req.user.userId, req.body, ip, ua);
      log(req, 'RECAL_SCHEDULED', result.calibrationId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },

  // --- Criteria Results ---
  async updateCriterionResult(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await calService.updateCriterionResult(parseInt(req.params.resultId), req.body);
      log(req, 'UPDATE_CRITERION_RESULT', req.params.resultId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async bulkUpdateCriteriaResults(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await calService.bulkUpdateCriteriaResults(
        parseInt(req.params.calibrationId), req.body.results, req.user.userId
      );
      log(req, 'BULK_UPDATE_RESULTS', req.params.calibrationId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  // --- Dashboard ---
  async getDashboardKpis(req, res, next) {
    try {
      const kpis = await calService.getDashboardKpis();
      res.json(success(kpis));
    } catch (e) { next(e); }
  },

  async getCalibrationsDue(req, res, next) {
    try {
      const items = await calService.getCalibrationsDue(parseInt(req.query.days) || 30);
      res.json(success(items));
    } catch (e) { next(e); }
  },

  async getCalibrationsDueForExpiry(req, res, next) {
    try {
      const items = await calService.getCalibrationsDueForExpiry(parseInt(req.query.days) || 30);
      res.json(success(items));
    } catch (e) { next(e); }
  },

  async getEquipmentCalHistory(req, res, next) {
    try {
      const items = await calService.getEquipmentCalHistory(req.params.equipType, parseInt(req.params.equipId));
      res.json(success(items));
    } catch (e) { next(e); }
  },

  async autoExpireCalibrations(req, res, next) {
    try {
      const result = await calService.autoExpireCalibrations();
      log(req, 'AUTO_EXPIRE_CALIBRATIONS', 'cron');
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async scheduleNextCalibration(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      const result = await calService.scheduleNextCalibration(
        parseInt(req.params.calibrationId), req.user.userId, ip, ua
      );
      log(req, 'SCHEDULE_NEXT_CALIBRATION', req.params.calibrationId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },

  // --- Attachments ---
  async createAttachment(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await calService.createAttachment(req.body, req.user.userId);
      log(req, 'CREATE_ATTACHMENT', result.attachmentId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },

  async listAttachments(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const items = await calService.listAttachments(req.params.entityType, parseInt(req.params.entityId));
      res.json(success(items));
    } catch (e) { next(e); }
  },

  async deleteAttachment(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await calService.deleteAttachment(parseInt(req.params.attachmentId));
      log(req, 'DELETE_ATTACHMENT', req.params.attachmentId);
      res.json(success(null));
    } catch (e) { next(e); }
  },
};

module.exports = calController;
