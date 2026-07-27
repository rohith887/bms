const { validationResult } = require('express-validator');
const riskService = require('../services/risk.service');
const { success } = require('../utils/responseBuilder');
const applicationLogService = require('../services/applicationLog.service');

function log(req, action, entityId) {
  applicationLogService.logCrud({
    action,
    entity: 'RISK',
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

const riskController = {
  async createRisk(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await riskService.createRisk(req.body, req.user.userId);
      log(req, 'RISK_CREATED', result.riskId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },

  async getRisk(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await riskService.getRisk(parseInt(req.params.riskId));
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async listRisks(req, res, next) {
    try {
      const result = await riskService.listRisks(req.query);
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async updateRisk(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await riskService.updateRisk(parseInt(req.params.riskId), req.body, req.user.userId);
      log(req, 'RISK_UPDATED', req.params.riskId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async submitAssessment(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await riskService.submitAssessment(parseInt(req.params.riskId), req.user.userId, req.body.reason, ...ipua(req));
      log(req, 'RISK_SUBMIT_ASSESSMENT', req.params.riskId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async planMitigation(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const { mitigationStrategy, mitigationPlan, reason } = req.body;
      await riskService.planMitigation(parseInt(req.params.riskId), req.user.userId, mitigationStrategy, mitigationPlan, reason, ...ipua(req));
      log(req, 'RISK_PLAN_MITIGATION', req.params.riskId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async implementMitigation(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await riskService.implementMitigation(parseInt(req.params.riskId), req.user.userId, req.body.reason, ...ipua(req));
      log(req, 'RISK_IMPLEMENT_MITIGATION', req.params.riskId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async reviewResidualRisk(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const { residualSeverity, residualOccurrence, residualDetectability, acceptanceJustification, reason } = req.body;
      await riskService.reviewResidualRisk(
        parseInt(req.params.riskId), req.user.userId,
        residualSeverity, residualOccurrence, residualDetectability,
        acceptanceJustification, reason, ...ipua(req)
      );
      log(req, 'RISK_RESIDUAL_REVIEW', req.params.riskId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async acceptRisk(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const { signaturePassword, acceptanceJustification, reviewFrequency } = req.body;
      await riskService.acceptRisk(
        parseInt(req.params.riskId), req.user.userId,
        signaturePassword, acceptanceJustification, reviewFrequency, ...ipua(req)
      );
      log(req, 'RISK_ACCEPTED', req.params.riskId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async rejectRisk(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await riskService.rejectRisk(parseInt(req.params.riskId), req.user.userId, req.body.reason, ...ipua(req));
      log(req, 'RISK_REJECTED', req.params.riskId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async startMonitoring(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await riskService.startMonitoring(parseInt(req.params.riskId), req.user.userId, req.body.reviewFrequency, req.body.reason, ...ipua(req));
      log(req, 'RISK_MONITORING_STARTED', req.params.riskId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async performReview(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const { residualSeverity, residualOccurrence, residualDetectability, reviewNotes, isAccepted, acceptanceJustification, reviewFrequency } = req.body;
      await riskService.performReview(
        parseInt(req.params.riskId), req.user.userId,
        residualSeverity, residualOccurrence, residualDetectability,
        reviewNotes, isAccepted, acceptanceJustification, reviewFrequency, ...ipua(req)
      );
      log(req, 'RISK_REVIEW_PERFORMED', req.params.riskId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async closeRisk(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await riskService.closeRisk(parseInt(req.params.riskId), req.user.userId, req.body.signaturePassword, req.body.closingNotes, ...ipua(req));
      log(req, 'RISK_CLOSED', req.params.riskId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async cancelRisk(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await riskService.cancelRisk(parseInt(req.params.riskId), req.user.userId, req.body.reason, ...ipua(req));
      log(req, 'RISK_CANCELLED', req.params.riskId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async reopenRisk(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await riskService.reopenRisk(parseInt(req.params.riskId), req.user.userId, req.body.reason, ...ipua(req));
      log(req, 'RISK_REOPENED', req.params.riskId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async createTask(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await riskService.createRiskTask(parseInt(req.params.riskId), req.body, req.user.userId);
      log(req, 'RISK_TASK_CREATED', result.taskId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },

  async updateTask(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await riskService.updateRiskTask(parseInt(req.params.taskId), req.body);
      log(req, 'RISK_TASK_UPDATED', req.params.taskId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async completeTask(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await riskService.completeRiskTask(parseInt(req.params.taskId), req.user.userId, req.body.completionNotes);
      log(req, 'RISK_TASK_COMPLETED', req.params.taskId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async skipTask(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await riskService.skipRiskTask(parseInt(req.params.taskId), req.user.userId, req.body.reason);
      log(req, 'RISK_TASK_SKIPPED', req.params.taskId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async addRelatedRecord(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await riskService.addRelatedRecord(parseInt(req.params.riskId), req.body, req.user.userId);
      log(req, 'RISK_RELATED_RECORD_ADDED', req.params.riskId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },

  async removeRelatedRecord(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await riskService.removeRelatedRecord(parseInt(req.params.relatedRecordId), req.user.userId);
      log(req, 'RISK_RELATED_RECORD_REMOVED', req.params.relatedRecordId);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  async getDashboardKpis(req, res, next) {
    try {
      const result = await riskService.getDashboardKpis();
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async getHeatMap(req, res, next) {
    try {
      const result = await riskService.getHeatMap();
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async getTrendReport(req, res, next) {
    try {
      const result = await riskService.getTrendReport(req.query.months);
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async getUpcomingReviews(req, res, next) {
    try {
      const result = await riskService.getUpcomingReviews(req.query.daysAhead);
      res.json(success(result));
    } catch (e) { next(e); }
  },

  async getReviewHistory(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await riskService.getReviewHistory(parseInt(req.params.riskId));
      res.json(success(result));
    } catch (e) { next(e); }
  },
};

module.exports = riskController;
