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

const deviationService = {
  async createDeviation(data, userId) {
    const result = await execSp('sp_create_deviation', [
      data.title, data.description || null,
      data.deviationCategory, data.severity || 'MEDIUM', data.priority || 'MEDIUM',
      data.sourceModule || 'MANUAL', data.department || null,
      data.affectedBatch || null, data.affectedProduct || null, userId,
    ]);
    return {
      deviationId: result.data?.[0]?.[0]?.deviationId,
      deviationNumber: result.data?.[0]?.[0]?.devNumber,
    };
  },

  async getDeviation(deviationId) {
    const result = await execSp('sp_get_deviation', [deviationId]);
    const deviation = result.data?.[0]?.[0];
    if (!deviation) throw new AppError(404, 'NOT_FOUND', 'Deviation not found');
    return {
      deviation,
      relatedRecords: result.data?.[1] || [],
      timeline: result.data?.[2] || [],
    };
  },

  async listDeviations(filters = {}) {
    const result = await execSp('sp_list_deviations', [
      filters.status || null, filters.category || null,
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

  async updateDeviation(deviationId, data, userId) {
    await execSp('sp_update_deviation', [
      deviationId, data.title || null, data.description || null,
      data.deviationCategory || null, data.severity || null, data.priority || null,
      data.sourceModule || null, data.department || null,
      data.affectedBatch || null, data.affectedProduct || null, userId,
    ]);
    return { success: true };
  },

  async deleteDeviation(deviationId, userId) {
    await execSp('sp_delete_deviation', [deviationId, userId]);
    return { success: true };
  },

  async reportDeviation(deviationId, userId, data, ipAddress, userAgent) {
    const electronicSignature = await authService.verifyElectronicSignature(userId, data.signaturePassword, 'DevReport');
    await execSp('sp_report_deviation', [
      deviationId, userId, data.immediateAction || null,
      JSON.stringify(electronicSignature),
      data.reason || null, ipAddress, userAgent,
    ]);
    return { success: true };
  },

  async qaReviewDeviation(deviationId, userId, data, ipAddress, userAgent) {
    await execSp('sp_qa_review_deviation', [
      deviationId, userId, data.impactAssessment || null,
      data.assignedInvestigator || null,
      data.reason || null, ipAddress, userAgent,
    ]);
    return { success: true };
  },

  async startInvestigation(deviationId, userId, data, ipAddress, userAgent) {
    const electronicSignature = await authService.verifyElectronicSignature(userId, data.signaturePassword, 'DevQAReview');
    await execSp('sp_start_investigation', [
      deviationId, userId, JSON.stringify(electronicSignature),
      data.reason || null, ipAddress, userAgent,
    ]);
    return { success: true };
  },

  async completeRca(deviationId, userId, data, ipAddress, userAgent) {
    await execSp('sp_complete_rca', [
      deviationId, userId, data.investigationNotes || null,
      data.rootCause || null, data.rootCauseCategory || null,
      data.containmentAction || null,
      data.reason || null, ipAddress, userAgent,
    ]);
    return { success: true };
  },

  async defineCorrectiveAction(deviationId, userId, data, ipAddress, userAgent) {
    await execSp('sp_define_corrective_action', [
      deviationId, userId, data.correctiveAction || null,
      data.preventiveAction || null, data.disposition || null,
      data.riskLevel || null, data.capaRequired ? 1 : 0,
      data.reason || null, ipAddress, userAgent,
    ]);
    return { success: true };
  },

  async markCapaCreated(deviationId, userId, data, ipAddress, userAgent) {
    await execSp('sp_mark_capa_created', [
      deviationId, userId, data.capaId || null,
      data.reason || null, ipAddress, userAgent,
    ]);
    return { success: true };
  },

  async submitForVerification(deviationId, userId, data, ipAddress, userAgent) {
    await execSp('sp_submit_for_verification', [
      deviationId, userId, data.reason || null, ipAddress, userAgent,
    ]);
    return { success: true };
  },

  async completeDeviation(deviationId, userId, approvalRequestId, ipAddress, userAgent) {
    await execSp('sp_approve_deviation', [deviationId, userId, approvalRequestId, ipAddress, userAgent]);
    return { success: true };
  },

  async rejectDeviation(deviationId, userId, reason, ipAddress, userAgent) {
    await execSp('sp_reject_deviation', [deviationId, userId, reason, ipAddress, userAgent]);
    return { success: true };
  },

  async closeDeviation(deviationId, userId, data, ipAddress, userAgent) {
    const electronicSignature = await authService.verifyElectronicSignature(userId, data.signaturePassword, 'DevClose');
    await execSp('sp_close_deviation', [
      deviationId, userId, data.effectivenessCheck || null,
      data.closureReport || null, JSON.stringify(electronicSignature),
      data.reason || null, ipAddress, userAgent,
    ]);
    return { success: true };
  },

  async cancelDeviation(deviationId, userId, data, ipAddress, userAgent) {
    await execSp('sp_cancel_deviation', [
      deviationId, userId, data.reason || null, ipAddress, userAgent,
    ]);
    return { success: true };
  },

  async getTimeline(deviationId) {
    const result = await execSp('sp_get_deviation_timeline', [deviationId]);
    return result.data?.[0] || [];
  },

  async addRelatedRecord(deviationId, data) {
    const result = await execSp('sp_add_deviation_related_record', [
      deviationId, data.relatedModuleType, data.relatedEntityId,
      data.relationshipType || null, data.notes || null,
    ]);
    return { relatedRecordId: result.data?.[0]?.[0]?.p_related_record_id };
  },

  async removeRelatedRecord(relatedRecordId) {
    await execSp('sp_remove_deviation_related_record', [relatedRecordId]);
    return { success: true };
  },

  async getDashboardKpis() {
    const result = await execSp('sp_get_deviation_dashboard_kpis', []);
    return result.data?.[0]?.[0] || {};
  },
};

module.exports = deviationService;
