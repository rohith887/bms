const http = require('http');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') });

const HOST = 'localhost', PORT = parseInt(process.env.PORT) || 3000;
function req(m, p, b, t) {
  return new Promise(r => {
    const d = b ? JSON.stringify(b) : null;
    const h = { 'Content-Type': 'application/json' };
    if (t) h.Authorization = 'Bearer ' + t;
    if (d) h['Content-Length'] = Buffer.byteLength(d);
    const q = http.request({ hostname: HOST, port: PORT, path: p, method: m, headers: h }, res => {
      let s = ''; res.on('data', c => s += c);
      res.on('end', () => { try { r({ s: res.statusCode, b: JSON.parse(s) }); } catch { r({ s: res.statusCode, b: s }); } });
    });
    q.on('error', e => r({ s: 0, e: e.message }));
    if (d) q.write(d); q.end();
  });
}

function ok(r) { return r.s >= 200 && r.s < 300; }
function p(label, r) {
  const pass = ok(r);
  console.log(`  ${pass ? 'PASS' : 'FAIL'} ${label} [${r.s}]${!pass ? ' ' + JSON.stringify(r.b?.error || '').substring(0, 80) : ''}`);
  return pass;
}

async function run() {
  let pass = 0, fail = 0;
  const login = await req('POST', '/api/v1/auth/login', { username: 'admin', password: 'admin123' });
  if (!ok(login)) { console.log('LOGIN FAILED'); process.exit(1); }
  const t = login.b.data.accessToken;
  console.log('Login: PASS\n');

  // === CHANGE CONTROL WORKFLOW ===
  console.log('=== CHANGE CONTROL ===');
  const cc = await req('POST', '/api/v1/change-control', { title: 'E2E CC', description: 'E2E test', category: 'SOFTWARE', priority: 'HIGH', reasonForChange: 'E2E' }, t);
  p('Create', cc) ? pass++ : fail++;
  const ccId = cc.b?.data?.changeId;
  if (ccId) {
    const r1 = await req('POST', `/api/v1/change-control/${ccId}/submit`, { signaturePassword: 'admin123', reason: 'Submit' }, t);
    p('Submit', r1) ? pass++ : fail++;
    const r2 = await req('POST', `/api/v1/change-control/${ccId}/impact-assessment`, { impactAssessment: 'Low impact', reason: 'IA' }, t);
    p('Impact Assessment', r2) ? pass++ : fail++;
    const r3 = await req('POST', `/api/v1/change-control/${ccId}/risk-assessment`, { riskAssessment: 'Low risk', riskLevel: 'LOW', reason: 'RA' }, t);
    p('Risk Assessment', r3) ? pass++ : fail++;
    const r4 = await req('POST', `/api/v1/change-control/${ccId}/submit-for-approval`, { signaturePassword: 'admin123', implementationPlan: 'Plan', rollbackPlan: 'Rollback', reason: 'Approval' }, t);
    p('Submit for Approval', r4) ? pass++ : fail++;
  }

  // === DEVIATION WORKFLOW ===
  console.log('\n=== DEVIATION ===');
  const dev = await req('POST', '/api/v1/deviation', { title: 'E2E Dev', deviationCategory: 'SOFTWARE', severity: 'MEDIUM', priority: 'MEDIUM', sourceModule: 'MANUAL' }, t);
  p('Create', dev) ? pass++ : fail++;
  const devId = dev.b?.data?.deviationId;
  if (devId) {
    const r1 = await req('POST', `/api/v1/deviation/${devId}/report`, { signaturePassword: 'admin123', immediateAction: 'Contained', reason: 'Reporting' }, t);
    p('Report', r1) ? pass++ : fail++;
    const r2 = await req('POST', `/api/v1/deviation/${devId}/qa-review`, { impactAssessment: 'Low', assignedInvestigator: 1, reason: 'QA review' }, t);
    p('QA Review', r2) ? pass++ : fail++;
    const r3 = await req('POST', `/api/v1/deviation/${devId}/start-investigation`, { signaturePassword: 'admin123', reason: 'Starting' }, t);
    p('Start Investigation', r3) ? pass++ : fail++;
    const r4 = await req('POST', `/api/v1/deviation/${devId}/complete-rca`, { rootCause: 'Human error', rootCauseCategory: 'HUMAN', reason: 'RCA done' }, t);
    p('Complete RCA', r4) ? pass++ : fail++;
    const r5 = await req('POST', `/api/v1/deviation/${devId}/define-corrective-action`, { correctiveAction: 'Retrain', capaRequired: false, reason: 'CA' }, t);
    p('Define Corrective Action', r5) ? pass++ : fail++;
    const r6 = await req('POST', `/api/v1/deviation/${devId}/submit-for-verification`, { reason: 'Verify' }, t);
    p('Submit for Verification', r6) ? pass++ : fail++;
  }

  // === CAPA WORKFLOW ===
  console.log('\n=== CAPA ===');
  const capa = await req('POST', '/api/v1/capa', { title: 'E2E CAPA', capaType: 'CORRECTIVE', severity: 'MEDIUM', priority: 'MEDIUM', sourceModule: 'MANUAL' }, t);
  p('Create', capa) ? pass++ : fail++;
  const capaId = capa.b?.data?.capaId;
  if (capaId) {
    const r1 = await req('POST', `/api/v1/capa/${capaId}/assign`, { owner: 1, reason: 'Assign' }, t);
    p('Assign', r1) ? pass++ : fail++;
    const r2 = await req('POST', `/api/v1/capa/${capaId}/confirm-root-cause`, { rootCauseSummary: 'Human factor', reason: 'RCA' }, t);
    p('Confirm Root Cause', r2) ? pass++ : fail++;
    const r3 = await req('POST', `/api/v1/capa/${capaId}/define-action-plan`, { correctiveActionPlan: 'Retrain', preventiveActionPlan: 'SOP update', reason: 'Plan' }, t);
    p('Define Action Plan', r3) ? pass++ : fail++;
    const r4 = await req('POST', `/api/v1/capa/${capaId}/submit-for-approval`, { signaturePassword: 'admin123', reason: 'Submit' }, t);
    p('Submit for Approval', r4) ? pass++ : fail++;
  }

  // === RISK WORKFLOW ===
  console.log('\n=== RISK ===');
  const risk = await req('POST', '/api/v1/risk', { title: 'E2E Risk', riskTypeId: 1, riskOwner: 1, initialSeverity: 4, initialOccurrence: 3, initialDetectability: 3, sourceModule: 'MANUAL' }, t);
  p('Create', risk) ? pass++ : fail++;
  const riskId = risk.b?.data?.riskId;
  if (riskId) {
    const r1 = await req('POST', `/api/v1/risk/${riskId}/submit-assessment`, { reason: 'Assessed' }, t);
    p('Submit Assessment', r1) ? pass++ : fail++;
    const r2 = await req('POST', `/api/v1/risk/${riskId}/plan-mitigation`, { mitigationStrategy: 'Controls', mitigationPlan: 'Implement X', reason: 'Plan' }, t);
    p('Plan Mitigation', r2) ? pass++ : fail++;
    const r3 = await req('POST', `/api/v1/risk/${riskId}/implement-mitigation`, { reason: 'Done' }, t);
    p('Implement Mitigation', r3) ? pass++ : fail++;
    const r4 = await req('POST', `/api/v1/risk/${riskId}/review-residual`, { residualSeverity: 2, residualOccurrence: 2, residualDetectability: 2, reason: 'Review' }, t);
    p('Review Residual', r4) ? pass++ : fail++;
  }

  // === SESSIONS ===
  console.log('\n=== SESSIONS ===');
  const s1 = await req('POST', '/api/v1/auth/sessions/list', { scope: 'admin', page: 1, pageSize: 10 }, t);
  p('List Sessions', s1) ? pass++ : fail++;
  const s2 = await req('GET', '/api/v1/auth/sessions/stats', null, t);
  p('Session Stats', s2) ? pass++ : fail++;

  // === APPROVAL ===
  console.log('\n=== APPROVAL ===');
  const ap1 = await req('GET', '/api/v1/approval/requests', null, t);
  p('List Requests', ap1) ? pass++ : fail++;

  // === SUMMARY ===
  console.log(`\n=== E2E WORKFLOW SUMMARY ===`);
  console.log(`PASSED: ${pass}/${pass + fail}`);
  console.log(`FAILED: ${fail}/${pass + fail}`);
  process.exit(fail > 0 ? 1 : 0);
}

run().catch(e => { console.error(e.message); process.exit(1); });
