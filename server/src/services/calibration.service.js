const createModuleService = require('../utils/qualificationEngine');
const spExecute = require('../utils/spExecute');
const AppError = require('../utils/AppError');
const authService = require('./auth.service');

const engine = createModuleService({
  moduleType: 'CALIBRATION',
  templateSpPrefix: 'cal',
  entitySpPrefix: 'calibration',
  entityName: 'Calibration',
  entityTable: 'qualification',
  auditPrefix: 'CALIBRATION',
});

async function execSp(spName, params) {
  const sp = await spExecute(spName, params);
  if (!sp.success) {
    throw new AppError(
      sp.errorCode === 'NOT_FOUND' ? 404 :
      sp.errorCode === 'INVALID_STATUS' ? 409 : 500,
      sp.errorCode || 'DB_ERROR',
      sp.errorMessage || `Stored procedure ${spName} failed`
    );
  }
  return sp;
}

const calibrationService = {
  createTemplate: engine.createTemplate,
  updateTemplate: engine.updateTemplate,
  listTemplates: engine.listTemplates,
  getTemplate: engine.getTemplate,
  deactivateTemplate: engine.deactivateTemplate,
  addCriterion: engine.addCriterion,
  updateCriterion: engine.updateCriterion,
  removeCriterion: engine.removeCriterion,

  createCalibration: engine.createEntity,
  getCalibration: engine.getEntity,
  listCalibrations: engine.listEntities,
  submitCalibration: engine.submitEntity,
  startCalibration: engine.startEntity,

  async submitForApproval(calibrationId, userId, data, ipAddress, userAgent) {
    const electronicSignature = await authService.verifyElectronicSignature(
      userId, data.signaturePassword, 'CalibrationSubmitForApproval'
    );
    return engine.submitForApproval(
      calibrationId, userId, data, ipAddress, userAgent, electronicSignature
    );
  },

  completeCalibration: engine.completeEntity,
  rejectCalibration: engine.rejectEntity,
  makeEffective: engine.makeEffective,
  cancelCalibration: engine.cancelEntity,
  reopenCalibration: engine.reopenEntity,
  scheduleRecal: engine.scheduleReEntity,

  updateCriterionResult: engine.updateCriterionResult,
  bulkUpdateCriteriaResults: engine.bulkUpdateCriteriaResults,

  getDashboardKpis: engine.getDashboardKpis,

  async getCalibrationsDue(daysAhead) {
    const result = await execSp('sp_get_calibrations_due', [daysAhead || 30]);
    return result.data?.[0] || [];
  },

  getCalibrationsDueForExpiry: engine.getEntitiesDueForExpiry,
  getEquipmentCalHistory: engine.getEquipmentEntityHistory,
  autoExpireCalibrations: engine.autoExpireEntities,

  async scheduleNextCalibration(calibrationId, userId, ipAddress, userAgent) {
    const result = await execSp('sp_schedule_next_calibration', [
      calibrationId, userId, ipAddress, userAgent,
    ]);
    return result.data?.[0]?.[0] || {};
  },

  createAttachment: engine.createAttachment,
  listAttachments: engine.listAttachments,
  deleteAttachment: engine.deleteAttachment,
};

module.exports = calibrationService;
