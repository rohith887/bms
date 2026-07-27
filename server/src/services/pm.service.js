const createModuleService = require('../utils/qualificationEngine');
const authService = require('./auth.service');
const spExecute = require('../utils/spExecute');
const AppError = require('../utils/AppError');

const engine = createModuleService({
  moduleType: 'PM',
  templateSpPrefix: 'pm',
  entitySpPrefix: 'pm',
  entityName: 'PM',
  entityTable: 'qualification',
  auditPrefix: 'PM',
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

const pmService = {
  createTemplate: engine.createTemplate,
  updateTemplate: engine.updateTemplate,
  listTemplates: engine.listTemplates,
  getTemplate: engine.getTemplate,
  deactivateTemplate: engine.deactivateTemplate,
  addCriterion: engine.addCriterion,
  updateCriterion: engine.updateCriterion,
  removeCriterion: engine.removeCriterion,

  createPm: engine.createEntity,
  getPm: engine.getEntity,
  listPms: engine.listEntities,
  submitPm: engine.submitEntity,
  startPm: engine.startEntity,

  async submitForApproval(pmId, userId, data, ipAddress, userAgent) {
    const electronicSignature = await authService.verifyElectronicSignature(userId, data.signaturePassword, 'PMSubmitForApproval');
    return engine.submitForApproval(pmId, userId, data, ipAddress, userAgent, electronicSignature);
  },

  completePm: engine.completeEntity,
  rejectPm: engine.rejectEntity,
  cancelPm: engine.cancelEntity,
  reopenPm: engine.reopenEntity,

  updateCriterionResult: engine.updateCriterionResult,
  bulkUpdateCriteriaResults: engine.bulkUpdateCriteriaResults,

  getDashboardKpis: engine.getDashboardKpis,
  getEquipmentPmHistory: engine.getEquipmentEntityHistory,

  createAttachment: engine.createAttachment,
  listAttachments: engine.listAttachments,
  deleteAttachment: engine.deleteAttachment,

  async getPmsDue(daysAhead) {
    const result = await execSp('sp_get_pms_due', [daysAhead || 30]);
    return result.data?.[0] || [];
  },

  async scheduleNextPm(pmId, userId, ipAddress, userAgent) {
    const result = await execSp('sp_schedule_next_pm', [pmId, userId, ipAddress, userAgent]);
    const row = result.data?.[0]?.[0] || {};
    return { pmId: row.new_pm_id, scheduledDate: row.scheduled_date };
  },

  async getPmPartsAndConsumables(pmId) {
    const result = await execSp('sp_get_pm_parts_and_consumables', [pmId]);
    return {
      parts: result.data?.[0] || [],
      consumables: result.data?.[1] || [],
    };
  },

  async addPart(pmId, data) {
    const result = await execSp('sp_add_pm_part', [
      pmId, data.partName, data.partNumber || null, data.serialNumber || null,
      data.lotNumber || null, data.quantity || 1, data.unit || null,
      data.supplier || null, data.replaced !== undefined ? (data.replaced ? 1 : 0) : 1,
    ]);
    return { partId: result.data?.[0]?.[0]?.part_id };
  },

  async removePart(partId) {
    await execSp('sp_remove_pm_part', [partId]);
    return { success: true };
  },

  async addConsumable(pmId, data) {
    const result = await execSp('sp_add_pm_consumable', [
      pmId, data.materialName, data.quantity, data.unit || null, data.lotNumber || null,
    ]);
    return { consumableId: result.data?.[0]?.[0]?.consumable_id };
  },

  async removeConsumable(consumableId) {
    await execSp('sp_remove_pm_consumable', [consumableId]);
    return { success: true };
  },
};

module.exports = pmService;
