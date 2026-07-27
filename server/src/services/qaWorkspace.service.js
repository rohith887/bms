const spExecute = require('../utils/spExecute');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');

const qaWorkspaceService = {
  async getWorkspace(binId) {
    if (!binId) throw new AppError(400, 'VALIDATION_ERROR', 'Bin ID is required');

    logger.debug('QA Workspace service: fetching workspace data', { binId });

    const sp = await spExecute('sp_get_qa_workspace', [binId]);

    const rows = sp.data?.[0] || [];
    if (rows.length === 0) throw new AppError(404, 'BIN_NOT_FOUND', `Bin with ID ${binId} not found`);

    const row = rows[0];
    const qaRows = sp.data?.[1] || [];

    const allowedStatuses = ['Awaiting_QA', 'Awaiting_Reinspection', 'QA_In_Progress'];
    const canStartQA = allowedStatuses.includes(row.Current_Status);
    const isReinspection = row.Current_Status === 'Awaiting_Reinspection';
    const isInProgress = row.Current_Status === 'QA_In_Progress';

    return {
      bin: {
        binId: row.Bin_ID,
        binNumber: row.Bin_Number,
        currentStatus: row.Current_Status,
        consecutiveFailCount: row.Consecutive_Fail_Count,
        requiresQaAttention: row.Requires_QA_Attention === 1,
        overdueUnloading: row.Overdue_Unloading === 1,
        rowVersion: row.Row_Version,
      },
      location: {
        bayId: row.Bay_ID,
        bayCode: row.Bay_Code,
        bayName: row.Bay_Name,
        tankId: row.Tank_ID,
        tankCode: row.Tank_Code,
        tankName: row.Tank_Name,
      },
      material: {
        materialId: row.Material_ID,
        materialName: row.Material_Name,
        materialCode: row.Material_Code,
        category: row.Material_Category,
        hazardLevel: row.Hazard_Level,
        batchNumber: row.Batch_Number,
        quantityLoaded: row.Quantity_Loaded,
        unitOfMeasure: row.Unit_Of_Measure,
      },
      cleaning: {
        cleaningId: row.Cleaning_ID,
        method: row.Cleaning_Method,
        agent: row.Cleaning_Agent,
        waterTemp: row.Water_Temp_Celsius,
        rinseCycles: row.Rinse_Cycles,
        startedAt: row.Cleaning_Start_At,
        completedAt: row.Cleaning_Completed_At,
        cleanerName: row.Cleaner_Name,
        cleanerUserId: row.Cleaner_User_ID,
      },
      workflow: {
        canStartQA,
        isReinspection,
        isInProgress,
      },
      previousInspections: qaRows,
    };
  },
};

module.exports = qaWorkspaceService;
