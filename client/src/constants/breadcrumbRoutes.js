// ─── Centralized Breadcrumb Route Configuration ──────────────────────────────
//
// Every route in the application should have an entry here.
// Static routes use exact path matching.
// Dynamic routes use :param syntax and will match URL segments.
//
// trail   = breadcrumb segments between root and the current page
// label   = static label for the current page (used for non-dynamic routes)
// dynamic = true means the final label comes from BreadcrumbContext (entity name)
// suffix  = appended after the dynamic entity label (e.g., " — Execution")
// hidden  = true means no breadcrumb is rendered (e.g., login page)
// ─────────────────────────────────────────────────────────────────────────────

const BREADCRUMB_ROUTES = {

  // ── Public ───────────────────────────────────────────────────────────────
  '/login':            { hidden: true },
  '/change-password':  { hidden: true },

  // ── Admin Dashboard ──────────────────────────────────────────────────────
  '/admin/dashboard':  { trail: [], label: 'Dashboard' },

  // ── Bin Management ───────────────────────────────────────────────────────
  '/admin/bins':            { trail: ['Bin Management'], label: 'Bins' },
  '/admin/bins/create':     { trail: ['Bin Management', 'Bins'], label: 'Register Bin' },
  '/admin/bins/:id':        { trail: ['Bin Management', 'Bins'], dynamic: true },
  '/admin/bin-register':    { trail: ['Bin Management', 'Bins'], label: 'Register Bin' },
  '/admin/bin-summary':     { trail: ['Bin Management'], label: 'Bin Summary' },

  // ── Masters ──────────────────────────────────────────────────────────────
  '/admin/bays':            { trail: ['Masters'], label: 'Bays' },
  '/admin/tanks':           { trail: ['Masters'], label: 'Tanks' },
  '/admin/materials':       { trail: ['Masters'], label: 'Materials' },
  '/admin/users':           { trail: ['Masters'], label: 'Users' },

  // ── Monitoring ───────────────────────────────────────────────────────────
  '/admin/system-logs':     { trail: ['Monitoring'], label: 'System Logs' },
  '/admin/alerts':          { trail: ['Monitoring'], label: 'Alerts' },
  '/admin/security':        { trail: ['Monitoring'], label: 'Security' },
  '/admin/sessions':        { trail: ['Monitoring'], label: 'Sessions' },
  '/admin/reports':         { trail: ['Monitoring'], label: 'Reports' },
  '/admin/audit/log':       { trail: ['Monitoring'], label: 'Audit Trail' },
  '/admin/audit/bin-history': { trail: ['Monitoring', 'Bin Summary'], label: 'Bin History' },
  '/admin/workflow-monitor':  { trail: ['Monitoring'], label: 'Workflow Monitor' },
  '/admin/approval-requests': { trail: ['Monitoring'], label: 'Approval Requests' },

  // ── Qualification Module ─────────────────────────────────────────────────
  '/admin/qualification/dashboard':   { trail: ['Qualification'], label: 'Qualification Dashboard' },
  '/admin/qualification/templates':   { trail: ['Qualification'], label: 'Templates' },
  '/admin/qualification/templates/:templateId': { trail: ['Qualification', 'Templates'], dynamic: true },
  '/admin/qualification/list':        { trail: ['Qualification'], label: 'All Qualifications' },
  '/admin/qualification/create':      { trail: ['Qualification', 'All Qualifications'], label: 'New Qualification' },
  '/admin/qualification/:qualificationId': { trail: ['Qualification', 'All Qualifications'], dynamic: true },

  // ── Calibration Module ───────────────────────────────────────────────────
  '/admin/calibration/dashboard':              { trail: ['Calibration'], label: 'Calibration Dashboard' },
  '/admin/calibration/schedule':               { trail: ['Calibration'], label: 'Calibration Schedule' },
  '/admin/calibration/execution/:calibrationId': { trail: ['Calibration'], dynamic: true, suffix: ' — Execution' },
  '/admin/calibration/:calibrationId':         { trail: ['Calibration'], dynamic: true },

  // ── Preventive Maintenance Module ────────────────────────────────────────
  '/admin/pm/dashboard':          { trail: ['Preventive Maintenance'], label: 'PM Dashboard' },
  '/admin/pm/schedule':           { trail: ['Preventive Maintenance'], label: 'PM Schedule' },
  '/admin/pm/execution/:pmId':    { trail: ['Preventive Maintenance'], dynamic: true, suffix: ' — Execution' },
  '/admin/pm/:pmId':              { trail: ['Preventive Maintenance'], dynamic: true },

  // ── Change Control Module ────────────────────────────────────────────────
  '/admin/change-control/dashboard':   { trail: ['Change Control'], label: 'Change Control Dashboard' },
  '/admin/change-control/list':        { trail: ['Change Control'], label: 'All Changes' },
  '/admin/change-control/create':      { trail: ['Change Control', 'All Changes'], label: 'New Change Request' },
  '/admin/change-control/approval/:changeId': { trail: ['Change Control'], dynamic: true, suffix: ' Approval' },
  '/admin/change-control/:changeId':   { trail: ['Change Control', 'All Changes'], dynamic: true },

  // ── Deviation Module ─────────────────────────────────────────────────────
  '/admin/deviation/dashboard':              { trail: ['Deviation'], label: 'Deviation Dashboard' },
  '/admin/deviation/list':                   { trail: ['Deviation'], label: 'All Deviations' },
  '/admin/deviation/create':                 { trail: ['Deviation', 'All Deviations'], label: 'New Deviation' },
  '/admin/deviation/workspace/:deviationId': { trail: ['Deviation'], dynamic: true, suffix: ' Workspace' },
  '/admin/deviation/approval/:deviationId':  { trail: ['Deviation'], dynamic: true, suffix: ' Approval' },
  '/admin/deviation/:deviationId':           { trail: ['Deviation', 'All Deviations'], dynamic: true },

  // ── CAPA Module ──────────────────────────────────────────────────────────
  '/admin/capa/dashboard':            { trail: ['CAPA'], label: 'CAPA Dashboard' },
  '/admin/capa/list':                 { trail: ['CAPA'], label: 'All CAPAs' },
  '/admin/capa/create':               { trail: ['CAPA', 'All CAPAs'], label: 'New CAPA' },
  '/admin/capa/workspace/:capaId':    { trail: ['CAPA'], dynamic: true, suffix: ' Workspace' },
  '/admin/capa/approval/:capaId':     { trail: ['CAPA'], dynamic: true, suffix: ' Approval' },
  '/admin/capa/:capaId':              { trail: ['CAPA', 'All CAPAs'], dynamic: true },

  // ── Risk Management Module ───────────────────────────────────────────────
  '/admin/risk/dashboard':              { trail: ['Risk Management'], label: 'Risk Dashboard' },
  '/admin/risk/list':                   { trail: ['Risk Management'], label: 'Risk Register' },
  '/admin/risk/create':                 { trail: ['Risk Management', 'Risk Register'], label: 'New Risk' },
  '/admin/risk/workspace/:riskId':      { trail: ['Risk Management'], dynamic: true, suffix: ' Workspace' },
  '/admin/risk/approval/:riskId':       { trail: ['Risk Management'], dynamic: true, suffix: ' Approval' },
  '/admin/risk/:riskId':                { trail: ['Risk Management', 'Risk Register'], dynamic: true },

  // ── Document Management Module ───────────────────────────────────────────
  '/admin/documents/dashboard':         { trail: ['Documents'], label: 'DMS Dashboard' },
  '/admin/documents/repository':        { trail: ['Documents'], label: 'Repository' },
  '/admin/documents/repository/create': { trail: ['Documents', 'Repository'], label: 'Create Document' },
  '/admin/documents/categories':        { trail: ['Documents'], label: 'Categories' },
  '/admin/documents/review-queue':      { trail: ['Documents'], label: 'Review Queue' },
  '/admin/documents/:documentId':       { trail: ['Documents', 'Repository'], dynamic: true },

  // ── Loader Portal ────────────────────────────────────────────────────────
  '/loader/dashboard':   { trail: [], label: 'Dashboard' },
  '/loader/scan-load':   { trail: [], label: 'Scan & Load' },

  // ── Unloader Portal ──────────────────────────────────────────────────────
  '/unloader/dashboard':     { trail: [], label: 'Dashboard' },
  '/unloader/scan-unload':   { trail: [], label: 'Scan & Unload' },

  // ── Cleaner Portal ───────────────────────────────────────────────────────
  '/cleaner/dashboard':    { trail: [], label: 'Dashboard' },
  '/cleaner/scan-clean':   { trail: [], label: 'Scan & Clean' },

  // ── QA Portal ────────────────────────────────────────────────────────────
  '/qa/dashboard':        { trail: [], label: 'Dashboard' },
  '/qa/queue':            { trail: [], label: 'Inspection Queue' },
  '/qa/scan-inspect':     { trail: [], label: 'Scan & Inspect' },
  '/qa/workspace/:binId': { trail: [], dynamic: true },
  '/qa/inspection/:binId': { trail: [], dynamic: true },
};

// ─── Pattern Matching Helpers ────────────────────────────────────────────────

/**
 * Convert a route pattern like "/admin/bins/:id" to a regex
 * and extract parameter names.
 */
function compilePattern(pattern) {
  const paramNames = [];
  const regexStr = pattern
    .replace(/([.+?^${}()|[\]\\])/g, '\\$1')
    .replace(/:([A-Za-z]+)/g, (_, name) => {
      paramNames.push(name);
      return '([^/]+)';
    });
  return { regex: new RegExp(`^${regexStr}$`), paramNames };
}

// Pre-compile all dynamic patterns for performance
const compiledPatterns = Object.entries(BREADCRUMB_ROUTES)
  .filter(([path]) => path.includes(':'))
  .map(([path, config]) => ({
    path,
    config,
    ...compilePattern(path),
  }))
  .sort((a, b) => b.path.length - a.path.length); // longest match first

/**
 * Resolve breadcrumb config for a given pathname.
 *
 * 1. Exact match in BREADCRUMB_ROUTES
 * 2. Pattern match against dynamic routes (longest wins)
 * 3. Fallback: walk up parent paths until a match is found
 * 4. Return null if no match
 */
export function resolveBreadcrumb(pathname) {
  // Exact match
  if (BREADCRUMB_ROUTES[pathname]) {
    return { ...BREADCRUMB_ROUTES[pathname], params: {} };
  }

  // Pattern match
  for (const { regex, paramNames, config, path } of compiledPatterns) {
    const match = pathname.match(regex);
    if (match) {
      const params = {};
      paramNames.forEach((name, i) => {
        params[name] = match[i + 1];
      });
      return { ...config, params };
    }
  }

  // Walk up parent paths (for routes like /admin/bins/123/history that don't have exact patterns)
  const parts = pathname.split('/');
  while (parts.length > 2) {
    parts.pop();
    const parent = parts.join('/');
    if (BREADCRUMB_ROUTES[parent]) {
      return { ...BREADCRUMB_ROUTES[parent], params: {} };
    }
  }

  return null;
}

export default BREADCRUMB_ROUTES;
