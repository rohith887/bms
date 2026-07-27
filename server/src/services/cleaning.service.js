const spExecute = require('../utils/spExecute');
const { executeWorkflowStep } = require('./workflow.service');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');
const alertService = require('./alert.service');

/**
 * PBLMS — Cleaning Service
 *
 * Cleaning-specific orchestration layer.
 * Workflow concerns (transition validation, locking, history, audit)
 * are delegated to the workflow engine via executeWorkflowStep.
 *
 * Business logic (sp_start_cleaning / sp_complete_cleaning) runs
 * inside the workflow callback so it is protected by the lock.
 */

const cleaningService = {
  async startCleaning({ binId, userId, userRole, rowVersion, currentStatus, ipAddress = null, userAgent = null }) {
    if (!binId || !userId) throw new AppError(400, 'VALIDATION_ERROR', 'Missing required parameters');

    logger.debug('Cleaning service: starting cleaning via workflow engine', { binId, userId });

    const result = await executeWorkflowStep({
      binId,
      userId,
      userRole: userRole || 'Cleaner',
      fromStatus: currentStatus || 'Awaiting_Cleaning',
      toStatus: 'Cleaning_In_Progress',
      rowVersion,
      operationType: 'START_CLEANING',
      lockDurationMinutes: 60,
      callback: async () => {
        const spResult = await spExecute('sp_start_cleaning', [binId, userId, userRole || 'Cleaner', rowVersion]);
        if (!spResult.success) throw new AppError(409, spResult.errorCode, spResult.errorMessage);

        const ctx = spResult.data?.[0]?.[0] || {};

        // Return the SP context alongside the standard workflow callback fields
        return {
          operationRecordId: ctx.cleaning_id ?? null,
          operationRecordType: 'cleaning_record',
          // Context fields needed by controller response
          loadingId: ctx.loading_id,
          materialId: ctx.material_id,
          materialName: ctx.Material_Name,
          batchNumber: ctx.batch_number,
          quantityLoaded: ctx.quantity_loaded,
          loadingComments: ctx.loading_comments,
          unloadingCondition: ctx.unloading_condition,
          unloadingComments: ctx.unloading_comments,
          isReinspection: ctx.is_reinspection === 1,
        };
      },
      audit: {
        actionType: 'START_CLEANING',
        targetEntity: 'cleaning_record',
        ipAddress,
        userAgent,
      },
    });

    const cb = result.callbackResult || {};

    alertService.resolveActiveAlert('QA_FAILURE', binId, userId)
      .catch(err => logger.error('Failed to resolve QA_FAILURE alert', { error: err.message, binId }));
    alertService.resolveActiveAlert('AWAITING_CLEANING', binId, userId)
      .catch(err => logger.error('Failed to resolve AWAITING_CLEANING alert', { error: err.message, binId }));

    return {
      loadingId: cb.loadingId,
      materialId: cb.materialId,
      materialName: cb.materialName,
      batchNumber: cb.batchNumber,
      quantityLoaded: cb.quantityLoaded,
      loadingComments: cb.loadingComments,
      unloadingCondition: cb.unloadingCondition,
      unloadingComments: cb.unloadingComments,
      isReinspection: !!cb.isReinspection,
    };
  },

  async completeCleaning({ binId, userId, userRole, method, agent, waterTemp, rinseCycles, comments, rowVersion, ipAddress = null, userAgent = null, currentStatus = null }) {
    if (!binId || !userId) throw new AppError(400, 'VALIDATION_ERROR', 'Missing required parameters');
    if (!method) method = 'Rinse';
    if (!agent) agent = 'Standard';
    if (!waterTemp && waterTemp !== 0) waterTemp = 40;
    if (!rinseCycles) rinseCycles = 1;
    const finalMethod = method;
    const finalAgent = agent;

    const toStatus = currentStatus === 'Reinspection_Cleaning' ? 'Awaiting_Reinspection' : 'Awaiting_QA';

    logger.debug('Cleaning service: completing cleaning via workflow engine', { binId, userId, method: finalMethod, toStatus });

    const result = await executeWorkflowStep({
      binId,
      userId,
      userRole: userRole || 'Cleaner',
      fromStatus: 'Cleaning_In_Progress',
      toStatus,
      rowVersion,
      operationType: 'COMPLETE_CLEANING',
      lockDurationMinutes: 60,
      callback: async () => {
        const spResult = await spExecute('sp_complete_cleaning', [
          binId, userId, userRole || 'Cleaner', finalMethod, finalAgent, waterTemp, rinseCycles, comments || null, rowVersion,
        ]);
        if (!spResult.success) throw new AppError(409, spResult.errorCode, spResult.errorMessage);

        const record = spResult.data?.[0]?.[0] || {};
        return {
          operationRecordId: record.cleaning_id ?? null,
          operationRecordType: 'Cleaning_Record',
          nextStatus: record.next_status ?? toStatus,
        };
      },
      audit: {
        actionType: 'COMPLETE_CLEANING',
        targetEntity: 'cleaning_record',
        // Old_Value: cleaning parameters as they were applied.
        oldValue: JSON.stringify({
          status:        'Cleaning_In_Progress',
          cleaningMethod: finalMethod,
          cleaningAgent:  finalAgent,
        }),
        // New_Value: complete cleaning outcome with all process parameters.
        newValue: JSON.stringify({
          status:         toStatus,
          cleaningMethod: finalMethod,
          cleaningAgent:  finalAgent,
          waterTempCelsius: waterTemp,
          rinseCycles,
          comments:       comments || null,
          operator:       userId,
          operatorRole:   userRole || 'Cleaner',
          isReinspection: currentStatus === 'Reinspection_Cleaning',
        }),
        ipAddress,
        userAgent,
      },
    });

    const cb = result.callbackResult || {};
    alertService.createAlert({
      alertType: 'CLEANING_COMPLETED',
      severity: 'Info',
      message: `Cleaning completed for bin`,
      binId,
      userId,
      workflowStatus: 'CLEANING',
    }).catch(err => logger.error('Failed to create cleaning completed alert', { error: err.message, binId }));

    if (toStatus === 'Awaiting_Reinspection') {
      alertService.createAlert({
        alertType: 'AWAITING_REINSPECTION',
        severity: 'Warning',
        message: `Bin is awaiting QA reinspection after cleaning`,
        binId,
        userId,
        workflowStatus: 'CLEANING',
      }).catch(err => logger.error('Failed to create awaiting reinspection alert', { error: err.message, binId }));
    }
    return {
      cleaningId: cb.operationRecordId,
      nextStatus: cb.nextStatus || toStatus,
    };
  },
};

module.exports = cleaningService;