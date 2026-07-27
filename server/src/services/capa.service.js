const authService = require('./auth.service');
const spExecute = require('../utils/spExecute');
const AppError = require('../utils/AppError');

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

const capaService = {
  async createCapa(data, userId) {
    const result = await execSp('sp_create_capa', [
      data.title, data.description || null,
      data.capaType, data.severity || 'MEDIUM', data.priority || 'MEDIUM',
      data.sourceModule || 'MANUAL', data.sourceRecordId || null,
      data.department || null, data.owner || null,
      data.targetCompletionDate || null, userId,
    ]);
    return {
      capaId: result.data?.[0]?.[0]?.capaId,
      capaNumber: result.data?.[0]?.[0]?.capaNumber,
    };
  },

  async getCapa(capaId) {
    const result = await execSp('sp_get_capa', [capaId]);
    const capa = result.data?.[0]?.[0];
    if (!capa) throw new AppError(404, 'NOT_FOUND', 'CAPA not found');
    return {
      capa,
      tasks: result.data?.[1] || [],
      relatedRecords: result.data?.[2] || [],
      timeline: result.data?.[3] || [],
    };
  },

  async listCapas(filters = {}) {
    const result = await execSp('sp_list_capas', [
      filters.status || null, filters.capaType || null,
      filters.severity || null, filters.priority || null,
      filters.sourceModule || null, filters.search || null,
      filters.fromDate || null, filters.toDate || null,
      parseInt(filters.page) || 1, parseInt(filters.pageSize) || 25,
    ]);
    return {
      rows: result.data?.[0] || [],
      totalCount: result.data?.[1]?.[0]?.total || 0,
      page: parseInt(filters.page) || 1,
      pageSize: parseInt(filters.pageSize) || 25,
    };
  },

  async updateCapa(capaId, data, userId) {
    await execSp('sp_update_capa', [
      capaId, data.title || null, data.description || null,
      data.capaType || null, data.severity || null, data.priority || null,
      data.sourceModule || null, data.sourceRecordId || null,
      data.department || null, data.owner || null,
      data.targetCompletionDate || null, userId,
    ]);
    return { success: true };
  },

  async deleteCapa(capaId, userId) {
    await execSp('sp_delete_capa', [capaId, userId]);
    return { success: true };
  },

  async assignCapa(capaId, userId, data, ipAddress, userAgent) {
    await execSp('sp_assign_capa', [
      capaId, data.owner, userId,
      data.reason || null, ipAddress, userAgent,
    ]);
    return { success: true };
  },

  async confirmRootCause(capaId, userId, data, ipAddress, userAgent) {
    await execSp('sp_confirm_root_cause', [
      capaId, userId, data.rootCauseSummary || null,
      data.reason || null, ipAddress, userAgent,
    ]);
    return { success: true };
  },

  async defineActionPlan(capaId, userId, data, ipAddress, userAgent) {
    await execSp('sp_define_action_plan', [
      capaId, userId, data.correctiveActionPlan || null,
      data.preventiveActionPlan || null,
      data.reason || null, ipAddress, userAgent,
    ]);
    return { success: true };
  },

  async submitForApproval(capaId, userId, data, ipAddress, userAgent) {
    const electronicSignature = await authService.verifyElectronicSignature(userId, data.signaturePassword, 'CAPASubmitForApproval');
    await execSp('sp_submit_for_approval', [
      capaId, userId, JSON.stringify(electronicSignature),
      data.reason || null, ipAddress, userAgent,
    ]);
    return { success: true };
  },

  async completeCapa(capaId, userId, approvalRequestId, ipAddress, userAgent) {
    await execSp('sp_approve_capa', [capaId, userId, approvalRequestId, ipAddress, userAgent]);
    return { success: true };
  },

  async rejectCapa(capaId, userId, reason, ipAddress, userAgent) {
    await execSp('sp_reject_capa', [capaId, userId, reason, ipAddress, userAgent]);
    return { success: true };
  },

  async startImplementation(capaId, userId, data, ipAddress, userAgent) {
    await execSp('sp_start_implementation', [
      capaId, userId, data.reason || null, ipAddress, userAgent,
    ]);
    return { success: true };
  },

  async completeImplementation(capaId, userId, data, ipAddress, userAgent) {
    await execSp('sp_complete_implementation', [
      capaId, userId, data.actualCompletionDate || null,
      data.reason || null, ipAddress, userAgent,
    ]);
    return { success: true };
  },

  async completeVerification(capaId, userId, data, ipAddress, userAgent) {
    await execSp('sp_complete_verification', [
      capaId, userId, data.reason || null, ipAddress, userAgent,
    ]);
    return { success: true };
  },

  async effectivenessReview(capaId, userId, data, ipAddress, userAgent) {
    if (data.effectivenessOutcome === 'REOPEN') {
      if (!data.newCapaId) throw new AppError(400, 'VALIDATION_ERROR', 'New CAPA ID is required when reopening');
    }
    await execSp('sp_effectiveness_review', [
      capaId, userId, data.effectivenessCheck || null,
      data.effectivenessOutcome || null,
      data.reason || null, ipAddress, userAgent,
    ]);

    if (data.effectivenessOutcome === 'REOPEN' && data.newCapaId) {
      await execSp('sp_reopen_capa', [
        capaId, userId, data.newCapaId,
        data.reason || null, ipAddress, userAgent,
      ]);
    }
    return { success: true };
  },

  async closeCapa(capaId, userId, data, ipAddress, userAgent) {
    const electronicSignature = await authService.verifyElectronicSignature(userId, data.signaturePassword, 'CAPAClose');
    await execSp('sp_close_capa', [
      capaId, userId, data.closureReport || null,
      JSON.stringify(electronicSignature),
      data.reason || null, ipAddress, userAgent,
    ]);
    return { success: true };
  },

  async cancelCapa(capaId, userId, data, ipAddress, userAgent) {
    await execSp('sp_cancel_capa', [
      capaId, userId, data.reason || null, ipAddress, userAgent,
    ]);
    return { success: true };
  },

  async getTimeline(capaId) {
    const result = await execSp('sp_get_capa_timeline', [capaId]);
    return result.data?.[0] || [];
  },

  async getTasks(capaId) {
    const result = await execSp('sp_get_capa_tasks', [capaId]);
    return result.data?.[0] || [];
  },

  async createTask(capaId, data) {
    const result = await execSp('sp_create_capa_task', [
      capaId, data.description, data.assignedTo || null,
      data.dueDate || null, data.userId,
    ]);
    return { taskId: result.data?.[0]?.[0]?.p_task_id, taskNumber: result.data?.[0]?.[0]?.p_task_number };
  },

  async updateTask(taskId, data) {
    await execSp('sp_update_capa_task', [
      taskId, data.description || null, data.assignedTo || null,
      data.dueDate || null, data.completionDate || null,
      data.status || null, data.evidence || null,
      data.verificationNotes || null, data.verifiedBy || null, data.userId,
    ]);
    return { success: true };
  },

  async deleteTask(taskId) {
    await execSp('sp_delete_capa_task', [taskId]);
    return { success: true };
  },

  async addRelatedRecord(capaId, data) {
    const result = await execSp('sp_add_capa_related_record', [
      capaId, data.relatedModuleType, data.relatedEntityId,
      data.relationshipType || null, data.notes || null,
    ]);
    return { relatedRecordId: result.data?.[0]?.[0]?.p_related_record_id };
  },

  async removeRelatedRecord(relatedRecordId) {
    await execSp('sp_remove_capa_related_record', [relatedRecordId]);
    return { success: true };
  },

  async getDashboardKpis() {
    const result = await execSp('sp_get_capa_dashboard_kpis', []);
    return result.data?.[0]?.[0] || {};
  },
};

module.exports = capaService;
