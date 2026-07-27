const spExecute = require('../utils/spExecute');
const AppError = require('../utils/AppError');
const pool = require('../config/database');
const logger = require('../utils/logger');
const { writeAudit } = require('../utils/auditWriter');

/**
 * Parse pagination params with safe defaults.
 */
function parsePagination(opts = {}) {
  const page = Math.max(1, parseInt(opts.page, 10) || 1);
  const pageSize = [10, 25, 50, 100].includes(Number(opts.pageSize)) ? Number(opts.pageSize) : 25;
  const offset = (page - 1) * pageSize;
  return { page, pageSize, offset };
}

function safeSortOrder(val) {
  return val && val.toLowerCase() === 'desc' ? 'DESC' : 'ASC';
}

const masterService = {
  // Bays
  async listBays(activeOnly = true, opts = {}) {
    const { page, pageSize, offset } = parsePagination(opts);
    const search = opts.search ? `%${opts.search}%` : null;
    const sortBy = opts.sortBy && ['Bay_Code', 'Bay_Name', 'Location_Description', 'Created_At'].includes(opts.sortBy) ? opts.sortBy : 'Bay_Code';
    const sortOrd = safeSortOrder(opts.sortOrder);

    const where = [];
    const params = [];
    if (activeOnly) { where.push('Is_Active = 1'); }
    if (search) { where.push('(Bay_Code LIKE ? OR Bay_Name LIKE ? OR Location_Description LIKE ?)'); params.push(search, search, search); }
    const whereClause = where.length ? 'WHERE ' + where.join(' AND ') : '';

    // If no pagination requested (legacy call), return all
    if (!opts.page && !opts.pageSize && !opts.search && !opts.sortBy) {
      const sql = activeOnly ? 'SELECT * FROM bay_master WHERE Is_Active = 1 ORDER BY Bay_Code' : 'SELECT * FROM bay_master ORDER BY Bay_Code';
      const [rows] = await pool.query(sql);
      return rows;
    }

    const countSql = `SELECT COUNT(*) AS total FROM bay_master ${whereClause}`;
    const dataSql = `SELECT * FROM bay_master ${whereClause} ORDER BY ${sortBy} ${sortOrd} LIMIT ? OFFSET ?`;

    const [[countRow]] = await pool.query(countSql, params);
    const [rows] = await pool.query(dataSql, [...params, pageSize, offset]);
    const totalItems = countRow.total;

    return {
      items: rows,
      pagination: { page, pageSize, totalItems, totalPages: Math.ceil(totalItems / pageSize) },
    };
  },
  async createBay(data, adminId) {
    const sp = await spExecute('sp_manage_bay', ['CREATE', adminId, null, data.bayCode, data.bayName, data.locationDescription || null]);
    if (!sp.success) throw new AppError(409, sp.errorCode, sp.errorMessage);
    return sp.data[0][0];
  },
  async updateBay(bayId, data, adminId, ipAddress, userAgent) {
    // Fetch before-state for the audit record
    const [rows] = await pool.query('SELECT Bay_Code, Bay_Name, Location_Description FROM bay_master WHERE Bay_ID = ?', [bayId]);
    const before = rows[0] || {};

    const sp = await spExecute('sp_manage_bay', ['UPDATE', adminId, bayId, null, data.bayName, data.locationDescription || null]);
    if (!sp.success) throw new AppError(404, sp.errorCode, sp.errorMessage);

    await writeAudit(
      adminId, 'UPDATE_BAY', 'bay_master', bayId,
      { bayName: before.Bay_Name, locationDescription: before.Location_Description || null },
      {
        bayName:             data.bayName,
        locationDescription: data.locationDescription || null,
        reasonForChange:     data.reasonForChange || null,
      },
      ipAddress, userAgent,
    );
  },
  async deactivateBay(bayId, adminId, ipAddress, userAgent, reasonForChange) {
    const [rows] = await pool.query('SELECT Bay_Code, Bay_Name FROM bay_master WHERE Bay_ID = ?', [bayId]);
    const before = rows[0] || {};

    const sp = await spExecute('sp_manage_bay', ['DEACTIVATE', adminId, bayId, null, null, null]);
    if (!sp.success) throw new AppError(409, sp.errorCode, sp.errorMessage);

    await writeAudit(
      adminId, 'DEACTIVATE_BAY', 'bay_master', bayId,
      { isActive: true, bayCode: before.Bay_Code, bayName: before.Bay_Name },
      { isActive: false, bayCode: before.Bay_Code, bayName: before.Bay_Name, reasonForChange: reasonForChange || null },
      ipAddress, userAgent,
    );
  },

  // Tanks
  async listTanks(bayId = null, opts = {}) {
    const { page, pageSize, offset } = parsePagination(opts);
    const search = opts.search ? `%${opts.search}%` : null;
    const sortBy = opts.sortBy && ['Tank_Code', 'Tank_Name', 'Tank_Capacity', 'Created_At'].includes(opts.sortBy) ? opts.sortBy : 'Tank_Code';
    const sortOrd = safeSortOrder(opts.sortOrder);

    const where = ['Is_Active = 1'];
    const params = [];
    if (bayId) { where.push('Bay_ID = ?'); params.push(bayId); }
    if (search) { where.push('(Tank_Code LIKE ? OR Tank_Name LIKE ?)'); params.push(search, search); }
    const whereClause = 'WHERE ' + where.join(' AND ');

    // Legacy call — no pagination
    if (!opts.page && !opts.pageSize && !opts.search && !opts.sortBy) {
      let sql = 'SELECT * FROM tank_master WHERE Is_Active = 1';
      const legacyParams = [];
      if (bayId) { sql += ' AND Bay_ID = ?'; legacyParams.push(bayId); }
      sql += ' ORDER BY Tank_Code';
      const [rows] = await pool.query(sql, legacyParams);
      return rows;
    }

    const countSql = `SELECT COUNT(*) AS total FROM tank_master ${whereClause}`;
    const dataSql = `SELECT * FROM tank_master ${whereClause} ORDER BY ${sortBy} ${sortOrd} LIMIT ? OFFSET ?`;

    const [[countRow]] = await pool.query(countSql, params);
    const [rows] = await pool.query(dataSql, [...params, pageSize, offset]);
    const totalItems = countRow.total;

    return {
      items: rows,
      pagination: { page, pageSize, totalItems, totalPages: Math.ceil(totalItems / pageSize) },
    };
  },
  async createTank(data, adminId) {
    const sp = await spExecute('sp_manage_tank', ['CREATE', adminId, null, data.bayId, data.tankCode, data.tankName, data.tankCapacity || null]);
    if (!sp.success) throw new AppError(409, sp.errorCode, sp.errorMessage);
    return sp.data[0][0];
  },
  async updateTank(tankId, data, adminId, ipAddress, userAgent) {
    const [rows] = await pool.query('SELECT Tank_Code, Tank_Name, Tank_Capacity, Bay_ID FROM tank_master WHERE Tank_ID = ?', [tankId]);
    const before = rows[0] || {};

    const sp = await spExecute('sp_manage_tank', ['UPDATE', adminId, tankId, data.bayId, null, data.tankName, data.tankCapacity || null]);
    if (!sp.success) throw new AppError(404, sp.errorCode, sp.errorMessage);

    await writeAudit(
      adminId, 'UPDATE_TANK', 'tank_master', tankId,
      { tankName: before.Tank_Name, tankCapacity: before.Tank_Capacity || null, bayId: before.Bay_ID },
      {
        tankName:        data.tankName,
        tankCapacity:    data.tankCapacity || null,
        bayId:           data.bayId,
        reasonForChange: data.reasonForChange || null,
      },
      ipAddress, userAgent,
    );
  },
  async deactivateTank(tankId, adminId, ipAddress, userAgent, reasonForChange) {
    const [rows] = await pool.query('SELECT Tank_Code, Tank_Name FROM tank_master WHERE Tank_ID = ?', [tankId]);
    const before = rows[0] || {};

    const sp = await spExecute('sp_manage_tank', ['DEACTIVATE', adminId, tankId, null, null, null, null]);
    if (!sp.success) throw new AppError(409, sp.errorCode, sp.errorMessage);

    await writeAudit(
      adminId, 'DEACTIVATE_TANK', 'tank_master', tankId,
      { isActive: true, tankCode: before.Tank_Code, tankName: before.Tank_Name },
      { isActive: false, tankCode: before.Tank_Code, tankName: before.Tank_Name, reasonForChange: reasonForChange || null },
      ipAddress, userAgent,
    );
  },

  // Materials
  async listMaterials(activeOnly = true, opts = {}) {
    const { page, pageSize, offset } = parsePagination(opts);
    const search = opts.search ? `%${opts.search}%` : null;
    const sortBy = opts.sortBy && ['Material_Code', 'Material_Name', 'Material_Category', 'Hazard_Level', 'Created_At'].includes(opts.sortBy) ? opts.sortBy : 'Material_Code';
    const sortOrd = safeSortOrder(opts.sortOrder);

    const where = [];
    const params = [];
    if (activeOnly) { where.push('Is_Active = 1'); }
    if (search) { where.push('(Material_Code LIKE ? OR Material_Name LIKE ? OR Material_Category LIKE ?)'); params.push(search, search, search); }
    const whereClause = where.length ? 'WHERE ' + where.join(' AND ') : '';

    // Legacy call
    if (!opts.page && !opts.pageSize && !opts.search && !opts.sortBy) {
      const sql = activeOnly ? 'SELECT * FROM material_master WHERE Is_Active = 1 ORDER BY Material_Code' : 'SELECT * FROM material_master ORDER BY Material_Code';
      const [rows] = await pool.query(sql);
      return rows;
    }

    const countSql = `SELECT COUNT(*) AS total FROM material_master ${whereClause}`;
    const dataSql = `SELECT * FROM material_master ${whereClause} ORDER BY ${sortBy} ${sortOrd} LIMIT ? OFFSET ?`;

    const [[countRow]] = await pool.query(countSql, params);
    const [rows] = await pool.query(dataSql, [...params, pageSize, offset]);
    const totalItems = countRow.total;

    return {
      items: rows,
      pagination: { page, pageSize, totalItems, totalPages: Math.ceil(totalItems / pageSize) },
    };
  },
  async createMaterial(data, adminId) {
    const sp = await spExecute('sp_manage_material', ['CREATE', adminId, null, data.materialCode, data.materialName, data.materialCategory || null, data.hazardLevel, data.tempMin || null, data.tempMax || null, data.handlingInstructions || null]);
    if (!sp.success) throw new AppError(409, sp.errorCode, sp.errorMessage);
    return sp.data[0][0];
  },
  async updateMaterial(id, data, adminId, ipAddress, userAgent) {
    const [rows] = await pool.query('SELECT Material_Code, Material_Name, Material_Category, Hazard_Level, Temp_Min, Temp_Max, Handling_Instructions FROM material_master WHERE Material_ID = ?', [id]);
    const before = rows[0] || {};

    const sp = await spExecute('sp_manage_material', ['UPDATE', adminId, id, null, data.materialName, data.materialCategory || null, data.hazardLevel, data.tempMin || null, data.tempMax || null, data.handlingInstructions || null]);
    if (!sp.success) throw new AppError(404, sp.errorCode, sp.errorMessage);

    await writeAudit(
      adminId, 'UPDATE_MATERIAL', 'material_master', id,
      {
        materialName:         before.Material_Name,
        materialCategory:     before.Material_Category || null,
        hazardLevel:          before.Hazard_Level,
        tempMin:              before.Temp_Min || null,
        tempMax:              before.Temp_Max || null,
        handlingInstructions: before.Handling_Instructions || null,
      },
      {
        materialName:         data.materialName,
        materialCategory:     data.materialCategory || null,
        hazardLevel:          data.hazardLevel,
        tempMin:              data.tempMin || null,
        tempMax:              data.tempMax || null,
        handlingInstructions: data.handlingInstructions || null,
        reasonForChange:      data.reasonForChange || null,
      },
      ipAddress, userAgent,
    );
  },
  async deactivateMaterial(id, adminId, ipAddress, userAgent, reasonForChange) {
    const [rows] = await pool.query('SELECT Material_Code, Material_Name FROM material_master WHERE Material_ID = ?', [id]);
    const before = rows[0] || {};

    const sp = await spExecute('sp_manage_material', ['DEACTIVATE', adminId, id, null, null, null, null, null, null, null]);
    if (!sp.success) throw new AppError(409, sp.errorCode, sp.errorMessage);

    await writeAudit(
      adminId, 'DEACTIVATE_MATERIAL', 'material_master', id,
      { isActive: true, materialCode: before.Material_Code, materialName: before.Material_Name },
      { isActive: false, materialCode: before.Material_Code, materialName: before.Material_Name, reasonForChange: reasonForChange || null },
      ipAddress, userAgent,
    );
  },

  // Deviation Categories
  async listDeviationCategories() {
    const [rows] = await pool.query('SELECT * FROM deviation_category_master WHERE Is_Active = 1 ORDER BY Category_Code');
    return rows;
  },

  // CAPA Types
  async listCapaTypes() {
    const [rows] = await pool.query('SELECT * FROM capa_type_master WHERE Is_Active = 1 ORDER BY Type_Code');
    return rows;
  },
  async createCapaType(data, adminId) {
    const sp = await spExecute('sp_manage_capa_type', ['CREATE', adminId, null, data.typeName, data.typeCode, data.description || null]);
    if (!sp.success) throw new AppError(409, sp.errorCode, sp.errorMessage);
    return sp.data[0][0];
  },
  async updateCapaType(typeId, data, adminId, ipAddress, userAgent) {
    const [rows] = await pool.query('SELECT Type_Name, Type_Code, Description FROM capa_type_master WHERE Type_ID = ?', [typeId]);
    const before = rows[0] || {};

    const sp = await spExecute('sp_manage_capa_type', ['UPDATE', adminId, typeId, data.typeName, null, data.description || null]);
    if (!sp.success) throw new AppError(404, sp.errorCode, sp.errorMessage);

    await writeAudit(
      adminId, 'UPDATE_CAPA_TYPE', 'capa_type_master', typeId,
      { typeName: before.Type_Name, description: before.Description || null },
      { typeName: data.typeName, description: data.description || null, reasonForChange: data.reasonForChange || null },
      ipAddress, userAgent,
    );
  },
  async deactivateCapaType(typeId, adminId, ipAddress, userAgent) {
    const [rows] = await pool.query('SELECT Type_Name, Type_Code FROM capa_type_master WHERE Type_ID = ?', [typeId]);
    const before = rows[0] || {};

    const sp = await spExecute('sp_manage_capa_type', ['DEACTIVATE', adminId, typeId, null, null, null]);
    if (!sp.success) throw new AppError(409, sp.errorCode, sp.errorMessage);

    await writeAudit(
      adminId, 'DEACTIVATE_CAPA_TYPE', 'capa_type_master', typeId,
      { isActive: true, typeName: before.Type_Name, typeCode: before.Type_Code },
      { isActive: false, typeName: before.Type_Name, typeCode: before.Type_Code },
      ipAddress, userAgent,
    );
  },
  async createDeviationCategory(data, adminId) {
    const sp = await spExecute('sp_manage_deviation_category', ['CREATE', adminId, null, data.categoryName, data.categoryCode, data.description || null]);
    if (!sp.success) throw new AppError(409, sp.errorCode, sp.errorMessage);
    return sp.data[0][0];
  },
  async updateDeviationCategory(categoryId, data, adminId, ipAddress, userAgent) {
    const [rows] = await pool.query('SELECT Category_Name, Category_Code, Description FROM deviation_category_master WHERE Category_ID = ?', [categoryId]);
    const before = rows[0] || {};

    const sp = await spExecute('sp_manage_deviation_category', ['UPDATE', adminId, categoryId, data.categoryName, null, data.description || null]);
    if (!sp.success) throw new AppError(404, sp.errorCode, sp.errorMessage);

    await writeAudit(
      adminId, 'UPDATE_DEVIATION_CATEGORY', 'deviation_category_master', categoryId,
      { categoryName: before.Category_Name, description: before.Description || null },
      { categoryName: data.categoryName, description: data.description || null, reasonForChange: data.reasonForChange || null },
      ipAddress, userAgent,
    );
  },
  async deactivateDeviationCategory(categoryId, adminId, ipAddress, userAgent) {
    const [rows] = await pool.query('SELECT Category_Name, Category_Code FROM deviation_category_master WHERE Category_ID = ?', [categoryId]);
    const before = rows[0] || {};

    const sp = await spExecute('sp_manage_deviation_category', ['DEACTIVATE', adminId, categoryId, null, null, null]);
    if (!sp.success) throw new AppError(409, sp.errorCode, sp.errorMessage);

    await writeAudit(
      adminId, 'DEACTIVATE_DEVIATION_CATEGORY', 'deviation_category_master', categoryId,
      { isActive: true, categoryName: before.Category_Name, categoryCode: before.Category_Code },
      { isActive: false, categoryName: before.Category_Name, categoryCode: before.Category_Code },
      ipAddress, userAgent,
    );
  },

  // Risk Types
  async listRiskTypes() {
    const [rows] = await pool.query('SELECT * FROM risk_type_master WHERE Is_Active = 1 ORDER BY Display_Order');
    return rows;
  },
  async listRiskTypesAdmin() {
    const [rows] = await pool.query('SELECT * FROM risk_type_master ORDER BY Display_Order');
    return rows;
  },
  async createRiskType(data, adminId) {
    const sp = await spExecute('sp_manage_risk_type', ['CREATE', adminId, null, data.typeName, data.typeCode, data.description || null, data.displayOrder || null]);
    if (!sp.success) throw new AppError(409, sp.errorCode, sp.errorMessage);
    return sp.data[0][0];
  },
  async updateRiskType(typeId, data, adminId, ipAddress, userAgent) {
    const [rows] = await pool.query('SELECT Risk_Type_Name, Risk_Type_Code, Description FROM risk_type_master WHERE Risk_Type_ID = ?', [typeId]);
    const before = rows[0] || {};
    const sp = await spExecute('sp_manage_risk_type', ['UPDATE', adminId, typeId, data.typeName, null, data.description || null, data.displayOrder || null]);
    if (!sp.success) throw new AppError(404, sp.errorCode, sp.errorMessage);
    await writeAudit(
      adminId, 'UPDATE_RISK_TYPE', 'risk_type_master', typeId,
      { typeName: before.Risk_Type_Name, description: before.Description || null },
      { typeName: data.typeName, description: data.description || null, reasonForChange: data.reasonForChange || null },
      ipAddress, userAgent,
    );
  },
  async deactivateRiskType(typeId, adminId, ipAddress, userAgent) {
    const [rows] = await pool.query('SELECT Risk_Type_Name, Risk_Type_Code FROM risk_type_master WHERE Risk_Type_ID = ?', [typeId]);
    const before = rows[0] || {};
    const sp = await spExecute('sp_manage_risk_type', ['DEACTIVATE', adminId, typeId, null, null, null, null]);
    if (!sp.success) throw new AppError(409, sp.errorCode, sp.errorMessage);
    await writeAudit(
      adminId, 'DEACTIVATE_RISK_TYPE', 'risk_type_master', typeId,
      { isActive: true, typeName: before.Risk_Type_Name, typeCode: before.Risk_Type_Code },
      { isActive: false, typeName: before.Risk_Type_Name, typeCode: before.Risk_Type_Code },
      ipAddress, userAgent,
    );
  },

  // Risk Threshold Config
  async listRiskThresholds() {
    const [rows] = await pool.query('SELECT * FROM risk_threshold_config ORDER BY Min_RPN');
    return rows;
  },
  async createRiskThreshold(data, adminId) {
    const sp = await spExecute('sp_manage_risk_threshold', ['CREATE', adminId, null, data.riskLevel, data.minRpn, data.maxRpn, data.color || null, data.requiresMitigation ? 1 : 0, data.requiresApproval ? 1 : 0, data.defaultReviewDays || null, data.description || null]);
    if (!sp.success) throw new AppError(409, sp.errorCode, sp.errorMessage);
    return sp.data[0][0];
  },
  async updateRiskThreshold(configId, data, adminId, ipAddress, userAgent) {
    const [rows] = await pool.query('SELECT Risk_Level, Min_RPN, Max_RPN FROM risk_threshold_config WHERE Config_ID = ?', [configId]);
    const before = rows[0] || {};
    const sp = await spExecute('sp_manage_risk_threshold', ['UPDATE', adminId, configId, data.riskLevel || null, data.minRpn || null, data.maxRpn || null, data.color || null, data.requiresMitigation !== undefined ? (data.requiresMitigation ? 1 : 0) : null, data.requiresApproval !== undefined ? (data.requiresApproval ? 1 : 0) : null, data.defaultReviewDays || null, data.description || null]);
    if (!sp.success) throw new AppError(404, sp.errorCode, sp.errorMessage);
    await writeAudit(
      adminId, 'UPDATE_RISK_THRESHOLD', 'risk_threshold_config', configId,
      { riskLevel: before.Risk_Level, minRpn: before.Min_RPN, maxRpn: before.Max_RPN },
      { riskLevel: data.riskLevel, minRpn: data.minRpn, maxRpn: data.maxRpn, reasonForChange: data.reasonForChange || null },
      ipAddress, userAgent,
    );
  },
  async deactivateRiskThreshold(configId, adminId, ipAddress, userAgent) {
    const [rows] = await pool.query('SELECT Risk_Level, Min_RPN, Max_RPN FROM risk_threshold_config WHERE Config_ID = ?', [configId]);
    const before = rows[0] || {};
    const sp = await spExecute('sp_manage_risk_threshold', ['DEACTIVATE', adminId, configId, null, null, null, null, null, null, null, null]);
    if (!sp.success) throw new AppError(409, sp.errorCode, sp.errorMessage);
    await writeAudit(
      adminId, 'DEACTIVATE_RISK_THRESHOLD', 'risk_threshold_config', configId,
      { isActive: true, riskLevel: before.Risk_Level },
      { isActive: false, riskLevel: before.Risk_Level },
      ipAddress, userAgent,
    );
  },

  // Lookups
  async listBinTypes() {
    const [rows] = await pool.query('SELECT * FROM bin_type_master WHERE Is_Active = 1 ORDER BY Type_Code');
    return rows;
  },
  async listBinCategories() {
    const [rows] = await pool.query('SELECT * FROM bin_category_master WHERE Is_Active = 1 ORDER BY Category_Code');
    return rows;
  },
};

module.exports = masterService;