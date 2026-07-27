const { v4: uuidv4 } = require('uuid');
const pool = require('../config/database');
const logger = require('../utils/logger');
const { config: securityConfig } = require('../config/security');
const { parseUserAgent } = require('../utils/userAgentParser');

const sessionManagementService = {
  _deriveDeviceType(ua) {
    if (!ua || !ua.platform) return 'Desktop';
    const platform = ua.platform.toLowerCase();
    if (platform.includes('ipad') || platform.includes('tablet')) return 'Tablet';
    if (platform.includes('android')) return 'Android';
    if (platform.includes('ios')) return 'iPhone';
    return 'Desktop';
  },

  _deriveSessionSource(deviceType) {
    const map = { Desktop: 'DESKTOP', Android: 'MOBILE', iPhone: 'MOBILE', Tablet: 'TABLET' };
    return map[deviceType] || 'DESKTOP';
  },

  async _insertEvent(conn, { sessionId, eventType, ipAddress, userAgent, actorUserId, actorFullName, tokenId, requestId, correlationId, details }) {
    await conn.execute(
      `INSERT INTO session_event (Session_ID, Event_Type, IP_Address, User_Agent, Actor_User_ID, Actor_Full_Name, Token_ID, Request_ID, Correlation_ID, Details)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        sessionId,
        eventType,
        ipAddress || null,
        userAgent || null,
        actorUserId || null,
        actorFullName || null,
        tokenId || null,
        requestId || null,
        correlationId || null,
        details ? JSON.stringify(details) : null,
      ]
    );
  },

  async _updateTokenCounts(conn, sessionId) {
    const [counts] = await conn.execute(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN Is_Revoked = 0 AND Expires_At > NOW() THEN 1 ELSE 0 END) AS active
       FROM refresh_token WHERE Session_ID = ?`,
      [sessionId]
    );
    await conn.execute(
      `UPDATE user_session SET Total_Tokens = ?, Active_Tokens = ? WHERE Session_ID = ?`,
      [counts[0].total || 0, counts[0].active || 0, sessionId]
    );
  },

  // ── Public Wrappers ─────────────────────────────────────

  async updateTokenCounts({ sessionId }) {
    const conn = await pool.getConnection();
    try {
      await this._updateTokenCounts(conn, sessionId);
    } finally {
      conn.release();
    }
  },

  // ── Lifecycle ──────────────────────────────────────────

  async createSession({ userId, ipAddress, userAgent, ua, requestId, correlationId }) {
    const parsed = ua || parseUserAgent(userAgent);
    const deviceType = this._deriveDeviceType(parsed);
    const sessionSource = this._deriveSessionSource(deviceType);
    const sessionId = uuidv4();
    const absoluteLifetimeMinutes = securityConfig.session.absoluteLifetimeMinutes;

    const conn = await pool.getConnection();
    try {
      await conn.execute(
        `INSERT INTO user_session (
          Session_ID, User_ID, Login_Time, Login_IP, Device_Type, Session_Source,
          Current_IP, Current_Browser, Current_OS, Current_Platform, Current_Device_Label,
          Current_Status, Last_Activity, Expires_At
        ) VALUES (?, ?, NOW(), ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', NOW(), DATE_ADD(NOW(), INTERVAL ? MINUTE))`,
        [
          sessionId, userId, ipAddress || null, deviceType, sessionSource,
          ipAddress || null, parsed.browser, parsed.os, parsed.platform, parsed.deviceLabel,
          absoluteLifetimeMinutes,
        ]
      );

      await this._insertEvent(conn, {
        sessionId, eventType: 'LOGIN', ipAddress, userAgent,
        actorUserId: userId, requestId, correlationId,
        details: { browser: parsed.browser, os: parsed.os, platform: parsed.platform, deviceLabel: parsed.deviceLabel, deviceType, sessionSource },
      });

      logger.info(`Session created: ${sessionId} for user ${userId} (${deviceType}/${sessionSource})`);
      return sessionId;
    } finally { conn.release(); }
  },

  async rotateToken({ sessionId, ipAddress, userAgent, oldTokenHash, tokenId, requestId, correlationId }) {
    const conn = await pool.getConnection();
    try {
      const [sessionRows] = await conn.execute(
        `SELECT Current_IP, User_ID, Full_Name FROM user_session us
         JOIN user_master um ON um.User_ID = us.User_ID
         WHERE us.Session_ID = ?`,
        [sessionId]
      );
      if (!sessionRows.length) return;

      const session = sessionRows[0];
      const ipChanged = session.Current_IP && ipAddress && session.Current_IP !== ipAddress;

      await conn.execute(
        `UPDATE user_session SET Last_Activity = NOW(), Current_IP = ? WHERE Session_ID = ?`,
        [ipAddress || session.Current_IP, sessionId]
      );

      if (ipChanged) {
        await this._insertEvent(conn, {
          sessionId, eventType: 'IP_CHANGED', ipAddress, userAgent,
          actorUserId: session.User_ID, actorFullName: session.Full_Name,
          requestId, correlationId,
          details: { previousIp: session.Current_IP },
        });
      }

      await this._insertEvent(conn, {
        sessionId, eventType: 'SESSION_CONTINUED', ipAddress, userAgent,
        actorUserId: session.User_ID, actorFullName: session.Full_Name,
        tokenId, requestId, correlationId,
      });

      await this._updateTokenCounts(conn, sessionId);
    } finally { conn.release(); }
  },

  async revokeSession({ sessionId, revokedBy, revokedByUserId, reason, ipAddress, userAgent, requestId, correlationId }) {
    const conn = await pool.getConnection();
    try {
      const [result] = await conn.execute(
        `UPDATE refresh_token SET Is_Revoked = 1, Revoked_At = NOW(), Revoked_By = ?, Revoked_By_User_ID = ?,
         Session_Duration_Sec = TIMESTAMPDIFF(SECOND, Issued_At, NOW())
         WHERE Session_ID = ? AND Is_Revoked = 0`,
        [revokedBy || 'ADMIN', revokedByUserId || null, sessionId]
      );

      const [sessionRows] = await conn.execute(
        `SELECT User_ID, Full_Name FROM user_session us
         JOIN user_master um ON um.User_ID = us.User_ID
         WHERE us.Session_ID = ?`,
        [sessionId]
      );
      const session = sessionRows[0] || {};

      await conn.execute(
        `UPDATE user_session SET Current_Status = 'REVOKED', Revoked_At = NOW(), Revoked_By = ?, Revoked_By_User_ID = ?, Revoke_Reason = ?
         WHERE Session_ID = ?`,
        [revokedBy || 'ADMIN', revokedByUserId || null, reason || null, sessionId]
      );

      await this._insertEvent(conn, {
        sessionId, eventType: 'REVOKE', ipAddress, userAgent,
        actorUserId: revokedByUserId, actorFullName: session.Full_Name,
        requestId, correlationId,
        details: { reason: reason || null, tokenCount: result.affectedRows },
      });

      logger.info(`Session revoked: ${sessionId} by ${revokedBy} (${result.affectedRows} tokens)`);
      return { revokedTokenCount: result.affectedRows };
    } finally { conn.release(); }
  },

  async logoutSession({ sessionId, userId, ipAddress, userAgent, requestId, correlationId }) {
    const conn = await pool.getConnection();
    try {
      await conn.execute(
        `UPDATE refresh_token SET Is_Revoked = 1, Revoked_At = NOW(), Revoked_By = 'USER',
         Session_Duration_Sec = TIMESTAMPDIFF(SECOND, Issued_At, NOW())
         WHERE Session_ID = ? AND Is_Revoked = 0`,
        [sessionId]
      );

      const [sessionRows] = await conn.execute(
        `SELECT Full_Name FROM user_session us
         JOIN user_master um ON um.User_ID = us.User_ID
         WHERE us.Session_ID = ?`,
        [sessionId]
      );

      await conn.execute(
        `UPDATE user_session SET Current_Status = 'REVOKED', Revoked_At = NOW(), Revoked_By = 'USER' WHERE Session_ID = ?`,
        [sessionId]
      );

      await this._insertEvent(conn, {
        sessionId, eventType: 'LOGOUT', ipAddress, userAgent,
        actorUserId: userId, actorFullName: sessionRows[0]?.Full_Name,
        requestId, correlationId,
      });

      await this._updateTokenCounts(conn, sessionId);
    } finally { conn.release(); }
  },

  async logoutAllSessions({ userId, excludedSessionId, ipAddress, userAgent, requestId, correlationId }) {
    const conn = await pool.getConnection();
    try {
      const [sessions] = await conn.execute(
        `SELECT Session_ID FROM user_session WHERE User_ID = ? AND Current_Status = 'ACTIVE' ${excludedSessionId ? 'AND Session_ID != ?' : ''}`,
        excludedSessionId ? [userId, excludedSessionId] : [userId]
      );

      for (const session of sessions) {
        await conn.execute(
          `UPDATE refresh_token SET Is_Revoked = 1, Revoked_At = NOW(), Revoked_By = 'LOGOUT_ALL',
           Session_Duration_Sec = TIMESTAMPDIFF(SECOND, Issued_At, NOW())
           WHERE Session_ID = ? AND Is_Revoked = 0`,
          [session.Session_ID]
        );
        await conn.execute(
          `UPDATE user_session SET Current_Status = 'REVOKED', Revoked_At = NOW(), Revoked_By = 'LOGOUT_ALL' WHERE Session_ID = ?`,
          [session.Session_ID]
        );
        await this._insertEvent(conn, {
          sessionId: session.Session_ID, eventType: 'LOGOUT', ipAddress, userAgent,
          actorUserId: userId, requestId, correlationId,
        });
      }

      logger.info(`All sessions logged out for user ${userId} (${sessions.length} sessions)`);
      return { revokedCount: sessions.length };
    } finally { conn.release(); }
  },

  async expireSession({ sessionId }) {
    const conn = await pool.getConnection();
    try {
      await conn.execute(
        `UPDATE refresh_token SET Is_Revoked = 1, Revoked_At = NOW(), Revoked_By = 'EXPIRED'
         WHERE Session_ID = ? AND Is_Revoked = 0`,
        [sessionId]
      );
      await conn.execute(
        `UPDATE user_session SET Current_Status = 'EXPIRED', Revoked_At = NOW(), Revoked_By = 'EXPIRED' WHERE Session_ID = ?`,
        [sessionId]
      );
      await this._insertEvent(conn, { sessionId, eventType: 'EXPIRED' });
      await this._updateTokenCounts(conn, sessionId);
    } finally { conn.release(); }
  },

  async timeoutSession({ sessionId, reason }) {
    const conn = await pool.getConnection();
    try {
      await conn.execute(
        `UPDATE refresh_token SET Is_Revoked = 1, Revoked_At = NOW(), Revoked_By = 'IDLE_TIMEOUT'
         WHERE Session_ID = ? AND Is_Revoked = 0`,
        [sessionId]
      );
      await conn.execute(
        `UPDATE user_session SET Current_Status = 'REVOKED', Revoked_At = NOW(), Revoked_By = 'IDLE_TIMEOUT', Revoke_Reason = ?
         WHERE Session_ID = ?`,
        [reason || 'Idle timeout', sessionId]
      );
      await this._insertEvent(conn, {
        sessionId, eventType: 'IDLE_TIMEOUT',
        details: { reason: reason || 'Idle timeout' },
      });
      await this._updateTokenCounts(conn, sessionId);
    } finally { conn.release(); }
  },

  // ── Workflow Events ────────────────────────────────────

  async logWorkflowEvent({ sessionId, eventType, binId, binCode, details, ipAddress, userAgent, actorUserId, actorFullName, requestId, correlationId }) {
    const conn = await pool.getConnection();
    try {
      await this._insertEvent(conn, {
        sessionId, eventType, ipAddress, userAgent,
        actorUserId, actorFullName, requestId, correlationId,
        details: { binId, binCode, ...details },
      });
    } finally { conn.release(); }
  },

  // ── Queries ────────────────────────────────────────────

  async listSessions({ userId, scope, status, search, fromDate, toDate, page, pageSize }) {
    page = Math.max(1, parseInt(page, 10) || 1);
    pageSize = Math.min(100, Math.max(1, parseInt(pageSize, 10) || 25));
    const offset = (page - 1) * pageSize;

    let where = [];
    let params = [];

    if (scope !== 'admin' && userId) {
      where.push('us.User_ID = ?');
      params.push(userId);
    }
    if (status) {
      where.push('us.Current_Status = ?');
      params.push(status);
    }
    if (search) {
      where.push('(um.Full_Name LIKE ? OR um.Username LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }
    if (fromDate) {
      where.push('us.Login_Time >= ?');
      params.push(fromDate);
    }
    if (toDate) {
      where.push('us.Login_Time <= ?');
      params.push(toDate);
    }

    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const [countResult] = await pool.execute(
      `SELECT COUNT(*) AS cnt FROM user_session us
       JOIN user_master um ON um.User_ID = us.User_ID
       ${whereClause}`,
      params
    );
    const totalCount = countResult[0].cnt;

    const [rows] = await pool.execute(
      `SELECT us.Session_ID, us.User_ID, um.Full_Name, um.Username, um.Role,
              us.Login_Time, us.Last_Activity, us.Current_Status,
              us.Device_Type, us.Session_Source,
              us.Current_Browser, us.Current_OS, us.Current_Platform, us.Current_Device_Label,
              us.Current_IP, us.Login_IP,
              us.Total_Tokens, us.Active_Tokens, us.Expires_At
       FROM user_session us
       JOIN user_master um ON um.User_ID = us.User_ID
       ${whereClause}
       ORDER BY us.Last_Activity DESC
       LIMIT ${pageSize} OFFSET ${offset}`,
      params
    );

    return { rows, totalCount, page, pageSize };
  },

  async getSessionDetail({ sessionId, requestingUserId }) {
    const [sessionRows] = await pool.execute(
      `SELECT us.*, um.Full_Name, um.Username, um.Role
       FROM user_session us
       JOIN user_master um ON um.User_ID = us.User_ID
       WHERE us.Session_ID = ?`,
      [sessionId]
    );
    if (!sessionRows.length) return null;

    const session = sessionRows[0];

    const [tokenHistory] = await pool.execute(
      `SELECT Token_ID, Issued_At, Expires_At, Last_Activity_At, Is_Revoked,
              Browser, OS, Platform, Device_Label, IP_Address,
              Revoked_At, Revoked_By, Session_Duration_Sec
       FROM refresh_token
       WHERE Session_ID = ?
       ORDER BY Issued_At DESC`,
      [sessionId]
    );

    const [timeline] = await pool.execute(
      `SELECT Event_ID, Event_Type, Event_Time, IP_Address, User_Agent,
              Actor_User_ID, Actor_Full_Name, Token_ID, Request_ID, Correlation_ID, Details
       FROM session_event
       WHERE Session_ID = ?
       ORDER BY Event_Time ASC`,
      [sessionId]
    );

    return { session, tokenHistory, timeline };
  },

  async getSessionStats() {
    const [stats] = await pool.execute(
      `SELECT
         COUNT(*) AS total_sessions,
         SUM(CASE WHEN Current_Status = 'ACTIVE' THEN 1 ELSE 0 END) AS active_sessions,
         SUM(CASE WHEN Current_Status = 'REVOKED' THEN 1 ELSE 0 END) AS revoked_sessions,
         SUM(CASE WHEN Current_Status = 'EXPIRED' THEN 1 ELSE 0 END) AS expired_sessions,
         COUNT(DISTINCT User_ID) AS unique_users,
         AVG(TIMESTAMPDIFF(SECOND, Login_Time, COALESCE(Revoked_At, NOW()))) AS avg_duration_seconds
       FROM user_session`
    );

    const [activeByDevice] = await pool.execute(
      `SELECT Device_Type, COUNT(*) AS count
       FROM user_session
       WHERE Current_Status = 'ACTIVE'
       GROUP BY Device_Type`
    );

    const s = stats[0] || {};
    return {
      totalSessions: s.total_sessions || 0,
      activeSessions: s.active_sessions || 0,
      revokedSessions: s.revoked_sessions || 0,
      expiredSessions: s.expired_sessions || 0,
      uniqueUsers: s.unique_users || 0,
      avgDurationSeconds: s.avg_duration_seconds || 0,
      activeByDevice,
    };
  },

  async getCurrentSessionId({ userId, sessionId }) {
    const [rows] = await pool.execute(
      `SELECT Session_ID FROM user_session
       WHERE User_ID = ? AND Current_Status = 'ACTIVE' AND Session_ID = ?
       LIMIT 1`,
      [userId, sessionId]
    );
    return rows.length ? rows[0].Session_ID : null;
  },

  async enforceConcurrentLimit({ userId, limit }) {
    if (!limit || limit <= 0) return { evictedCount: 0 };

    const [activeSessions] = await pool.execute(
      `SELECT Session_ID FROM user_session
       WHERE User_ID = ? AND Current_Status = 'ACTIVE'
       ORDER BY Login_Time ASC`,
      [userId]
    );

    if (activeSessions.length <= limit) return { evictedCount: 0 };

    const toEvict = activeSessions.slice(0, activeSessions.length - limit);
    for (const session of toEvict) {
      await this.timeoutSession({ sessionId: session.Session_ID, reason: 'Concurrent session limit exceeded' });
    }

    logger.info(`Evicted ${toEvict.length} sessions for user ${userId} (limit: ${limit})`);
    return { evictedCount: toEvict.length };
  },
};

module.exports = sessionManagementService;
