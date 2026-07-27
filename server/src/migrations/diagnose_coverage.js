const mysql = require('mysql2/promise');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') });

async function run() {
  const c = await mysql.createConnection({
    host: process.env.DB_HOST, port: parseInt(process.env.DB_PORT) || 3306,
    database: process.env.DB_NAME, user: process.env.DB_USER, password: process.env.DB_PASSWORD,
    multipleStatements: true,
  });

  // ── Diagnose START_LOADING (bin_master, 48%) ──────────────────────────────
  // The timestamp-correlation join picks the loading_record whose Loading_Start_At
  // is the MAXIMUM that is still <= Event_Timestamp.
  // For the very first loading of a bin, the audit event IS the start —
  // so Loading_Start_At <= Event_Timestamp should match. Check if timestamps
  // stored in audit_log are slightly BEFORE the loading_record timestamp.
  console.log('=== START_LOADING: why is coverage 48%? ===\n');
  const [slRows] = await c.query(`
    SELECT a.Audit_ID, a.Target_ID AS Bin_ID, a.Event_Timestamp AS audit_ts,
           lr.Loading_ID, lr.Loading_Start_At AS lr_ts,
           TIMESTAMPDIFF(SECOND, lr.Loading_Start_At, a.Event_Timestamp) AS diff_sec,
           m.Material_Name
    FROM audit_log a
    LEFT JOIN loading_record lr
      ON lr.Bin_ID = a.Target_ID
     AND lr.Loading_Start_At = (
         SELECT MAX(lr2.Loading_Start_At)
         FROM   loading_record lr2
         WHERE  lr2.Bin_ID = a.Target_ID
           AND  lr2.Loading_Start_At <= a.Event_Timestamp
     )
    LEFT JOIN material_master m ON m.Material_ID = lr.Material_ID
    WHERE a.Action_Type = 'START_LOADING'
    ORDER BY a.Audit_ID
    LIMIT 15
  `);
  console.log('Audit_ID  Bin_ID  audit_ts                  lr_ts                     diff_sec  Material');
  slRows.forEach(r => {
    console.log(
      String(r.Audit_ID).padEnd(10),
      String(r.Bin_ID).padEnd(8),
      String(r.audit_ts?.toISOString?.() || r.audit_ts).padEnd(26),
      String(r.lr_ts?.toISOString?.() || r.lr_ts || 'NULL').padEnd(26),
      String(r.diff_sec ?? 'NULL').padEnd(10),
      r.Material_Name || '— (no match)'
    );
  });

  // ── Check if loading_record.Loading_Start_At is sometimes AFTER audit timestamp ──
  console.log('\n=== Cases where Loading_Start_At > Event_Timestamp (should not correlate) ===');
  const [mismatch] = await c.query(`
    SELECT a.Audit_ID, a.Target_ID AS Bin_ID,
           a.Event_Timestamp, lr.Loading_Start_At,
           TIMESTAMPDIFF(SECOND, a.Event_Timestamp, lr.Loading_Start_At) AS lr_after_audit_by_sec
    FROM audit_log a
    JOIN loading_record lr ON lr.Bin_ID = a.Target_ID
    WHERE a.Action_Type = 'START_LOADING'
      AND lr.Loading_Start_At > a.Event_Timestamp
    LIMIT 10
  `);
  console.log('Rows where lr.Loading_Start_At > audit Event_Timestamp:', mismatch.length);
  mismatch.slice(0,5).forEach(r => console.log(' ', JSON.stringify(r)));

  // ── Diagnose COMPLETE_UNLOADING / QA_Record (orphaned vs timing issue) ────
  console.log('\n=== COMPLETE_UNLOADING NULL rows — is Target_ID in unloading_record? ===');
  const [cu] = await c.query(`
    SELECT a.Audit_ID, a.Target_ID AS Unloading_ID,
           EXISTS(SELECT 1 FROM unloading_record ur WHERE ur.Unloading_ID = a.Target_ID) AS in_ur,
           EXISTS(SELECT 1 FROM loading_record lr WHERE lr.Loading_ID = a.Target_ID) AS in_lr
    FROM audit_log a
    WHERE a.Action_Type = 'COMPLETE_UNLOADING' AND a.Material_Name IS NULL
    LIMIT 5
  `);
  // Note: can't reference SP alias in WHERE — do it in JS
  const [cuRaw] = await c.query(`
    SELECT a.Audit_ID, a.Target_ID AS Unloading_ID,
           (SELECT COUNT(*) FROM unloading_record ur WHERE ur.Unloading_ID = a.Target_ID) AS in_ur
    FROM audit_log a
    WHERE a.Action_Type = 'COMPLETE_UNLOADING'
    LIMIT 30
  `);
  const noMatch = cuRaw.filter(r => r.in_ur == 0);
  console.log('COMPLETE_UNLOADING rows with Target_ID NOT in unloading_record:', noMatch.length, '/', cuRaw.length);
  noMatch.slice(0,3).forEach(r => console.log(' Audit_ID:', r.Audit_ID, 'Target_ID:', r.Unloading_ID));

  // ── Diagnose START_QA / COMPLETE_QA_PASS NULL rows ────────────────────────
  console.log('\n=== START_QA / COMPLETE_QA_PASS NULL rows — Target_ID in qa_record? ===');
  const [qaRaw] = await c.query(`
    SELECT a.Audit_ID, a.Action_Type, a.Target_ID,
           LOWER(a.Target_Entity) AS entity,
           (SELECT COUNT(*) FROM qa_record qr WHERE qr.QA_ID = a.Target_ID) AS in_qa
    FROM audit_log a
    WHERE a.Action_Type IN ('START_QA','COMPLETE_QA_PASS','COMPLETE_QA_FAIL')
      AND LOWER(a.Target_Entity) = 'qa_record'
    LIMIT 30
  `);
  const qaNullJoin = qaRaw.filter(r => r.in_qa == 0);
  console.log('QA rows with Target_ID NOT in qa_record:', qaNullJoin.length, '/', qaRaw.length);
  qaNullJoin.slice(0,3).forEach(r => console.log(' Audit_ID:', r.Audit_ID, 'Target_ID:', r.Target_ID, 'Action:', r.Action_Type));

  // Rows that ARE in qa_record — do they chain through to loading?
  const qaJoined = qaRaw.filter(r => r.in_qa > 0).slice(0,3);
  console.log('\nQA rows that exist in qa_record — chain check:');
  for (const row of qaJoined) {
    const [chain] = await c.query(`
      SELECT qr.QA_ID, qr.Cleaning_ID, cr.Cleaning_ID AS cr_id, cr.Loading_ID,
             lr.Loading_ID AS lr_id, m.Material_Name
      FROM qa_record qr
      LEFT JOIN cleaning_record cr ON cr.Cleaning_ID = qr.Cleaning_ID
      LEFT JOIN loading_record lr ON lr.Loading_ID = cr.Loading_ID
      LEFT JOIN material_master m ON m.Material_ID = lr.Material_ID
      WHERE qr.QA_ID = ?
    `, [row.Target_ID]);
    console.log(' QA_ID:', row.Target_ID, JSON.stringify(chain[0]));
  }

  await c.end();
}
run().catch(e => { console.error(e.message); process.exit(1); });
