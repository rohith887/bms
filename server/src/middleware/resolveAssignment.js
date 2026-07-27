/**
 * resolveAssignment middleware
 * 
 * Runs AFTER authenticate. Resolves the effective role for the current user
 * by checking for an active delegation record in operator_delegation.
 * 
 * If an active delegation exists:
 *   req.user.effectiveRole = Delegated_Role
 *   req.user.delegationId  = delegation Id
 *   req.user.actualRole    = Actual_Role (original JWT role)
 * 
 * If no active delegation exists:
 *   req.user.effectiveRole = req.user.role (JWT role, passthrough)
 *   req.user.delegationId  = null
 *   req.user.actualRole    = req.user.role
 * 
 * This is the ONLY component that knows about delegation storage.
 * All downstream code reads req.user.effectiveRole.
 * 
 * Lazy expiry: if delegation exists but has expired, it is marked EXPIRED
 * and the user falls back to their JWT role.
 */

const pool = require('../config/database');
const logger = require('../utils/logger');

async function resolveAssignment(req, res, next) {
  try {
    if (!req.user || !req.user.userId) {
      return next();
    }

    const [rows] = await pool.query(
      `SELECT Id, Actual_Role, Delegated_Role, Expires_At
       FROM operator_delegation
       WHERE Operator_User_Id = ?
         AND Status = 'ACTIVE'
         AND Starts_At <= NOW()
         AND Expires_At > NOW()`,
      [req.user.userId]
    );

    if (rows.length > 0) {
      const delegation = rows[0];
      req.user.effectiveRole = delegation.Delegated_Role;
      req.user.delegationId = delegation.Id;
      req.user.actualRole = delegation.Actual_Role;

      logger.debug('Delegation resolved', {
        userId: req.user.userId,
        delegationId: delegation.Id,
        actualRole: delegation.Actual_Role,
        delegatedRole: delegation.Delegated_Role,
      });
    } else {
      // Check for expired delegations that haven't been cleaned up yet (lazy expiry)
      const [expired] = await pool.query(
        `SELECT Id FROM operator_delegation
         WHERE Operator_User_Id = ?
           AND Status = 'ACTIVE'
           AND Expires_At <= NOW()`,
        [req.user.userId]
      );

      if (expired.length > 0) {
        await pool.query(
          `UPDATE operator_delegation SET Status = 'EXPIRED', Updated_At = NOW()
           WHERE Operator_User_Id = ? AND Status = 'ACTIVE' AND Expires_At <= NOW()`,
          [req.user.userId]
        );
        logger.info('Lazy-expired delegation(s)', {
          userId: req.user.userId,
          count: expired.length,
        });
      }

      req.user.effectiveRole = req.user.role;
      req.user.delegationId = null;
      req.user.actualRole = req.user.role;
    }

    next();
  } catch (err) {
    // Never block requests — fall back to JWT role on error
    logger.error('resolveAssignment failed, falling back to JWT role', {
      userId: req.user?.userId,
      error: err.message,
    });
    req.user.effectiveRole = req.user.role;
    req.user.delegationId = null;
    req.user.actualRole = req.user.role;
    next();
  }
}

module.exports = resolveAssignment;
