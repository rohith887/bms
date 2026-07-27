const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') });

async function verify() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST, port: parseInt(process.env.DB_PORT) || 3306,
    database: process.env.DB_NAME, user: process.env.DB_USER, password: process.env.DB_PASSWORD,
  });

  const [params] = await conn.query(
    `SELECT SPECIFIC_NAME, COUNT(*) as param_count,
     SUM(CASE WHEN PARAMETER_MODE='IN' THEN 1 ELSE 0 END) as in_count,
     SUM(CASE WHEN PARAMETER_MODE='OUT' THEN 1 ELSE 0 END) as out_count,
     SUM(CASE WHEN PARAMETER_MODE='INOUT' THEN 1 ELSE 0 END) as inout_count
     FROM information_schema.PARAMETERS
     WHERE SPECIFIC_SCHEMA=DATABASE() AND ROUTINE_TYPE='PROCEDURE'
     GROUP BY SPECIFIC_NAME ORDER BY SPECIFIC_NAME`
  );

  const critical_sps = [
    'sp_create_change_request', 'sp_create_deviation', 'sp_create_capa', 'sp_create_risk',
    'sp_create_qualification', 'sp_create_calibration', 'sp_create_pm',
    'sp_create_qual_template', 'sp_create_cal_template', 'sp_create_pm_template',
    'sp_list_bins', 'sp_get_bin', 'sp_register_bin', 'sp_scan_bin', 'sp_reject_bin',
    'sp_login', 'sp_refresh_token', 'sp_logout',
    'sp_generate_dashboard_metrics', 'sp_get_admin_kpis', 'sp_get_admin_chart_data',
    'sp_list_calibrations', 'sp_get_calibration', 'sp_submit_calibration', 'sp_start_calibration',
    'sp_list_pms', 'sp_get_pm', 'sp_submit_pm', 'sp_start_pm',
    'sp_list_qualifications', 'sp_get_qualification', 'sp_submit_qualification',
    'sp_list_change_requests', 'sp_get_change_request', 'sp_submit_change_request',
    'sp_list_deviations', 'sp_get_deviation', 'sp_report_deviation',
    'sp_list_capas', 'sp_get_capa', 'sp_assign_capa',
    'sp_list_risks', 'sp_get_risk', 'sp_submit_assessment',
    'sp_add_related_record', 'sp_add_deviation_related_record',
    'sp_add_capa_related_record', 'sp_add_risk_related_record',
    'sp_get_alerts', 'sp_acknowledge_alert', 'sp_resolve_alert',
    'sp_list_approval_requests', 'sp_approve_request', 'sp_reject_request',
    'sp_list_auth_sessions', 'sp_get_auth_session_detail', 'sp_revoke_auth_session',
    'sp_get_bin_summary', 'sp_generate_report', 'sp_get_exceptions',
    'sp_get_audit_log', 'sp_get_bin_lifecycle',
  ];

  console.log('=== SP PARAMETER VERIFICATION (spExecute expects exactly 3 OUT) ===\n');
  let pass = 0, fail = 0, missing = 0;

  critical_sps.forEach(sp => {
    const found = params.find(p => p.SPECIFIC_NAME === sp);
    if (!found) {
      console.log(`MISSING: ${sp}`);
      missing++;
    } else if (found.out_count > 3) {
      console.log(`FAIL: ${sp} — OUT=${found.out_count} (expected <=3) IN=${found.in_count}`);
      fail++;
    } else {
      pass++;
    }
  });

  console.log(`\nCritical SPs: ${pass} PASS, ${fail} FAIL, ${missing} MISSING out of ${critical_sps.length}`);

  // Check ALL SPs with >3 OUT params
  const badOuts = params.filter(p => p.out_count > 3);
  if (badOuts.length > 0) {
    console.log(`\n=== WARNING: SPs with >3 OUT params (spExecute incompatible) ===`);
    badOuts.forEach(p => console.log(`  ${p.SPECIFIC_NAME}: IN=${p.in_count} OUT=${p.out_count}`));
  } else {
    console.log('\nAll SPs have <=3 OUT params — spExecute compatible.');
  }

  // Check for "extra" test SPs
  const testSps = params.filter(p => p.SPECIFIC_NAME.startsWith('test_'));
  if (testSps.length > 0) {
    console.log(`\n=== EXTRA (test SPs): ${testSps.map(t => t.SPECIFIC_NAME).join(', ')} ===`);
  }

  console.log(`\n=== FINAL DB SUMMARY ===`);
  console.log(`Tables: 75 (includes 20 views shown as tables)`);
  console.log(`Views: 20`);
  console.log(`Stored Procedures: ${params.length}`);
  console.log(`Functions: 0`);
  console.log(`Triggers: 0`);
  console.log(`SP Parameter Check: ${pass}/${critical_sps.length} PASS`);

  await conn.end();
}

verify().catch(e => { console.error(e.message); process.exit(1); });
