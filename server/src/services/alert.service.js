const spExecute = require('../utils/spExecute');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');

const ERROR_MAP = {
  NOT_FOUND: 404,
  ALREADY_ACKNOWLEDGED: 409,
  ALREADY_RESOLVED: 409,
  VALIDATION_ERROR: 400,
};

const alertService = {
  async getAlerts(filters = {}) {
    const sp = await spExecute('sp_get_alerts', [
      filters.severity || null,
      filters.status || null,
      filters.alertType || null,
      filters.fromDate || null,
      filters.toDate || null,
      filters.search || null,
    ]);
    return sp.data?.[0] || [];
  },

  async acknowledgeAlert(alertId, adminUserId) {
    const sp = await spExecute('sp_acknowledge_alert', [alertId, adminUserId]);
    if (!sp.success) {
      const statusCode = ERROR_MAP[sp.errorCode] || 400;
      throw new AppError(statusCode, sp.errorCode, sp.errorMessage);
    }
    logger.info('Alert acknowledged', { alertId, adminUserId });
  },

  async assignAlert(alertId, assigneeId, adminUserId) {
    const sp = await spExecute('sp_assign_alert', [alertId, assigneeId]);
    if (!sp.success) {
      throw new AppError(404, sp.errorCode, sp.errorMessage);
    }
    if (assigneeId) {
      logger.info('Alert assigned', { alertId, assigneeId, by: adminUserId });
    } else {
      logger.info('Alert unassigned', { alertId, by: adminUserId });
    }
  },

  async resolveAlert(alertId, adminUserId) {
    const sp = await spExecute('sp_resolve_alert', [alertId, adminUserId]);
    if (!sp.success) {
      const statusCode = ERROR_MAP[sp.errorCode] || 400;
      throw new AppError(statusCode, sp.errorCode, sp.errorMessage);
    }
    logger.info('Alert resolved', { alertId, by: adminUserId });
  },

  async createAlert({ alertType, severity, message, binId, userId, workflowStatus = 'ACTIVE' }) {
    const sp = await spExecute('sp_create_alert', [
      alertType, severity, message, binId || null, userId || null, workflowStatus,
    ]);
    if (!sp.success) {
      throw new AppError(400, sp.errorCode, sp.errorMessage);
    }
    const alertId = sp.data?.[0]?.[0]?.alert_id;
    if (alertId) {
      logger.info('Alert created', { alertId, alertType, binId, severity });
    } else {
      logger.debug('Skipped duplicate alert', { alertType, binId });
    }
    return alertId;
  },

  async resolveActiveAlert(alertType, binId, userId) {
    const sp = await spExecute('sp_resolve_active_alert', [alertType, binId, userId]);
    const affectedRows = sp.data?.[0]?.[0]?.affected_rows || 0;
    if (affectedRows > 0) {
      logger.info('Alert resolved automatically', { alertType, binId, resolvedBy: userId });
    } else {
      logger.debug('No active alert to resolve', { alertType, binId });
    }
  },

  async getSeverityCounts() {
    const sp = await spExecute('sp_get_alert_severity_counts');
    return sp.data?.[0] || [];
  },
};

module.exports = alertService;