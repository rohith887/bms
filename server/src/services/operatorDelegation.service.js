const pool = require('../config/database');
const { writeAudit } = require('../utils/auditWriter');
const logger = require('../utils/logger');
const alertService = require('./alert.service');

const VALID_DELEGATED_ROLES = ['Loader', 'Unloader', 'Cleaner', 'QA_Inspector'];
const VALID_SOURCES = ['MANUAL', 'SHIFT', 'EMERGENCY', 'SYSTEM'];
const VALID_STATUSES = ['ACTIVE', 'EXPIRED', 'CANCELLED', 'COMPLETED'];

const operatorDelegationService = {
  /**
   * Create a new delegation. Manager delegates an operator to perform a different role.
   */
  async createDelegation({ managerId, operatorId, actualRole, delegatedRole, source, reason, startsAt, expiresAt, ipAddress, userAgent }) {
    if (!VALID_DELEGATED_ROLES.includes(delegatedRole)) {
      throw Object.assign(new Error(`Invalid delegated role: ${delegatedRole}`), { statusCode: 400, code: 'INVALID_DELEGATED_ROLE' });
    }
    if (source && !VALID_SOURCES.includes(source)) {
      throw Object.assign(new Error(`Invalid delegation source: ${source}`), { statusCode: 400, code: 'INVALID_DELEGATION_SOURCE' });
    }
    if (managerId === operatorId) {
      throw Object.assign(new Error('Manager cannot delegate to themselves'), { statusCode: 400, code: 'SELF_DELEGATION_FORBIDDEN' });
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      // Check for existing active delegation for this operator
      const [existing] = await conn.execute(
        `SELECT Id FROM operator_delegation WHERE Operator_User_Id = ? AND Status = 'ACTIVE'`,
        [operatorId]
      );
      if (existing.length > 0) {
        throw Object.assign(new Error('Operator already has an active delegation'), { statusCode: 409, code: 'DELEGATION_ACTIVE' });
      }

      const [result] = await conn.execute(
        `INSERT INTO operator_delegation
         (Manager_User_Id, Operator_User_Id, Actual_Role, Delegated_Role, Status, Delegation_Source, Reason, Starts_At, Expires_At)
         VALUES (?, ?, ?, ?, 'ACTIVE', ?, ?, ?, ?)`,
        [managerId, operatorId, actualRole, delegatedRole, source || 'MANUAL', reason || null, startsAt || new Date(), expiresAt]
      );

      const delegationId = result.insertId;

      // Snapshot into delegation_history
      await conn.execute(
        `INSERT INTO delegation_history
         (Delegation_Id, Manager_User_Id, Operator_User_Id, Actual_Role, Delegated_Role, Status, Delegation_Source, Reason, Starts_At, Expires_At)
         VALUES (?, ?, ?, ?, ?, 'ACTIVE', ?, ?, ?, ?)`,
        [delegationId, managerId, operatorId, actualRole, delegatedRole, source || 'MANUAL', reason || null, startsAt || new Date(), expiresAt]
      );

      await conn.commit();

      // Audit trail
      await writeAudit(managerId, 'DELEGATION_CREATE', 'operator_delegation', delegationId,
        null, { operatorId, actualRole, delegatedRole, source, reason, expiresAt }, ipAddress, userAgent);

      // Notifications (use pool after commit)
      const [managerRows] = await pool.query(`SELECT Full_Name FROM user_master WHERE User_ID = ?`, [managerId]);
      const managerName = managerRows[0]?.Full_Name || 'Manager';
      const [operatorRows] = await pool.query(`SELECT Full_Name FROM user_master WHERE User_ID = ?`, [operatorId]);
      const operatorName = operatorRows[0]?.Full_Name || 'Operator';

      alertService.createAlert({
        alertType: 'DELEGATION_CREATED',
        severity: 'Info',
        message: `${managerName} delegated ${operatorName} as ${delegatedRole} until ${new Date(expiresAt).toLocaleString()}`,
        userId: operatorId,
        workflowStatus: 'DELEGATION',
      }).catch(err => logger.error('Failed to create delegation alert', { error: err.message }));

      logger.info('Delegation created', { delegationId, managerId, operatorId, delegatedRole });

      return this.getDelegationById(delegationId);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  /**
   * Update an existing active delegation.
   */
  async updateDelegation({ delegationId, managerId, delegatedRole, reason, expiresAt, ipAddress, userAgent }) {
    if (delegatedRole && !VALID_DELEGATED_ROLES.includes(delegatedRole)) {
      throw Object.assign(new Error(`Invalid delegated role: ${delegatedRole}`), { statusCode: 400, code: 'INVALID_DELEGATED_ROLE' });
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [existing] = await conn.execute(
        `SELECT * FROM operator_delegation WHERE Id = ? AND Status = 'ACTIVE'`,
        [delegationId]
      );
      if (existing.length === 0) {
        throw Object.assign(new Error('Active delegation not found'), { statusCode: 404, code: 'DELEGATION_NOT_FOUND' });
      }

      const delegation = existing[0];
      const newRole = delegatedRole || delegation.Delegated_Role;
      const newReason = reason !== undefined ? reason : delegation.Reason;
      const newExpires = expiresAt || delegation.Expires_At;

      await conn.execute(
        `UPDATE operator_delegation SET Delegated_Role = ?, Reason = ?, Expires_At = ?, Updated_At = NOW() WHERE Id = ?`,
        [newRole, newReason, newExpires, delegationId]
      );

      // Update history snapshot
      await conn.execute(
        `INSERT INTO delegation_history
         (Delegation_Id, Manager_User_Id, Operator_User_Id, Actual_Role, Delegated_Role, Status, Delegation_Source, Reason, Starts_At, Expires_At)
         VALUES (?, ?, ?, ?, ?, 'ACTIVE', ?, ?, ?, ?)`,
        [delegationId, delegation.Manager_User_Id, delegation.Operator_User_Id, delegation.Actual_Role, newRole, delegation.Delegation_Source, newReason, delegation.Starts_At, newExpires]
      );

      await conn.commit();

      await writeAudit(managerId, 'DELEGATION_UPDATE', 'operator_delegation', delegationId,
        { delegatedRole: delegation.Delegated_Role, expiresAt: delegation.Expires_At },
        { delegatedRole: newRole, expiresAt: newExpires }, ipAddress, userAgent);

      logger.info('Delegation updated', { delegationId, managerId });

      return this.getDelegationById(delegationId);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  /**
   * Cancel an active delegation.
   */
  async cancelDelegation({ delegationId, managerId, ipAddress, userAgent }) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [existing] = await conn.execute(
        `SELECT * FROM operator_delegation WHERE Id = ? AND Status = 'ACTIVE'`,
        [delegationId]
      );
      if (existing.length === 0) {
        throw Object.assign(new Error('Active delegation not found'), { statusCode: 404, code: 'DELEGATION_NOT_FOUND' });
      }

      const delegation = existing[0];

      await conn.execute(
        `UPDATE operator_delegation SET Status = 'CANCELLED', Updated_At = NOW() WHERE Id = ?`,
        [delegationId]
      );

      // History snapshot
      await conn.execute(
        `INSERT INTO delegation_history
         (Delegation_Id, Manager_User_Id, Operator_User_Id, Actual_Role, Delegated_Role, Status, Delegation_Source, Reason, Starts_At, Expires_At, Completed_At)
         VALUES (?, ?, ?, ?, ?, 'CANCELLED', ?, ?, ?, ?, NOW())`,
        [delegationId, delegation.Manager_User_Id, delegation.Operator_User_Id, delegation.Actual_Role, delegation.Delegated_Role, delegation.Delegation_Source, delegation.Reason, delegation.Starts_At, delegation.Expires_At]
      );

      await conn.commit();

      await writeAudit(managerId, 'DELEGATION_CANCEL', 'operator_delegation', delegationId,
        { status: 'ACTIVE' }, { status: 'CANCELLED' }, ipAddress, userAgent);

      logger.info('Delegation cancelled', { delegationId, managerId });

      return this.getDelegationById(delegationId);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  /**
   * Get a single delegation by ID with user details.
   */
  async getDelegationById(delegationId) {
    const [rows] = await pool.query(
      `SELECT d.*, mu.Full_Name AS Manager_Name, ou.Full_Name AS Operator_Name
       FROM operator_delegation d
       INNER JOIN user_master mu ON d.Manager_User_Id = mu.User_ID
       INNER JOIN user_master ou ON d.Operator_User_Id = ou.User_ID
       WHERE d.Id = ?`,
      [delegationId]
    );
    return rows[0] || null;
  },

  /**
   * List delegations with optional filters.
   */
  async listDelegations({ status, operatorId, managerId }) {
    let sql = `
      SELECT d.*, mu.Full_Name AS Manager_Name, ou.Full_Name AS Operator_Name
      FROM operator_delegation d
      INNER JOIN user_master mu ON d.Manager_User_Id = mu.User_ID
      INNER JOIN user_master ou ON d.Operator_User_Id = ou.User_ID
      WHERE 1=1`;
    const params = [];

    if (status) {
      sql += ` AND d.Status = ?`;
      params.push(status);
    }
    if (operatorId) {
      sql += ` AND d.Operator_User_Id = ?`;
      params.push(operatorId);
    }
    if (managerId) {
      sql += ` AND d.Manager_User_Id = ?`;
      params.push(managerId);
    }

    sql += ` ORDER BY d.Created_At DESC`;

    const [rows] = await pool.query(sql, params);
    return rows;
  },

  /**
   * Get delegation summary stats for dashboard.
   */
  async getDelegationSummary() {
    const [rows] = await pool.query(
      `SELECT
         COUNT(*) AS TotalDelegations,
         SUM(CASE WHEN Status = 'ACTIVE' THEN 1 ELSE 0 END) AS ActiveDelegations,
         SUM(CASE WHEN Status = 'EXPIRED' THEN 1 ELSE 0 END) AS ExpiredDelegations,
         SUM(CASE WHEN Status = 'CANCELLED' THEN 1 ELSE 0 END) AS CancelledDelegations,
         SUM(CASE WHEN Status = 'COMPLETED' THEN 1 ELSE 0 END) AS CompletedDelegations
       FROM operator_delegation`
    );
    return rows[0] || {};
  },

  /**
   * Get all active delegations (for live manpower board).
   */
  async getActiveDelegations() {
    const [rows] = await pool.query(
      `SELECT d.*,
              mu.Full_Name AS Manager_Name,
              ou.Full_Name AS Operator_Name,
              TIMESTAMPDIFF(MINUTE, NOW(), d.Expires_At) AS Remaining_Minutes
       FROM operator_delegation d
       INNER JOIN user_master mu ON d.Manager_User_Id = mu.User_ID
       INNER JOIN user_master ou ON d.Operator_User_Id = ou.User_ID
       WHERE d.Status = 'ACTIVE'
         AND d.Starts_At <= NOW()
         AND d.Expires_At > NOW()
       ORDER BY d.Expires_At ASC`
    );
    return rows;
  },

  /**
   * Expire all delegations past their expiry time (background job).
   */
  async expireDelegations() {
    const [result] = await pool.query(
      `UPDATE operator_delegation
       SET Status = 'EXPIRED', Updated_At = NOW()
       WHERE Status = 'ACTIVE' AND Expires_At <= NOW()`
    );

    if (result.affectedRows > 0) {
      // Record expired delegations in history
      const [expired] = await pool.query(
        `SELECT * FROM operator_delegation
         WHERE Status = 'EXPIRED' AND Updated_At >= DATE_SUB(NOW(), INTERVAL 5 SECOND)`
      );

      for (const d of expired) {
        await pool.query(
          `INSERT INTO delegation_history
           (Delegation_Id, Manager_User_Id, Operator_User_Id, Actual_Role, Delegated_Role, Status, Delegation_Source, Reason, Starts_At, Expires_At, Completed_At)
           VALUES (?, ?, ?, ?, ?, 'EXPIRED', ?, ?, ?, ?, NOW())
           ON DUPLICATE KEY UPDATE Status = 'EXPIRED', Completed_At = NOW()`,
          [d.Id, d.Manager_User_Id, d.Operator_User_Id, d.Actual_Role, d.Delegated_Role, d.Delegation_Source, d.Reason, d.Starts_At, d.Expires_At]
        );
      }

      logger.info('Background delegation expiry completed', { expired: result.affectedRows });
    }

    return { expired: result.affectedRows };
  },

  /**
   * Get operators by role (for delegation dialog dropdown).
   */
  async getOperatorsByRole(role) {
    const [rows] = await pool.query(
      `SELECT User_ID, Full_Name, Role
       FROM user_master
       WHERE Role = ? AND Is_Active = 1
       ORDER BY Full_Name`,
      [role]
    );
    return rows;
  },
};

module.exports = operatorDelegationService;
