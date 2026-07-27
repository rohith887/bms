const path = require('path');
require('dotenv').config({ path: path.resolve('server/.env') });
const fs = require('fs');
const mysql = require('mysql2/promise');

async function run() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT) || 3306,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    multipleStatements: true,
  });
  console.log('Connected as', process.env.DB_USER);

  // Step 1: Run 034 - Risk tables
  console.log('--- Running Migration 034: Risk Tables ---');
  const sql034 = fs.readFileSync(path.resolve('server/src/migrations/034_create_risk_tables.sql'), 'utf8');
  await conn.query(sql034);
  console.log('Migration 034 completed');

  // Verify tables
  const tables = ['risk_assessment', 'risk_threshold_config', 'risk_type_master',
    'risk_review_history', 'risk_mitigation_task', 'risk_timeline',
    'risk_related_record', 'risk_sequence'];
  for (const t of tables) {
    const [rows] = await conn.query('SHOW TABLES LIKE ?', [t]);
    console.log('  ' + t + ': ' + (rows.length > 0 ? 'OK' : 'MISSING'));
  }

  // Verify seed data
  const [tc] = await conn.query('SELECT COUNT(*) AS cnt FROM risk_threshold_config');
  console.log('  threshold_config seeded rows:', tc[0].cnt);
  const [rt] = await conn.query('SELECT COUNT(*) AS cnt FROM risk_type_master');
  console.log('  risk_type_master seeded rows:', rt[0].cnt);

  // Step 2: Run 035 - Risk stored procedures
  console.log('--- Running Migration 035: Risk Stored Procedures ---');
  const sql035 = fs.readFileSync(path.resolve('server/src/migrations/035_create_sp_risk_operations.sql'), 'utf8');
  await conn.query(sql035);
  console.log('Migration 035 completed');

  // Verify key SPs
  const sps = ['sp_get_risk_level_from_rpn', 'sp_generate_risk_number', 'sp_create_risk',
    'sp_get_risk', 'sp_list_risks', 'sp_submit_assessment', 'sp_plan_mitigation',
    'sp_implement_mitigation', 'sp_review_residual_risk', 'sp_accept_risk',
    'sp_reject_risk', 'sp_start_monitoring', 'sp_perform_risk_review',
    'sp_close_risk', 'sp_cancel_risk', 'sp_reopen_risk',
    'sp_create_risk_task', 'sp_complete_risk_task', 'sp_skip_risk_task',
    'sp_add_risk_related_record', 'sp_remove_risk_related_record',
    'sp_get_risk_dashboard_kpis', 'sp_get_risk_heat_map',
    'sp_get_risk_trend_report', 'sp_get_risk_upcoming_reviews',
    'sp_get_risk_review_history', 'sp_manage_risk_threshold', 'sp_manage_risk_type'];
  for (const sp of sps) {
    const [rows] = await conn.query("SELECT ROUTINE_NAME FROM information_schema.ROUTINES WHERE ROUTINE_SCHEMA = ? AND ROUTINE_NAME = ?", [process.env.DB_NAME, sp]);
    console.log('  ' + sp + ': ' + (rows.length > 0 ? 'OK' : 'MISSING'));
  }

  await conn.end();
  console.log('All risk migrations completed successfully.');
}
run().catch(e => { console.error('FAIL:', e.message); process.exit(1); });
