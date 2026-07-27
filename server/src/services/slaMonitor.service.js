const pool = require('../config/database');
const logger = require('../utils/logger');
const alertService = require('./alert.service');
const slaConfig = require('../config/sla.config');

async function checkOverdue(status, alertType, severity, minutes, workflowStatus) {
  const [rows] = await pool.query(
    `SELECT Bin_ID, Bin_Number, Updated_At FROM bin_master
     WHERE Current_Status = ? AND Updated_At < DATE_SUB(NOW(), INTERVAL ? MINUTE)`,
    [status, minutes],
  );
  for (const row of rows) {
    alertService.createAlert({
      alertType,
      severity,
      message: `Bin ${row.Bin_Number} in ${status} for more than ${minutes} minutes`,
      binId: row.Bin_ID,
      workflowStatus,
    }).catch(err => logger.error(`Failed to create ${alertType} alert`, { error: err.message }));
  }
  if (rows.length > 0) {
    logger.info(`SLA check: ${alertType}`, { count: rows.length });
  }
}

const slaMonitor = {
  async checkLoadingOverdue() {
    await checkOverdue('Loading_In_Progress', 'LOADING_OVERDUE', 'High', slaConfig.LOADING_OVERDUE_MINUTES, 'LOADING');
  },

  async checkUnloadingOverdue() {
    await checkOverdue('Unloading_In_Progress', 'UNLOADING_OVERDUE', 'High', slaConfig.UNLOADING_OVERDUE_MINUTES, 'UNLOADING');
  },

  async checkCleaningOverdue() {
    await checkOverdue('Cleaning_In_Progress', 'CLEANING_OVERDUE', 'High', slaConfig.CLEANING_OVERDUE_MINUTES, 'CLEANING');
  },

  async checkQAOverdue() {
    await checkOverdue('QA_In_Progress', 'QA_OVERDUE', 'High', slaConfig.QA_OVERDUE_MINUTES, 'QA_INSPECTION');
  },

  async checkBinIdle() {
    const [rows] = await pool.query(
      `SELECT Bin_ID, Bin_Number, Current_Status, Updated_At FROM bin_master
       WHERE Is_Active = 1
         AND Current_Status NOT IN ('Completed', 'Retired',
              'Loading_In_Progress', 'Unloading_In_Progress',
              'Cleaning_In_Progress', 'QA_In_Progress')
         AND Updated_At < DATE_SUB(NOW(), INTERVAL ? HOUR)`,
      [slaConfig.BIN_IDLE_HOURS],
    );
    for (const row of rows) {
      alertService.createAlert({
        alertType: 'BIN_IDLE',
        severity: 'Warning',
        message: `Bin ${row.Bin_Number} has been in ${row.Current_Status} for more than ${slaConfig.BIN_IDLE_HOURS} hours`,
        binId: row.Bin_ID,
        workflowStatus: row.Current_Status,
      }).catch(err => logger.error('Failed to create BIN_IDLE alert', { error: err.message }));
    }
    if (rows.length > 0) {
      logger.info('SLA check: BIN_IDLE', { count: rows.length });
    }
  },

  async checkStaleSessions() {
    const [staleSessions] = await pool.query(
      `SELECT s.Bin_ID, s.User_ID, s.Operation_Type, s.Session_ID
       FROM operation_session s
       WHERE s.Session_Status IN ('CREATED', 'SCANNED', 'IN_PROGRESS')
         AND s.Expires_At < NOW()`,
    );
    for (const row of staleSessions) {
      alertService.createAlert({
        alertType: 'STALE_SESSION',
        severity: 'Warning',
        message: `Workflow session abandoned in ${row.Operation_Type || 'UNKNOWN'} for bin`,
        binId: row.Bin_ID,
        userId: row.User_ID,
        workflowStatus: 'SESSION',
      }).catch(err => logger.error('Failed to create STALE_SESSION alert', { error: err.message }));
    }
    if (staleSessions.length > 0) {
      logger.info('SLA check: STALE_SESSION', { count: staleSessions.length });
    }

    const [staleLocks] = await pool.query(
      `SELECT l.Bin_ID, l.Locked_By_User_ID, l.Operation_Type
       FROM lock_table l
       WHERE l.Expires_At < NOW()`,
    );
    for (const row of staleLocks) {
      alertService.createAlert({
        alertType: 'STALE_SESSION',
        severity: 'Warning',
        message: `Lock abandoned in ${row.Operation_Type || 'UNKNOWN'} for bin`,
        binId: row.Bin_ID,
        userId: row.Locked_By_User_ID,
        workflowStatus: 'SESSION',
      }).catch(err => logger.error('Failed to create STALE_SESSION alert', { error: err.message }));
    }
    if (staleLocks.length > 0) {
      logger.info('SLA check: STALE_SESSION (locks)', { count: staleLocks.length });
    }
  },

  async checkStaleReinspection() {
    const [rows] = await pool.query(
      `SELECT Bin_ID, Bin_Number, Updated_At FROM bin_master
       WHERE Current_Status = 'Awaiting_Reinspection'
         AND Updated_At < DATE_SUB(NOW(), INTERVAL ? HOUR)`,
      [slaConfig.STALE_REINSPECTION_HOURS],
    );
    for (const row of rows) {
      alertService.createAlert({
        alertType: 'STALE_REINSPECTION',
        severity: 'Warning',
        message: `Bin ${row.Bin_Number} awaiting QA reinspection for more than ${slaConfig.STALE_REINSPECTION_HOURS} hours`,
        binId: row.Bin_ID,
        workflowStatus: 'QA_INSPECTION',
      }).catch(err => logger.error('Failed to create STALE_REINSPECTION alert', { error: err.message }));
    }
    if (rows.length > 0) {
      logger.info('SLA check: STALE_REINSPECTION', { count: rows.length });
    }
  },

  async checkExpiredDelegations() {
    try {
      const [result] = await pool.query(
        `UPDATE operator_delegation
         SET Status = 'EXPIRED', Updated_At = NOW()
         WHERE Status = 'ACTIVE' AND Expires_At <= NOW()`
      );
      if (result.affectedRows > 0) {
        logger.info('SLA check: EXPIRED_DELEGATIONS', { count: result.affectedRows });
      }
    } catch (err) {
      logger.error('Failed to expire delegations', { error: err.message });
    }
  },

  async checkAll() {
    await Promise.all([
      this.checkLoadingOverdue(),
      this.checkUnloadingOverdue(),
      this.checkCleaningOverdue(),
      this.checkQAOverdue(),
      this.checkBinIdle(),
      this.checkStaleSessions(),
      this.checkStaleReinspection(),
      this.checkExpiredDelegations(),
    ]);
  },
};

module.exports = slaMonitor;
