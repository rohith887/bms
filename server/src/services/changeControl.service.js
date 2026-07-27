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

const changeControlService = {
  async createChangeRequest(data, userId) {
    const result = await execSp('sp_create_change_request', [
      data.title, data.description || null, data.reasonForChange || null,
      data.category, data.priority || 'MEDIUM', userId,
    ]);
    return {
      changeId: result.data?.[0]?.[0]?.changeId,
      ccNumber: result.data?.[0]?.[0]?.ccNumber,
    };
  },

  async getChangeRequest(changeId) {
    const result = await execSp('sp_get_change_request', [changeId]);
    const changeRequest = result.data?.[0]?.[0];
    if (!changeRequest) throw new AppError(404, 'NOT_FOUND', 'Change request not found');
    return {
      changeRequest,
      relatedRecords: result.data?.[1] || [],
      timeline: result.data?.[2] || [],
    };
  },

  async listChangeRequests(filters = {}) {
    const result = await execSp('sp_list_change_requests', [
      filters.status || null, filters.category || null, filters.priority || null,
      filters.search || null, filters.fromDate || null, filters.toDate || null,
      parseInt(filters.page) || 1, parseInt(filters.pageSize) || 25,
    ]);
    return {
      rows: result.data?.[0] || [],
      totalCount: result.data?.[1]?.[0]?.total || 0,
      page: parseInt(filters.page) || 1,
      pageSize: parseInt(filters.pageSize) || 25,
    };
  },

  async updateChangeRequest(changeId, data, userId) {
    await execSp('sp_update_change_request', [
      changeId, data.title || null, data.description || null,
      data.reasonForChange || null, data.category || null, data.priority || null, userId,
    ]);
    return { success: true };
  },

  async deleteChangeRequest(changeId, userId) {
    await execSp('sp_delete_change_request', [changeId, userId]);
    return { success: true };
  },

  async submitChangeRequest(changeId, userId, data, ipAddress, userAgent) {
    const electronicSignature = await authService.verifyElectronicSignature(userId, data.signaturePassword, 'CCSubmit');
    await execSp('sp_submit_change_request', [changeId, userId, data.reasonForChange || null, ipAddress, userAgent]);
    return { success: true };
  },

  async performImpactAssessment(changeId, userId, data, ipAddress, userAgent) {
    await execSp('sp_perform_impact_assessment', [
      changeId, data.impactAssessment || null, userId, data.reasonForChange || null, ipAddress, userAgent,
    ]);
    return { success: true };
  },

  async performRiskAssessment(changeId, userId, data, ipAddress, userAgent) {
    await execSp('sp_perform_risk_assessment', [
      changeId, data.riskAssessment || null, data.riskLevel || null, userId,
      data.reasonForChange || null, ipAddress, userAgent,
    ]);
    return { success: true };
  },

  async submitForApproval(changeId, userId, data, ipAddress, userAgent) {
    const electronicSignature = await authService.verifyElectronicSignature(userId, data.signaturePassword, 'CCSubmitForApproval');
    await execSp('sp_submit_change_for_approval', [
      changeId, userId, JSON.stringify(electronicSignature),
      data.implementationPlan || null, data.rollbackPlan || null,
      data.reasonForChange || null, ipAddress, userAgent,
    ]);
    return { success: true };
  },

  async completeChangeRequest(changeId, userId, approvalRequestId, ipAddress, userAgent) {
    await execSp('sp_approve_change_request', [changeId, userId, approvalRequestId, ipAddress, userAgent]);
    return { success: true };
  },

  async rejectChangeRequest(changeId, userId, reason, ipAddress, userAgent) {
    await execSp('sp_reject_change_request', [changeId, userId, reason, ipAddress, userAgent]);
    return { success: true };
  },

  async startImplementation(changeId, userId, data, ipAddress, userAgent) {
    const electronicSignature = await authService.verifyElectronicSignature(userId, data.signaturePassword, 'CCStartImplementation');
    await execSp('sp_start_implementation', [
      changeId, userId, JSON.stringify(electronicSignature),
      data.verificationPlan || null, data.reasonForChange || null, ipAddress, userAgent,
    ]);
    return { success: true };
  },

  async completeImplementation(changeId, userId, data, ipAddress, userAgent) {
    await execSp('sp_complete_implementation', [changeId, userId, data.reasonForChange || null, ipAddress, userAgent]);
    return { success: true };
  },

  async completeVerification(changeId, userId, data, ipAddress, userAgent) {
    await execSp('sp_complete_verification', [changeId, userId, data.reasonForChange || null, ipAddress, userAgent]);
    return { success: true };
  },

  async completeEffectivenessReview(changeId, userId, data, ipAddress, userAgent) {
    await execSp('sp_complete_effectiveness_review', [
      changeId, data.effectivenessCheck || null, data.closureReport || null, userId,
      data.reasonForChange || null, ipAddress, userAgent,
    ]);
    return { success: true };
  },

  async cancelChangeRequest(changeId, userId, data, ipAddress, userAgent) {
    await execSp('sp_cancel_change_request', [changeId, userId, data.reasonForChange || null, ipAddress, userAgent]);
    return { success: true };
  },

  async getTimeline(changeId) {
    const result = await execSp('sp_get_change_timeline', [changeId]);
    return result.data?.[0] || [];
  },

  async addRelatedRecord(changeId, data) {
    const result = await execSp('sp_add_related_record', [
      changeId, data.relatedModuleType, data.relatedEntityId, data.relationshipType || null, data.notes || null,
    ]);
    return { relatedRecordId: result.data?.[0]?.[0]?.p_related_record_id };
  },

  async removeRelatedRecord(relatedRecordId) {
    await execSp('sp_remove_related_record', [relatedRecordId]);
    return { success: true };
  },

  async getDashboardKpis() {
    const result = await execSp('sp_get_change_dashboard_kpis', []);
    return result.data?.[0]?.[0] || {};
  },
};

module.exports = changeControlService;
