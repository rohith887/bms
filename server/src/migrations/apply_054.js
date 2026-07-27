const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') });

async function run() {
  const c = await mysql.createConnection({
    host: process.env.DB_HOST, port: parseInt(process.env.DB_PORT) || 3306,
    database: process.env.DB_NAME, user: process.env.DB_USER, password: process.env.DB_PASSWORD,
    multipleStatements: true,
  });

  const sql = fs.readFileSync(path.resolve(__dirname, '054_enrich_sp_get_audit_log.sql'), 'utf8');
  await c.query(sql);
  console.log('✅ Migration 054 applied.');

  const [rows] = await c.query("SHOW PROCEDURE STATUS WHERE Db=DATABASE() AND Name='sp_get_audit_log'");
  console.log('Procedure:', rows[0]?.Name, '  Modified:', rows[0]?.Modified);

  await c.end();
}
run().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
