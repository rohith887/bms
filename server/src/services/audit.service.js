const spExecute = require('../utils/spExecute');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');

const auditService = {
  async getAuditHistory({ entityType, binId, userId, actionType, fromDate, toDate, page = 1, pageSize = 25 }) {
    if (!entityType || !['bin_history', 'audit_log'].includes(entityType)) {
      throw new AppError(400, 'VALIDATION_ERROR', 'entityType must be bin_history or audit_log');
    }
    if (pageSize && ![25, 50, 100].includes(pageSize)) pageSize = 25;
    if (!page || page < 1) page = 1;

    logger.debug('Audit service: fetching history', { entityType, page, pageSize });

    const spResult = await spExecute('sp_get_audit_history', [
      entityType, binId || null, userId || null, actionType || null,
      fromDate || null, toDate || null, page, pageSize,
    ]);

    if (!spResult.success) throw new AppError(400, spResult.errorCode, spResult.errorMessage);

    const dataRows = spResult.data?.[0] || [];
    const totalCount = dataRows.length > 0 ? (dataRows[0].total_count || dataRows.length) : 0;

    return { rows: dataRows, totalCount, page, pageSize };
  },

  async getAuditLog({ actorId, actionType, targetEntity, targetId, fromDate, toDate, page = 1, pageSize = 25 }) {
    if (pageSize && ![25, 50, 100].includes(pageSize)) pageSize = 25;
    if (!page || page < 1) page = 1;

    const sp = await spExecute('sp_get_audit_log', [
      actorId || null, actionType || null, targetEntity || null,
      targetId ? parseInt(targetId, 10) : null,
      fromDate || null, toDate || null, page, pageSize,
    ]);

    const rows = sp.data?.[0] || [];
    const totalCount = sp.data?.[1]?.[0]?.cnt || 0;

    return { rows, totalCount, page, pageSize };
  },

  /**
   * Get the operational lifecycle timeline for a bin.
   * Built from operational records (Loading, Unloading, Cleaning, QA) —
   * NOT from Audit_Log or Bin_History.
   */
  async getBinLifecycleTimeline(binNumber) {
    if (!binNumber) throw new AppError(400, 'VALIDATION_ERROR', 'Bin number is required');

    const sp = await spExecute('sp_get_bin_lifecycle', [binNumber]);
    if (!sp.success) throw new AppError(500, 'DB_ERROR', sp.errorMessage);

    const binRows = sp.data?.[0] || [];
    if (binRows.length === 0) throw new AppError(404, 'BIN_NOT_FOUND', `Bin "${binNumber}" not found`);

    const bin = binRows[0];
    const loadingRows = sp.data?.[1] || [];
    const unloadingRows = sp.data?.[2] || [];
    const cleaningRows = sp.data?.[3] || [];
    const qaRows = sp.data?.[4] || [];

    const loadingIds = loadingRows.map(r => r.Loading_ID);

    // 3. Build loadingId → { bay, tank } lookup for downstream operations
    const loadingLocationMap = {};
    for (const l of loadingRows) {
      loadingLocationMap[l.Loading_ID] = {
        bay: l.Bay_Name || null,
        tank: l.Tank_Name || null,
        material: l.Material_Name || null,
        batch: l.Batch_Number || null,
      };
    }

    // Build cleaningId → loadingId lookup for QA events
    // (qa_record has Cleaning_ID, not Loading_ID; chain through cleaning_record)
    const cleaningToLoadingId = {};
    for (const c of cleaningRows) {
      cleaningToLoadingId[c.Cleaning_ID] = c.Loading_ID;
    }

    // 4. Build a unified chronological timeline
    const timeline = [];

    // Bin created event
    if (bin.Created_At) {
      timeline.push({
        phase: 'Registered',
        type: 'created',
        timestamp: bin.Created_At,
        title: 'Bin Registered',
        description: `Bin ${bin.Bin_Number} created in the system`,
        icon: 'inventory',
        details: {
          type: bin.Bin_Type_Name,
          category: bin.Bin_Category_Name,
          capacity: bin.Capacity ? `${bin.Capacity} ${bin.Capacity_Unit || ''}` : null,
        },
      });
    }

    // Loading events
    for (const l of loadingRows) {
      const cycleLabel = `(Cycle ${l.Loading_ID})`;

      timeline.push({
        phase: 'Loading',
        type: 'loading_start',
        timestamp: l.Loading_Start_At,
        title: 'Loading Started',
        description: `Material loading began ${cycleLabel}`,
        icon: 'download',
        operator: l.Loader_Name,
        operatorRole: 'Loader',
        details: {
          material: l.Material_Name,
          batch: l.Batch_Number,
          quantity: l.Quantity_Loaded ? `${l.Quantity_Loaded} ${l.Unit_Of_Measure || ''}` : null,
          bay: l.Bay_Name,
          tank: l.Tank_Name,
          recordId: l.Loading_ID,
        },
      });

      if (l.Loading_Completed_At) {
        const duration = computeDuration(l.Loading_Start_At, l.Loading_Completed_At);
        timeline.push({
          phase: 'Loading',
          type: 'loading_complete',
          timestamp: l.Loading_Completed_At,
          title: 'Loading Completed',
          description: `Loading finished in ${duration}`,
          icon: 'check_circle',
          operator: l.Loader_Name,
          operatorRole: 'Loader',
          startTime: l.Loading_Start_At,
          endTime: l.Loading_Completed_At,
          duration,
          details: {
            material: l.Material_Name,
            batch: l.Batch_Number,
            quantity: l.Quantity_Loaded ? `${l.Quantity_Loaded} ${l.Unit_Of_Measure || ''}` : null,
            bay: l.Bay_Name,
            tank: l.Tank_Name,
            remarks: l.Loading_Remarks,
            recordId: l.Loading_ID,
          },
        });
      }
    }


    for (const u of unloadingRows) {
      const loc = loadingLocationMap[u.Loading_ID] || {};
      timeline.push({
        phase: 'Unloading',
        type: 'unloading_start',
        timestamp: u.Unloading_Start_At,
        title: 'Unloading Started',
        description: 'Material unloading began',
        icon: 'upload',
        operator: u.Unloader_Name,
        operatorRole: 'Unloader',
          details: {
            material: loc.material,
            batch: loc.batch,
            bay: loc.bay,
            tank: loc.tank,
            condition: u.Unloading_Condition,
            recordId: u.Unloading_ID,
          },
        });

        if (u.Unloading_Completed_At) {
          const duration = computeDuration(u.Unloading_Start_At, u.Unloading_Completed_At);
          timeline.push({
            phase: 'Unloading',
            type: 'unloading_complete',
            timestamp: u.Unloading_Completed_At,
            title: 'Unloading Completed',
            description: `Unloading finished in ${duration}`,
            icon: 'check_circle',
            operator: u.Unloader_Name,
            operatorRole: 'Unloader',
            startTime: u.Unloading_Start_At,
            endTime: u.Unloading_Completed_At,
            duration,
            details: {
              material: loc.material,
              batch: loc.batch,
              bay: loc.bay,
              tank: loc.tank,
              condition: u.Unloading_Condition,
              quantity: u.Quantity_Unloaded,
              remarks: u.Unloading_Remarks,
              recordId: u.Unloading_ID,
            },
          });
        }
    }


    for (const c of cleaningRows) {
      const loc = loadingLocationMap[c.Loading_ID] || {};
      timeline.push({
        phase: 'Cleaning',
        type: 'cleaning_start',
        timestamp: c.Cleaning_Start_At,
        title: 'Cleaning Started',
        description: 'Bin cleaning began',
        icon: 'cleaning_services',
        operator: c.Cleaner_Name,
        operatorRole: 'Cleaner',
          details: {
            material: loc.material,
            batch: loc.batch,
            bay: loc.bay,
            tank: loc.tank,
            method: c.Cleaning_Method,
            agent: c.Cleaning_Agent,
            recordId: c.Cleaning_ID,
          },
        });

        if (c.Cleaning_Completed_At) {
          const duration = computeDuration(c.Cleaning_Start_At, c.Cleaning_Completed_At);
          timeline.push({
            phase: 'Cleaning',
            type: 'cleaning_complete',
            timestamp: c.Cleaning_Completed_At,
            title: 'Cleaning Completed',
            description: `Cleaning finished in ${duration}`,
            icon: 'check_circle',
            operator: c.Cleaner_Name,
            operatorRole: 'Cleaner',
            startTime: c.Cleaning_Start_At,
            endTime: c.Cleaning_Completed_At,
            duration,
            details: {
              material: loc.material,
              batch: loc.batch,
              bay: loc.bay,
              tank: loc.tank,
              method: c.Cleaning_Method,
              agent: c.Cleaning_Agent,
              waterTemp: c.Water_Temp_Celsius ? `${c.Water_Temp_Celsius}°C` : null,
              rinseCycles: c.Rinse_Cycles,
              remarks: c.Cleaning_Remarks,
              recordId: c.Cleaning_ID,
            },
          });
        }
    }

    // QA events (resolve bay/tank via cleaning_record → Loading_Record chain)
    for (const q of qaRows) {
      const loadingId = cleaningToLoadingId[q.Cleaning_ID];
      const loc = loadingLocationMap[loadingId] || {};
      timeline.push({
        phase: 'QA',
        type: 'qa_start',
        timestamp: q.QA_Start_At,
        title: 'QA Inspection Started',
        description: 'Quality inspection began',
        icon: 'science',
        operator: q.QA_Inspector_Name,
        operatorRole: 'QA Inspector',
          details: {
            material: loc.material,
            batch: loc.batch,
            bay: loc.bay,
            tank: loc.tank,
            recordId: q.QA_ID,
          },
        });

        if (q.QA_Completed_At) {
        const duration = computeDuration(q.QA_Start_At, q.QA_Completed_At);
        const passed = q.Overall_Result === 'PASS';
        timeline.push({
          phase: 'QA',
          type: passed ? 'qa_pass' : 'qa_fail',
          timestamp: q.QA_Completed_At,
          title: passed ? 'QA Passed' : 'QA Failed',
          description: passed ? `Inspection passed in ${duration}` : `Inspection failed — ${q.Failure_Reason || 'No reason provided'}`,
          icon: passed ? 'verified' : 'cancel',
          operator: q.QA_Inspector_Name,
          operatorRole: 'QA Inspector',
          startTime: q.QA_Start_At,
          endTime: q.QA_Completed_At,
          duration,
          severity: passed ? 'success' : 'error',
            details: {
              material: loc.material,
              batch: loc.batch,
              bay: loc.bay,
              tank: loc.tank,
              result: q.Overall_Result,
            failureReason: q.Failure_Reason,
            remarks: q.QA_Remarks,
            checks: {
              visual: q.Visual_Check,
              residue: q.Residue_Check,
              damage: q.Damage_Check,
              odor: q.Odor_Check,
              label: q.Label_Check,
              seal: q.Seal_Check,
            },
            recordId: q.QA_ID,
          },
        });
      }
    }

    // Add cycle summary for each completed QA
    // Cycle count is derived from number of loading records
    if (qaRows.length > 0) {
      const lastQa = qaRows[qaRows.length - 1];
      if (lastQa?.QA_Completed_At) {
        const cycleCount = loadingRows.length || qaRows.length;
        timeline.push({
          phase: 'Complete',
          type: 'cycle_complete',
          timestamp: lastQa.QA_Completed_At,
          title: `Cycle ${cycleCount} Complete`,
          description: 'Bin operational cycle finished — ready for next use',
          icon: 'replay',
          details: {
            cycleNumber: cycleCount,
          },
        });
      }
    }

    // Sort timeline chronologically (ascending)
    timeline.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

    return {
      bin: {
        ...bin,
        Bin_Type_Name: bin.Bin_Type_Name,
        Bin_Category_Name: bin.Bin_Category_Name,
      },
      timeline,
      stats: {
        totalOperations: timeline.length,
        loadingCount: loadingRows.length,
        unloadingCount: unloadingRows.length,
        cleaningCount: cleaningRows.length,
        qaCount: qaRows.length,
        cycleCount: loadingRows.length,
        lastUpdated: bin.Last_Updated,
      },
    };
  },

  async getBinHistoryByNumber(binNumber) {
    if (!binNumber) throw new AppError(400, 'VALIDATION_ERROR', 'Bin number is required');

    const sp = await spExecute('sp_get_bin_history_by_number', [binNumber]);
    if (!sp.success) throw new AppError(400, sp.errorCode, sp.errorMessage);

    const binRows = sp.data?.[0] || [];
    if (binRows.length === 0) throw new AppError(404, 'BIN_NOT_FOUND', `Bin "${binNumber}" not found`);

    return { bin: binRows[0], history: sp.data?.[1] || [] };
  },

  async getDistinctActionTypes() {
    const sp = await spExecute('sp_get_distinct_action_types', []);
    const rows = sp.data?.[0] || [];
    return rows.map(r => r.Action_Type);
  },

  async getDistinctActors() {
    const sp = await spExecute('sp_get_distinct_actors', []);
    return sp.data?.[0] || [];
  },
};

function computeDuration(start, end) {
  if (!start || !end) return null;
  const diff = new Date(end) - new Date(start);
  const hrs = Math.floor(diff / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m`;
}

module.exports = auditService;