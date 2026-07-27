const spExecute = require('../utils/spExecute');
const AppError = require('../utils/AppError');
const pool = require('../config/database');
const qrCodeService = require('./qrCode.service');
const logger = require('../utils/logger');
const alertService = require('./alert.service');
const authService = require('./auth.service');
const { writeAudit } = require('../utils/auditWriter');

const VALID_SORT = ['Bin_Code', 'Bin_Number', 'Current_Status', 'Created_At', 'Is_Active'];

const binService = {
  async listBins(filters = {}) {
    const sortBy = filters.sortBy && VALID_SORT.includes(filters.sortBy) ? filters.sortBy : null;
    const sortOrd = filters.sortOrder && filters.sortOrder.toLowerCase() === 'desc' ? 'DESC' : 'ASC';
    const all = !filters.page && !filters.pageSize;
    const page = all ? null : Math.max(1, parseInt(filters.page, 10) || 1);
    const pageSize = all ? null : ([10, 25, 50, 100].includes(Number(filters.pageSize)) ? Number(filters.pageSize) : 25);
    const isActive = filters.isActive !== undefined ? (filters.isActive ? 1 : 0) : null;

    const sp = await spExecute('sp_list_bins', [
      filters.status || null, filters.binTypeId || null, filters.binCategoryId || null,
      isActive, filters.bayId || null, filters.search || null,
      page, pageSize, sortBy, sortOrd, all ? 1 : 0,
    ]);

    if (!sp.success) throw new AppError(400, sp.errorCode, sp.errorMessage);

    const rows = sp.data?.[0] || [];

    if (all) return rows;

    const totalItems = sp.data?.[1]?.[0]?.total || 0;
    return {
      items: rows,
      pagination: { page, pageSize, totalItems, totalPages: Math.ceil(totalItems / pageSize) },
    };
  },

  async getBin(binId) {
    const sp = await spExecute('sp_get_bin', [binId]);
    if (!sp.success) throw new AppError(500, 'DB_ERROR', sp.errorMessage);
    const rows = sp.data?.[0] || [];
    if (rows.length === 0) throw new AppError(404, 'BIN_NOT_FOUND', 'Bin not found');
    return rows[0];
  },

  async getBinDetail(binId) {
    const bin = await this.getBin(binId);

    const [timeline] = await pool.query(
      `SELECT Event_Timestamp, Action_Type, u.Full_Name AS Actor_Name
       FROM audit_trail at
       LEFT JOIN user_master u ON at.Actor_User_ID = u.User_ID
       WHERE at.Target_Entity = 'Bin' AND at.Target_ID = ?
       ORDER BY at.Event_Timestamp DESC
       LIMIT 20`,
      [String(binId)]
    ).catch(() => [[]]);

    const [alerts] = await pool.query(
      `SELECT Alert_ID, Alert_Type, Alert_Message, Severity, Created_At
       FROM alert_log
       WHERE Bin_ID = ? AND Resolved_At IS NULL
       ORDER BY Created_At DESC
       LIMIT 10`,
      [binId]
    ).catch(() => [[]]);

    const [bayRow] = bin.Current_Bay_ID
      ? await pool.query('SELECT Bay_Code, Bay_Name FROM bay_master WHERE Bay_ID = ?', [bin.Current_Bay_ID]).catch(() => [[]])
      : [[]];
    const [tankRow] = bin.Current_Tank_ID
      ? await pool.query('SELECT Tank_Code, Tank_Name FROM tank_master WHERE Tank_ID = ?', [bin.Current_Tank_ID]).catch(() => [[]])
      : [[]];

    const [creatorRow] = bin.Created_By
      ? await pool.query('SELECT Full_Name FROM user_master WHERE User_ID = ?', [bin.Created_By]).catch(() => [[]])
      : [[]];

    return {
      ...bin,
      bay: bayRow[0] || null,
      tank: tankRow[0] || null,
      createdByName: creatorRow[0]?.Full_Name || null,
      timeline: timeline || [],
      alerts: alerts || [],
    };
  },

  async registerBin(data, adminId, ipAddress, userAgent) {
    try {
      const binCode = await qrCodeService.generateNextBinCode();
      const sequenceNumber = binCode.replace(/^BIN/i, '');
      const binNumber = `BIN-${sequenceNumber}`;

      const spParams = [adminId, binNumber, binCode, data.binTypeId, data.binCategoryId, data.capacity, data.capacityUnit];
      const sp = await spExecute('sp_register_bin', spParams);

      if (!sp.success) throw new AppError(409, sp.errorCode, sp.errorMessage);

      const bin = sp.data[0][0];
      const binId = bin.bin_id;

      const qrImage = await qrCodeService.generateQrCode(binCode);

      await pool.query(
        'UPDATE bin_master SET QR_Image = ? WHERE Bin_ID = ?',
        [qrImage, binId]
      );

      const result = {
        Bin_ID: binId,
        Bin_Number: binNumber,
        Bin_Code: binCode,
        QR_Value: binCode,
        QR_Image: qrImage,
        Current_Status: 'Awaiting_Loading',
      };

      // --- Audit_Log: REGISTER_BIN ---
      // Complete business snapshot of the newly registered bin.
      // All values are in scope at this point — no extra queries needed.
      await writeAudit(
        adminId,
        'REGISTER_BIN',
        'bin_master',
        binId,
        null,
        {
          binId,
          binNumber,
          binCode,
          binTypeId:     data.binTypeId     || null,
          binCategoryId: data.binCategoryId || null,
          capacity:      data.capacity      || null,
          capacityUnit:  data.capacityUnit  || null,
          currentStatus: 'Awaiting_Loading',
          isActive:      true,
          qrGenerated:   !!qrImage,
          createdBy:     adminId,
        },
        ipAddress,
        userAgent,
      );

      return result;
    } catch (err) {
      logger.error('registerBin failed', { error: err.message, binTypeId: data.binTypeId });
      throw err;
    }
  },

  async updateBin(binId, data, adminId, ipAddress, userAgent) {
    const conn = await pool.getConnection();
    try {
      const [rows] = await conn.query(
        'SELECT Current_Status, Bin_Type_ID, Bin_Category_ID, Capacity, Capacity_Unit FROM bin_master WHERE Bin_ID = ?',
        [binId],
      );
      if (rows.length === 0) throw new AppError(404, 'BIN_NOT_FOUND', 'Bin not found');
      if (rows[0].Current_Status !== 'Awaiting_Loading') throw new AppError(409, 'BIN_NOT_MODIFIABLE_IN_CURRENT_STATUS', 'Bin can only be modified in Awaiting_Loading status');

      const existing = {
        binTypeId:     rows[0].Bin_Type_ID,
        binCategoryId: rows[0].Bin_Category_ID,
        capacity:      rows[0].Capacity,
        capacityUnit:  rows[0].Capacity_Unit,
      };

      const incoming = {
        binTypeId:     data.binTypeId,
        binCategoryId: data.binCategoryId,
        capacity:      data.capacity,
        capacityUnit:  data.capacityUnit,
      };

      await conn.query(
        'UPDATE bin_master SET Bin_Type_ID = ?, Bin_Category_ID = ?, Capacity = ?, Capacity_Unit = ? WHERE Bin_ID = ?',
        [incoming.binTypeId, incoming.binCategoryId, incoming.capacity, incoming.capacityUnit, binId],
      );

      // --- Audit_Log: UPDATE_BIN ---
      // Field-level diff: only changed fields appear.
      // Old_Value and New_Value each contain only the fields whose values differ,
      // keyed identically so an inspector can compare them side-by-side.
      const changedOld = {};
      const changedNew = {};
      for (const key of Object.keys(existing)) {
        // Use loose equality — DB may return numeric types vs JS number
        // eslint-disable-next-line eqeqeq
        if (existing[key] != incoming[key]) {
          changedOld[key] = existing[key];
          changedNew[key] = incoming[key];
        }
      }

      // Only write audit if something actually changed
      if (Object.keys(changedOld).length > 0) {
        await writeAudit(adminId, 'UPDATE_BIN', 'bin_master', binId,
          changedOld,
          { ...changedNew, reasonForChange: data.reasonForChange || null },
          ipAddress, userAgent);
      }
    } finally {
      conn.release();
    }
  },

  async deactivateBin(binId, adminId, ipAddress, userAgent, reasonForChange, signaturePassword) {
    if (!signaturePassword) throw new AppError(400, 'VALIDATION_ERROR', 'Electronic signature password is required');
    const electronicSignature = await authService.verifyElectronicSignature(adminId, signaturePassword, 'Reject');

    const conn = await pool.getConnection();
    try {
      const [rows] = await conn.query(
        'SELECT Current_Status, Bin_Number, Bin_Code FROM bin_master WHERE Bin_ID = ?',
        [binId],
      );
      if (rows.length === 0) throw new AppError(404, 'BIN_NOT_FOUND', 'Bin not found');
      if (rows[0].Current_Status !== 'Awaiting_Loading') throw new AppError(409, 'BIN_NOT_MODIFIABLE_IN_CURRENT_STATUS', 'Bin can only be deactivated in Awaiting_Loading status');

      await conn.query('UPDATE bin_master SET Is_Active = 0 WHERE Bin_ID = ?', [binId]);

      // --- Audit_Log: DEACTIVATE_BIN ---
      await writeAudit(
        adminId,
        'DEACTIVATE_BIN',
        'bin_master',
        binId,
        {
          isActive:      true,
          currentStatus: rows[0].Current_Status,
          binNumber:     rows[0].Bin_Number,
          binCode:       rows[0].Bin_Code || null,
        },
        {
          isActive:      false,
          currentStatus: rows[0].Current_Status,
          binNumber:     rows[0].Bin_Number,
          binCode:       rows[0].Bin_Code || null,
          reasonForChange: reasonForChange || null,
          electronicSignature,
        },
        ipAddress,
        userAgent,
      );
    } finally {
      conn.release();
    }
  },

  async scanBin(qrCode, userId) {
    const sp = await spExecute('sp_scan_bin', [qrCode]);
    if (!sp.success) throw new AppError(500, 'DB_ERROR', sp.errorMessage);

    const rows = sp.data?.[0] || [];
    if (rows.length === 0) {
      alertService.createAlert({
        alertType: 'INVALID_QR',
        severity: 'Warning',
        message: `Invalid QR code scanned: ${qrCode}`,
        binId: null,
        userId,
        workflowStatus: 'SCANNING',
      }).catch(err => logger.error('Failed to create invalid QR alert', { error: err.message }));
      throw new AppError(404, 'BIN_NOT_FOUND', 'No bin found with this QR code');
    }

    const bin = rows[0];
    if (!bin.Is_Active) throw new AppError(400, 'BIN_INACTIVE', 'This bin is no longer active');
    if (bin.Current_Status === 'Retired') throw new AppError(400, 'BIN_RETIRED', 'This bin has been retired');

    const lockRows = sp.data?.[1] || [];
    if (lockRows.length > 0) {
      const lock = lockRows[0];
      if (lock.Locked_By_User_ID !== userId) {
        throw new AppError(409, 'BIN_OPERATION_IN_PROGRESS',
          `Bin is currently locked by ${lock.locked_by_name} for ${lock.Operation_Type}`);
      }
      bin._activeLock = lock;
    }

    return bin;
  },

  async rejectBin(binId, userId, userRole, rejectReason, remarks) {
    const sp = await spExecute('sp_reject_bin', [
      binId, userId, userRole, rejectReason, remarks || null,
    ]);
    if (!sp.success) throw new AppError(409, sp.errorCode, sp.errorMessage);
    return { success: true };
  },

  async getLastQaResult(binId) {
    const sp = await spExecute('sp_get_last_qa_result', [binId]);
    const rows = sp.data?.[0] || [];
    return rows.length > 0 ? rows[0] : null;
  },

  async getCurrentLoading(binId) {
    const sp = await spExecute('sp_get_current_loading', [binId]);
    const rows = sp.data?.[0] || [];
    return rows.length > 0 ? rows[0] : null;
  },

  async getBinByCode(binCode) {
    const sp = await spExecute('sp_get_bin_by_code', [binCode]);
    if (!sp.success) throw new AppError(500, 'DB_ERROR', sp.errorMessage);
    const rows = sp.data?.[0] || [];
    if (rows.length === 0) throw new AppError(404, 'BIN_NOT_FOUND', 'Bin not found with this code');
    return rows[0];
  },

  async regenerateQr(binId) {
    const [rows] = await pool.query('SELECT Bin_ID, Bin_Code FROM bin_master WHERE Bin_ID = ?', [binId]);
    if (rows.length === 0) throw new AppError(404, 'BIN_NOT_FOUND', 'Bin not found');
    const bin = rows[0];
    if (!bin.Bin_Code) throw new AppError(400, 'BIN_NO_CODE', 'Bin does not have a Bin Code');

    const qrImage = await qrCodeService.generateQrCode(bin.Bin_Code);
    await pool.query('UPDATE bin_master SET QR_Image = ? WHERE Bin_ID = ?', [qrImage, binId]);
    return { Bin_ID: bin.Bin_ID, Bin_Code: bin.Bin_Code, QR_Value: bin.Bin_Code, QR_Image: qrImage };
  },
};

module.exports = binService;  