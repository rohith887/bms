const pool = require('../config/database');
const { config: securityConfig } = require('../config/security');
const sessionManagementService = require('./sessionManagement.service');

const securityDashboardService = {
  async getDashboard() {
    const [lockedRows] = await pool.query(
      `SELECT User_ID, Username, Full_Name, Role, Lockout_Until
       FROM user_master
       WHERE Lockout_Until IS NOT NULL AND Lockout_Until > NOW()`
    );

    const stats = await sessionManagementService.getSessionStats();

    const [recentSessions] = await pool.query(
      `SELECT us.Session_ID, us.User_ID, um.Username, um.Full_Name, um.Role,
              us.Login_Time, us.Last_Activity, us.Current_Status,
              us.Device_Type, us.Session_Source,
              us.Current_Browser, us.Current_OS, us.Current_IP,
              us.Total_Tokens, us.Active_Tokens
       FROM user_session us
       JOIN user_master um ON us.User_ID = um.User_ID
       ORDER BY us.Last_Activity DESC
       LIMIT 20`
    );

    const [failedLogins] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM application_log
       WHERE Module = 'auth' AND Level = 'WARN' AND Action = 'LOGIN'
         AND Created_On > DATE_SUB(NOW(), INTERVAL 24 HOUR)`
    );

    const [recentFailures] = await pool.query(
      `SELECT Timestamp, Username, IP_Address, Metadata_JSON
       FROM application_log
       WHERE Module = 'auth' AND Level = 'WARN' AND Action IN ('LOGIN', 'ACCOUNT_LOCKED')
         AND Created_On > DATE_SUB(NOW(), INTERVAL 24 HOUR)
       ORDER BY Timestamp DESC
       LIMIT 20`
    );

    const [expiringUsers] = await pool.query(
      `SELECT User_ID, Username, Full_Name, Role, Password_Changed_At, Must_Change_Password
       FROM user_master
       WHERE Must_Change_Password = 1
          OR (Password_Changed_At IS NOT NULL
              AND Password_Changed_At < DATE_SUB(NOW(), INTERVAL ? DAY))
       ORDER BY Password_Changed_At ASC`,
      [securityConfig.expiryDays]
    );

    return {
      lockedAccounts: {
        count: lockedRows.length,
        users: lockedRows,
      },
      activeSessions: {
        count: stats.activeSessions,
        uniqueUsers: stats.uniqueUsers,
        avgDurationSeconds: stats.avgDurationSeconds,
        revokedCount: stats.revokedSessions,
        expiredCount: stats.expiredSessions,
        recent: recentSessions,
        activeByDevice: stats.activeByDevice,
      },
      failedLogins: {
        count24h: failedLogins[0].total,
        recent: recentFailures,
      },
      passwordExpiry: {
        count: expiringUsers.length,
        expiryDays: securityConfig.expiryDays,
        users: expiringUsers,
      },
    };
  },
};

module.exports = securityDashboardService;
