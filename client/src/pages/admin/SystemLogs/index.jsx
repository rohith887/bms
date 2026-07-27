import { useState, useCallback, useEffect, useMemo } from 'react';
import {
  Box, TextField, MenuItem, Button, Alert, Typography, Chip,
  Paper,
  Drawer, IconButton, Grid, Tooltip,
} from '@mui/material';
import {
  Search as SearchIcon, Refresh as RefreshIcon,
  Terminal as TerminalIcon,
  Visibility as ViewIcon, Close as CloseIcon,
  ArrowBack as ArrowBackIcon,
  FileDownload as FileDownloadIcon,
  PictureAsPdf as PdfIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import 'jspdf-autotable';

import DataTable from '../../../components/common/DataTable';
import DateRangeFilter from '../../../components/reports/DateRangeFilter';
import useAuth from '../../../hooks/useAuth';
import systemLogService from '../../../services/systemLogService';

const LEVEL_COLORS = {
  ERROR:    { bg: '#FFEBEE', color: '#C62828' },
  WARN:     { bg: '#FFF3E0', color: '#E65100' },
  INFO:     { bg: '#E3F0FF', color: '#0F4C81' },
  DEBUG:    { bg: '#F5F5F5', color: '#757575' },
  CRITICAL: { bg: '#FFEBEE', color: '#B71C1C' },
};
const LOG_LEVELS = ['DEBUG', 'INFO', 'WARN', 'ERROR', 'CRITICAL'];

function fmtDateTime(ts) {
  if (!ts) return '\u2014';
  const d = new Date(ts);
  return `${d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })} ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
}
function formatJson(val) {
  if (!val) return '\u2014';
  try { return JSON.stringify(typeof val === 'string' ? JSON.parse(val) : val, null, 2); } catch { return String(val); }
}

// Module labels for human-readable display
const MODULE_LABELS = { crud: 'CRUD', auth: 'Auth', workflow: 'Workflow', system: 'System', api: 'API' };

export default function SystemLogs() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const defaultFilters = { level: '', module: 'crud,auth,workflow,system', action: '', fromDate: '', toDate: '', search: '' };
  const [filters, setFilters] = useState(defaultFilters);
  const [appliedFilters, setAppliedFilters] = useState(defaultFilters);
  const [rows, setRows] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [hasSearched, setHasSearched] = useState(false);
  const [drawerEntry, setDrawerEntry] = useState(null);
  const [modules, setModules] = useState([]);
  const [actions, setActions] = useState([]);
  const [showApi, setShowApi] = useState(false);

  useEffect(() => {
    systemLogService.getModules().then(r => setModules(r.data?.data || [])).catch(() => {});
    systemLogService.getActions().then(r => setActions(r.data?.data || [])).catch(() => {});
  }, []);

  const fetchData = useCallback(async (f, p, ps) => {
    setError(''); setLoading(true);
    try {
      const res = await systemLogService.getLogs({
        level: f.level || undefined,
        module: f.module || undefined,
        action: f.action || undefined,
        fromDate: f.fromDate || undefined,
        toDate: f.toDate || undefined,
        search: f.search || undefined,
        page: p + 1,
        pageSize: ps,
      });
      const data = res.data?.data || {};
      setRows(data.rows || []); setTotalCount(data.totalCount || 0);
    } catch (e) {
      setError(e.response?.data?.error?.message || 'Failed to load logs');
      setRows([]); setTotalCount(0);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    setHasSearched(true);
    fetchData(defaultFilters, 0, pageSize);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSearch = () => { setHasSearched(true); setPage(0); setAppliedFilters({ ...filters }); fetchData(filters, 0, pageSize); };

  const toggleApi = () => {
    setShowApi(s => {
      const next = !s;
      const newMod = next ? '' : 'crud,auth,workflow,system';
      const newF = { ...filters, module: newMod };
      setFilters(newF); setAppliedFilters(newF); setPage(0);
      fetchData(newF, 0, pageSize);
      return next;
    });
  };

  const handleReset = () => {
    const def = { level: '', module: showApi ? '' : 'crud,auth,workflow,system', action: '', fromDate: '', toDate: '', search: '' };
    setFilters(def); setAppliedFilters(def);
    setRows([]); setTotalCount(0); setPage(0); setHasSearched(true); setError(''); setDrawerEntry(null);
    fetchData(def, 0, pageSize);
  };

  const handlePageChange = (_, newPage) => { setPage(newPage); fetchData(appliedFilters, newPage, pageSize); };
  const handlePageSizeChange = (e) => { const s = Number(e.target.value); setPageSize(s); setPage(0); fetchData(appliedFilters, 0, s); };

  const filterField = (name) => ({ value: filters[name], onChange: (e) => setFilters(prev => ({ ...prev, [name]: e.target.value })) });

  const handleExportExcel = () => {
    const data = rows.map(r => ({
      Time: fmtDateTime(r.Timestamp), Level: r.Level || '', Module: MODULE_LABELS[r.Module] || r.Module || '',
      Action: (r.Action || '').replace(/_/g, ' '), User: r.Username || '', Message: r.Message || '',
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'System Logs');
    XLSX.writeFile(wb, 'PBLMS_System_Logs.xlsx');
  };

  const handleExportPdf = () => {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    doc.setFontSize(7);
    doc.text('System Logs — PBLMS', 14, 10);
    const head = [['Time', 'Level', 'Module', 'Action', 'User', 'Message']];
    const body = rows.map(r => [fmtDateTime(r.Timestamp), r.Level || '', MODULE_LABELS[r.Module] || r.Module || '', (r.Action || '').replace(/_/g, ' '), r.Username || '', r.Message || '']);
    doc.autoTable({ head, body, startY: 14, styles: { fontSize: 5 }, headStyles: { fontSize: 5, fillColor: [15, 76, 129] } });
    doc.save('PBLMS_System_Logs.pdf');
  };

  const handleDownload = async () => {
    try {
      const res = await systemLogService.downloadLogs({
        level: appliedFilters.level || undefined, module: appliedFilters.module || undefined,
        fromDate: appliedFilters.fromDate || undefined, toDate: appliedFilters.toDate || undefined,
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a'); a.href = url; a.download = 'system-logs.txt';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch { setError('Failed to download logs'); }
  };

  const statusColor = (code) => {
    if (!code) return 'default';
    if (code >= 500) return 'error';
    if (code >= 400) return 'warning';
    if (code >= 200) return 'success';
    return 'default';
  };

  const dtColumns = useMemo(() => {
    const base = [
      { key: 'Timestamp', label: 'Time', minWidth: 150, render: (r) => <Typography variant="caption" sx={{fontSize:'0.8125rem',whiteSpace:'nowrap'}}>{fmtDateTime(r.Timestamp)}</Typography> },
      { key: 'Level', label: 'Level', minWidth: 60, render: (r) => { const lc = LEVEL_COLORS[r.Level] || LEVEL_COLORS.INFO; return <Chip label={r.Level||'INFO'} size="small" sx={{height:18,fontSize:'0.7rem',fontWeight:600,bgcolor:lc.bg,color:lc.color,minWidth:48}}/>; } },
      { key: 'Module', label: 'Module', minWidth: 90, render: (r) => <Chip label={MODULE_LABELS[r.Module]||r.Module||'\u2014'} size="small" variant="outlined" sx={{height:18,fontSize:'0.7rem',fontWeight:500}}/> },
      { key: 'Action', label: 'Action', minWidth: 120, render: (r) => <Typography variant="caption" sx={{fontSize:'0.8125rem',fontWeight:500}}>{(r.Action||'').replace(/_/g,' ')}</Typography> },
      { key: 'Username', label: 'User', minWidth: 100, render: (r) => <Typography variant="caption" sx={{fontSize:'0.8125rem'}}>{r.Username||'\u2014'}</Typography> },
      { key: 'Message', label: 'Message', minWidth: 180, render: (r) => <Typography variant="caption" sx={{fontSize:'0.6rem',display:'block',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',maxWidth:180}}>{r.Message||'\u2014'}</Typography> },
    ];
    if (showApi) {
      base.push(
        { key: 'API_Path', label: 'API', minWidth: 120, render: (r) => <Typography variant="caption" sx={{fontFamily:'monospace',fontSize:'0.58rem',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',maxWidth:120}}>{r.API_Path||'\u2014'}</Typography> },
        { key: 'Status_Code', label: 'Status', minWidth: 70, render: (r) => r.Status_Code != null ? <Chip label={r.Status_Code} size="small" color={statusColor(r.Status_Code)} variant="outlined" sx={{height:18,fontSize:'0.58rem',fontWeight:600}}/> : <Typography variant="caption" color="text.disabled" sx={{fontSize:'0.8125rem'}}>{'\u2014'}</Typography> },
        { key: 'Duration_ms', label: 'Duration', minWidth: 80, render: (r) => <Typography variant="caption" sx={{fontSize:'0.8125rem',fontFamily:'monospace'}}>{r.Duration_ms != null ? `${r.Duration_ms}ms` : '\u2014'}</Typography> },
        { key: 'IP_Address', label: 'IP', minWidth: 100, render: (r) => <Typography variant="caption" sx={{fontFamily:'monospace',fontSize:'0.6rem'}}>{r.IP_Address||'\u2014'}</Typography> },
      );
    }
    base.push({ key: '_view', label: '', minWidth: 50, render: (r) => <Tooltip title="View details"><ViewIcon sx={{fontSize:16,color:'action.active',cursor:'pointer'}} onClick={()=>setDrawerEntry(r)}/></Tooltip> });
    return base;
  }, [showApi]);

  const handleSearchValue = useCallback((value) => {
    setFilters(prev => ({ ...prev, search: value }));
  }, []);

  return (
      <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <Box sx={{ flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5, flexWrap: 'wrap', gap: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Typography sx={{ fontWeight: 700, fontSize: '0.95rem' }}>System Logs</Typography>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
              {showApi ? 'Raw HTTP/API request log — technical debugging' : 'Business system activity and operational events'}
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 0.75, alignItems: 'center' }}>
            <Chip
              label={showApi ? 'API Requests' : 'Business Events'}
              size="small"
              color={showApi ? 'default' : 'primary'}
              variant="outlined"
              onClick={toggleApi}
              sx={{ fontSize: '0.65rem', height: 26, cursor: 'pointer' }}
            />
            <Button size="small" variant="outlined" startIcon={<ArrowBackIcon sx={{ fontSize: 15 }} />} onClick={() => navigate('/admin/dashboard')} sx={{ fontSize: '0.68rem', py: 0.3 }}>Back</Button>
            {rows.length > 0 && (
              <Button size="small" variant="outlined" onClick={handleDownload} sx={{ fontSize: '0.68rem', py: 0.3 }}>Download</Button>
            )}
          </Box>
        </Box>

        <Paper variant="outlined" sx={{ flexShrink: 0, mb: 1.5, p: 1.5, borderRadius: 1.5 }}>
          <Grid container spacing={1} alignItems="flex-end">
            <Grid item xs={6} sm={3} md={1.5}>
              <TextField select label="Level" fullWidth size="small" SelectProps={{ displayEmpty: true }} InputLabelProps={{ shrink: true }} {...filterField('level')} sx={{ '& .MuiInputBase-root': { fontSize: '0.7rem' } }}>
                <MenuItem value="">All Levels</MenuItem>
                {LOG_LEVELS.map(l => <MenuItem key={l} value={l}>{l}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid item xs={6} sm={3} md={1.5}>
              <TextField select label="Module" fullWidth size="small" SelectProps={{ displayEmpty: true }} InputLabelProps={{ shrink: true }} {...filterField('module')} sx={{ '& .MuiInputBase-root': { fontSize: '0.7rem' } }}>
                <MenuItem value="">All</MenuItem>
                <MenuItem value="crud">CRUD</MenuItem>
                <MenuItem value="auth">Auth</MenuItem>
                <MenuItem value="workflow">Workflow</MenuItem>
                <MenuItem value="system">System</MenuItem>
                <MenuItem value="api">API</MenuItem>
              </TextField>
            </Grid>
            <Grid item xs={6} sm={3} md={1.5}>
              <TextField select label="Action" fullWidth size="small" SelectProps={{ displayEmpty: true }} InputLabelProps={{ shrink: true }} {...filterField('action')} sx={{ '& .MuiInputBase-root': { fontSize: '0.7rem' } }}>
                <MenuItem value="">All Actions</MenuItem>
                {actions.map(a => <MenuItem key={a} value={a}>{(a || '').replace(/_/g, ' ')}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6} md={4}>
              <DateRangeFilter from={filters.fromDate} to={filters.toDate} onFromChange={v => setFilters(p => ({ ...p, fromDate: v }))} onToChange={v => setFilters(p => ({ ...p, toDate: v }))} size="small" />
            </Grid>
            <Grid item xs={12} sm={6} md={3.5}>
              <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'flex-end' }}>
                <TextField label="Search" fullWidth size="small" placeholder="message, user..." InputLabelProps={{ shrink: true }} {...filterField('search')} onKeyDown={e => e.key === 'Enter' && handleSearch()} sx={{ flex: 1, '& .MuiInputBase-root': { fontSize: '0.7rem' } }} />
                <Button variant="contained" size="small" startIcon={<SearchIcon sx={{ fontSize: 15 }} />} onClick={handleSearch} disabled={loading} sx={{ fontSize: '0.68rem', py: 0.6, whiteSpace: 'nowrap', flexShrink: 0 }}>Search</Button>
                <Tooltip title="Reset"><IconButton size="small" onClick={handleReset} disabled={loading} sx={{ flexShrink: 0 }}><RefreshIcon sx={{ fontSize: 17 }} /></IconButton></Tooltip>
              </Box>
            </Grid>
          </Grid>
        </Paper>

        <Box sx={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
        {error && <Alert severity="error" sx={{ mb: 1.5, fontSize: '0.72rem' }} onClose={() => setError('')}>{error}</Alert>}

        {!hasSearched && !loading && (
          <DataTable columns={dtColumns} rows={[]} loading={false} totalCount={0} emptyMessage="System activity and operational events appear here." />
        )}

        {hasSearched && !loading && !error && rows.length === 0 && (
          <DataTable columns={dtColumns} rows={[]} loading={false} totalCount={0} emptyMessage={'No log entries match. Toggle "API Requests" above to see raw request logs.'} />
        )}

        {(loading || rows.length > 0) && (
          <DataTable
            columns={dtColumns}
            rows={rows}
            loading={loading}
            totalCount={totalCount}
            page={page}
            pageSize={pageSize}
            onPageChange={handlePageChange}
            onPageSizeChange={handlePageSizeChange}
            onRefresh={handleSearch}
            toolbar={
              rows.length > 0 && (
                <Box sx={{display:'flex',gap:0.25,alignItems:'center'}}>
                  <Tooltip title="Export Excel"><IconButton size="small" onClick={handleExportExcel} sx={{p:0.5}}><FileDownloadIcon sx={{fontSize:16}}/></IconButton></Tooltip>
                  <Tooltip title="Export PDF"><IconButton size="small" onClick={handleExportPdf} sx={{p:0.5}}><PdfIcon sx={{fontSize:16}}/></IconButton></Tooltip>
                </Box>
              )
            }
          />
        )}
        </Box>

        <Drawer anchor="right" open={Boolean(drawerEntry)} onClose={() => setDrawerEntry(null)} PaperProps={{ sx: { width: { xs: '100%', sm: 520 }, p: 0 } }}>
          {drawerEntry && (() => {
            const e = drawerEntry;
            const lvlColors = LEVEL_COLORS[e.Level] || LEVEL_COLORS.INFO;
            const moduleLabel = MODULE_LABELS[e.Module] || e.Module || 'Unknown';
            return (
              <Box>
                <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: 'divider', bgcolor: '#F8FAFD', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <Box>
                    <Typography variant="overline" sx={{ fontSize: '0.6rem', fontWeight: 700, color: 'text.secondary', letterSpacing: '0.08em' }}>Event Detail</Typography>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
                      <Chip label={e.Level || 'INFO'} size="small" sx={{ height: 20, fontSize: '0.6rem', fontWeight: 600, bgcolor: lvlColors.bg, color: lvlColors.color, fontFamily: 'monospace' }} />
                      <Typography variant="h6" sx={{ fontWeight: 700, fontSize: '0.85rem' }}>{moduleLabel}</Typography>
                    </Box>
                  </Box>
                  <IconButton size="small" onClick={() => setDrawerEntry(null)}><CloseIcon sx={{ fontSize: 18 }} /></IconButton>
                </Box>
                <Box sx={{ p: 2 }}>
                  <Grid container spacing={1.5}>
                    <Grid item xs={12}><Field label="Timestamp" value={fmtDateTime(e.Timestamp)} /></Grid>
                    <Grid item xs={6}><Field label="Level" value={e.Level || '\u2014'} /></Grid>
                    <Grid item xs={6}><Field label="Module" value={moduleLabel} /></Grid>
                    <Grid item xs={6}><Field label="Action" value={(e.Action || '').replace(/_/g, ' ') || '\u2014'} /></Grid>
                    <Grid item xs={6}><Field label="User" value={e.Username || '\u2014'} /></Grid>
                    <Grid item xs={12}><Field label="Message" value={e.Message || '\u2014'} /></Grid>
                    {e.API_Path && <Grid item xs={6}><Field label="API Path" value={e.API_Path} /></Grid>}
                    {e.Status_Code != null && <Grid item xs={6}><Field label="Status Code" value={String(e.Status_Code)} /> </Grid>}
                    {e.Duration_ms != null && <Grid item xs={6}><Field label="Duration" value={`${e.Duration_ms}ms`} /></Grid>}
                    {e.IP_Address && <Grid item xs={6}><Field label="IP Address" value={e.IP_Address} /></Grid>}
                    {e.Request_ID && <Grid item xs={12}><Field label="Request ID" value={e.Request_ID} mono /></Grid>}
                    {e.Exception && <Grid item xs={12}><Field label="Exception" value={e.Exception} /></Grid>}
                  </Grid>
                  {e.Stack_Trace && (
                    <Box sx={{ mt: 2 }}>
                      <Typography variant="overline" sx={{ fontSize: '0.6rem', fontWeight: 700, color: 'text.secondary', display: 'block', mb: 0.75 }}>Stack Trace</Typography>
                      <Paper variant="outlined" sx={{ p: 1.5, bgcolor: '#FFF5F5', fontFamily: 'monospace', fontSize: '0.7rem', whiteSpace: 'pre-wrap', wordBreak: 'break-all', maxHeight: 300, overflow: 'auto', color: '#C62828' }}>{e.Stack_Trace}</Paper>
                    </Box>
                  )}
                  {e.Metadata_JSON && (
                    <Box sx={{ mt: 2 }}>
                      <Typography variant="overline" sx={{ fontSize: '0.6rem', fontWeight: 700, color: 'text.secondary', display: 'block', mb: 0.75 }}>Metadata</Typography>
                      <Paper variant="outlined" sx={{ p: 1.5, bgcolor: '#F8FAFD', fontFamily: 'monospace', fontSize: '0.6rem', whiteSpace: 'pre-wrap', wordBreak: 'break-all', maxHeight: 200, overflow: 'auto' }}>{formatJson(e.Metadata_JSON)}</Paper>
                    </Box>
                  )}
                </Box>
              </Box>
            );
          })()}
        </Drawer>
      </Box>
  );
}

function Field({ label, value, mono }) {
  return (
    <Box>
      <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.6rem' }}>{label}</Typography>
      <Typography variant="caption" sx={{ fontSize: '0.67rem', fontWeight: 500, fontFamily: mono ? 'monospace' : undefined, display: 'block' }}>{value}</Typography>
    </Box>
  );
}