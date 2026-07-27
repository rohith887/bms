const http = require('http');

function get(path) {
  return new Promise((resolve, reject) => {
    const req = http.get({ hostname: '172.16.11.240', port: 3000, path, headers: { 'Authorization': 'Bearer test' } }, res => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => resolve({ status: res.statusCode, data }));
    });
    req.on('error', reject);
    req.end();
  });
}

async function main() {
  // Test reports API
  console.log('=== Cycle History Report ===');
  const r1 = await get('/api/v1/reports/bin-lifecycle?page=1&pageSize=25');
  console.log('Status:', r1.status);
  const j1 = JSON.parse(r1.data);
  if (j1.success) {
    console.log('Total records:', j1.data.total_count || j1.data.length);
    console.log('First:', JSON.stringify(j1.data[0] || j1.data.records?.[0] || j1.data.slice(0,1)));
  } else {
    console.log('Error:', j1.message);
  }

  console.log('\n=== Operator Performance Report ===');
  const r2 = await get('/api/v1/reports/user-activity?page=1&pageSize=25');
  console.log('Status:', r2.status);
  const j2 = JSON.parse(r2.data);
  if (j2.success) {
    console.log('Total records:', j2.data.total_count || j2.data.length);
    console.log('First:', JSON.stringify(j2.data[0] || j2.data.records?.[0] || j2.data.slice(0,1)));
  } else {
    console.log('Error:', j2.message);
  }
}

main().catch(console.error);
