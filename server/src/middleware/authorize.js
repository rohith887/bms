/**
 * PBLMS — Authorization Middleware (Role-Based + Permission-Based Access Control)
 * Pharmaceutical Bin Lifecycle Management System
 *
 * Factory function that returns Express middleware enforcing access control.
 * Must be called AFTER authenticate middleware in the chain.
 *
 * Supports TWO modes:
 *   1. Role check (direct):  authorize('Administrator')
 *   2. Permission check:     authorize('users:unlock')
 *
 * Arguments containing ':' are treated as permission strings resolved via
 * the in-memory permission map. Other arguments are treated as role names
 * (direct role match). Both can be mixed.
 *
 * Usage:
 *   router.get('/admin/users', authenticate, authorize('Administrator'), handler);
 *   router.post('/:userId/unlock', authenticate, authorize('users:unlock'), handler);
 *   router.get('/reports', authenticate, authorize('Administrator', 'reports:view'), handler);
 *
 * Design Spec Reference: Section 11.1, Section 12.2 (Dual-layer RBAC)
 */

const AppError = require('../utils/AppError');
const logger = require('../utils/logger');
const { hasAnyPermission } = require('../config/permissions');

/**
 * Factory function — returns middleware that checks the user's role or permissions.
 *
 * @param {...string} allowed — Role names (e.g. 'Administrator') or permission
 *                              strings (e.g. 'users:unlock')
 * @returns {Function} Express middleware
 */
function authorize(...allowed) {
  return (req, _res, next) => {
    try {
      if (!req.user) {
        throw new AppError(401, 'AUTH_UNAUTHORIZED', 'Authentication required before authorization');
      }

      const userRole = req.user.effectiveRole || req.user.role;

      if (!userRole) {
        throw new AppError(403, 'RBAC_FORBIDDEN', 'User has no assigned role');
      }

      const permissions = allowed.filter((a) => a.includes(':'));
      const roles = allowed.filter((a) => !a.includes(':'));

      const roleMatch = roles.length === 0 || roles.includes(userRole);
      const permissionMatch = permissions.length === 0 || hasAnyPermission(userRole, permissions);

      if (roleMatch && permissionMatch) {
        return next();
      }

      logger.warn(`RBAC denied: ${userRole} attempted access to restricted route`, {
        requestId: req.requestId,
        userId: req.user.userId,
        userRole,
        allowed,
        method: req.method,
        url: req.originalUrl,
      });

      throw new AppError(403, 'RBAC_FORBIDDEN', 'Insufficient permissions');
    } catch (err) {
      next(err);
    }
  };
}

module.exports = authorize;