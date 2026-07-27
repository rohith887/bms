const pool = require('../config/database');
const { writeAudit } = require('../utils/auditWriter');
const logger = require('../utils/logger');

const VALID_OVERRIDE_ROLES = {
  'Loader': ['Loader'],
  'Unloader': ['Unloader'],
  'Cleaner': ['Cleaner'],
  'QA_Inspector': ['QA_Inspector'],
};

const managerOverrideService = {
  /**
   * Start or resume a manager override intervention.
   *
   * Idempotency rules:
   *   - Same manager + same bin + same role with ACTIVE status → return existing (resume)
   *   - Same manager + different bin with ACTIVE status → return ACTIVE_OVERRIDE_EXISTS (no mutation)
   *   - No active override → create new one
   */
  async startOverride({ managerId, targetRole, binId, reason, ipAddress, userAgent }) {
    if (!VALID_OVERRIDE_ROLES[targetRole]) {
      throw Object.assign(new Error(`Invalid override target role: ${targetRole}`), { statusCode: 400, code: 'INVALID_OVERRIDE_ROLE' });
    }

    if (!binId) {
      throw Object.assign(new Error('binId is required for manager override'), { statusCode: 400, code: 'VALIDATION_ERROR' });
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      // Check for ANY active override for this manager
      const [existing] = await conn.execute(
        `SELECT id, target_role, bin_id, started_at
         FROM manager_override_log
         WHERE manager_user_id = ? AND status = 'ACTIVE'`,
        [managerId]
      );

      if (existing.length > 0) {
        const active = existing[0];

        // Same bin + same role → idempotent resume
        if (active.bin_id === binId && active.target_role === targetRole) {
          await conn.commit();
          logger.info('Manager override resumed (idempotent)', { managerId, overrideId: active.id, binId });
          return { overrideId: active.id, targetRole: active.target_role, startedAt: active.started_at, resumed: true };
        }

        // Different bin or different role → return conflict without mutating the existing override
        await conn.rollback();
        const err = Object.assign(
          new Error('An active override exists for a different bin or role'),
          {
            statusCode: 409,
            code: 'ACTIVE_OVERRIDE_EXISTS',
            data: {
              existingOverrideId: active.id,
              existingBinId: active.bin_id,
              existingRole: active.target_role,
              existingStartedAt: active.started_at,
            },
          }
        );
        throw err;
      }

      // No active override — create a new one
      const [result] = await conn.execute(
        `INSERT INTO manager_override_log (manager_user_id, target_role, bin_id, reason, status, started_at)
         VALUES (?, ?, ?, ?, 'ACTIVE', NOW())`,
        [managerId, targetRole, binId, reason || null]
      );

      await conn.commit();

      await writeAudit(managerId, 'MANAGER_OVERRIDE_START', 'manager_override_log', result.insertId,
        null, { targetRole, binId, reason }, ipAddress, userAgent);

      logger.info('Manager override started', { managerId, targetRole, binId, overrideId: result.insertId });

      return { overrideId: result.insertId, targetRole, startedAt: new Date(), resumed: false };
    } catch (err) {
      if (conn && err.code !== 'ACTIVE_OVERRIDE_EXISTS') {
        await conn.rollback().catch(() => {});
      }
      throw err;
    } finally {
      conn.release();
    }
  },

  /**
   * Explicitly end (cancel) an active override.
   * Used when the manager chooses to stop without completing the workflow.
   */
  async endOverride({ managerId, overrideId, ipAddress, userAgent }) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [rows] = await conn.execute(
        `SELECT id, target_role, status FROM manager_override_log
         WHERE id = ? AND manager_user_id = ? AND status = 'ACTIVE'`,
        [overrideId, managerId]
      );

      if (rows.length === 0) {
        // Already completed or cancelled — idempotent, not an error
        await conn.commit();
        logger.debug('endOverride called but override already ended', { managerId, overrideId });
        return { overrideId, alreadyEnded: true };
      }

      await conn.execute(
        `UPDATE manager_override_log SET status = 'CANCELLED', ended_at = NOW() WHERE id = ?`,
        [overrideId]
      );

      await conn.commit();

      await writeAudit(managerId, 'MANAGER_OVERRIDE_CANCEL', 'manager_override_log', overrideId,
        { targetRole: rows[0].target_role }, { endedAt: new Date(), reason: 'MANAGER_CANCELLED' }, ipAddress, userAgent);

      logger.info('Manager override cancelled', { managerId, overrideId, targetRole: rows[0].target_role });

      return { overrideId, targetRole: rows[0].target_role };
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  /**
   * Complete an override as a result of successful workflow completion.
   * Called by the workflow engine — NOT by the client directly.
   *
   * This is the primary override closure mechanism.
   * Non-fatal: if no matching override is found, log and return silently.
   */
  async completeByWorkflow(binId, userId) {
    try {
      const [rows] = await pool.execute(
        `SELECT id, target_role FROM manager_override_log
         WHERE manager_user_id = ? AND bin_id = ? AND status = 'ACTIVE'
         LIMIT 1`,
        [userId, binId]
      );

      if (rows.length === 0) {
        // No active override for this bin/user — normal operator completion, nothing to do
        return null;
      }

      const override = rows[0];

      await pool.execute(
        `UPDATE manager_override_log SET status = 'COMPLETED', ended_at = NOW() WHERE id = ?`,
        [override.id]
      );

      await writeAudit(userId, 'MANAGER_OVERRIDE_COMPLETED', 'manager_override_log', override.id,
        { targetRole: override.target_role }, { endedAt: new Date(), closedBy: 'WORKFLOW_COMPLETION' }, null, null);

      logger.info('Manager override completed by workflow', { userId, binId, overrideId: override.id, targetRole: override.target_role });

      return { overrideId: override.id, targetRole: override.target_role };
    } catch (err) {
      // Non-fatal — workflow completion must not fail because override closure failed
      logger.error('Failed to complete manager override by workflow', {
        binId, userId, error: err.message,
      });
      return null;
    }
  },

  /**
   * Get all active overrides for a manager.
   */
  async getActiveOverrides({ managerId }) {
    const [rows] = await pool.execute(
      `SELECT id, target_role, bin_id, reason, status, started_at
       FROM manager_override_log
       WHERE manager_user_id = ? AND status = 'ACTIVE'
       ORDER BY started_at DESC`,
      [managerId]
    );
    return rows;
  },
};

module.exports = managerOverrideService;
