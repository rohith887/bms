const spExecute = require('./spExecute');
const AppError = require('./AppError');
const { writeAudit } = require('./auditWriter');

async function execSp(spName, params) {
  const sp = await spExecute(spName, params);
  if (!sp.success) {
    throw new AppError(
      sp.errorCode === 'NOT_FOUND' ? 404 :
      sp.errorCode === 'INVALID_STATUS' ? 409 :
      sp.errorCode === 'INCOMPLETE_RESULTS' ? 422 : 500,
      sp.errorCode || 'DB_ERROR',
      sp.errorMessage || `Stored procedure ${spName} failed`
    );
  }
  return sp;
}

function createModuleService(config) {
  const {
    moduleType,
    templateSpPrefix,
    entitySpPrefix,
    entityName,
    entityTable,
    auditPrefix,
  } = config;

  function sp(type) {
    const names = {
      createTemplate: `sp_create_${templateSpPrefix}_template`,
      updateTemplate: `sp_update_${templateSpPrefix}_template`,
      listTemplates: `sp_list_${templateSpPrefix}_templates`,
      getTemplate: `sp_get_${templateSpPrefix}_template`,
      deactivateTemplate: `sp_deactivate_${templateSpPrefix}_template`,
      addCriterion: 'sp_add_template_criterion',
      updateCriterion: 'sp_update_template_criterion',
      removeCriterion: 'sp_remove_template_criterion',
      createEntity: `sp_create_${entitySpPrefix}`,
      getEntity: `sp_get_${entitySpPrefix}`,
      listEntities: `sp_list_${entitySpPrefix}s`,
      submitEntity: `sp_submit_${entitySpPrefix}`,
      startEntity: `sp_start_${entitySpPrefix}`,
      submitForApproval: `sp_submit_${templateSpPrefix}_for_approval`,
      completeEntity: `sp_complete_${entitySpPrefix}`,
      rejectEntity: `sp_reject_${entitySpPrefix}`,
      makeEffective: `sp_make_${templateSpPrefix}_effective`,
      cancelEntity: `sp_cancel_${entitySpPrefix}`,
      reopenEntity: `sp_reopen_${entitySpPrefix}`,
      scheduleRe: `sp_schedule_re${templateSpPrefix}`,
      bulkUpdateCriteria: 'sp_bulk_update_criteria_results',
      dashboardKpis: `sp_get_${entitySpPrefix}_dashboard_kpis`,
      dueForExpiry: `sp_get_${entitySpPrefix}s_due_for_expiry`,
      equipmentHistory: `sp_get_equipment_${templateSpPrefix}_history`,
      autoExpire: `sp_auto_expire_${entitySpPrefix}s`,
      createAttachment: 'sp_create_attachment',
      listAttachments: 'sp_list_attachments',
      deleteAttachment: 'sp_delete_attachment',
      updateCriterionResult: 'sp_update_criterion_result',
    };
    return names[type];
  }

  return {

    // --- Template Management ---

    async createTemplate(data, userId) {
      const result = await execSp(sp('createTemplate'), [
        data.moduleType || moduleType,
        data.templateName,
        data.equipmentType,
        data.activityType || 'IQ',
        data.description || null,
        data.protocolContent ? JSON.stringify(data.protocolContent) : null,
        data.effectivePeriodDays || null,
        data.requiresSignature !== undefined ? (data.requiresSignature ? 1 : 0) : 1,
        data.requiresDualApproval !== undefined ? (data.requiresDualApproval ? 1 : 0) : 0,
        userId,
      ]);
      return { templateId: result.data?.[0]?.[0]?.template_id };
    },

    async updateTemplate(templateId, data, userId) {
      const result = await execSp(sp('updateTemplate'), [
        templateId,
        data.moduleType || moduleType,
        data.templateName,
        data.equipmentType,
        data.activityType || 'IQ',
        data.description || null,
        data.protocolContent ? JSON.stringify(data.protocolContent) : null,
        data.effectivePeriodDays || null,
        data.requiresSignature !== undefined ? (data.requiresSignature ? 1 : 0) : 1,
        data.requiresDualApproval !== undefined ? (data.requiresDualApproval ? 1 : 0) : 0,
        userId,
      ]);
      const row = result.data?.[0]?.[0] || {};
      return { templateId: row.template_id, templateVersion: row.template_version };
    },

    async listTemplates(filters = {}) {
      const page = filters.page ? Math.max(1, parseInt(filters.page, 10)) : 1;
      const pageSize = [10, 25, 50, 100].includes(Number(filters.pageSize)) ? Number(filters.pageSize) : 25;
      const result = await execSp(sp('listTemplates'), [
        filters.moduleType || null,
        filters.equipmentType || null,
        filters.activityType || null,
        filters.isActive !== undefined ? (filters.isActive ? 1 : 0) : null,
        filters.search || null,
        page,
        pageSize,
      ]);
      const rows = result.data?.[0] || [];
      const total = result.data?.[1]?.[0]?.total || 0;
      return {
        items: rows,
        pagination: { page, pageSize, totalItems: total, totalPages: Math.ceil(total / pageSize) },
      };
    },

    async getTemplate(templateId) {
      const result = await execSp(sp('getTemplate'), [templateId]);
      const template = result.data?.[0]?.[0];
      if (!template) throw new AppError(404, 'NOT_FOUND', 'Template not found');
      const criteria = result.data?.[1] || [];
      return { ...template, criteria };
    },

    async deactivateTemplate(templateId, userId) {
      await execSp(sp('deactivateTemplate'), [templateId, userId]);
      return { success: true };
    },

    async addCriterion(templateId, data) {
      const result = await execSp(sp('addCriterion'), [
        templateId,
        data.sectionName,
        data.criterionOrder,
        data.description,
        data.expectedResult || null,
        data.criterionType || 'PASS_FAIL',
        data.lowerLimit || null,
        data.upperLimit || null,
        data.unitOfMeasure || null,
        data.referenceDocument || null,
        data.isRequired !== undefined ? (data.isRequired ? 1 : 0) : 1,
      ]);
      return { criterionId: result.data?.[0]?.[0]?.criterion_id };
    },

    async updateCriterion(criterionId, data) {
      await execSp(sp('updateCriterion'), [
        criterionId,
        data.sectionName,
        data.criterionOrder,
        data.description,
        data.expectedResult || null,
        data.criterionType || 'PASS_FAIL',
        data.lowerLimit || null,
        data.upperLimit || null,
        data.unitOfMeasure || null,
        data.referenceDocument || null,
        data.isRequired !== undefined ? (data.isRequired ? 1 : 0) : 1,
      ]);
      return { success: true };
    },

    async removeCriterion(criterionId) {
      await execSp(sp('removeCriterion'), [criterionId]);
      return { success: true };
    },

    // --- Entity Lifecycle ---

    async createEntity(data, userId) {
      const result = await execSp(sp('createEntity'), [
        data.templateId,
        data.equipmentType,
        data.equipmentId,
        data.equipmentCriticality || 'MEDIUM',
        data.title,
        data.description || null,
        data.assignedTo || null,
        userId,
      ]);
      const idAlias = `${entitySpPrefix}_id`;
      const idKey = `${entitySpPrefix}Id`;
      return { [idKey]: result.data?.[0]?.[0]?.[idAlias] };
    },

    async getEntity(entityId) {
      const result = await execSp(sp('getEntity'), [entityId]);
      const entity = result.data?.[0]?.[0];
      if (!entity) throw new AppError(404, 'NOT_FOUND', `${entityName} not found`);
      const criteria = result.data?.[1] || [];
      const attachments = result.data?.[2] || [];
      return { ...entity, criteria, attachments };
    },

    async listEntities(filters = {}) {
      const page = filters.page ? Math.max(1, parseInt(filters.page, 10)) : 1;
      const pageSize = [10, 25, 50, 100].includes(Number(filters.pageSize)) ? Number(filters.pageSize) : 25;
      const result = await execSp(sp('listEntities'), [
        filters.equipmentType || null,
        filters.equipmentId || null,
        filters.status || null,
        filters.activityType || null,
        filters.assignedTo || null,
        filters.criticality || null,
        filters.search || null,
        filters.fromDate || null,
        filters.toDate || null,
        page,
        pageSize,
      ]);
      const rows = result.data?.[0] || [];
      const total = result.data?.[1]?.[0]?.total || 0;
      return {
        items: rows,
        pagination: { page, pageSize, totalItems: total, totalPages: Math.ceil(total / pageSize) },
      };
    },

    async submitEntity(entityId, userId, data, ipAddress, userAgent) {
      await execSp(sp('submitEntity'), [
        entityId, userId, data.scheduledDate || null, data.reasonForChange || null, ipAddress, userAgent,
      ]);
      await writeAudit(userId, `${auditPrefix}_SUBMITTED`, entityTable, entityId,
        { status: 'DRAFT' },
        { status: 'SCHEDULED', scheduledDate: data.scheduledDate || null, reason: data.reasonForChange || null },
        ipAddress, userAgent);
      return { success: true };
    },

    async startEntity(entityId, userId, data, ipAddress, userAgent) {
      await execSp(sp('startEntity'), [
        entityId, userId, data.reasonForChange || null, ipAddress, userAgent,
      ]);
      await writeAudit(userId, `${auditPrefix}_STARTED`, entityTable, entityId,
        { status: 'SCHEDULED' },
        { status: 'IN_PROGRESS', reason: data.reasonForChange || null },
        ipAddress, userAgent);
      return { success: true };
    },

    async submitForApproval(entityId, userId, data, ipAddress, userAgent, electronicSignature) {
      const sigJson = electronicSignature ? JSON.stringify(electronicSignature) : null;
      await execSp(sp('submitForApproval'), [
        entityId, userId, sigJson, data.reasonForChange || null, ipAddress, userAgent,
      ]);
      await writeAudit(userId, `${auditPrefix}_SUBMITTED_FOR_APPROVAL`, entityTable, entityId,
        { status: 'IN_PROGRESS' },
        { status: 'PENDING_APPROVAL', reason: data.reasonForChange || null, ...(electronicSignature ? { electronicSignature } : {}) },
        ipAddress, userAgent);
      return { success: true };
    },

    async completeEntity(entityId, userId, approvalRequestId, ipAddress, userAgent) {
      const result = await execSp(sp('completeEntity'), [
        entityId, userId, approvalRequestId, ipAddress, userAgent,
      ]);
      const dates = result.data?.[0]?.[0] || {};
      await writeAudit(userId, `${auditPrefix}_COMPLETED`, entityTable, entityId,
        { status: 'PENDING_APPROVAL' },
        { status: 'COMPLETED', approvalRequestId, ...dates },
        ipAddress, userAgent);
      return { success: true, ...dates };
    },

    async rejectEntity(entityId, userId, reason, ipAddress, userAgent) {
      await execSp(sp('rejectEntity'), [entityId, userId, reason, ipAddress, userAgent]);
      await writeAudit(userId, `${auditPrefix}_REJECTED`, entityTable, entityId,
        { status: 'PENDING_APPROVAL' },
        { status: 'REJECTED', reason },
        ipAddress, userAgent);
      return { success: true };
    },

    async makeEffective(entityId, userId, data, ipAddress, userAgent) {
      const result = await execSp(sp('makeEffective'), [
        entityId, userId, data.reasonForChange || null, ipAddress, userAgent,
      ]);
      const dates = result.data?.[0]?.[0] || {};
      await writeAudit(userId, `${auditPrefix}_MADE_EFFECTIVE`, entityTable, entityId,
        { status: 'COMPLETED' },
        { status: 'EFFECTIVE', ...dates, reason: data.reasonForChange || null },
        ipAddress, userAgent);
      return { success: true, ...dates };
    },

    async cancelEntity(entityId, userId, data, ipAddress, userAgent) {
      await execSp(sp('cancelEntity'), [
        entityId, userId, data.reasonForChange || null, ipAddress, userAgent,
      ]);
      await writeAudit(userId, `${auditPrefix}_CANCELLED`, entityTable, entityId,
        null,
        { status: 'CANCELLED', reason: data.reasonForChange || null },
        ipAddress, userAgent);
      return { success: true };
    },

    async reopenEntity(entityId, userId, data, ipAddress, userAgent) {
      await execSp(sp('reopenEntity'), [
        entityId, userId, data.reasonForChange || null, ipAddress, userAgent,
      ]);
      await writeAudit(userId, `${auditPrefix}_REOPENED`, entityTable, entityId,
        null,
        { status: 'DRAFT', reason: data.reasonForChange || null },
        ipAddress, userAgent);
      return { success: true };
    },

    async scheduleReEntity(entityId, userId, data, ipAddress, userAgent) {
      const result = await execSp(sp('scheduleRe'), [
        entityId, data.scheduledDate, userId, data.reasonForChange || null, ipAddress, userAgent,
      ]);
      const idAlias = `new_${entitySpPrefix}_id`;
      const newId = result.data?.[0]?.[0]?.[idAlias];
      const idKey = `${entitySpPrefix}Id`;
      await writeAudit(userId, `${auditPrefix}_RE${auditPrefix}_SCHEDULED`, entityTable, newId,
        null,
        { sourceEntityId: entityId, scheduledDate: data.scheduledDate, reason: data.reasonForChange || null },
        ipAddress, userAgent);
      return { [idKey]: newId };
    },

    // --- Criteria Results ---

    async updateCriterionResult(resultId, data) {
      await execSp(sp('updateCriterionResult'), [
        resultId,
        data.resultValue || null,
        data.resultBoolean !== undefined ? (data.resultBoolean ? 1 : 0) : null,
        data.resultPassFail || null,
        data.comments || null,
        data.verifiedBy || null,
      ]);
      return { success: true };
    },

    async bulkUpdateCriteriaResults(entityId, results, userId) {
      await execSp(sp('bulkUpdateCriteria'), [
        entityId, JSON.stringify(results), userId,
      ]);
      return { success: true };
    },

    // --- Dashboard & Scheduling ---

    async getDashboardKpis() {
      const result = await execSp(sp('dashboardKpis'), []);
      return result.data?.[0]?.[0] || {};
    },

    async getEntitiesDueForExpiry(daysAhead) {
      const result = await execSp(sp('dueForExpiry'), [daysAhead || 30]);
      return result.data?.[0] || [];
    },

    async getEquipmentEntityHistory(equipType, equipId) {
      const result = await execSp(sp('equipmentHistory'), [equipType, equipId]);
      return result.data?.[0] || [];
    },

    async autoExpireEntities() {
      const result = await execSp(sp('autoExpire'), []);
      const count = result.data?.[0]?.[0]?.expired_count || 0;
      return { expiredCount: count };
    },

    // --- Attachments ---

    async createAttachment(data, userId) {
      const result = await execSp(sp('createAttachment'), [
        data.moduleType,
        data.entityType,
        data.entityId,
        data.fileName,
        data.filePath,
        data.mimeType || null,
        data.fileSize || null,
        data.sha256 || null,
        userId,
      ]);
      return { attachmentId: result.data?.[0]?.[0]?.attachment_id };
    },

    async listAttachments(entityType, entityId, moduleType) {
      const result = await execSp(sp('listAttachments'), [entityType, entityId, moduleType || null]);
      return result.data?.[0] || [];
    },

    async deleteAttachment(attachmentId) {
      await execSp(sp('deleteAttachment'), [attachmentId]);
      return { success: true };
    },
  };
}

module.exports = createModuleService;
