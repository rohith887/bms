const path = require('path');
const fs = require('fs');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') });
const logger = require('../utils/logger');

const migrations = [
  {
    id: '006',
    name: 'Create sp_create_cycle_record',
    file: '006_create_sp_cycle_record.sql',
  },
  {
    id: '007',
    name: 'Modify sp_complete_qa to create cycle records on PASS',
    file: '007_modify_sp_complete_qa.sql',
  },
  {
    id: '008b',
    name: 'Create sp_reject_bin stored procedure',
    file: '008_create_sp_reject_bin.sql',
  },
  {
    id: '009',
    name: 'Create session operation stored procedures',
    file: '009_create_sp_session_operations.sql',
  },
  {
    id: '010',
    name: 'Create alert operation stored procedures',
    file: '010_create_sp_alert_operations.sql',
  },
  {
    id: '011',
    name: 'Create user operation stored procedures',
    file: '011_create_sp_user_operations.sql',
  },
  {
    id: '012',
    name: 'Create report exceptions stored procedure',
    file: '012_create_sp_report_operations.sql',
  },
  {
    id: '013',
    name: 'Create QA dashboard stored procedure',
    file: '013_create_sp_qa_dashboard_operations.sql',
  },
  {
    id: '014',
    name: 'Create QA queue stored procedure',
    file: '014_create_sp_qa_queue_operations.sql',
  },
  {
    id: '015',
    name: 'Create QA workspace stored procedure',
    file: '015_create_sp_qa_workspace_operations.sql',
  },
  {
    id: '016',
    name: 'Create audit operation stored procedures',
    file: '016_create_sp_audit_operations.sql',
  },
  {
    id: '017',
    name: 'Create bin operation stored procedures',
    file: '017_create_sp_bin_operations.sql',
  },
  {
    id: '018',
    name: 'Create approval operation stored procedures',
    file: '018_create_sp_approval_operations.sql',
  },
  {
    id: '020',
    name: 'Create auth session management stored procedures',
    file: '020_create_sp_auth_session_operations.sql',
  },
  {
    id: '021',
    name: 'Create audit integrity stored procedures',
    file: '021_create_sp_audit_integrity.sql',
  },
  {
    id: '023',
    name: 'Create qualification stored procedures',
    file: '023_create_sp_qualification_operations.sql',
  },
  {
    id: '025',
    name: 'Create calibration stored procedures',
    file: '025_create_sp_calibration_operations.sql',
  },
  {
    id: '027',
    name: 'Create PM stored procedures',
    file: '027_create_sp_pm_operations.sql',
  },
  {
    id: '029',
    name: 'Create Change Control stored procedures',
    file: '029_create_sp_change_control_operations.sql',
  },
  {
    id: '031',
    name: 'Create Deviation stored procedures',
    file: '031_create_sp_deviation_operations.sql',
  },
  {
    id: '033',
    name: 'Create CAPA stored procedures',
    file: '033_create_sp_capa_operations.sql',
  },
  {
    id: '035',
    name: 'Create Risk Management stored procedures (ICH Q9)',
    file: '035_create_sp_risk_operations.sql',
  },
  {
    id: '036',
    name: 'Create auth core stored procedures (login, refresh, logout)',
    file: '036_create_sp_auth_core.sql',
  },
  {
    id: '037',
    name: 'Create master management stored procedures (bay, tank, material)',
    file: '037_create_sp_master_management.sql',
  },
  {
    id: '038',
    name: 'Create user management stored procedures',
    file: '038_create_sp_user_operations.sql',
  },
  {
    id: '039',
    name: 'Create bin registration stored procedure',
    file: '039_create_sp_bin_registration.sql',
  },
  {
    id: '040',
    name: 'Create workflow core stored procedures (validate, lock, history)',
    file: '040_create_sp_workflow_core.sql',
  },
  {
    id: '041',
    name: 'Create cleaning operations stored procedures',
    file: '041_create_sp_cleaning_operations.sql',
  },
  {
    id: '042',
    name: 'Create QA operations stored procedures',
    file: '042_create_sp_qa_operations.sql',
  },
  {
    id: '043',
    name: 'Create loading operations stored procedures',
    file: '043_create_sp_loading_operations.sql',
  },
  {
    id: '044',
    name: 'Create unloading operations stored procedures',
    file: '044_create_sp_unloading_operations.sql',
  },
  {
    id: '045',
    name: 'Create dashboard operations stored procedures',
    file: '045_create_sp_dashboard_operations.sql',
  },
  {
    id: '046',
    name: 'Create report operations stored procedure',
    file: '046_create_sp_report_operations.sql',
  },
  {
    id: '047',
    name: 'Create bin summary stored procedure',
    file: '047_create_sp_bin_summary.sql',
  },
  {
    id: '050',
    name: 'Create DMS stored procedures',
    file: '050_create_sp_dms_operations.sql',
  },
  {
    id: '057',
    name: 'Create operator delegation tables',
    file: '057_create_delegation_tables.sql',
  },
];

async function run() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT) || 3306,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    multipleStatements: true,
  });

  for (const migration of migrations) {
    logger.info(`Running migration ${migration.id}: ${migration.name}`);
    const sql = fs.readFileSync(path.resolve(__dirname, migration.file), 'utf8');
    try {
      await connection.query(sql);
      logger.info(`Migration ${migration.id} completed successfully`);
    } catch (err) {
      logger.error(`Migration ${migration.id} failed`, { error: err.message });
      throw err;
    }
  }

  await connection.end();
}

run().catch(() => process.exit(1));
