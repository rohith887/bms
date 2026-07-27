const mysql = require('mysql2/promise');
(async () => {
  const conn = await mysql.createConnection({
    host: '172.16.10.54', port: 3306, database: 'binmanager',
    user: 'binmanager', password: 'B!nM@nage&336',
  });

  const sps = [
    'sp_validate_workflow_transition',
    'sp_acquire_lock',
    'sp_release_lock',
    'sp_insert_loading_record',
    'sp_insert_unloading_record',
    'sp_start_cleaning',
    'sp_complete_cleaning',
    'sp_start_qa',
  ];

  for (const name of sps) {
    console.log('\n=== ' + name + ' ===');
    const [rows] = await conn.query("SHOW CREATE PROCEDURE " + name);
    if (rows.length) {
      const body = rows[0]['Create Procedure'];
      // Just print first 200 chars to get params
      const paramEnd = body.indexOf(')') + 1;
      console.log(body.substring(0, Math.min(paramEnd + 100, body.length)));
      console.log('...');
    }
  }

  // Check operation_session schema
  console.log('\n=== operation_session ===');
  const [osc] = await conn.query("SHOW CREATE TABLE operation_session");
  if (osc.length) console.log(osc[0]['Create Table']);

  await conn.end();
})();
