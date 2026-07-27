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

const riskService = {
  async createRisk(data, userId) {
    const result = await execSp('sp_create_risk', [
      data.title, data.riskTypeId, data.description || null,
      data.businessProcess || null, data.sourceModule || 'MANUAL',
      data.sourceModuleId || null,
      data.hazardDescription || null, data.hazardLocation || null,
      data.potentialConsequence || null,
      data.initialSeverity, data.initialOccurrence, data.initialDetectability,
      data.currentControls || null,
      data.riskOwner, data.assignedReviewer || null, data.department || null,
      userId,
    ]);
    return {
      riskId: result.data?.[0]?.[0]?.riskId,
      riskNumber: result.data?.[0]?.[0]?.riskNumber,
    };
  },

  async getRisk(riskId) {
    const result = await execSp('sp_get_risk', [riskId]);
    const risk = result.data?.[0]?.[0];
    if (!risk) throw new AppError(404, 'NOT_FOUND', 'Risk not found');
    return {
      risk,
      tasks: result.data?.[1] || [],
      relatedRecords: result.data?.[2] || [],
      timeline: result.data?.[3] || [],
      reviewHistory: result.data?.[4] || [],
    };
  },

  async listRisks(filters = {}) {
    const result = await execSp('sp_list_risks', [
      filters.status || null, filters.riskTypeId ? parseInt(filters.riskTypeId) : null,
      filters.riskLevel || null, filters.sourceModule || null,
      filters.businessProcess || null,
      filters.riskOwner ? parseInt(filters.riskOwner) : null,
      filters.search || null,
      filters.fromDate || null, filters.toDate || null,
      filters.overdueReview || null,
      parseInt(filters.page) || 1, parseInt(filters.pageSize) || 25,
    ]);
    return {
      rows: result.data?.[0] || [],
      totalCount: result.data?.[1]?.[0]?.total || 0,
      page: parseInt(filters.page) || 1,
      pageSize: parseInt(filters.pageSize) || 25,
    };
  },

  async updateRisk(riskId, data, userId) {
    await execSp('sp_update_risk', [
      riskId, data.title || null, data.riskTypeId || null,
      data.description || null, data.businessProcess || null,
      data.sourceModule || null, data.sourceModuleId || null,
      data.hazardDescription || null, data.hazardLocation || null,
      data.potentialConsequence || null,
      data.initialSeverity || null, data.initialOccurrence || null,
      data.initialDetectability || null, data.currentControls || null,
      data.riskOwner || null, data.assignedReviewer || null,
      data.department || null, userId,
    ]);
  },

  async submitAssessment(riskId, userId, reason, ipAddress, userAgent) {
    await execSp('sp_submit_assessment', [riskId, userId, reason || null, ipAddress, userAgent]);
  },

  async planMitigation(riskId, userId, mitigationStrategy, mitigationPlan, reason, ipAddress, userAgent) {
    await execSp('sp_plan_mitigation', [
      riskId, userId, mitigationStrategy || null, mitigationPlan || null,
      reason || null, ipAddress, userAgent,
    ]);
  },

  async implementMitigation(riskId, userId, reason, ipAddress, userAgent) {
    await execSp('sp_implement_mitigation', [riskId, userId, reason || null, ipAddress, userAgent]);
  },

  async reviewResidualRisk(riskId, userId, residualSeverity, residualOccurrence, residualDetectability, acceptanceJustification, reason, ipAddress, userAgent) {
    await execSp('sp_review_residual_risk', [
      riskId, userId, residualSeverity, residualOccurrence, residualDetectability,
      acceptanceJustification || null, reason || null, ipAddress, userAgent,
    ]);
  },

  async acceptRisk(riskId, userId, signaturePassword, acceptanceJustification, reviewFrequency, ipAddress, userAgent) {
    const electronicSignature = await authService.verifyElectronicSignature(userId, signaturePassword, 'RiskAccept');
    await execSp('sp_accept_risk', [
      riskId, userId, JSON.stringify(electronicSignature),
      acceptanceJustification || null, reviewFrequency || null, ipAddress, userAgent,
    ]);
  },

  async acceptRiskFromApproval(riskId, userId, approvalRequestId, ipAddress, userAgent) {
    await execSp('sp_accept_risk', [
      riskId, userId, null, null, null, ipAddress, userAgent,
    ]);
  },

  async rejectRisk(riskId, userId, reason, ipAddress, userAgent) {
    await execSp('sp_reject_risk', [riskId, userId, reason || null, ipAddress, userAgent]);
  },

  async startMonitoring(riskId, userId, reviewFrequency, reason, ipAddress, userAgent) {
    await execSp('sp_start_monitoring', [
      riskId, userId, reviewFrequency || null, reason || null, ipAddress, userAgent,
    ]);
  },

  async performReview(riskId, userId, residualSeverity, residualOccurrence, residualDetectability, reviewNotes, isAccepted, acceptanceJustification, reviewFrequency, ipAddress, userAgent) {
    await execSp('sp_perform_risk_review', [
      riskId, userId, residualSeverity, residualOccurrence, residualDetectability,
      reviewNotes || null, isAccepted !== undefined ? (isAccepted ? 1 : 0) : null,
      acceptanceJustification || null, reviewFrequency || null, ipAddress, userAgent,
    ]);
  },

  async closeRisk(riskId, userId, signaturePassword, closingNotes, ipAddress, userAgent) {
    const electronicSignature = await authService.verifyElectronicSignature(userId, signaturePassword, 'RiskClose');
    await execSp('sp_close_risk', [
      riskId, userId, JSON.stringify(electronicSignature), closingNotes || null, ipAddress, userAgent,
    ]);
  },

  async cancelRisk(riskId, userId, reason, ipAddress, userAgent) {
    await execSp('sp_cancel_risk', [riskId, userId, reason || null, ipAddress, userAgent]);
  },

  async reopenRisk(riskId, userId, reason, ipAddress, userAgent) {
    await execSp('sp_reopen_risk', [riskId, userId, reason || null, ipAddress, userAgent]);
  },

  async createRiskTask(riskId, data, userId) {
    const result = await execSp('sp_create_risk_task', [
      riskId, data.taskTitle, data.description || null,
      data.assignedTo, data.dueDate || null, userId,
    ]);
    return { taskId: result.data?.[0]?.[0]?.p_task_id };
  },

  async updateRiskTask(taskId, data) {
    await execSp('sp_update_risk_task', [
      taskId, data.taskTitle || null, data.description || null,
      data.assignedTo || null, data.dueDate || null,
    ]);
  },

  async completeRiskTask(taskId, userId, completionNotes) {
    await execSp('sp_complete_risk_task', [taskId, userId, completionNotes || null, null, null]);
  },

  async skipRiskTask(taskId, userId, reason) {
    await execSp('sp_skip_risk_task', [taskId, userId, reason || null]);
  },

  async addRelatedRecord(riskId, data, userId) {
    const result = await execSp('sp_add_risk_related_record', [
      riskId, data.relatedModule, data.relatedEntityId,
      data.relationshipType || null, data.notes || null, userId,
    ]);
    return { relatedRecordId: result.data?.[0]?.[0]?.p_related_record_id };
  },

  async removeRelatedRecord(relatedRecordId, userId) {
    await execSp('sp_remove_risk_related_record', [relatedRecordId, userId]);
  },

  async getDashboardKpis() {
    const result = await execSp('sp_get_risk_dashboard_kpis', []);
    return result.data?.[0]?.[0] || {};
  },

  async getHeatMap() {
    const result = await execSp('sp_get_risk_heat_map', []);
    return result.data?.[0] || [];
  },

  async getTrendReport(months) {
    const result = await execSp('sp_get_risk_trend_report', [months || null]);
    return result.data?.[0] || [];
  },

  async getUpcomingReviews(daysAhead) {
    const result = await execSp('sp_get_risk_upcoming_reviews', [daysAhead || null]);
    return result.data?.[0] || [];
  },

  async getReviewHistory(riskId) {
    const result = await execSp('sp_get_risk_review_history', [riskId]);
    return result.data?.[0] || [];
  },
};

module.exports = riskService;
