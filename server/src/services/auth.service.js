const bcrypt = require('bcrypt');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const spExecute = require('../utils/spExecute');
const { signAccessToken } = require('../utils/tokenUtils');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');
const pool = require('../config/database');
const { config: securityConfig, validatePassword } = require('../config/security');
const { parseUserAgent } = require('../utils/userAgentParser');
const { writeAudit } = require('../utils/auditWriter');
const sessionManagementService = require('./sessionManagement.service');

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}
function generateRefreshToken() {
  return crypto.randomBytes(48).toString('hex');
}

const authService = {
  async login(username, password, ipAddress, userAgent) {
    const spResult = await spExecute('sp_login', [username, ipAddress, userAgent]);
    if (!spResult.success) {
      throw new AppError(401, spResult.errorCode, spResult.errorMessage);
    }
    const user = spResult.data[0][0];

    if (user.is_active === 0) {
      throw new AppError(401, 'AUTH_USER_INACTIVE', 'Account is deactivated. Contact an administrator.');
    }

    const passwordMatch = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatch) {
      let newFailCount = 1;
      try {
        const conn = await pool.getConnection();
        try {
          const [rows] = await conn.execute(
            'SELECT Failed_Login_Count FROM user_master WHERE User_ID = ?', [user.user_id]
          );
          newFailCount = (rows[0]?.Failed_Login_Count || 0) + 1;
          if (newFailCount >= securityConfig.lockout.maxAttempts) {
            const lockoutUntil = new Date(Date.now() + securityConfig.lockout.durationMinutes * 60 * 1000);
            await conn.execute(
              'UPDATE user_master SET Failed_Login_Count = ?, Lockout_Until = ? WHERE User_ID = ?',
              [newFailCount, lockoutUntil, user.user_id]
            );
            logger.warn(`Account locked for user ${user.user_id} after ${newFailCount} failed attempts`, {
              userId: user.user_id, username, ipAddress, userAgent,
            });
            throw new AppError(401, 'AUTH_ACCOUNT_LOCKED', 'Account locked due to too many failed login attempts');
          }
          await conn.execute(
            'UPDATE user_master SET Failed_Login_Count = ? WHERE User_ID = ?', [newFailCount, user.user_id]
          );
        } finally { conn.release(); }
      } catch (e) { if (e instanceof AppError) throw e; }
      throw new AppError(401, 'AUTH_INVALID_CREDENTIALS', 'Invalid username or password');
    }
    let mustChangePassword = false;
    const conn = await pool.getConnection();
    try {
      const [rows] = await conn.execute(
        'SELECT Must_Change_Password, Password_Changed_At FROM user_master WHERE User_ID = ?', [user.user_id]
      );
      mustChangePassword = rows[0]?.Must_Change_Password === 1;

      if (!mustChangePassword && rows[0]?.Password_Changed_At) {
        const changedAt = new Date(rows[0].Password_Changed_At);
        const expiresAt = new Date(changedAt.getTime() + securityConfig.expiryDays * 24 * 60 * 60 * 1000);
        if (Date.now() > expiresAt.getTime()) {
          mustChangePassword = true;
          await conn.execute(
            'UPDATE user_master SET Must_Change_Password = 1 WHERE User_ID = ?', [user.user_id]
          );
        }
      }

      await conn.execute(
        'UPDATE user_master SET Failed_Login_Count = 0, Last_Login_At = NOW() WHERE User_ID = ?', [user.user_id]
      );
    } finally { conn.release(); }
    const accessToken = signAccessToken({ userId: user.user_id, role: user.role, fullName: user.full_name, mustChangePassword });
    const rawRefreshToken = generateRefreshToken();
    const tokenHash = sha256(rawRefreshToken);
    const ua = parseUserAgent(userAgent);

    const sessionId = await sessionManagementService.createSession({
      userId: user.user_id, ipAddress, userAgent, ua,
    });

    const conn2 = await pool.getConnection();
    try {
      const absoluteLifetimeMinutes = securityConfig.session.absoluteLifetimeMinutes;
      const [insertResult] = await conn2.execute(
        'INSERT INTO refresh_token (User_ID, Session_ID, Token_Hash, Issued_At, Expires_At, Device_Info, Last_Activity_At, IP_Address, Browser, OS, Platform, Device_Label) VALUES (?, ?, ?, NOW(), DATE_ADD(NOW(), INTERVAL ? MINUTE), ?, NOW(), ?, ?, ?, ?, ?)',
        [user.user_id, sessionId, tokenHash, absoluteLifetimeMinutes, userAgent || null, ipAddress || null, ua.browser, ua.os, ua.platform, ua.deviceLabel]
      );
      const tokenId = insertResult.insertId;

      await sessionManagementService.updateTokenCounts({ sessionId });

      if (securityConfig.concurrentSessionLimit > 0) {
        await sessionManagementService.enforceConcurrentLimit({
          userId: user.user_id, limit: securityConfig.concurrentSessionLimit,
        });
      }

      writeAudit(
        user.user_id, 'SESSION_CREATED', 'refresh_token', tokenId,
        null, { browser: ua.browser, os: ua.os, platform: ua.platform, ipAddress },
        ipAddress, userAgent
      );
    } finally { conn2.release(); }
    return {
      accessToken,
      refreshToken: rawRefreshToken,
      user: { userId: user.user_id, fullName: user.full_name, role: user.role },
      mustChangePassword,
    };
  },

  async refresh(rawToken) {
    const tokenHash = sha256(rawToken);
    const spResult = await spExecute('sp_refresh_token', [tokenHash]);
    if (!spResult.success) {
      throw new AppError(401, spResult.errorCode, spResult.errorMessage);
    }
    const tokenData = spResult.data[0][0];

    const [userRows] = await pool.query(
      'SELECT Is_Active FROM user_master WHERE User_ID = ?', [tokenData.user_id]
    );
    if (!userRows.length || userRows[0].Is_Active === 0) {
      await pool.query('UPDATE refresh_token SET Is_Revoked = 1 WHERE Token_Hash = ?', [tokenHash]);
      throw new AppError(401, 'AUTH_USER_INACTIVE', 'Account is deactivated. Contact an administrator.');
    }

    const [sessionRows] = await pool.query(
      'SELECT Issued_At, Last_Activity_At FROM refresh_token WHERE Token_Hash = ?', [tokenHash]
    );
    const sessionData = sessionRows[0];
    if (sessionData) {
      const absoluteLifetimeMinutes = securityConfig.session.absoluteLifetimeMinutes;
      const issuedAt = new Date(sessionData.Issued_At);
      if (Date.now() > issuedAt.getTime() + absoluteLifetimeMinutes * 60 * 1000) {
        await pool.query('UPDATE refresh_token SET Is_Revoked = 1 WHERE Token_Hash = ?', [tokenHash]);
        throw new AppError(401, 'AUTH_SESSION_EXPIRED', 'Session has expired. Please login again.');
      }

      if (securityConfig.session.enableIdleTimeout && sessionData.Last_Activity_At) {
        const lastActivity = new Date(sessionData.Last_Activity_At);
        if (Date.now() > lastActivity.getTime() + securityConfig.session.idleTimeoutMinutes * 60 * 1000) {
          await pool.query('UPDATE refresh_token SET Is_Revoked = 1 WHERE Token_Hash = ?', [tokenHash]);
          throw new AppError(401, 'AUTH_SESSION_IDLE', 'Session timed out due to inactivity. Please login again.');
        }
      }
    }

    const accessToken = signAccessToken({ userId: tokenData.user_id, role: tokenData.role, fullName: tokenData.full_name });
    const newRawToken = generateRefreshToken();
    const newHash = sha256(newRawToken);
    const conn = await pool.getConnection();
    try {
      const [oldMetaRows] = await conn.execute(
        'SELECT IP_Address, Browser, OS, Platform, Device_Label, Device_Info FROM refresh_token WHERE Token_Hash = ?',
        [tokenHash],
      );
      const oldMeta = oldMetaRows[0] || {};

      await conn.execute('UPDATE refresh_token SET Is_Revoked = 1, Revoked_At = NOW(), Revoked_By = \'REFRESH_ROTATION\', Session_Duration_Sec = TIMESTAMPDIFF(SECOND, Issued_At, NOW()) WHERE Token_Hash = ?', [tokenHash]);
      const absoluteLifetimeMinutes = securityConfig.session.absoluteLifetimeMinutes;
      const [insertResult] = await conn.execute(
        'INSERT INTO refresh_token (User_ID, Session_ID, Token_Hash, Issued_At, Expires_At, Last_Activity_At, IP_Address, Browser, OS, Platform, Device_Label, Device_Info) VALUES (?, ?, ?, NOW(), DATE_ADD(NOW(), INTERVAL ? MINUTE), NOW(), ?, ?, ?, ?, ?, ?)',
        [tokenData.user_id, tokenData.session_id || null, newHash, absoluteLifetimeMinutes, oldMeta.IP_Address || null, oldMeta.Browser || null, oldMeta.OS || null, oldMeta.Platform || null, oldMeta.Device_Label || null, oldMeta.Device_Info || null],
      );
      const newTokenId = insertResult.insertId;

      if (tokenData.session_id) {
        await sessionManagementService.rotateToken({
          sessionId: tokenData.session_id,
          ipAddress: oldMeta.IP_Address,
          userAgent: oldMeta.Device_Info,
          oldTokenHash: tokenHash,
          tokenId: newTokenId,
        });
      }

      writeAudit(
        tokenData.user_id, 'SESSION_REFRESHED', 'refresh_token', newTokenId,
        null, null, null, null
      );
    } finally { conn.release(); }
    return { accessToken, refreshToken: newRawToken };
  },

  async logout(userId, rawToken) {
    const tokenHash = sha256(rawToken);
    const [tokenRows] = await pool.query(
      'SELECT Session_ID FROM refresh_token WHERE Token_Hash = ? AND User_ID = ?',
      [tokenHash, userId]
    );
    const sessionId = tokenRows[0]?.Session_ID;

    await pool.query(
      `UPDATE refresh_token SET Is_Revoked = 1, Revoked_At = NOW(), Revoked_By = 'USER',
       Session_Duration_Sec = TIMESTAMPDIFF(SECOND, Issued_At, NOW())
       WHERE Token_Hash = ? AND User_ID = ?`,
      [tokenHash, userId]
    );

    if (sessionId) {
      await sessionManagementService.logoutSession({ sessionId, userId });
    }

    const spResult = await spExecute('sp_logout', [userId, tokenHash]);
    if (!spResult.success) {
      throw new AppError(500, 'INTERNAL_ERROR', 'Logout failed');
    }
  },

  async logoutAll(userId, currentSessionId) {
    const result = await sessionManagementService.logoutAllSessions({
      userId, excludedSessionId: currentSessionId || null,
    });

    writeAudit(
      userId, 'LOGOUT_ALL', 'user_master', userId,
      null, { sessionsRevoked: result.revokedCount },
      null, null
    );

    logger.info(`All sessions revoked for user ${userId}`, { userId, count: result.revokedCount });
    return { count: result.revokedCount };
  },

  async verifyElectronicSignature(userId, password, meaning) {
    if (!userId || !password || !meaning) {
      throw new AppError(400, 'VALIDATION_ERROR', 'userId, password, and meaning are required for electronic signature');
    }

    const [rows] = await pool.query(
      'SELECT Password_Hash, Full_Name, Role FROM user_master WHERE User_ID = ?', [userId]
    );
    if (!rows.length) {
      throw new AppError(401, 'INVALID_ELECTRONIC_SIGNATURE', 'User not found');
    }

    const match = await bcrypt.compare(password, rows[0].Password_Hash);
    if (!match) {
      throw new AppError(401, 'INVALID_ELECTRONIC_SIGNATURE', 'Invalid password');
    }

    return {
      signedByUserId: userId,
      signedByFullName: rows[0].Full_Name,
      timestamp: new Date().toISOString(),
      meaning,
      authenticationMethod: 'password',
      version: '1.0',
    };
  },

  async changePassword(userId, currentPassword, newPassword, ipAddress, userAgent) {
    const [rows] = await pool.query(
      'SELECT Password_Hash, Role, Full_Name FROM user_master WHERE User_ID = ?', [userId]
    );
    if (!rows.length) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
    }

    const row = rows[0];
    const match = await bcrypt.compare(currentPassword, row.Password_Hash);
    if (!match) {
      throw new AppError(400, 'AUTH_INVALID_PASSWORD', 'Current password is incorrect');
    }

    const validation = validatePassword(newPassword);
    if (!validation.valid) {
      throw new AppError(400, 'PASSWORD_POLICY_VIOLATION', validation.message);
    }

    const samePassword = await bcrypt.compare(newPassword, row.Password_Hash);
    if (samePassword) {
      throw new AppError(400, 'PASSWORD_REUSE', 'New password must be different from current password');
    }

    const newHash = await bcrypt.hash(newPassword, 12);
    await pool.query(
      `UPDATE user_master SET Password_Hash = ?, Must_Change_Password = 0, Password_Changed_At = NOW(), Updated_At = NOW() WHERE User_ID = ?`,
      [newHash, userId]
    );

    const accessToken = signAccessToken({ userId, role: row.Role, fullName: row.Full_Name, mustChangePassword: false });

    logger.info(`Password changed for user ${userId}`, { userId, ipAddress, userAgent });

    await writeAudit(
      userId,
      'CHANGE_PASSWORD',
      'user_master',
      userId,
      null,
      {
        passwordChanged:    true,
        forcedChange:       false,
        mustChangePassword: false,
        initiatedBy:        'self',
      },
      ipAddress,
      userAgent,
    );

    return { accessToken };
  },

  async listAuthSessions({ userId, scope, status, search, fromDate, toDate, includeArchived, page, pageSize }) {
    return sessionManagementService.listSessions({ userId, scope, status, search, fromDate, toDate, page, pageSize });
  },

  async getAuthSessionDetail(sessionId, requestingUserId) {
    const result = await sessionManagementService.getSessionDetail({ sessionId, requestingUserId });
    if (!result) throw new AppError(404, 'NOT_FOUND', 'Session not found');
    return result;
  },

  async revokeAuthSession(sessionId, adminUserId, { reason, signaturePassword, ipAddress, userAgent }) {
    if (!signaturePassword) throw new AppError(400, 'VALIDATION_ERROR', 'Electronic signature password is required');
    await this.verifyElectronicSignature(adminUserId, signaturePassword, 'SessionRevoke');

    const result = await sessionManagementService.revokeSession({
      sessionId, revokedBy: 'ADMIN', revokedByUserId: adminUserId, reason, ipAddress, userAgent,
    });

    writeAudit(
      adminUserId, 'SESSION_REVOKED', 'refresh_token', sessionId,
      null, { revokedBy: 'ADMIN', reason: reason || null },
      ipAddress, userAgent
    );

    return { success: true, revokedTokenCount: result.revokedTokenCount };
  },

  async revokeOtherAuthSessions(userId, currentTokenHash, { reason, signaturePassword, ipAddress, userAgent }) {
    if (!signaturePassword) throw new AppError(400, 'VALIDATION_ERROR', 'Electronic signature password is required');
    await this.verifyElectronicSignature(userId, signaturePassword, 'SessionRevoke');

    const [tokenRows] = await pool.execute(
      'SELECT Session_ID FROM refresh_token WHERE Token_Hash = ?', [currentTokenHash]
    );
    const currentSessionId = tokenRows[0]?.Session_ID;

    const result = await sessionManagementService.logoutAllSessions({
      userId, excludedSessionId: currentSessionId, ipAddress, userAgent,
    });

    if (result.revokedCount > 0) {
      writeAudit(
        userId, 'SESSION_REVOKED', 'user_master', userId,
        null, { revokedBy: 'USER', reason: reason || null, count: result.revokedCount },
        ipAddress, userAgent
      );
    }

    return { revokedCount: result.revokedCount };
  },

  async getAuthSessionStats() {
    return sessionManagementService.getSessionStats();
  },
};

module.exports = authService;
