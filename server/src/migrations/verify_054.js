const mysql = require('mysql2/promise');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') });

async function run() {
  const c = await mysql.createConnection({
    host: process.env.DB_HOST, port: parseInt(process.env.DB_PORT) || 3306,
    database: process.env.DB_NAME, user: process.env.DB_USER, password: process.env.DB_PASSWORD,
    multipleStatements: true,
  });

  // Call the SP with no filters, page 1, size 100
  const [results] = await c.query(
    'CALL sp_get_audit_log(NULL,NULL,NULL,NULL,NULL,NULL,1,100,@s,@e,@m)'
  );
  const [out] = await c.query('SELECT @s AS s, @e AS e, @m AS m');
  console.log('SP success:', out[0].s, '  error:', out[0].e ?? 'none');

  const rows = Array.isArray(results) ? results.filter(r => Array.isArray(r))[0] || [] : [];
  console.log('Total rows returned:', rows.length);

  // Check new columns exist
  if (rows.length > 0) {
    const sample = rows[0];
    const newCols = ['Loading_ID', 'Material_Name', 'Batch_Number', 'Bay_Name', 'Tank_Name'];
    const present = newCols.filter(k => k in sample);
    const missing = newCols.filter(k => !(k in sample));
    console.log('New columns present:', present.join(', '));
    if (missing.length) console.log('MISSING columns:', missing.join(', '));
  }

  // Show one row per action type, focusing on the new fields
  const actions = ['START_LOADING','COMPLETE_LOADING','START_UNLOADING','COMPLETE_UNLOADING',
                   'START_CLEANING','COMPLETE_CLEANING','START_QA','COMPLETE_QA_PASS','COMPLETE_QA_FAIL'];
  const seen = new Set();

  console.log('\n' + '='.repeat(100));
  console.log('Action'.padEnd(22), 'Entity'.padEnd(20), 'Target_ID'.padEnd(10),
              'Loading_ID'.padEnd(12), 'Material'.padEnd(28), 'Bay'.padEnd(20), 'Tank'.padEnd(24), 'Batch');
  console.log('-'.repeat(140));

  for (const row of rows) {
    const at = row.Action_Type;
    if (!actions.includes(at) || seen.has(at)) continue;
    seen.add(at);
    console.log(
      at.padEnd(22),
      (row.Target_Entity || '').padEnd(20),
      String(row.Target_ID ?? '').padEnd(10),
      String(row.Loading_ID ?? '—').padEnd(12),
      (row.Material_Name || '—').padEnd(28),
      (row.Bay_Name || '—').padEnd(20),
      (row.Tank_Name || '—').padEnd(24),
      row.Batch_Number || '—'
    );
  }

  // Count enriched vs null per action type
  console.log('\n' + '='.repeat(60));
  console.log('Coverage summary (Material_Name filled / total):');
  const byAction = {};
  for (const row of rows) {
    const at = row.Action_Type;
    if (!byAction[at]) byAction[at] = { total: 0, filled: 0 };
    byAction[at].total++;
    if (row.Material_Name) byAction[at].filled++;
  }
  for (const [at, stats] of Object.entries(byAction).sort()) {
    const pct = Math.round((stats.filled / stats.total) * 100);
    const bar = '█'.repeat(Math.round(pct / 5)) + '░'.repeat(20 - Math.round(pct / 5));
    console.log(`  ${at.padEnd(24)} ${String(stats.filled).padStart(3)}/${stats.total} ${bar} ${pct}%`);
  }

  await c.end();
}
run().catch(e => { console.error(e.message); process.exit(1); });
