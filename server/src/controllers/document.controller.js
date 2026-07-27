const { validationResult } = require('express-validator');
const documentService = require('../services/document.service');
const { success } = require('../utils/responseBuilder');

function validate(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, data: null,
      error: { code: 'VALIDATION_ERROR', message: 'Validation failed', fields: errors.array() } });
  }
  return null;
}

const documentController = {
  async create(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await documentService.createDocument(req.body, req.user.userId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },
  async get(req, res, next) {
    try { const result = await documentService.getDocument(parseInt(req.params.documentId));
      res.json(success(result));
    } catch (e) { next(e); }
  },
  async list(req, res, next) {
    try { const result = await documentService.listDocuments(req.query);
      res.json(success(result));
    } catch (e) { next(e); }
  },
  async update(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await documentService.updateDocument(parseInt(req.params.documentId), req.body, req.user.userId);
      res.json(success({ updated: true }));
    } catch (e) { next(e); }
  },
  async remove(req, res, next) {
    try { await documentService.deleteDocument(parseInt(req.params.documentId), req.user.userId);
      res.json(success({ deleted: true }));
    } catch (e) { next(e); }
  },
  async submitForReview(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await documentService.submitForReview(parseInt(req.params.documentId),
        { ...req.body, ipAddress: req.ip, userAgent: req.get('user-agent') }, req.user.userId);
      res.json(success({ submitted: true }));
    } catch (e) { next(e); }
  },
  async submitForApproval(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await documentService.submitForApproval(parseInt(req.params.documentId),
        { ...req.body, ipAddress: req.ip, userAgent: req.get('user-agent') }, req.user.userId);
      res.json(success({ submitted: true }));
    } catch (e) { next(e); }
  },
  async makeEffective(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await documentService.makeEffective(parseInt(req.params.documentId),
        { ...req.body, ipAddress: req.ip, userAgent: req.get('user-agent') }, req.user.userId);
      res.json(success({ effective: true }));
    } catch (e) { next(e); }
  },
  async supersede(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await documentService.supersedeDocument(parseInt(req.params.documentId),
        { ...req.body, ipAddress: req.ip, userAgent: req.get('user-agent') }, req.user.userId);
      res.json(success({ superseded: true }));
    } catch (e) { next(e); }
  },
  async archive(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await documentService.archiveDocument(parseInt(req.params.documentId),
        { ...req.body, ipAddress: req.ip, userAgent: req.get('user-agent') }, req.user.userId);
      res.json(success({ archived: true }));
    } catch (e) { next(e); }
  },
  async getDashboardKpis(req, res, next) {
    try { const result = await documentService.getDashboardKpis();
      res.json(success(result));
    } catch (e) { next(e); }
  },
  async listCategories(req, res, next) {
    try { const result = await documentService.listCategories();
      res.json(success(result));
    } catch (e) { next(e); }
  },
  async manageCategory(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await documentService.manageCategory(req.body.action, req.body, req.user.userId);
      res.json(success(result));
    } catch (e) { next(e); }
  },
  async getTimeline(req, res, next) {
    try { const result = await documentService.getTimeline(parseInt(req.params.documentId));
      res.json(success(result));
    } catch (e) { next(e); }
  },

  // --- Version Control ---
  async createVersion(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await documentService.createVersion(
        parseInt(req.params.documentId), req.body, req.user.userId,
        req.ip, req.get('user-agent'));
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },
  async listVersions(req, res, next) {
    try { const result = await documentService.listVersions(
        parseInt(req.params.documentId), req.query);
      res.json(success(result));
    } catch (e) { next(e); }
  },
  async getVersion(req, res, next) {
    try { const result = await documentService.getVersion(parseInt(req.params.versionId));
      res.json(success(result));
    } catch (e) { next(e); }
  },
  async compareVersions(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await documentService.compareVersions(
        parseInt(req.params.documentId), req.body);
      res.json(success(result));
    } catch (e) { next(e); }
  },
  async restoreVersion(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await documentService.restoreVersion(
        parseInt(req.params.documentId), req.body, req.user.userId,
        req.ip, req.get('user-agent'));
      res.json(success(result));
    } catch (e) { next(e); }
  },
  async supersedeVersion(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await documentService.supersedeVersion(
        parseInt(req.params.versionId), req.body, req.user.userId,
        req.ip, req.get('user-agent'));
      res.json(success({ superseded: true }));
    } catch (e) { next(e); }
  },
  async getVersionHistory(req, res, next) {
    try { const result = await documentService.getVersionHistory(parseInt(req.params.documentId));
      res.json(success(result));
    } catch (e) { next(e); }
  },

  // --- Review Workflow ---
  async assignReviewer(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await documentService.assignReviewer(
        parseInt(req.params.documentId), req.body, req.user.userId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },
  async listReviewers(req, res, next) {
    try { const result = await documentService.listReviewers(parseInt(req.params.documentId));
      res.json(success(result));
    } catch (e) { next(e); }
  },
  async listPendingReviews(req, res, next) {
    try { const result = await documentService.listPendingReviews(
        req.user.userId, req.query);
      res.json(success(result));
    } catch (e) { next(e); }
  },
  async submitReviewDecision(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      const result = await documentService.submitReviewDecision(
        req.body, req.user.userId, req.ip, req.get('user-agent'));
      res.json(success(result));
    } catch (e) { next(e); }
  },
  async getReviewHistory(req, res, next) {
    try { const result = await documentService.getReviewHistory(parseInt(req.params.documentId));
      res.json(success(result));
    } catch (e) { next(e); }
  },
  async removeReviewer(req, res, next) {
    try { const e = validate(req, res); if (e) return;
      await documentService.removeReviewer(req.body.reviewerId, req.user.userId);
      res.json(success({ removed: true }));
    } catch (e) { next(e); }
  },
};

module.exports = documentController;
