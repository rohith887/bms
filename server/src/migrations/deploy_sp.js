const mysql = require('mysql2/promise');
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') });

async function run() {
  console.log('Connecting...');
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT) || 3306,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    multipleStatements: true,
  });
  console.log('Connected.');

  // Migration 006 only (re-deploy after column name fix)
  console.log('Running migration 006...');
  const sql6 = fs.readFileSync(path.resolve(__dirname, '006_create_sp_cycle_record.sql'), 'utf8');
  await conn.query(sql6);
  console.log('Migration 006 done.');

  // Verify
  const [rows] = await conn.query("SHOW PROCEDURE STATUS WHERE Db='binmanager'");
  const names = rows.map(r => r.Name).sort();
  console.log('Procedures:', names.join(', '));

  await conn.end();
  console.log('Done.');
}

run().catch(err => {
  console.error('FAILED:', err.message);
  process.exit(1);
});
