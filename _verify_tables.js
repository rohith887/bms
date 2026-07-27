const pool = require('./server/src/config/database');
async function check() {
  const tables = [
    'risk_assessment', 'risk_threshold_config', 'risk_type_master',
    'risk_review_history', 'risk_mitigation_task', 'risk_timeline',
    'risk_related_record', 'risk_sequence'
  ];
  for (const t of tables) {
    const [rows] = await pool.query('SHOW TABLES LIKE ?', [t]);
    console.log(t + ' exists:', rows.length > 0);
  }
  // Check thresholds seeded
  const [tc] = await pool.query('SELECT COUNT(*) AS cnt FROM risk_threshold_config');
  console.log('threshold_config rows:', tc[0].cnt);
  const [rt] = await pool.query('SELECT COUNT(*) AS cnt FROM risk_type_master');
  console.log('risk_type_master rows:', rt[0].cnt);
  await pool.end();
}
check().catch(e => { console.error(e.message); process.exit(1); });
