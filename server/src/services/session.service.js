const spExecute = require('../utils/spExecute');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');
const alertService = require('./alert.service');

const SESSION_TIMEOUT_MINUTES = 30;

const sessionService = {
  async createSession({ binId, userId, operationType, qrCodeValue }) {
    const sp = await spExecute('sp_create_session', [
      binId, userId, operationType, qrCodeValue || null, SESSION_TIMEOUT_MINUTES,
    ]);
    const sessionId = sp.data?.[0]?.[0]?.session_id;
    return { sessionId };
  },

  async updateSessionStatus(sessionId, status, metadata = null) {
    await spExecute('sp_update_session_status', [
      sessionId, status, metadata ? JSON.stringify(metadata) : null,
    ]);
  },

  async heartbeat(sessionId) {
    if (!sessionId) return;
    await spExecute('sp_heartbeat_session', [sessionId, SESSION_TIMEOUT_MINUTES]);
  },

  async releaseExpiredLocks() {
    const sp = await spExecute('sp_release_expired_locks');
    const affectedRows = sp.data?.[0]?.[0]?.affected_rows || 0;
    if (affectedRows > 0) {
      logger.info('Released expired locks', { count: affectedRows });
    }
    return affectedRows;
  },

  async getSessionById(sessionId) {
    const sp = await spExecute('sp_get_session_by_id', [sessionId]);
    const rows = sp.data?.[0] || [];
    return rows.length > 0 ? rows[0] : null;
  },

  async getSession(binId, userId) {
    const sp = await spExecute('sp_get_session', [binId, userId]);
    const rows = sp.data?.[0] || [];
    return rows.length > 0 ? rows[0] : null;
  },

  async getActiveSessionByBin(binId) {
    const sp = await spExecute('sp_get_active_session_by_bin', [binId]);
    const rows = sp.data?.[0] || [];
    return rows.length > 0 ? rows[0] : null;
  },

  async expireStaleSessions() {
    const sp = await spExecute('sp_expire_stale_sessions');
    const affectedRows = sp.data?.[0]?.[0]?.affected_rows || 0;
    if (affectedRows > 0) {
      logger.info('Expired stale sessions', { count: affectedRows });
    }
    return affectedRows;
  },

  async completeActiveSession(binId, userId) {
    try {
      const sp = await spExecute('sp_complete_active_session', [binId, userId]);
      const affectedRows = sp.data?.[0]?.[0]?.affected_rows || 0;
      if (affectedRows > 0) {
        logger.debug('Completed active operation session', { binId, userId });
      }
      return affectedRows;
    } catch (err) {
      logger.error('Failed to complete operation session', {
        binId,
        userId,
        error: err.message,
      });
      return 0;
    }
  },

  async checkScanRecovery({ binId, userId, qrCodeValue }) {
    await this.releaseExpiredLocks();
    await this.expireStaleSessions();

    const existing = await this.getSession(binId, userId);
    if (existing) {
      if (existing.Session_Status === 'COMPLETED') {
        return {
          action: 'ALREADY_COMPLETED',
          message: 'Operation already completed.',
          sessionId: existing.Session_ID,
          session: existing,
        };
      }
      if (existing.Session_Status === 'CANCELLED' || existing.Session_Status === 'EXPIRED') {
        const sessionId = (await this.createSession({ binId, userId, operationType: existing.Operation_Type, qrCodeValue })).sessionId;
        await this.updateSessionStatus(sessionId, 'SCANNED');
        alertService.resolveActiveAlert('STALE_SESSION', binId, userId)
          .catch(err => logger.error('Failed to resolve STALE_SESSION alert', { error: err.message, binId }));
        return { action: 'NEW', sessionId, message: null };
      }
      alertService.createAlert({
        alertType: 'SESSION_RECOVERY',
        severity: 'Warning',
        message: `Session recovered for bin ${binId}`,
        binId,
        userId,
        workflowStatus: 'SESSION',
      }).catch(err => logger.error('Failed to create session recovery alert', { error: err.message, binId }));
      alertService.resolveActiveAlert('SESSION_RECOVERY', binId, userId)
        .catch(err => logger.error('Failed to resolve SESSION_RECOVERY alert', { error: err.message, binId }));
      alertService.resolveActiveAlert('STALE_SESSION', binId, userId)
        .catch(err => logger.error('Failed to resolve STALE_SESSION alert', { error: err.message, binId }));
      return {
        action: 'RESUME',
        message: null,
        sessionId: existing.Session_ID,
        session: existing,
      };
    }

    const activeByOther = await this.getActiveSessionByBin(binId);
    if (activeByOther && activeByOther.User_ID !== userId) {
      return {
        action: 'BLOCKED',
        message: `This bin is currently being processed by ${activeByOther.Operator_Name || 'another operator'}.`,
        sessionId: null,
        session: activeByOther,
      };
    }

    const sessionId = (await this.createSession({ binId, userId, operationType: 'UNKNOWN', qrCodeValue })).sessionId;
    await this.updateSessionStatus(sessionId, 'SCANNED');
    return { action: 'NEW', sessionId, message: null };
  },

  async cancelSession(sessionId) {
    await this.updateSessionStatus(sessionId, 'CANCELLED');
  },

};

module.exports = sessionService;
