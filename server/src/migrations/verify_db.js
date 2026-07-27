const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') });

const expectedTables = [
  'alert_log','approval_request','attachment','audit_log','bay_master',
  'bin_category_master','bin_history','bin_master','bin_type_master',
  'capa','capa_related_record','capa_sequence','capa_task','capa_timeline','capa_type_master',
  'cc_sequence','change_request','change_request_related_record','change_request_timeline',
  'cleaning_record','cycle_record',
  'deviation','deviation_category_master','deviation_related_record','deviation_sequence','deviation_timeline',
  'loading_record','lock_table','material_master','operation_session',
  'pm_consumable','pm_part',
  'qa_record','qualification','qualification_criteria_result','qualification_template','qualification_template_criteria',
  'refresh_token',
  'risk_assessment','risk_mitigation_task','risk_related_record','risk_review_history',
  'risk_sequence','risk_threshold_config','risk_timeline','risk_type_master',
  'tank_master','unloading_record','user_master','verification_history'
];

const expectedSPs = [
  'sp_reject_bin',
  // calibration
  'sp_create_cal_template','sp_update_cal_template','sp_list_cal_templates','sp_get_cal_template','sp_deactivate_cal_template',
  'sp_create_calibration','sp_get_calibration','sp_list_calibrations','sp_submit_calibration','sp_start_calibration',
  'sp_submit_cal_for_approval','sp_complete_calibration','sp_reject_calibration','sp_make_cal_effective',
  'sp_cancel_calibration','sp_reopen_calibration','sp_schedule_recal',
  'sp_get_calibration_dashboard_kpis','sp_get_calibrations_due','sp_get_calibrations_due_for_expiry',
  'sp_get_equipment_cal_history','sp_auto_expire_calibrations','sp_schedule_next_calibration',
  // pm
  'sp_create_pm_template','sp_update_pm_template','sp_list_pm_templates','sp_get_pm_template','sp_deactivate_pm_template',
  'sp_create_pm','sp_get_pm','sp_list_pms','sp_submit_pm','sp_start_pm',
  'sp_submit_pm_for_approval','sp_complete_pm','sp_reject_pm','sp_cancel_pm','sp_reopen_pm',
  'sp_get_pm_dashboard_kpis','sp_get_equipment_pm_history','sp_get_pms_due','sp_schedule_next_pm',
  'sp_get_pm_parts_and_consumables','sp_add_pm_part','sp_remove_pm_part','sp_add_pm_consumable','sp_remove_pm_consumable',
  // change control
  'sp_create_change_request','sp_get_change_request','sp_list_change_requests','sp_update_change_request','sp_delete_change_request',
  'sp_submit_change_request','sp_perform_impact_assessment','sp_perform_risk_assessment',
  'sp_submit_change_for_approval','sp_approve_change_request','sp_reject_change_request',
  'sp_start_implementation','sp_complete_implementation','sp_complete_verification',
  'sp_complete_effectiveness_review','sp_cancel_change_request',
  'sp_get_change_timeline','sp_add_related_record','sp_remove_related_record','sp_get_change_dashboard_kpis',
  // deviation
  'sp_create_deviation','sp_get_deviation','sp_list_deviations','sp_update_deviation','sp_delete_deviation',
  'sp_report_deviation','sp_qa_review_deviation','sp_start_investigation',
  'sp_complete_rca','sp_define_corrective_action','sp_mark_capa_created',
  'sp_submit_for_verification','sp_approve_deviation','sp_reject_deviation',
  'sp_close_deviation','sp_cancel_deviation',
  'sp_get_deviation_timeline','sp_add_deviation_related_record','sp_remove_deviation_related_record',
  'sp_get_deviation_dashboard_kpis','sp_manage_deviation_category',
  // capa
  'sp_create_capa','sp_get_capa','sp_list_capas','sp_update_capa','sp_delete_capa',
  'sp_assign_capa','sp_confirm_root_cause','sp_define_action_plan',
  'sp_submit_for_approval','sp_approve_capa','sp_reject_capa',
  'sp_effectiveness_review','sp_reopen_capa','sp_close_capa','sp_cancel_capa',
  'sp_get_capa_timeline','sp_get_capa_tasks',
  'sp_create_capa_task','sp_update_capa_task','sp_delete_capa_task',
  'sp_add_capa_related_record','sp_remove_capa_related_record','sp_get_capa_dashboard_kpis','sp_manage_capa_type',
  // core operational (already in DB, just verify)
  'sp_login','sp_logout','sp_refresh_token',
  'sp_list_bins','sp_get_bin','sp_register_bin','sp_scan_bin',
  'sp_insert_loading_record','sp_insert_unloading_record',
  'sp_start_cleaning','sp_complete_cleaning',
  'sp_start_qa','sp_complete_qa',
  'sp_generate_dashboard_metrics','sp_get_admin_kpis',
  'sp_generate_report','sp_get_bin_summary',
  'sp_create_qualification','sp_get_qualification','sp_list_qualifications',
  'sp_create_risk','sp_get_risk','sp_list_risks',
];

async function verify() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT) || 3306,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
  });

  const [tables] = await conn.query('SHOW TABLES');
  const liveTables = tables.map(r => Object.values(r)[0]);
  const [spRows] = await conn.query('SHOW PROCEDURE STATUS WHERE Db = DATABASE()');
  const liveSPs = spRows.map(r => r.Name);

  const missingTables = expectedTables.filter(t => !liveTables.includes(t));
  const missingSPs = [...new Set(expectedSPs)].filter(sp => !liveSPs.includes(sp));

  console.log('=== DATABASE PARITY REPORT ===');
  console.log('Total tables:', liveTables.length, '| Total SPs:', liveSPs.length);
  console.log('');

  if (missingTables.length === 0) {
    console.log('[PASS] All', expectedTables.length, 'expected tables present');
  } else {
    console.log('[FAIL] Missing tables:', missingTables.length);
    missingTables.forEach(t => console.log('  - ' + t));
  }

  if (missingSPs.length === 0) {
    console.log('[PASS] All', expectedSPs.length, 'expected stored procedures present');
  } else {
    console.log('[FAIL] Missing SPs:', missingSPs.length);
    missingSPs.forEach(sp => console.log('  - ' + sp));
  }

  const parity = missingTables.length === 0 && missingSPs.length === 0;
  console.log('');
  console.log('DATABASE PARITY:', parity ? '100% COMPLETE' : 'INCOMPLETE');

  await conn.end();
  process.exit(parity ? 0 : 1);
}

verify().catch(e => { console.error('Error:', e.message); process.exit(1); });
