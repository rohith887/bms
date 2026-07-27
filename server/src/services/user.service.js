const bcrypt = require('bcrypt');
const spExecute = require('../utils/spExecute');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');
const pool = require('../config/database');
const authService = require('./auth.service');
const { writeAudit } = require('../utils/auditWriter');

const VALID_ROLES = ['Administrator','Manager', 'Loader', 'Unloader', 'Cleaner', 'QA_Inspector'];
const SALT_ROUNDS = 12;
const PAGE_SIZE_DEFAULT = 25;
const SP_ERROR_MAP = {
  ER_DUP_ENTRY: 'DUPLICATE_ENTRY',
  ER_DUP_UNIQUE: 'DUPLICATE_ENTRY',
};

function computeStatus(row) {
  if (row.Is_Active === 0 || row.Is_Active === false) return 'Inactive';
  if (row.Lockout_Until && new Date(row.Lockout_Until) > new Date()) return 'Locked';
  if (row.Must_Change_Password === 1 || row.Must_Change_Password === true) return 'Password Change Required';
  return 'Active';
}

function mapRow(row) {
  return {
    User_ID: row.User_ID,
    Employee_ID: row.Employee_ID || null,
    Full_Name: row.Full_Name,
    Username: row.Username,
    Role: row.Role,
    Department: row.Department || null,
    Designation: row.Designation || null,
    Email: row.Email || null,
    Phone: row.Phone || null,
    Is_Active: row.Is_Active,
    Failed_Login_Count: row.Failed_Login_Count,
    Lockout_Until: row.Lockout_Until || null,
    Status: computeStatus(row),
    Last_Login_At: row.Last_Login_At || null,
    Created_At: row.Created_At,
    Created_By: row.Created_By,
    Created_By_Name: row.Created_By_Name || null,
    Updated_At: row.Updated_At || null,
    Must_Change_Password: row.Must_Change_Password || null,
    Password_Changed_At: row.Password_Changed_At || null,
  };
}

const USER_ERROR_MESSAGES = {
  DUPLICATE_USERNAME: 'This username is already taken. Please choose a different username.',
  DUPLICATE_EMAIL: 'This email is already registered.',
  DUPLICATE_EMPLOYEE_ID: 'This Employee ID is already in use.',
  DUPLICATE_ENTRY: 'A record with this Employee ID, Email, or Username already exists.',
  USER_NOT_FOUND: 'User not found.',
  INVALID_ROLE: 'The specified role is invalid.',
  INTERNAL_ERROR: 'An unexpected error occurred. Please try again.',
};

function mapSpError(sp) {
  const errorCode = SP_ERROR_MAP[sp.errorCode] || sp.errorCode;
  const message = USER_ERROR_MESSAGES[errorCode] || sp.errorMessage || 'Operation failed';
  return { errorCode, message };
}

function toParam(val) {
  return val !== undefined ? val : null;
}

const userService = {
  async listUsers({ search, role, status, sortBy, sortOrder, page, pageSize }) {
    page = Math.max(1, parseInt(page, 10) || 1);
    pageSize = Math.min(100, Math.max(1, parseInt(pageSize, 10) || PAGE_SIZE_DEFAULT));

    const sp = await spExecute('sp_list_users', [
      search || null,
      (role && VALID_ROLES.includes(role)) ? role : null,
      status || null,
      sortBy || null,
      sortOrder || null,
      page,
      pageSize,
    ]);

    const rows = sp.data?.[0] || [];
    const totalCount = sp.data?.[1]?.[0]?.cnt || 0;

    return {
      rows: rows.map(mapRow),
      totalCount,
      page,
      pageSize,
      totalPages: Math.ceil(totalCount / pageSize),
    };
  },

  async getUserById(userId) {
    const sp = await spExecute('sp_get_user_by_id', [userId]);
    const rows = sp.data?.[0] || [];
    if (rows.length === 0) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
    return mapRow(rows[0]);
  },

  async createUser(data, adminUserId, ipAddress, userAgent) {
    const { employeeId, username, password, fullName, role, email, phone, department, designation } = data;

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    const sp = await spExecute('sp_manage_user', [
      adminUserId, 'CREATE', null, username, passwordHash, fullName, role, null,
    ]);

    if (!sp.success) {
      const mapped = mapSpError(sp);
      const statusCode = mapped.errorCode === 'DUPLICATE_USERNAME' || mapped.errorCode === 'DUPLICATE_ENTRY' ? 409 : 400;
      throw new AppError(statusCode, mapped.errorCode, mapped.message);
    }

    const newUserId = sp.data?.[0]?.[0]?.user_id;
    if (!newUserId) throw new AppError(500, 'INTERNAL_ERROR', 'Failed to retrieve new user ID');

    await pool.query(
      'UPDATE user_master SET Password_Changed_At = NOW() WHERE User_ID = ?', [newUserId]
    );

    const profileSp = await spExecute('sp_update_user_profile', [
      newUserId, adminUserId,
      toParam(employeeId), toParam(email), toParam(phone), toParam(department), toParam(designation),
    ]);
    if (!profileSp.success) {
      const statusCode = profileSp.errorCode && (profileSp.errorCode.startsWith('DUPLICATE') || profileSp.errorCode === 'ER_DUP_ENTRY') ? 409 : 400;
      throw new AppError(statusCode, profileSp.errorCode, USER_ERROR_MESSAGES[profileSp.errorCode] || profileSp.errorMessage);
    }

    await writeAudit(adminUserId, 'CREATE', 'user_master', newUserId, null,
      { username, fullName, role, employeeId, email, department, designation }, ipAddress, userAgent);

    return this.getUserById(newUserId);
  },

  async updateUser(userId, data, adminUserId, ipAddress, userAgent, signaturePassword) {
    const existing = await this.getUserById(userId);

    const isRoleChanging = data.role && data.role !== existing.Role;
    let electronicSignature = null;
    if (isRoleChanging) {
      if (!signaturePassword) throw new AppError(400, 'VALIDATION_ERROR', 'Electronic signature password is required to change role');
      electronicSignature = await authService.verifyElectronicSignature(adminUserId, signaturePassword, 'Authorize');
    }

    const sp = await spExecute('sp_manage_user', [
      adminUserId, 'UPDATE', userId,
      null, null,
      data.fullName || null,
      data.role || null,
      data.isActive !== undefined ? (data.isActive ? 1 : 0) : null,
    ]);

    if (!sp.success) {
      const mapped = mapSpError(sp);
      const statusCode = mapped.errorCode === 'NOT_FOUND' ? 404 : 400;
      throw new AppError(statusCode, mapped.errorCode, mapped.message);
    }

    const profileSp = await spExecute('sp_update_user_profile', [
      userId, adminUserId,
      toParam(data.employeeId), toParam(data.email), toParam(data.phone), toParam(data.department), toParam(data.designation),
    ]);
    if (!profileSp.success) {
      const statusCode = profileSp.errorCode && (profileSp.errorCode.startsWith('DUPLICATE') || profileSp.errorCode === 'ER_DUP_ENTRY') ? 409 : 400;
      throw new AppError(statusCode, profileSp.errorCode, USER_ERROR_MESSAGES[profileSp.errorCode] || profileSp.errorMessage);
    }

    const newValue = {
      fullName:        data.fullName    || existing.Full_Name,
      role:            data.role        || existing.Role,
      email:           data.email       ?? existing.Email,
      department:      data.department  ?? existing.Department,
      reasonForChange: data.reasonForChange || null,
    };

    if (electronicSignature) {
      newValue.electronicSignature = electronicSignature;
    }

    await writeAudit(adminUserId, 'UPDATE', 'user_master', userId,
      { fullName: existing.Full_Name, role: existing.Role, email: existing.Email, department: existing.Department },
      newValue,
      ipAddress, userAgent);

    return this.getUserById(userId);
  },

  async deactivateUser(userId, adminUserId, ipAddress, userAgent, reasonForChange) {
    const existing = await this.getUserById(userId);

    if (existing.Is_Active === 0 || existing.Is_Active === false) {
      return;
    }

    const sp = await spExecute('sp_manage_user', [
      adminUserId, 'UPDATE', userId, null, null, null, null, 0,
    ]);

    if (!sp.success) {
      const mapped = mapSpError(sp);
      const statusCode = mapped.errorCode === 'NOT_FOUND' ? 404 : 400;
      throw new AppError(statusCode, mapped.errorCode, mapped.message);
    }

    await writeAudit(adminUserId, 'DEACTIVATE', 'user_master', userId,
      { isActive: existing.Is_Active },
      { isActive: 0, reasonForChange: reasonForChange || null },
      ipAddress, userAgent);
  },

  async activateUser(userId, adminUserId, ipAddress, userAgent) {
    const existing = await this.getUserById(userId);

    if (existing.Is_Active === 1 || existing.Is_Active === true) {
      return;
    }

    const sp = await spExecute('sp_manage_user', [
      adminUserId, 'UPDATE', userId, null, null, null, null, 1,
    ]);

    if (!sp.success) {
      const mapped = mapSpError(sp);
      const statusCode = mapped.errorCode === 'NOT_FOUND' ? 404 : 400;
      throw new AppError(statusCode, mapped.errorCode, mapped.message);
    }

    await writeAudit(adminUserId, 'ACTIVATE', 'user_master', userId,
      { isActive: existing.Is_Active }, { isActive: 1 }, ipAddress, userAgent);
  },

  async unlockUser(userId, adminUserId, ipAddress, userAgent) {
    const existing = await this.getUserById(userId);

    if (existing.Status !== 'Locked') {
      return;
    }

    await pool.query(
      'UPDATE user_master SET Failed_Login_Count = 0, Lockout_Until = NULL WHERE User_ID = ?', [userId]
    );

    await writeAudit(adminUserId, 'UNLOCK', 'user_master', userId,
      { locked: true, failedCount: existing.Failed_Login_Count },
      { locked: false, failedCount: 0 },
      ipAddress, userAgent);
  },

  async resetPassword(userId, adminUserId, ipAddress, userAgent, signaturePassword) {
    if (!signaturePassword) throw new AppError(400, 'VALIDATION_ERROR', 'Electronic signature password is required to reset password');
    const electronicSignature = await authService.verifyElectronicSignature(adminUserId, signaturePassword, 'Authorize');

    const existing = await this.getUserById(userId);

    const tempPassword = 'Pblms@' + Math.random().toString(36).slice(2, 8) + '!';
    const passwordHash = await bcrypt.hash(tempPassword, SALT_ROUNDS);

    await spExecute('sp_reset_password', [userId, passwordHash, adminUserId]);

    await pool.query(
      'UPDATE user_master SET Password_Changed_At = NOW() WHERE User_ID = ?', [userId]
    );

    await writeAudit(adminUserId, 'PASSWORD_RESET', 'user_master', userId,
      null, { forcePasswordChange: true, electronicSignature }, ipAddress, userAgent);

    return { tempPassword, userId };
  },

  async deleteUser(userId, adminUserId, ipAddress, userAgent) {
    const existing = await this.getUserById(userId);

    const sp = await spExecute('sp_delete_user', [userId]);
    if (!sp.success) {
      const statusCode = sp.errorCode === 'USER_HAS_REFERENCES' || sp.errorCode === 'USER_HAS_AUDIT_TRAIL' ? 409 : 400;
      throw new AppError(statusCode, sp.errorCode, sp.errorMessage);
    }

    await writeAudit(adminUserId, 'DELETE', 'user_master', userId,
      { username: existing.Username, fullName: existing.Full_Name }, null, ipAddress, userAgent);
  },

  async getRoleOptions() {
    return VALID_ROLES.map(r => ({ value: r, label: r === 'QA_Inspector' ? 'QA Inspector' : r }));
  },
};

module.exports = userService;
