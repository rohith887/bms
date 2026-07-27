const spExecute = require('../utils/spExecute');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');
const pool = require('../config/database');
const { config } = require('../config/security');
const authService = require('./auth.service');
const userService = require('./user.service');
const binService = require('./bin.service');
const qualificationService = require('./qualification.service');
const calibrationService = require('./calibration.service');
const pmService = require('./pm.service');
const changeControlService = require('./changeControl.service');
const deviationService = require('./deviation.service');
const capaService = require('./capa.service');
const riskService = require('./risk.service');
const { writeAudit } = require('../utils/auditWriter');

const OPERATION_DISPATCH = {
  DEACTIVATE_USER: {
    service: userService,
    method: 'deactivateUser',
    paramMapper(targetId, payload, approverUserId, ipAddress, userAgent) {
      return [parseInt(targetId, 10), approverUserId, ipAddress, userAgent, payload.reasonForChange || null];
    },
    needsSignaturePassword: false,
    auditEntity: 'user_master',
  },
  ACTIVATE_USER: {
    service: userService,
    method: 'activateUser',
    paramMapper(targetId, payload, approverUserId, ipAddress, userAgent) {
      return [parseInt(targetId, 10), approverUserId, ipAddress, userAgent];
    },
    needsSignaturePassword: false,
    auditEntity: 'user_master',
  },
  UNLOCK_USER: {
    service: userService,
    method: 'unlockUser',
    paramMapper(targetId, payload, approverUserId, ipAddress, userAgent) {
      return [parseInt(targetId, 10), approverUserId, ipAddress, userAgent];
    },
    needsSignaturePassword: false,
    auditEntity: 'user_master',
  },
  RESET_PASSWORD: {
    service: userService,
    method: 'resetPassword',
    paramMapper(targetId, payload, approverUserId, ipAddress, userAgent, signaturePassword) {
      return [parseInt(targetId, 10), approverUserId, ipAddress, userAgent, signaturePassword];
    },
    needsSignaturePassword: true,
    auditEntity: 'user_master',
  },
  DEACTIVATE_BIN: {
    service: binService,
    method: 'deactivateBin',
    paramMapper(targetId, payload, approverUserId, ipAddress, userAgent, signaturePassword) {
      return [parseInt(targetId, 10), approverUserId, ipAddress, userAgent, payload.reasonForChange || null, signaturePassword];
    },
    needsSignaturePassword: true,
    auditEntity: 'bin_master',
  },
  COMPLETE_QUALIFICATION: {
    service: qualificationService,
    method: 'completeQualification',
    paramMapper(targetId, payload, approverUserId, ipAddress, userAgent) {
      return [parseInt(targetId, 10), approverUserId, payload.approvalRequestId, ipAddress, userAgent];
    },
    needsSignaturePassword: false,
    auditEntity: 'qualification',
  },
  REJECT_QUALIFICATION: {
    service: qualificationService,
    method: 'rejectQualification',
    paramMapper(targetId, payload, approverUserId, ipAddress, userAgent) {
      return [parseInt(targetId, 10), approverUserId, payload.reasonForChange || 'Rejected by approval workflow', ipAddress, userAgent];
    },
    needsSignaturePassword: false,
    auditEntity: 'qualification',
  },
  COMPLETE_CALIBRATION: {
    service: calibrationService,
    method: 'completeCalibration',
    paramMapper(targetId, payload, approverUserId, ipAddress, userAgent) {
      return [parseInt(targetId, 10), approverUserId, payload.approvalRequestId, ipAddress, userAgent];
    },
    needsSignaturePassword: false,
    auditEntity: 'qualification',
  },
  REJECT_CALIBRATION: {
    service: calibrationService,
    method: 'rejectCalibration',
    paramMapper(targetId, payload, approverUserId, ipAddress, userAgent) {
      return [parseInt(targetId, 10), approverUserId, payload.reasonForChange || 'Rejected by approval workflow', ipAddress, userAgent];
    },
    needsSignaturePassword: false,
    auditEntity: 'qualification',
  },
  COMPLETE_PM: {
    service: pmService,
    method: 'completePm',
    paramMapper(targetId, payload, approverUserId, ipAddress, userAgent) {
      return [parseInt(targetId, 10), approverUserId, payload.approvalRequestId, ipAddress, userAgent];
    },
    needsSignaturePassword: false,
    auditEntity: 'qualification',
  },
  REJECT_PM: {
    service: pmService,
    method: 'rejectPm',
    paramMapper(targetId, payload, approverUserId, ipAddress, userAgent) {
      return [parseInt(targetId, 10), approverUserId, payload.reasonForChange || 'Rejected by approval workflow', ipAddress, userAgent];
    },
    needsSignaturePassword: false,
    auditEntity: 'qualification',
  },
  COMPLETE_CHANGE_CONTROL: {
    service: changeControlService,
    method: 'completeChangeRequest',
    paramMapper(targetId, payload, approverUserId, ipAddress, userAgent) {
      return [parseInt(targetId, 10), approverUserId, payload.approvalRequestId, ipAddress, userAgent];
    },
    needsSignaturePassword: false,
    auditEntity: 'change_request',
  },
  REJECT_CHANGE_CONTROL: {
    service: changeControlService,
    method: 'rejectChangeRequest',
    paramMapper(targetId, payload, approverUserId, ipAddress, userAgent) {
      return [parseInt(targetId, 10), approverUserId, payload.reasonForChange || 'Rejected by approval workflow', ipAddress, userAgent];
    },
    needsSignaturePassword: false,
    auditEntity: 'change_request',
  },
  COMPLETE_DEVIATION: {
    service: deviationService,
    method: 'completeDeviation',
    paramMapper(targetId, payload, approverUserId, ipAddress, userAgent) {
      return [parseInt(targetId, 10), approverUserId, payload.approvalRequestId, ipAddress, userAgent];
    },
    needsSignaturePassword: false,
    auditEntity: 'deviation',
  },
  REJECT_DEVIATION: {
    service: deviationService,
    method: 'rejectDeviation',
    paramMapper(targetId, payload, approverUserId, ipAddress, userAgent) {
      return [parseInt(targetId, 10), approverUserId, payload.reasonForChange || 'Rejected by approval workflow', ipAddress, userAgent];
    },
    needsSignaturePassword: false,
    auditEntity: 'deviation',
  },
  COMPLETE_CAPA: {
    service: capaService,
    method: 'completeCapa',
    paramMapper(targetId, payload, approverUserId, ipAddress, userAgent) {
      return [parseInt(targetId, 10), approverUserId, payload.approvalRequestId, ipAddress, userAgent];
    },
    needsSignaturePassword: false,
    auditEntity: 'capa',
  },
  REJECT_CAPA: {
    service: capaService,
    method: 'rejectCapa',
    paramMapper(targetId, payload, approverUserId, ipAddress, userAgent) {
      return [parseInt(targetId, 10), approverUserId, payload.reasonForChange || 'Rejected by approval workflow', ipAddress, userAgent];
    },
    needsSignaturePassword: false,
    auditEntity: 'capa',
  },
  COMPLETE_RISK: {
    service: riskService,
    method: 'acceptRiskFromApproval',
    paramMapper(targetId, payload, approverUserId, ipAddress, userAgent) {
      return [parseInt(targetId, 10), approverUserId, payload.approvalRequestId, ipAddress, userAgent];
    },
    needsSignaturePassword: false,
    auditEntity: 'risk_assessment',
  },
  REJECT_RISK: {
    service: riskService,
    method: 'rejectRisk',
    paramMapper(targetId, payload, approverUserId, ipAddress, userAgent) {
      return [parseInt(targetId, 10), approverUserId, payload.reasonForChange || 'Rejected by approval workflow', ipAddress, userAgent];
    },
    needsSignaturePassword: false,
    auditEntity: 'risk_assessment',
  },
};

function getDispatchEntry(operationType) {
  const entry = OPERATION_DISPATCH[operationType];
  if (!entry) throw new AppError(400, 'INVALID_OPERATION', `Unsupported operation type: ${operationType}`);
  return entry;
}

const VALID_OPERATIONS = Object.keys(OPERATION_DISPATCH);

const approvalService = {
  async createRequest({ requesterUserId, operationType, targetEntity, targetId, requestPayload, reasonForChange, ipAddress, userAgent }) {
    if (!requesterUserId || !operationType || !targetEntity) {
      throw new AppError(400, 'VALIDATION_ERROR', 'requesterUserId, operationType, and targetEntity are required');
    }

    if (!VALID_OPERATIONS.includes(operationType)) {
      throw new AppError(400, 'INVALID_OPERATION', `Unsupported operation type: ${operationType}. Supported: ${VALID_OPERATIONS.join(', ')}`);
    }

    const entry = getDispatchEntry(operationType);

    const expiresAt = new Date(Date.now() + (config.approval.ttlHours * 60 * 60 * 1000));

    const cleanedPayload = { ...requestPayload };
    delete cleanedPayload.signaturePassword;

    const sp = await spExecute('sp_create_approval_request', [
      requesterUserId, operationType, targetEntity, targetId || null,
      JSON.stringify(cleanedPayload), reasonForChange || null, expiresAt,
    ]);

    if (!sp.success) {
      throw new AppError(500, sp.errorCode, sp.errorMessage);
    }

    const result = sp.data?.[0]?.[0] || {};
    const requestId = result.approval_request_id;

    await writeAudit(
      requesterUserId, 'APPROVAL_REQUESTED', entry.auditEntity, targetId,
      null,
      { approvalRequestId: requestId, operationType, targetEntity, targetId, reasonForChange: reasonForChange || null },
      ipAddress, userAgent,
    );

    return {
      approvalRequestId: requestId,
      status: 'PENDING',
      expiresAt: expiresAt.toISOString(),
    };
  },

  async getRequest(approvalRequestId) {
    const sp = await spExecute('sp_get_approval_request', [approvalRequestId]);
    if (!sp.success) throw new AppError(500, sp.errorCode, sp.errorMessage);

    const rows = sp.data?.[0] || [];
    if (rows.length === 0) throw new AppError(404, 'NOT_FOUND', 'Approval request not found');

    return this._mapRow(rows[0]);
  },

  async listRequests({ status, operationType, requestedBy, fromDate, toDate, search, page, pageSize }) {
    page = Math.max(1, parseInt(page, 10) || 1);
    pageSize = Math.min(100, Math.max(1, parseInt(pageSize, 10) || 25));

    const sp = await spExecute('sp_list_approval_requests', [
      status || null,
      (operationType && VALID_OPERATIONS.includes(operationType)) ? operationType : null,
      requestedBy ? parseInt(requestedBy, 10) : null,
      fromDate || null,
      toDate || null,
      search || null,
      page,
      pageSize,
    ]);

    if (!sp.success) throw new AppError(500, sp.errorCode, sp.errorMessage);

    const rows = sp.data?.[0] || [];
    const totalCount = sp.data?.[1]?.[0]?.cnt || 0;

    return {
      rows: rows.map(r => this._mapRow(r)),
      totalCount,
      page,
      pageSize,
      totalPages: Math.ceil(totalCount / pageSize),
    };
  },

  async approveRequest({ approvalRequestId, approverUserId, signaturePassword, approvalReason, ipAddress, userAgent }) {
    const request = await this.getRequest(approvalRequestId);

    if (request.status !== 'PENDING') {
      throw new AppError(409, 'INVALID_STATUS', `Cannot approve request in ${request.status} status`);
    }

    if (request.requestedByUserId === approverUserId) {
      throw new AppError(422, 'SELF_APPROVAL', 'The requester and approver cannot be the same user');
    }

    if (!signaturePassword) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Electronic signature password is required for approval');
    }

    const electronicSignature = await authService.verifyElectronicSignature(approverUserId, signaturePassword, 'Authorize');

    const sp = await spExecute('sp_approve_request', [
      approvalRequestId, approverUserId, approvalReason || null, JSON.stringify(electronicSignature),
    ]);

    if (!sp.success) {
      if (sp.errorCode === 'INVALID_STATUS' || sp.errorCode === 'NOT_FOUND') {
        throw new AppError(409, sp.errorCode, sp.errorMessage);
      }
      throw new AppError(500, sp.errorCode, sp.errorMessage);
    }

    await writeAudit(
      approverUserId, 'APPROVAL_APPROVED', request.targetEntity, request.targetId,
      { approvalRequestId, status: 'PENDING' },
      { approvalRequestId, status: 'APPROVED', operationType: request.operationType, approvedBy: approverUserId },
      ipAddress, userAgent,
    );

    const entry = getDispatchEntry(request.operationType);

    let businessResult;
    try {
      const params = entry.needsSignaturePassword
        ? entry.paramMapper(request.targetId, request.requestPayload, approverUserId, ipAddress, userAgent, signaturePassword)
        : entry.paramMapper(request.targetId, request.requestPayload, approverUserId, ipAddress, userAgent);

      businessResult = await entry.service[entry.method](...params);
    } catch (err) {
      logger.error('Approval: business operation failed after approval', {
        approvalRequestId, operationType: request.operationType, error: err.message,
      });

      await writeAudit(
        approverUserId, 'APPROVAL_EXECUTION_FAILED', request.targetEntity, request.targetId,
        { approvalRequestId, status: 'APPROVED' },
        { approvalRequestId, status: 'APPROVED', operationType: request.operationType, error: err.message },
        ipAddress, userAgent,
      );

      throw err;
    }

    return {
      approvalRequestId,
      status: 'APPROVED',
      result: businessResult,
    };
  },

  async rejectRequest({ approvalRequestId, approverUserId, approvalReason, ipAddress, userAgent }) {
    if (!approvalReason) {
      throw new AppError(400, 'VALIDATION_ERROR', 'A reason is required to reject an approval request');
    }

    const request = await this.getRequest(approvalRequestId);

    if (request.status !== 'PENDING') {
      throw new AppError(409, 'INVALID_STATUS', `Cannot reject request in ${request.status} status`);
    }

    if (request.requestedByUserId === approverUserId) {
      throw new AppError(422, 'SELF_APPROVAL', 'The requester and approver cannot be the same user');
    }

    const sp = await spExecute('sp_reject_request', [
      approvalRequestId, approverUserId, approvalReason,
    ]);

    if (!sp.success) {
      if (sp.errorCode === 'INVALID_STATUS' || sp.errorCode === 'NOT_FOUND') {
        throw new AppError(409, sp.errorCode, sp.errorMessage);
      }
      throw new AppError(500, sp.errorCode, sp.errorMessage);
    }

    await writeAudit(
      approverUserId, 'APPROVAL_REJECTED', request.targetEntity, request.targetId,
      { approvalRequestId, status: 'PENDING' },
      { approvalRequestId, status: 'REJECTED', operationType: request.operationType, reason: approvalReason },
      ipAddress, userAgent,
    );

    return { approvalRequestId, status: 'REJECTED' };
  },

  async cancelRequest({ approvalRequestId, requesterUserId, ipAddress, userAgent }) {
    const request = await this.getRequest(approvalRequestId);

    if (request.status !== 'PENDING') {
      throw new AppError(409, 'INVALID_STATUS', `Cannot cancel request in ${request.status} status`);
    }

    if (request.requestedByUserId !== requesterUserId) {
      throw new AppError(403, 'FORBIDDEN', 'Only the original requester can cancel this request');
    }

    const sp = await spExecute('sp_cancel_request', [approvalRequestId, requesterUserId]);
    if (!sp.success) {
      if (sp.errorCode === 'INVALID_STATUS' || sp.errorCode === 'NOT_FOUND' || sp.errorCode === 'FORBIDDEN') {
        throw new AppError(409, sp.errorCode, sp.errorMessage);
      }
      throw new AppError(500, sp.errorCode, sp.errorMessage);
    }

    await writeAudit(
      requesterUserId, 'APPROVAL_CANCELLED', request.targetEntity, request.targetId,
      { approvalRequestId, status: 'PENDING' },
      { approvalRequestId, status: 'CANCELLED', operationType: request.operationType },
      ipAddress, userAgent,
    );

    return { approvalRequestId, status: 'CANCELLED' };
  },

  _mapRow(row) {
    let requestPayload = {};
    try {
      requestPayload = typeof row.Request_Payload === 'string' ? JSON.parse(row.Request_Payload) : (row.Request_Payload || {});
    } catch (e) {
      requestPayload = {};
    }

    let electronicSignature = null;
    if (row.Electronic_Signature) {
      try {
        electronicSignature = typeof row.Electronic_Signature === 'string' ? JSON.parse(row.Electronic_Signature) : row.Electronic_Signature;
      } catch (e) {
        electronicSignature = null;
      }
    }

    return {
      approvalRequestId: row.Approval_Request_ID,
      requestedByUserId: row.Requested_By_User_ID,
      requestedByFullName: row.Requested_By_Full_Name,
      requestedByUsername: row.Requested_By_Username,
      approvedByUserId: row.Approved_By_User_ID,
      approvedByFullName: row.Approved_By_Full_Name,
      approvedByUsername: row.Approved_By_Username,
      status: row.Status,
      operationType: row.Operation_Type,
      targetEntity: row.Target_Entity,
      targetId: row.Target_ID,
      requestPayload,
      reasonForChange: row.Reason_For_Change,
      approvalReason: row.Approval_Reason,
      electronicSignature,
      createdAt: row.Created_At,
      updatedAt: row.Updated_At,
      expiresAt: row.Expires_At,
    };
  },
};

module.exports = approvalService;
