const { validationResult } = require('express-validator');
const masterService = require('../services/master.service');
const { success } = require('../utils/responseBuilder');

const masterController = {
  // Bays
  async listBays(req, res, next) {
    try {
      const activeOnly = req.query.all !== 'true';
      const { page, pageSize, search, sortBy, sortOrder } = req.query;
      const rows = await masterService.listBays(activeOnly, { page, pageSize, search, sortBy, sortOrder });
      res.json(success(rows));
    } catch (e) { next(e); }
  },
  async createBay(req, res, next) {
    try {
      const errors = validationResult(req); if (!errors.isEmpty()) return res.status(400).json({ success: false, data: null, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', fields: errors.array() } });
      const result = await masterService.createBay(req.body, req.user.userId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },
  async updateBay(req, res, next) {
    try {
      const errors = validationResult(req); if (!errors.isEmpty()) return res.status(400).json({ success: false, data: null, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', fields: errors.array() } });
      await masterService.updateBay(parseInt(req.params.bayId), req.body, req.user.userId, req.ip, req.get('user-agent') || '');
      res.json(success(null));
    } catch (e) { next(e); }
  },
  async deactivateBay(req, res, next) {
    try {
      const errors = validationResult(req); if (!errors.isEmpty()) return res.status(400).json({ success: false, data: null, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', fields: errors.array() } });
      const { reasonForChange } = req.body || {};
      await masterService.deactivateBay(parseInt(req.params.bayId), req.user.userId, req.ip, req.get('user-agent') || '', reasonForChange);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  // Tanks
  async listTanks(req, res, next) {
    try {
      const bayId = req.query.bayId ? parseInt(req.query.bayId) : null;
      const { page, pageSize, search, sortBy, sortOrder } = req.query;
      const rows = await masterService.listTanks(bayId, { page, pageSize, search, sortBy, sortOrder });
      res.json(success(rows));
    } catch (e) { next(e); }
  },
  async createTank(req, res, next) {
    try {
      const errors = validationResult(req); if (!errors.isEmpty()) return res.status(400).json({ success: false, data: null, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', fields: errors.array() } });
      const result = await masterService.createTank(req.body, req.user.userId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },
  async updateTank(req, res, next) {
    try {
      const errors = validationResult(req); if (!errors.isEmpty()) return res.status(400).json({ success: false, data: null, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', fields: errors.array() } });
      await masterService.updateTank(parseInt(req.params.tankId), req.body, req.user.userId, req.ip, req.get('user-agent') || '');
      res.json(success(null));
    } catch (e) { next(e); }
  },
  async deactivateTank(req, res, next) {
    try {
      const errors = validationResult(req); if (!errors.isEmpty()) return res.status(400).json({ success: false, data: null, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', fields: errors.array() } });
      const { reasonForChange } = req.body || {};
      await masterService.deactivateTank(parseInt(req.params.tankId), req.user.userId, req.ip, req.get('user-agent') || '', reasonForChange);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  // Materials
  async listMaterials(req, res, next) {
    try {
      const activeOnly = req.query.all !== 'true';
      const { page, pageSize, search, sortBy, sortOrder } = req.query;
      const rows = await masterService.listMaterials(activeOnly, { page, pageSize, search, sortBy, sortOrder });
      res.json(success(rows));
    } catch (e) { next(e); }
  },
  async createMaterial(req, res, next) {
    try {
      const errors = validationResult(req); if (!errors.isEmpty()) return res.status(400).json({ success: false, data: null, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', fields: errors.array() } });
      const result = await masterService.createMaterial(req.body, req.user.userId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },
  async updateMaterial(req, res, next) {
    try {
      const errors = validationResult(req); if (!errors.isEmpty()) return res.status(400).json({ success: false, data: null, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', fields: errors.array() } });
      await masterService.updateMaterial(parseInt(req.params.materialId), req.body, req.user.userId, req.ip, req.get('user-agent') || '');
      res.json(success(null));
    } catch (e) { next(e); }
  },
  async deactivateMaterial(req, res, next) {
    try {
      const errors = validationResult(req); if (!errors.isEmpty()) return res.status(400).json({ success: false, data: null, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', fields: errors.array() } });
      const { reasonForChange } = req.body || {};
      await masterService.deactivateMaterial(parseInt(req.params.materialId), req.user.userId, req.ip, req.get('user-agent') || '', reasonForChange);
      res.json(success(null));
    } catch (e) { next(e); }
  },

  // Deviation Categories
  async listDeviationCategories(req, res, next) {
    try { const rows = await masterService.listDeviationCategories(); res.json(success(rows)); } catch (e) { next(e); }
  },
  async createDeviationCategory(req, res, next) {
    try {
      const errors = validationResult(req); if (!errors.isEmpty()) return res.status(400).json({ success: false, data: null, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', fields: errors.array() } });
      const result = await masterService.createDeviationCategory(req.body, req.user.userId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },
  async updateDeviationCategory(req, res, next) {
    try {
      const errors = validationResult(req); if (!errors.isEmpty()) return res.status(400).json({ success: false, data: null, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', fields: errors.array() } });
      await masterService.updateDeviationCategory(parseInt(req.params.categoryId), req.body, req.user.userId, req.ip, req.get('user-agent') || '');
      res.json(success(null));
    } catch (e) { next(e); }
  },
  async deactivateDeviationCategory(req, res, next) {
    try {
      const errors = validationResult(req); if (!errors.isEmpty()) return res.status(400).json({ success: false, data: null, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', fields: errors.array() } });
      await masterService.deactivateDeviationCategory(parseInt(req.params.categoryId), req.user.userId, req.ip, req.get('user-agent') || '');
      res.json(success(null));
    } catch (e) { next(e); }
  },

  // CAPA Types
  async listCapaTypes(req, res, next) {
    try { const rows = await masterService.listCapaTypes(); res.json(success(rows)); } catch (e) { next(e); }
  },
  async createCapaType(req, res, next) {
    try {
      const errors = validationResult(req); if (!errors.isEmpty()) return res.status(400).json({ success: false, data: null, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', fields: errors.array() } });
      const result = await masterService.createCapaType(req.body, req.user.userId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },
  async updateCapaType(req, res, next) {
    try {
      const errors = validationResult(req); if (!errors.isEmpty()) return res.status(400).json({ success: false, data: null, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', fields: errors.array() } });
      await masterService.updateCapaType(parseInt(req.params.typeId), req.body, req.user.userId, req.ip, req.get('user-agent') || '');
      res.json(success(null));
    } catch (e) { next(e); }
  },
  async deactivateCapaType(req, res, next) {
    try {
      const errors = validationResult(req); if (!errors.isEmpty()) return res.status(400).json({ success: false, data: null, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', fields: errors.array() } });
      await masterService.deactivateCapaType(parseInt(req.params.typeId), req.user.userId, req.ip, req.get('user-agent') || '');
      res.json(success(null));
    } catch (e) { next(e); }
  },

  // Risk Types
  async listRiskTypes(req, res, next) {
    try { const rows = await masterService.listRiskTypes(); res.json(success(rows)); } catch (e) { next(e); }
  },
  async createRiskType(req, res, next) {
    try {
      const errors = validationResult(req); if (!errors.isEmpty()) return res.status(400).json({ success: false, data: null, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', fields: errors.array() } });
      const result = await masterService.createRiskType(req.body, req.user.userId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },
  async updateRiskType(req, res, next) {
    try {
      const errors = validationResult(req); if (!errors.isEmpty()) return res.status(400).json({ success: false, data: null, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', fields: errors.array() } });
      await masterService.updateRiskType(parseInt(req.params.typeId), req.body, req.user.userId, req.ip, req.get('user-agent') || '');
      res.json(success(null));
    } catch (e) { next(e); }
  },
  async deactivateRiskType(req, res, next) {
    try {
      const errors = validationResult(req); if (!errors.isEmpty()) return res.status(400).json({ success: false, data: null, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', fields: errors.array() } });
      await masterService.deactivateRiskType(parseInt(req.params.typeId), req.user.userId, req.ip, req.get('user-agent') || '');
      res.json(success(null));
    } catch (e) { next(e); }
  },

  // Risk Thresholds
  async listRiskThresholds(req, res, next) {
    try { const rows = await masterService.listRiskThresholds(); res.json(success(rows)); } catch (e) { next(e); }
  },
  async createRiskThreshold(req, res, next) {
    try {
      const errors = validationResult(req); if (!errors.isEmpty()) return res.status(400).json({ success: false, data: null, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', fields: errors.array() } });
      const result = await masterService.createRiskThreshold(req.body, req.user.userId);
      res.status(201).json(success(result));
    } catch (e) { next(e); }
  },
  async updateRiskThreshold(req, res, next) {
    try {
      const errors = validationResult(req); if (!errors.isEmpty()) return res.status(400).json({ success: false, data: null, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', fields: errors.array() } });
      await masterService.updateRiskThreshold(parseInt(req.params.configId), req.body, req.user.userId, req.ip, req.get('user-agent') || '');
      res.json(success(null));
    } catch (e) { next(e); }
  },
  async deactivateRiskThreshold(req, res, next) {
    try {
      const errors = validationResult(req); if (!errors.isEmpty()) return res.status(400).json({ success: false, data: null, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', fields: errors.array() } });
      await masterService.deactivateRiskThreshold(parseInt(req.params.configId), req.user.userId, req.ip, req.get('user-agent') || '');
      res.json(success(null));
    } catch (e) { next(e); }
  },

  // Lookups
  async listBinTypes(req, res, next) {
    try { const rows = await masterService.listBinTypes(); res.json(success(rows)); } catch (e) { next(e); }
  },
  async listBinCategories(req, res, next) {
    try { const rows = await masterService.listBinCategories(); res.json(success(rows)); } catch (e) { next(e); }
  },
};

module.exports = masterController;