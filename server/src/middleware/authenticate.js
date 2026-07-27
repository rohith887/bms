const { verifyAccessToken } = require('../utils/tokenUtils');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');
const pool = require('../config/database');
const { config: securityConfig } = require('../config/security');
const { writeAudit } = require('../utils/auditWriter');

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      throw new AppError(401, 'AUTH_UNAUTHORIZED', 'Authentication required');
    }

    if (!authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'AUTH_UNAUTHORIZED', 'Invalid authorization format');
    }

    const token = authHeader.substring(7);

    if (!token) {
      throw new AppError(401, 'AUTH_UNAUTHORIZED', 'Access token is missing');
    }

    const decoded = verifyAccessToken(token);

    req.user = {
      userId: decoded.userId,
      role: decoded.role,
      fullName: decoded.fullName,
      mustChangePassword: !!decoded.mustChangePassword,
    };

    logger.debug(`Authenticated user: ${decoded.fullName} (${decoded.role})`, {
      requestId: req.requestId,
      userId: decoded.userId,
      role: decoded.role,
    });

    if (securityConfig.session.enableIdleTimeout) {
      try {
        const [rows] = await pool.query(
          `SELECT Last_Activity_At FROM refresh_token
           WHERE User_ID = ? AND Is_Revoked = 0 AND Expires_At > NOW()
           ORDER BY Last_Activity_At DESC LIMIT 1`,
          [decoded.userId]
        );

        if (rows.length > 0 && rows[0].Last_Activity_At) {
          const idleMs = Date.now() - new Date(rows[0].Last_Activity_At).getTime();
          const timeoutMs = securityConfig.session.idleTimeoutMinutes * 60 * 1000;

          if (idleMs > timeoutMs) {
            const [sessions] = await pool.query(
              `SELECT Token_ID FROM refresh_token
               WHERE User_ID = ? AND Is_Revoked = 0 AND Expires_At > NOW()`,
              [decoded.userId]
            );

            if (sessions.length > 0) {
              await pool.query(
                `UPDATE refresh_token SET Is_Revoked = 1, Revoked_At = NOW(), Revoked_By = 'IDLE_TIMEOUT',
                 Session_Duration_Sec = TIMESTAMPDIFF(SECOND, Issued_At, NOW())
                 WHERE User_ID = ? AND Is_Revoked = 0`,
                [decoded.userId]
              );

              writeAudit(
                decoded.userId, 'SESSION_IDLE_TIMEOUT', 'refresh_token', decoded.userId,
                null, JSON.stringify({ revokedSessions: sessions.length }),
                req.ip || null, req.get('user-agent') || null,
              );
            }

            return next(new AppError(401, 'AUTH_SESSION_IDLE', 'Session timed out due to inactivity. Please login again.'));
          }
        }

       await pool.query(
         `UPDATE refresh_token
          SET Last_Activity_At = NOW()
          WHERE User_ID = ?
          AND Is_Revoked = 0
          AND Expires_At > NOW()`,
        [decoded.userId]
     );
      } catch (err) {
        if (err instanceof AppError) return next(err);
        logger.error('Idle timeout check failed', { userId: decoded.userId, requestId: req.requestId, error: err.message });
      }
    } else {
      pool.query(
        'UPDATE refresh_token SET Last_Activity_At = NOW() WHERE User_ID = ? AND Is_Revoked = 0',
        [decoded.userId]
      ).catch(() => {});
    }

    next();
  } catch (err) {
    if (err instanceof AppError) {
      return next(err);
    }

    if (err.code === 'TOKEN_EXPIRED') {
      return next(new AppError(401, 'AUTH_UNAUTHORIZED', 'Token expired'));
    }

    if (err.code === 'TOKEN_INVALID') {
      return next(new AppError(401, 'AUTH_UNAUTHORIZED', 'Invalid token'));
    }

    logger.error('Authentication error', {
      requestId: req.requestId,
      error: err.message,
    });
    return next(new AppError(401, 'AUTH_UNAUTHORIZED', 'Authentication failed'));
  }
}

module.exports = authenticate;
