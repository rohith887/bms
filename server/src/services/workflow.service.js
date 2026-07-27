const spExecute = require('../utils/spExecute');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');
const alertService = require('./alert.service');
const sessionService = require('./session.service');
const managerOverrideService = require('./managerOverride.service');
const { writeAudit } = require('../utils/auditWriter');

/**
 * Execute a workflow step with full lifecycle orchestration.
 *
 * @param {Object} options
 * @param {number} options.binId          — Bin being operated on
 * @param {number} options.userId         — User performing the operation
 * @param {string} options.userRole       — User's role (Loader/Unloader/Cleaner/QA_Inspector)
 * @param {string} options.fromStatus     — Expected current bin status
 * @param {string} options.toStatus       — Target bin status after operation
 * @param {number} options.rowVersion     — Row_Version from client's last scan
 * @param {string} options.operationType  — e.g. 'START_LOADING', 'COMPLETE_QA_PASS'
 * @param {number} [options.lockDurationMinutes=60] — Lock TTL
 * @param {Function} options.callback     — async(data) — the actual business operation (e.g. insert Loading_Record, update Bin_Master)
 *   Callback receives { lockId } and must return { operationRecordId, operationRecordType }
 * @param {Object} [options.history]      — Bin_History parameters (optional overrides)
 * @param {Object} [options.audit]        — Audit_Log parameters (optional overrides)
 *
 * @returns {Promise<{ transitionResult, callbackResult, historyResult, auditResult }>}
 */
async function executeWorkflowStep({
  binId,
  userId,
  userRole,
  fromStatus,
  toStatus,
  rowVersion,
  operationType,
  lockDurationMinutes = 60,
  callback,
  history = {},
  audit = {},
}) {
  if (!callback || typeof callback !== 'function') {
    throw new AppError(500, 'INTERNAL_ERROR', 'Workflow callback is required');
  }

  let lockId = null;

  try {
    // -----------------------------------------------------------------------
    // Step 1: Validate the transition
    // -----------------------------------------------------------------------
    logger.debug('Workflow: validating transition', { binId, fromStatus, toStatus, userRole, operationType });

    const transitionResult = await spExecute('sp_validate_workflow_transition', [
      binId, fromStatus, toStatus, userRole, rowVersion,
    ]);

    if (!transitionResult.success) {
      throw new AppError(
        transitionResult.errorCode === 'RBAC_FORBIDDEN' ? 403 : 409,
        transitionResult.errorCode,
        transitionResult.errorMessage,
      );
    }

    // -----------------------------------------------------------------------
    // Step 2: Acquire lock
    // -----------------------------------------------------------------------
    logger.debug('Workflow: acquiring lock', { binId, userId, operationType });

    const lockResult = await spExecute('sp_acquire_lock', [
      binId, userId, operationType, lockDurationMinutes,
    ]);

    if (!lockResult.success) {
      throw new AppError(409, lockResult.errorCode, lockResult.errorMessage);
    }

    // Extract lockId from the first data result row
    lockId = lockResult.data && lockResult.data[0] && lockResult.data[0][0]
      ? lockResult.data[0][0].lock_id
      : null;

    // -----------------------------------------------------------------------
    // Step 3: Execute the business callback (supplied by the calling module)
    // -----------------------------------------------------------------------
    logger.debug('Workflow: executing callback', { binId, operationType });

    const callbackResult = await callback({ lockId, transitionResult, lockResult });

    // -----------------------------------------------------------------------
    // Step 4: Insert Bin_History
    // -----------------------------------------------------------------------
    const historyData = {
      binId,
      previousStatus: fromStatus,
      newStatus: toStatus,
      actingUserId: userId,
      operationType,
      operationRecordId: callbackResult?.operationRecordId ?? null,
      operationRecordType: callbackResult?.operationRecordType ?? null,
      remarks: history.remarks ?? null,
      cycleNumber: history.cycleNumber ?? null,
      ...history,
    };

    logger.debug('Workflow: inserting history', { binId, operationType });

    const historyResult = await spExecute('sp_insert_bin_history', [
      historyData.binId,
      historyData.previousStatus,
      historyData.newStatus,
      historyData.actingUserId,
      historyData.operationType,
      historyData.operationRecordId,
      historyData.operationRecordType,
      historyData.remarks,
      historyData.cycleNumber,
    ]);

    if (!historyResult.success) {
      logger.error('Workflow: history insert failed', { binId, errorCode: historyResult.errorCode });
      // Non-fatal — do not throw; the operation has already succeeded
    }

    // -----------------------------------------------------------------------
    // Step 5: Insert Audit_Log
    // -----------------------------------------------------------------------
    const oldValueStr = audit.oldValue ?? JSON.stringify({ status: fromStatus });
    const newValueStr = audit.newValue ?? JSON.stringify({ status: toStatus });

    logger.debug('Workflow: inserting audit log', { binId, operationType });

    await writeAudit(
      userId,
      audit.actionType ?? operationType,
      audit.targetEntity ?? 'bin_master',
      binId,
      oldValueStr,
      newValueStr,
      audit.ipAddress ?? null,
      audit.userAgent ?? null,
    );

    // -----------------------------------------------------------------------
    // Step 6: Complete active operation session (COMPLETE_ operations only)
    // -----------------------------------------------------------------------
    if (operationType.startsWith('COMPLETE_')) {
      await sessionService.completeActiveSession(binId, userId);
      // Also close any active manager override for this bin + user.
      // This is the primary override closure mechanism — ensures overrides
      // never orphan even if the client fails to call endOverride.
      await managerOverrideService.completeByWorkflow(binId, userId);
    }

    logger.info('Workflow step completed successfully', {
      binId, userId, operationType, fromStatus, toStatus,
    });

    {
      const slaResolveMap = {
        'Loading_In_Progress': ['LOADING_OVERDUE'],
        'Unloading_In_Progress': ['UNLOADING_OVERDUE'],
        'Cleaning_In_Progress': ['CLEANING_OVERDUE'],
        'QA_In_Progress': ['QA_OVERDUE'],
        'Awaiting_Reinspection': ['STALE_REINSPECTION'],
      };
      const slaAlerts = slaResolveMap[fromStatus] || [];
      slaAlerts.push('BIN_IDLE');
      for (const alertType of slaAlerts) {
        alertService.resolveActiveAlert(alertType, binId, userId)
          .catch(err => logger.error('Failed to resolve SLA alert', { alertType, binId, error: err.message }));
      }
    }

    return { transitionResult, lockResult, callbackResult, historyResult, auditResult: null };
  } catch (err) {
  if (err instanceof AppError) {
    throw err;
  }

  logger.error('Workflow step failed', { binId, operationType, error: err.message });

  try {
    await alertService.createAlert({
      alertType: 'WORKFLOW_EXCEPTION',
      severity: 'Critical',
      message: `Workflow exception in ${operationType}: ${err.message}`,
      binId,
      userId,
      workflowStatus: operationType,
    });
  } catch (alertErr) {
    logger.error('Failed to create workflow exception alert', { error: alertErr.message });
  }
  throw err;
} finally {
    // -----------------------------------------------------------------------
    // Step 6: ALWAYS release the lock
    // -----------------------------------------------------------------------
    if (lockId !== null) {
      logger.debug('Workflow: releasing lock', { binId, userId, operationType });
      try {
        await spExecute('sp_release_lock', [binId, userId]);
      } catch (releaseErr) {
        logger.error('Workflow: lock release failed', {
          binId, lockId, error: releaseErr.message,
        });
        // Do not throw — the operation may have succeeded, and the lock
        // will expire naturally via the auto-release scheduler
      }
    }
  }
}

module.exports = { executeWorkflowStep };