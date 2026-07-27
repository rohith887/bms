const mysql = require('mysql2/promise');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') });

async function run() {
  const c = await mysql.createConnection({
    host: process.env.DB_HOST, port: parseInt(process.env.DB_PORT) || 3306,
    database: process.env.DB_NAME, user: process.env.DB_USER, password: process.env.DB_PASSWORD,
    multipleStatements: true,
  });

  const binActions = [
    'START_LOADING','COMPLETE_LOADING',
    'START_UNLOADING','COMPLETE_UNLOADING',
    'START_CLEANING','COMPLETE_CLEANING',
    'START_QA','COMPLETE_QA','COMPLETE_QA_PASS','COMPLETE_QA_FAIL'
  ];

  console.log('=== One representative row per action type ===\n');
  console.log('Action'.padEnd(22), 'Entity'.padEnd(20), 'T_ID'.padEnd(6),
              'L_ID'.padEnd(6), 'Material'.padEnd(25), 'Bay'.padEnd(18), 'Tank'.padEnd(22), 'Batch');
  console.log('-'.repeat(130));

  for (const action of binActions) {
    // Call SP filtered by action_type, page 1, size 25
    const [results] = await c.query(
      'CALL sp_get_audit_log(NULL,?,NULL,NULL,NULL,NULL,1,25,@s,@e,@m)',
      [action]
    );
    const rows = Array.isArray(results) ? results.filter(r => Array.isArray(r))[0] || [] : [];

    // Show first row (most recent)
    if (rows.length === 0) {
      console.log(action.padEnd(22), '(no rows)');
      continue;
    }
    const r = rows[0];
    const mat  = r.Material_Name || '—';
    const bay  = r.Bay_Name      || '—';
    const tank = r.Tank_Name     || '—';
    const bat  = r.Batch_Number  || '—';
    const lid  = r.Loading_ID    ?? '—';
    console.log(
      action.padEnd(22),
      (r.Target_Entity || '').padEnd(20),
      String(r.Target_ID ?? '').padEnd(6),
      String(lid).padEnd(6),
      mat.padEnd(25),
      bay.padEnd(18),
      tank.padEnd(22),
      bat
    );

    // Coverage across all rows for this action
    const [cnt] = await c.query(
      'CALL sp_get_audit_log(NULL,?,NULL,NULL,NULL,NULL,1,100,@s,@e,@m)', [action]
    );
    const allRows = Array.isArray(cnt) ? cnt.filter(r => Array.isArray(r))[0] || [] : [];
    const filled  = allRows.filter(r => r.Material_Name).length;
    const pct = allRows.length ? Math.round((filled / allRows.length) * 100) : 0;
    console.log(' '.repeat(22), `Coverage: ${filled}/${allRows.length} = ${pct}%`);
  }

  // Also verify orphaned rows still appear (not excluded)
  console.log('\n=== Orphaned row check — COMPLETE_LOADING Target_ID=38 ===');
  const [orphan] = await c.query(
    'CALL sp_get_audit_log(NULL,?,NULL,38,NULL,NULL,1,25,@s,@e,@m)', ['COMPLETE_LOADING']
  );
  const orphanRows = Array.isArray(orphan) ? orphan.filter(r => Array.isArray(r))[0] || [] : [];
  if (orphanRows.length) {
    const o = orphanRows[0];
    console.log('Row still visible:', o.Audit_ID,
      '  Material_Name:', o.Material_Name ?? 'NULL (expected — orphaned record)',
      '  Bay_Name:', o.Bay_Name ?? 'NULL');
  } else {
    console.log('⚠  Orphaned row NOT returned — check WHERE clause');
  }

  await c.end();
}
run().catch(e => { console.error(e.message); process.exit(1); });
