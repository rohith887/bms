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
    console.log('\n========== ' + name + ' ==========');
    const [rows] = await conn.query("SHOW CREATE PROCEDURE " + name);
    if (rows.length) {
      console.log(rows[0]['Create Procedure']);
    }
  }

  // Also get all transition_master rows
  console.log('\n========== transition_master ==========');
  const [tr] = await conn.query("SELECT * FROM transition_master ORDER BY From_Status, To_Status");
  console.table(tr);

  await conn.end();
})();
