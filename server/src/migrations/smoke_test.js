/**
 * PAMS RC1 Smoke Test
 * Prefix: /api/v1/
 * Tests every module that had missing DB objects.
 */
const http = require('http');
require('dotenv').config({ path: require('path').resolve(__dirname, '..', '..', '.env') });

const HOST = 'localhost';
const PORT = parseInt(process.env.PORT) || 3000;

function request(method, path, body, token) {
  return new Promise((resolve) => {
    const payload = body ? JSON.stringify(body) : null;
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = 'Bearer ' + token;
    if (payload) headers['Content-Length'] = Buffer.byteLength(payload);

    const req = http.request({ hostname: HOST, port: PORT, path, method, headers }, (res) => {
      let data = '';
      res.on('data', d => data += d);
      res.on('end', () => {
        let json;
        try { json = JSON.parse(data); } catch { json = { raw: data.substring(0, 100) }; }
        resolve({ status: res.statusCode, body: json });
      });
    });
    req.on('error', (e) => resolve({ status: 0, error: e.message }));
    if (payload) req.write(payload);
    req.end();
  });
}

function pass(status) { return status >= 200 && status < 400; }

async function run() {
  const results = [];
  const log = (label, method, path, status, detail) => {
    const ok = pass(status);
    const line = `${ok ? 'PASS' : 'FAIL'} [${status}] ${method} ${path}${detail ? '  // ' + detail : ''}`;
    results.push({ ok, line });
    console.log(line);
  };

  // ── LOGIN ──────────────────────────────────────────────────────────────────
  console.log('\n=== AUTHENTICATION ===');
  const loginRes = await request('POST', '/api/v1/auth/login', { username: 'admin', password: 'admin123' }, null);
  log('Login', 'POST', '/api/v1/auth/login', loginRes.status);

  const token = loginRes.body?.data?.accessToken;
  if (!token) {
    console.error('Cannot continue — login failed. Response:', JSON.stringify(loginRes.body).substring(0, 200));
    process.exit(1);
  }

  // ── DASHBOARD ─────────────────────────────────────────────────────────────
  console.log('\n=== DASHBOARD ===');
  const d1 = await request('GET', '/api/v1/dashboard', null, token);
  log('Dashboard metrics', 'GET', '/api/v1/dashboard', d1.status);

  const d2 = await request('GET', '/api/v1/dashboard/admin', null, token);
  log('Admin dashboard', 'GET', '/api/v1/dashboard/admin', d2.status);

  // ── QUALIFICATION ─────────────────────────────────────────────────────────
  console.log('\n=== QUALIFICATION ===');
  const q1 = await request('GET', '/api/v1/qualification/templates', null, token);
  log('List qual templates', 'GET', '/api/v1/qualification/templates', q1.status);

  const q2 = await request('GET', '/api/v1/qualification/', null, token);
  log('List qualifications', 'GET', '/api/v1/qualification/', q2.status);

  const q3 = await request('GET', '/api/v1/qualification/dashboard/kpis', null, token);
  log('Qualification KPIs', 'GET', '/api/v1/qualification/dashboard/kpis', q3.status);

  // ── CALIBRATION ───────────────────────────────────────────────────────────
  console.log('\n=== CALIBRATION ===');
  const c1 = await request('GET', '/api/v1/calibration/templates', null, token);
  log('List cal templates', 'GET', '/api/v1/calibration/templates', c1.status);

  const c2 = await request('GET', '/api/v1/calibration/', null, token);
  log('List calibrations', 'GET', '/api/v1/calibration/', c2.status);

  const c3 = await request('GET', '/api/v1/calibration/dashboard/kpis', null, token);
  log('Calibration KPIs', 'GET', '/api/v1/calibration/dashboard/kpis', c3.status);

  const c4 = await request('GET', '/api/v1/calibration/dashboard/expiring', null, token);
  log('Calibrations expiring', 'GET', '/api/v1/calibration/dashboard/expiring', c4.status);

  // ── PM ────────────────────────────────────────────────────────────────────
  console.log('\n=== PREVENTIVE MAINTENANCE ===');
  const pm1 = await request('GET', '/api/v1/pm/templates', null, token);
  log('List PM templates', 'GET', '/api/v1/pm/templates', pm1.status);

  const pm2 = await request('GET', '/api/v1/pm/', null, token);
  log('List PMs', 'GET', '/api/v1/pm/', pm2.status);

  const pm3 = await request('GET', '/api/v1/pm/dashboard/kpis', null, token);
  log('PM KPIs', 'GET', '/api/v1/pm/dashboard/kpis', pm3.status);

  const pm4 = await request('GET', '/api/v1/pm/dashboard/due', null, token);
  log('PMs due', 'GET', '/api/v1/pm/dashboard/due', pm4.status);

  // ── CHANGE CONTROL ────────────────────────────────────────────────────────
  console.log('\n=== CHANGE CONTROL ===');
  const cc1 = await request('GET', '/api/v1/change-control/', null, token);
  log('List change requests', 'GET', '/api/v1/change-control/', cc1.status);

  const cc2 = await request('GET', '/api/v1/change-control/dashboard/kpis', null, token);
  log('Change Control KPIs', 'GET', '/api/v1/change-control/dashboard/kpis', cc2.status);

  // ── DEVIATION ─────────────────────────────────────────────────────────────
  console.log('\n=== DEVIATION ===');
  const dev1 = await request('GET', '/api/v1/deviation/', null, token);
  log('List deviations', 'GET', '/api/v1/deviation/', dev1.status);

  const dev2 = await request('GET', '/api/v1/deviation/dashboard/kpis', null, token);
  log('Deviation KPIs', 'GET', '/api/v1/deviation/dashboard/kpis', dev2.status);

  // ── CAPA ──────────────────────────────────────────────────────────────────
  console.log('\n=== CAPA ===');
  const capa1 = await request('GET', '/api/v1/capa/', null, token);
  log('List CAPAs', 'GET', '/api/v1/capa/', capa1.status);

  const capa2 = await request('GET', '/api/v1/capa/dashboard/kpis', null, token);
  log('CAPA KPIs', 'GET', '/api/v1/capa/dashboard/kpis', capa2.status);

  // ── RISK ──────────────────────────────────────────────────────────────────
  console.log('\n=== RISK MANAGEMENT ===');
  const r1 = await request('GET', '/api/v1/risk/', null, token);
  log('List risks', 'GET', '/api/v1/risk/', r1.status);

  const r2 = await request('GET', '/api/v1/risk/dashboard/kpis', null, token);
  log('Risk KPIs', 'GET', '/api/v1/risk/dashboard/kpis', r2.status);

  const r3 = await request('GET', '/api/v1/risk/dashboard/heatmap', null, token);
  log('Risk heatmap', 'GET', '/api/v1/risk/dashboard/heatmap', r3.status);

  // ── APPROVAL ──────────────────────────────────────────────────────────────
  console.log('\n=== APPROVAL ===');
  const ap1 = await request('GET', '/api/v1/approval/requests', null, token);
  log('List approval requests', 'GET', '/api/v1/approval/requests', ap1.status);

  // ── BINS (previously working baseline) ────────────────────────────────────
  console.log('\n=== BINS (baseline) ===');
  const b1 = await request('GET', '/api/v1/bins', null, token);
  log('List bins', 'GET', '/api/v1/bins', b1.status);

  // ── REPORTS ───────────────────────────────────────────────────────────────
  console.log('\n=== REPORTS ===');
  const rpt1 = await request('GET', '/api/v1/reports/exceptions', null, token);
  log('Report exceptions', 'GET', '/api/v1/reports/exceptions', rpt1.status);

  // ── SUMMARY ───────────────────────────────────────────────────────────────
  const total = results.length;
  const passed = results.filter(r => r.ok).length;
  const failed = results.filter(r => !r.ok);

  console.log('\n=== SMOKE TEST SUMMARY ===');
  console.log(`PASSED: ${passed}/${total}`);
  if (failed.length > 0) {
    console.log('\nFAILED ENDPOINTS:');
    failed.forEach(r => console.log(' ', r.line));
  } else {
    console.log('ALL ENDPOINTS PASS');
  }

  process.exit(failed.length > 0 ? 1 : 0);
}

run().catch(e => { console.error('Smoke test error:', e.message); process.exit(1); });
