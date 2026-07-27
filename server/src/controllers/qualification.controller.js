const { validationResult } = require('express-validator');
const qualService = require('../services/qualification.service');
const { success } = require('../utils/responseBuilder');
const applicationLogService = require('../services/applicationLog.service');

function log(req, action, entityId) {
  applicationLogService.logCrud({
    action,
    entity: 'Qualification',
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

const qualController = {

  // --- Templates ---
  async createTemplate(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await qualService.createTemplate(req.body, req.user.userId);
      log(req, 'CREATE_TEMPLATE', result.templateId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },

  async updateTemplate(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await qualService.updateTemplate(parseInt(req.params.templateId), req.body, req.user.userId);
      log(req, 'UPDATE_TEMPLATE', req.params.templateId);
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async listTemplates(req, res, next) {
    try {
      const result = await qualService.listTemplates(req.query);
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async getTemplate(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await qualService.getTemplate(parseInt(req.params.templateId));
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async deactivateTemplate(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await qualService.deactivateTemplate(parseInt(req.params.templateId), req.user.userId);
      log(req, 'DEACTIVATE_TEMPLATE', req.params.templateId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async addCriterion(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await qualService.addCriterion(parseInt(req.params.templateId), req.body);
      log(req, 'ADD_CRITERION', result.criterionId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },

  async updateCriterion(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await qualService.updateCriterion(parseInt(req.params.criterionId), req.body);
      log(req, 'UPDATE_CRITERION', req.params.criterionId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async removeCriterion(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await qualService.removeCriterion(parseInt(req.params.criterionId));
      log(req, 'REMOVE_CRITERION', req.params.criterionId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  // --- Qualifications ---
  async createQualification(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await qualService.createQualification(req.body, req.user.userId);
      log(req, 'CREATE_QUALIFICATION', result.qualificationId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },

  async getQualification(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await qualService.getQualification(parseInt(req.params.qualificationId));
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async listQualifications(req, res, next) {
    try {
      const result = await qualService.listQualifications(req.query);
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async submitQualification(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await qualService.submitQualification(parseInt(req.params.qualificationId), req.user.userId, req.body, ip, ua);
      log(req, 'SUBMIT_QUALIFICATION', req.params.qualificationId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async startQualification(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await qualService.startQualification(parseInt(req.params.qualificationId), req.user.userId, req.body, ip, ua);
      log(req, 'START_QUALIFICATION', req.params.qualificationId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async submitForApproval(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await qualService.submitForApproval(parseInt(req.params.qualificationId), req.user.userId, req.body, ip, ua);
      log(req, 'SUBMIT_FOR_APPROVAL', req.params.qualificationId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async makeEffective(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      const result = await qualService.makeEffective(parseInt(req.params.qualificationId), req.user.userId, req.body, ip, ua);
      log(req, 'MAKE_EFFECTIVE', req.params.qualificationId);
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async cancelQualification(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await qualService.cancelQualification(parseInt(req.params.qualificationId), req.user.userId, req.body, ip, ua);
      log(req, 'CANCEL_QUALIFICATION', req.params.qualificationId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async reopenQualification(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      await qualService.reopenQualification(parseInt(req.params.qualificationId), req.user.userId, req.body, ip, ua);
      log(req, 'REOPEN_QUALIFICATION', req.params.qualificationId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async scheduleRequal(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const [ip, ua] = ipua(req);
      const result = await qualService.scheduleRequal(parseInt(req.params.qualificationId), req.user.userId, req.body, ip, ua);
      log(req, 'REQUAL_SCHEDULED', result.qualificationId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },

  // --- Criteria Results ---
  async updateCriterionResult(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await qualService.updateCriterionResult(parseInt(req.params.resultId), req.body);
      log(req, 'UPDATE_CRITERION_RESULT', req.params.resultId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async bulkUpdateCriteriaResults(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await qualService.bulkUpdateCriteriaResults(
        parseInt(req.params.qualificationId), req.body.results, req.user.userId
      );
      log(req, 'BULK_UPDATE_RESULTS', req.params.qualificationId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  // --- Dashboard ---
  async getDashboardKpis(req, res, next) {
    try {
      const kpis = await qualService.getDashboardKpis();
      res.json(success(kpis));
    } catch (e) { next(e); }
  },

  async getQualificationsDueForExpiry(req, res, next) {
    try {
      const items = await qualService.getQualificationsDueForExpiry(parseInt(req.query.days) || 30);
      res.json(success(items));
    } catch (e) { next(e); }
  },

  async getEquipmentQualHistory(req, res, next) {
    try {
      const items = await qualService.getEquipmentQualHistory(req.params.equipType, parseInt(req.params.equipId));
      res.json(success(items));
    } catch (e) { next(e); }
  },

  async autoExpireQualifications(req, res, next) {
    try {
      const result = await qualService.autoExpireQualifications();
      log(req, 'AUTO_EXPIRE_QUALIFICATIONS', 'cron');
      res.json(success(result));
    } catch (e) { next(e); }
  },

  // --- Attachments ---
  async createAttachment(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await qualService.createAttachment(req.body, req.user.userId);
      log(req, 'CREATE_ATTACHMENT', result.attachmentId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },

  async listAttachments(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const items = await qualService.listAttachments(
        req.params.entityType, parseInt(req.params.entityId), req.query.moduleType
      );
      res.json(success(items));
    } catch (e) { next(e); }
  },

async completeQualification(req, res, next) {
  try {
    const e = validate(req, res);
    if (e) return;

    const [ip, ua] = ipua(req);

    const result = await qualService.completeQualification(
      parseInt(req.params.qualificationId),
      req.user.userId,
      req.body.approvalRequestId,
      ip,
      ua
    );

    log(req, 'COMPLETE_QUALIFICATION', req.params.qualificationId);

    res.json(success(result));
  } catch (e) {
    next(e);
  }
},

async rejectQualification(req, res, next) {
  try {
    const e = validate(req, res);
    if (e) return;

    const [ip, ua] = ipua(req);

    await qualService.rejectQualification(
      parseInt(req.params.qualificationId),
      req.user.userId,
      req.body,
      ip,
      ua
    );

    log(req, 'REJECT_QUALIFICATION', req.params.qualificationId);

    res.json(success(null));
  } catch (e) {
    next(e);
  }
},

  async deleteAttachment(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await qualService.deleteAttachment(parseInt(req.params.attachmentId));
      log(req, 'DELETE_ATTACHMENT', req.params.attachmentId);
      res.json(success(null));
    } catch (e) { next(e); }
  },
};




module.exports = qualController;
