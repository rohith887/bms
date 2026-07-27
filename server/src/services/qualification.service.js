const createModuleService = require('../utils/qualificationEngine');
const authService = require('./auth.service');

const engine = createModuleService({
  moduleType: 'QUALIFICATION',
  templateSpPrefix: 'qual',
  entitySpPrefix: 'qualification',
  entityName: 'Qualification',
  entityTable: 'qualification',
  auditPrefix: 'QUALIFICATION',
});

const qualificationService = {
  createTemplate: engine.createTemplate,
  updateTemplate: engine.updateTemplate,
  listTemplates: engine.listTemplates,
  getTemplate: engine.getTemplate,
  deactivateTemplate: engine.deactivateTemplate,
  addCriterion: engine.addCriterion,
  updateCriterion: engine.updateCriterion,
  removeCriterion: engine.removeCriterion,

  createQualification: engine.createEntity,
  getQualification: engine.getEntity,
  listQualifications: engine.listEntities,
  submitQualification: engine.submitEntity,
  startQualification: engine.startEntity,

  async submitForApproval(qualificationId, userId, data, ipAddress, userAgent) {
    const electronicSignature = await authService.verifyElectronicSignature(
      userId, data.signaturePassword, 'QualificationSubmitForApproval'
    );
    return engine.submitForApproval(
      qualificationId, userId, data, ipAddress, userAgent, electronicSignature
    );
  },

  completeQualification: engine.completeEntity,
  rejectQualification: engine.rejectEntity,
  makeEffective: engine.makeEffective,
  cancelQualification: engine.cancelEntity,
  reopenQualification: engine.reopenEntity,
  scheduleRequal: engine.scheduleReEntity,

  updateCriterionResult: engine.updateCriterionResult,
  bulkUpdateCriteriaResults: engine.bulkUpdateCriteriaResults,

  getDashboardKpis: engine.getDashboardKpis,
  getQualificationsDueForExpiry: engine.getEntitiesDueForExpiry,
  getEquipmentQualHistory: engine.getEquipmentEntityHistory,
  autoExpireQualifications: engine.autoExpireEntities,

  createAttachment: engine.createAttachment,
  listAttachments: engine.listAttachments,
  deleteAttachment: engine.deleteAttachment,
};

module.exports = qualificationService;
