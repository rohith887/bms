const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') });
const fs = require('fs');
const mysql = require('mysql2/promise');
const logger = require('../utils/logger');

const migrations = [
  {
    id: '001',
    name: 'Add Bin Code and QR fields',
    sql: `
      ALTER TABLE bin_master
        ADD COLUMN Bin_Code VARCHAR(20) NULL UNIQUE AFTER Bin_Number,
        ADD COLUMN QR_Value VARCHAR(20) NULL AFTER Bin_Code,
        ADD COLUMN QR_Image VARCHAR(255) NULL AFTER QR_Value
    `,
  },
  {
    id: '002',
    name: 'Add Must_Change_Password to user_master',
    sql: `
      ALTER TABLE user_master
        ADD COLUMN Must_Change_Password TINYINT(1) NOT NULL DEFAULT 0 AFTER Lockout_Until,
        ADD INDEX idx_user_must_change_password (Must_Change_Password)
    `,
  },
  {
    id: '003',
    name: 'Add Assigned_To, Assigned_At, Resolved_By, Resolved_At to alert_log',
    sql: `
      ALTER TABLE alert_log
        ADD COLUMN Assigned_To     INT           NULL AFTER Acknowledged_At,
        ADD COLUMN Assigned_At     DATETIME      NULL AFTER Assigned_To,
        ADD COLUMN Resolved_By     INT           NULL AFTER Assigned_At,
        ADD COLUMN Resolved_At     DATETIME      NULL AFTER Resolved_By,
        ADD INDEX idx_alert_assigned_to (Assigned_To),
        ADD INDEX idx_alert_resolved_at (Resolved_At)
    `,
  },
  {
    id: '004',
    name: 'Add Workflow_Status to alert_log',
    sql: `
      ALTER TABLE alert_log
        ADD COLUMN Workflow_Status VARCHAR(30) NULL DEFAULT 'ACTIVE' AFTER Resolved_At,
        ADD INDEX idx_alert_workflow_status (Workflow_Status)
    `,
  },
  {
    id: '005',
    name: 'Fix vw_rpt_user_activity column aliases (PascalCase)',
    sql: `
      CREATE OR REPLACE VIEW vw_rpt_user_activity AS
      SELECT
        u.User_ID,
        u.Username,
        u.Full_Name,
        u.Role,
        COALESCE(l.load_count, 0)       AS Loading_Count,
        COALESCE(un.unload_count, 0)    AS Unloading_Count,
        COALESCE(cl.clean_count, 0)     AS Cleaning_Count,
        COALESCE(qa.qa_count, 0)        AS QA_Count,
        COALESCE(
          l.last_loading,
          un.last_unloading,
          cl.last_cleaning,
          qa.last_qa
        )                               AS Last_Activity
      FROM user_master u
      LEFT JOIN (
        SELECT Loader_User_ID, COUNT(*) AS load_count, MAX(Loading_Start_At) AS last_loading
        FROM loading_record GROUP BY Loader_User_ID
      ) l ON l.Loader_User_ID = u.User_ID
      LEFT JOIN (
        SELECT Unloader_User_ID, COUNT(*) AS unload_count, MAX(Unloading_Start_At) AS last_unloading
        FROM unloading_record GROUP BY Unloader_User_ID
      ) un ON un.Unloader_User_ID = u.User_ID
      LEFT JOIN (
        SELECT Cleaner_User_ID, COUNT(*) AS clean_count, MAX(Cleaning_Start_At) AS last_cleaning
        FROM cleaning_record GROUP BY Cleaner_User_ID
      ) cl ON cl.Cleaner_User_ID = u.User_ID
      LEFT JOIN (
        SELECT QA_Inspector_User_ID, COUNT(*) AS qa_count, MAX(QA_Start_At) AS last_qa
        FROM qa_record GROUP BY QA_Inspector_User_ID
      ) qa ON qa.QA_Inspector_User_ID = u.User_ID
    `,
  },
  {
    id: '006',
    name: 'Create sp_create_cycle_record stored procedure',
    sql: '-- applied via run_sp.js (DROP/CREATE PROCEDURE requires multipleStatements)',
  },
  {
    id: '007',
    name: 'Modify sp_complete_qa to call sp_create_cycle_record on QA PASS',
    sql: '-- applied via run_sp.js (DROP/CREATE PROCEDURE requires multipleStatements)',
  },
  {
    id: '008',
    name: 'Create approval_request table',
    sql: `
      CREATE TABLE IF NOT EXISTS approval_request (
        Approval_Request_ID  INT           NOT NULL AUTO_INCREMENT,
        Requested_By_User_ID INT           NOT NULL,
        Approved_By_User_ID  INT           NULL,
        Status               ENUM('PENDING','APPROVED','REJECTED','CANCELLED') NOT NULL DEFAULT 'PENDING',
        Operation_Type       VARCHAR(50)   NOT NULL,
        Target_Entity        VARCHAR(50)   NOT NULL,
        Target_ID            VARCHAR(50)   NULL,
        Request_Payload      JSON          NOT NULL,
        Reason_For_Change    VARCHAR(500)  NULL,
        Approval_Reason      VARCHAR(500)  NULL,
        Electronic_Signature JSON          NULL,
        Created_At           DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
        Updated_At           DATETIME      NULL ON UPDATE CURRENT_TIMESTAMP,
        Expires_At           DATETIME      NULL,
        PRIMARY KEY (Approval_Request_ID),
        INDEX idx_apr_status (Status),
        INDEX idx_apr_requested_by (Requested_By_User_ID),
        INDEX idx_apr_approved_by (Approved_By_User_ID),
        INDEX idx_apr_operation_target (Operation_Type, Target_Entity, Target_ID),
        CONSTRAINT fk_apr_requested_by FOREIGN KEY (Requested_By_User_ID) REFERENCES user_master(User_ID),
        CONSTRAINT fk_apr_approved_by  FOREIGN KEY (Approved_By_User_ID)  REFERENCES user_master(User_ID)
      )
    `,
  },
  {
    id: '009',
    name: 'Enrich refresh_token with session metadata',
    sql: `
      ALTER TABLE refresh_token
        ADD COLUMN IP_Address            VARCHAR(45)   NULL AFTER Device_Info,
        ADD COLUMN Browser               VARCHAR(100)  NULL AFTER IP_Address,
        ADD COLUMN OS                    VARCHAR(100)  NULL AFTER Browser,
        ADD COLUMN Platform              VARCHAR(50)   NULL AFTER OS,
        ADD COLUMN Device_Label          VARCHAR(200)  NULL AFTER Platform,
        ADD COLUMN Revoked_At            DATETIME      NULL AFTER Last_Activity_At,
        ADD COLUMN Revoked_By            VARCHAR(50)   NULL AFTER Revoked_At,
        ADD COLUMN Revoked_By_User_ID    INT           NULL AFTER Revoked_By,
        ADD COLUMN Session_Duration_Sec  INT           NULL AFTER Revoked_By_User_ID,
        ADD INDEX idx_rt_revoked_at      (Revoked_At),
        ADD INDEX idx_rt_revoked_by      (Revoked_By_User_ID),
        ADD INDEX idx_rt_browser         (Browser),
        ADD INDEX idx_rt_platform        (Platform)
    `,
  },
  {
    id: '010',
    name: 'Add audit hash columns, verification_history table, and backfill hash chain',
    sql: fs.readFileSync(path.resolve(__dirname, '010_add_audit_hash_and_verification.sql'), 'utf8'),
  },
  {
    id: '013',
    name: 'Create manager_override_log table',
    sql: fs.readFileSync(path.resolve(__dirname, '013_create_manager_override_log.sql'), 'utf8'),
  },
  {
    id: '022',
    name: 'Create Equipment Qualification & Validation tables (4 tables + attachment + view)',
    sql: fs.readFileSync(path.resolve(__dirname, '022_create_qualification_tables.sql'), 'utf8'),
  },
  {
    id: '024',
    name: 'Add calibration-specific columns and calibration equipment status view',
    sql: fs.readFileSync(path.resolve(__dirname, '024_create_calibration_columns.sql'), 'utf8'),
  },
  {
    id: '026',
    name: 'Add PM-specific columns, pm_part table, pm_consumable table, and PM equipment status view',
    sql: fs.readFileSync(path.resolve(__dirname, '026_create_pm_tables.sql'), 'utf8'),
  },
  {
    id: '028',
    name: 'Create Change Control tables (change_request, related_record, timeline)',
    sql: fs.readFileSync(path.resolve(__dirname, '028_create_change_control_tables.sql'), 'utf8'),
  },
  {
    id: '030',
    name: 'Create Deviation Management tables (deviation_category_master, deviation_sequence, deviation, timeline, related_record)',
    sql: fs.readFileSync(path.resolve(__dirname, '030_create_deviation_tables.sql'), 'utf8'),
  },
  {
    id: '032',
    name: 'Create CAPA Management tables (capa_type_master, capa_sequence, capa, capa_task, capa_timeline, capa_related_record)',
    sql: fs.readFileSync(path.resolve(__dirname, '032_create_capa_tables.sql'), 'utf8'),
  },
  {
    id: '034',
    name: 'Create Risk Management tables (risk_threshold_config, risk_type_master, risk_sequence, risk_assessment, risk_review_history, risk_mitigation_task, risk_timeline, risk_related_record)',
    sql: fs.readFileSync(path.resolve(__dirname, '034_create_risk_tables.sql'), 'utf8'),
  },
  {
    id: '049',
    name: 'Create Document Management System tables',
    sql: fs.readFileSync(path.resolve(__dirname, '049_create_dms_tables.sql'), 'utf8'),
  },
  {
    id: '051',
    name: 'DMS Version Control schema extensions',
    sql: fs.readFileSync(path.resolve(__dirname, '051_create_dms_version_control_columns.sql'), 'utf8'),
  },
  {
    id: '052',
    name: 'DMS Version Control stored procedures',
    sql: fs.readFileSync(path.resolve(__dirname, '052_create_sp_dms_version_control.sql'), 'utf8'),
  },
  {
    id: '053',
    name: 'DMS Review Workflow stored procedures',
    sql: fs.readFileSync(path.resolve(__dirname, '053_create_sp_dms_review_workflow.sql'), 'utf8'),
  },
  {
    id: '057',
    name: 'Create operator_delegation and delegation_history tables',
    sql: fs.readFileSync(path.resolve(__dirname, '057_create_delegation_tables.sql'), 'utf8'),
  },
  {
    id: '058',
    name: 'Create user_session table',
    sql: fs.readFileSync(path.resolve(__dirname, '058_create_user_session.sql'), 'utf8'),
  },
  {
    id: '059',
    name: 'Add Session_ID FK to refresh_token with best-effort backfill',
    sql: fs.readFileSync(path.resolve(__dirname, '059_add_session_id_to_refresh_token.sql'), 'utf8'),
  },
  {
    id: '060',
    name: 'Create session_event audit table',
    sql: fs.readFileSync(path.resolve(__dirname, '060_create_session_event.sql'), 'utf8'),
  },
  {
    id: '061',
    name: 'Create active_sessions view',
    sql: fs.readFileSync(path.resolve(__dirname, '061_create_active_sessions_view.sql'), 'utf8'),
  },
];

async function run() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 3306,
    database: process.env.DB_NAME || 'pblms',
    user: process.env.DB_USER || 'pblms_app',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
    connectTimeout: 10000,
  });

  for (const migration of migrations) {
    logger.info(`Running migration ${migration.id}: ${migration.name}`);
    try {
      await conn.query(migration.sql);
      logger.info(`Migration ${migration.id} completed successfully`);
    } catch (err) {
      if (err.errno === 1060) {
        logger.info(`Migration ${migration.id} already applied (columns exist)`);
      } else if (err.errno === 1061) {
        logger.info(`Migration ${migration.id} already applied (constraint/column exists)`);
      } else {
        logger.error(`Migration ${migration.id} failed`, { error: err.message });
        await conn.end();
        throw err;
      }
    }
  }
  await conn.end();
}

run().catch(() => process.exit(1));
