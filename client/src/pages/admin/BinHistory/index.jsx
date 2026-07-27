import { useState, useCallback, useEffect, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Box, TextField, Button, Alert, Typography, Grid, Chip,
  Paper, InputAdornment,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Drawer, IconButton, Divider, TablePagination, Tooltip,
  Select, MenuItem, FormControl, InputLabel,
} from '@mui/material';
import {
  Refresh as RefreshIcon,
  AccessTime as AccessTimeIcon,
  Inventory as InventoryIcon,
  Visibility as ViewIcon,
  Close as CloseIcon,
  ArrowBack as ArrowBackIcon,
  Print as PrintIcon,
  FileDownload as FileDownloadIcon,
  PictureAsPdf as PdfIcon,
  Search as SearchIcon,
  Clear as ClearIcon,
} from '@mui/icons-material';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import LoadingSpinner from '../../../components/common/LoadingSpinner';
import useAuth from '../../../hooks/useAuth';
import auditService from '../../../services/auditService';
import { useBreadcrumbLabel } from '../../../contexts/BreadcrumbContext';
import { COLORS, FONT_FAMILY, BORDER_RADIUS, TYPOGRAPHY, TRANSITIONS } from '../../../theme/tokens';
import { formatDateTime, formatDate } from '../../../utils/formatters';

const OPERATION_CONFIG = {
  created:          { label: 'Registered',      color: '#607080', bg: '#F3F4F6', icon: '📦' },
  loading_start:    { label: 'Loading',          color: '#1565C0', bg: '#E3F0FF', icon: '⬇' },
  loading_complete: { label: 'Loading',          color: '#1565C0', bg: '#E3F0FF', icon: '✅' },
  unloading_start:  { label: 'Unloading',        color: '#E65100', bg: '#FFF3E0', icon: '⬆' },
  unloading_complete:{ label: 'Unloading',        color: '#E65100', bg: '#FFF3E0', icon: '✅' },
  cleaning_start:   { label: 'Cleaning',         color: '#00838F', bg: '#E0F7FA', icon: '🧹' },
  cleaning_complete:{ label: 'Cleaning',         color: '#00838F', bg: '#E0F7FA', icon: '✅' },
  qa_start:         { label: 'QA',               color: '#7B1FA2', bg: '#F3E5F5', icon: '🔬' },
  qa_pass:          { label: 'QA',               color: '#7B1FA2', bg: '#F3E5F5', icon: '✅' },
  qa_fail:          { label: 'QA',               color: '#C62828', bg: '#FFEBEE', icon: '❌' },
  cycle_complete:   { label: 'Released',         color: '#2E7D32', bg: '#E8F5E9', icon: '🔄' },
};

function getStatusInfo(eventType) {
  if (eventType?.includes('complete') || eventType === 'qa_pass') return { label: 'Completed', color: 'success' };
  if (eventType === 'qa_fail') return { label: 'Failed', color: 'error' };
  if (eventType === 'cycle_complete') return { label: 'Completed', color: 'default' };
  return { label: 'Started', color: 'info' };
}



function durationToMinutes(dur) {
  if (!dur) return null;
  const hMatch = dur.match(/(\d+)h/);
  const mMatch = dur.match(/(\d+)m/);
  const hrs = hMatch ? parseInt(hMatch[1], 10) : 0;
  const mins = mMatch ? parseInt(mMatch[1], 10) : 0;
  return hrs * 60 + mins;
}

function formatMinDisplay(totalMin) {
  if (totalMin === null || totalMin === undefined) return '\u2014';
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h > 0) return `${h}h ${m}m`;
  return `${m} min`;
}

function Field({ label, value, mono }) {
  return (
    <Box>
      <Typography sx={{ ...TYPOGRAPHY.caption, fontFamily: FONT_FAMILY, color: COLORS.textSecondary }}>{label}</Typography>
      <Typography sx={{ ...TYPOGRAPHY.body, fontFamily: mono ? 'monospace' : FONT_FAMILY, display: 'block', mt: 0.15 }}>{value}</Typography>
    </Box>
  );
}

export default function BinHistory() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const urlBinNumber = searchParams.get('binNumber');

  const [binNumber, setBinNumber] = useState(urlBinNumber || '');
  const [operations, setOperations] = useState([]);
  const [binInfo, setBinInfo] = useState(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [hasSearched, setHasSearched] = useState(false);
  const [drawerEvent, setDrawerEvent] = useState(null);

  useBreadcrumbLabel(binInfo?.Bin_Number || binNumber || undefined);

  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);

  const [searchText, setSearchText] = useState('');
  const [operationFilter, setOperationFilter] = useState('');
  const [operatorFilter, setOperatorFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const hasActiveFilters = operationFilter || operatorFilter || statusFilter || fromDate || toDate;

  const activeFilterChips = useMemo(() => {
    const chips = [];
    if (operationFilter) chips.push({ key: 'operation', label: `Operation: ${operationFilter}` });
    if (operatorFilter) chips.push({ key: 'operator', label: `Operator: ${operatorFilter}` });
    if (statusFilter) chips.push({ key: 'status', label: `Status: ${statusFilter}` });
    if (fromDate) chips.push({ key: 'fromDate', label: `From: ${fromDate}` });
    if (toDate) chips.push({ key: 'toDate', label: `To: ${toDate}` });
    return chips;
  }, [operationFilter, operatorFilter, statusFilter, fromDate, toDate]);

  const clearAllFilters = useCallback(() => {
    setOperationFilter(''); setOperatorFilter(''); setStatusFilter('');
    setFromDate(''); setToDate(''); setPage(0);
  }, []);

  const removeFilter = useCallback((key) => {
    if (key === 'operation') setOperationFilter('');
    else if (key === 'operator') setOperatorFilter('');
    else if (key === 'status') setStatusFilter('');
    else if (key === 'fromDate') setFromDate('');
    else if (key === 'toDate') setToDate('');
    setPage(0);
  }, []);

  const fetchData = useCallback(async (searchBinNumber) => {
    const trimmed = (typeof searchBinNumber === 'string' ? searchBinNumber : binNumber).trim();
    if (!trimmed) { setError('No bin number provided.'); return; }
    setError(''); setOperations([]); setBinInfo(null); setStats(null); setLoading(true); setHasSearched(true);
    setPage(0); setDrawerEvent(null);
    setSearchText(''); setOperationFilter(''); setOperatorFilter(''); setStatusFilter(''); setFromDate(''); setToDate('');
    try {
      const res = await auditService.getBinHistory(trimmed);
      const data = res.data?.data || {};
      setOperations(data.timeline || []);
      setBinInfo(data.bin || null);
      setStats(data.stats || null);
    } catch (e) {
      if (e.response?.status === 404) setError(`Bin "${trimmed}" not found.`);
      else setError(e.response?.data?.error?.message || 'Failed to load bin history.');
      setOperations([]); setBinInfo(null); setStats(null);
    } finally { setLoading(false); }
  }, [binNumber]);

  useEffect(() => {
    if (urlBinNumber) { setBinNumber(urlBinNumber); fetchData(urlBinNumber); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRefresh = () => {
    const target = binInfo?.Bin_Number || binNumber.trim();
    if (target) fetchData(target);
  };

  const totalOps = operations.length;

  const operationOptions = useMemo(() => {
    const seen = new Set();
    return operations.map(o => {
      const cfg = OPERATION_CONFIG[o.type];
      return cfg ? cfg.label : (o.phase || 'Unknown');
    }).filter(v => v && !seen.has(v) && seen.add(v));
  }, [operations]);

  const operatorOptions = useMemo(() => {
    const seen = new Set();
    return operations.map(o => o.operator).filter(v => v && !seen.has(v) && seen.add(v));
  }, [operations]);

  const statusOptions = useMemo(() => {
    const seen = new Set();
    return operations.map(o => {
      const cfg = OPERATION_CONFIG[o.type];
      if (o.type === 'qa_fail') return 'Failed';
      if (cfg?.label === 'Released') return 'Completed';
      if (o.type?.includes('complete') || o.type === 'qa_pass' || o.type === 'cycle_complete') return 'Completed';
      return 'Started';
    }).filter(v => !seen.has(v) && seen.add(v));
  }, [operations]);

  const filteredOperations = useMemo(() => {
    let result = operations;
    if (searchText.trim()) {
      const q = searchText.toLowerCase();
      result = result.filter(op => {
        const cfg = OPERATION_CONFIG[op.type] || {};
        const d = op.details || {};
        const searchable = [
          op.timestamp, cfg.label, op.phase, op.operator, op.operatorRole,
          d.bay, d.tank, d.material, d.batch, d.result, d.remarks,
        ].filter(Boolean).join(' ').toLowerCase();
        return searchable.includes(q);
      });
    }
    if (operationFilter) {
      result = result.filter(op => {
        const cfg = OPERATION_CONFIG[op.type];
        return (cfg ? cfg.label : (op.phase || 'Unknown')) === operationFilter;
      });
    }
    if (operatorFilter) {
      result = result.filter(op => op.operator === operatorFilter);
    }
    if (statusFilter) {
      result = result.filter(op => {
        const label = getStatusInfo(op.type).label;
        return label === statusFilter;
      });
    }
    if (fromDate) {
      const from = new Date(fromDate);
      from.setHours(0, 0, 0, 0);
      result = result.filter(op => new Date(op.timestamp) >= from);
    }
    if (toDate) {
      const to = new Date(toDate);
      to.setHours(23, 59, 59, 999);
      result = result.filter(op => new Date(op.timestamp) <= to);
    }
    return result;
  }, [operations, searchText, operationFilter, operatorFilter, statusFilter, fromDate, toDate]);

  const paginatedOps = filteredOperations.slice(page * pageSize, (page + 1) * pageSize);

  const handleExportExcel = () => {
    const rows = filteredOperations.map(op => {
      const opCfg = OPERATION_CONFIG[op.type] || {};
      const stInfo = getStatusInfo(op.type);
      const d = op.details || {};
      return {
        'Date & Time': formatDateTime(op.timestamp),
        Operation: opCfg.label || op.phase || 'Unknown',
        Operator: op.operator || '',
        Role: op.operatorRole || '',
        Bay: d.bay || '',
        Tank: d.tank || '',
        Material: d.material || '',
        Batch: d.batch || '',
        Status: stInfo.label,
        'Duration (min)': durationToMinutes(op.duration),
        Result: d.result || '',
        Remarks: d.remarks || '',
      };
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Bin Operations Log');
    XLSX.writeFile(wb, `PBLMS_Operations_Log_${binInfo?.Bin_Number || binNumber}.xlsx`);
  };

  const handleExportPdf = () => {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    doc.setFontSize(8);
    doc.text(`Operations Log — ${binInfo?.Bin_Number || binNumber}`, 14, 10);
    const head = [['Date & Time', 'Operation', 'Operator', 'Role', 'Bay', 'Tank', 'Material', 'Batch', 'Status', 'Duration', 'Result']];
    const body = filteredOperations.map(op => {
      const opCfg = OPERATION_CONFIG[op.type] || {};
      const stInfo = getStatusInfo(op.type);
      const d = op.details || {};
      return [
        formatDateTime(op.timestamp),
        opCfg.label || op.phase || 'Unknown',
        op.operator || '',
        op.operatorRole || '',
        d.bay || '',
        d.tank || '',
        d.material || '',
        d.batch || '',
        stInfo.label,
        durationToMinutes(op.duration) !== null ? `${durationToMinutes(op.duration)} min` : '',
        d.result || '',
      ];
    });
    doc.autoTable({ head, body, startY: 14, styles: { fontSize: 6 }, headStyles: { fontSize: 6, fillColor: [15, 76, 129] } });
    doc.save(`PBLMS_Operations_Log_${binInfo?.Bin_Number || binNumber}.pdf`);
  };

  const handlePrint = () => {
    const win = window.open('', '_blank', 'width=1200,height=900');
    if (!win) return;
    const headerStyle = 'background:#0F4C81;color:#fff;padding:8px 16px;font-size:14px;font-weight:700';
    const cellStyle = 'border:1px solid #E5E7EB;padding:4px 8px;font-size:10px';
    const rows = filteredOperations.map(op => {
      const opCfg = OPERATION_CONFIG[op.type] || {};
      const stInfo = getStatusInfo(op.type);
      const d = op.details || {};
      return `<tr><td style="${cellStyle}">${formatDateTime(op.timestamp)}</td><td style="${cellStyle}">${opCfg.label || ''}</td><td style="${cellStyle}">${op.operator || ''}</td><td style="${cellStyle}">${d.bay || ''}</td><td style="${cellStyle}">${d.tank || ''}</td><td style="${cellStyle}">${d.material || ''}</td><td style="${cellStyle}">${d.batch || ''}</td><td style="${cellStyle}">${stInfo.label}</td><td style="${cellStyle}">${d.result || ''}</td><td style="${cellStyle}">${d.remarks || ''}</td></tr>`;
    }).join('');
    win.document.write(`<html><head><title>Operations Log — ${binInfo?.Bin_Number || binNumber}</title><style>@page{size:landscape;margin:10mm}body{font-family:Arial,sans-serif}h2{font-size:14px;margin-bottom:8px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #E5E7EB;padding:4px 8px;font-size:9px}th{background:#0F4C81;color:#fff;font-size:9px;text-align:left}</style></head><body><h2>Operations Log — ${binInfo?.Bin_Number || binNumber}</h2><table><thead><tr><th style="${headerStyle}">Date & Time</th><th style="${headerStyle}">Operation</th><th style="${headerStyle}">Operator</th><th style="${headerStyle}">Bay</th><th style="${headerStyle}">Tank</th><th style="${headerStyle}">Material</th><th style="${headerStyle}">Batch</th><th style="${headerStyle}">Status</th><th style="${headerStyle}">Result</th><th style="${headerStyle}">Remarks</th></tr></thead><tbody>${rows}</tbody></table></body></html>`);
    win.document.close();
    win.onload = () => { setTimeout(() => { win.focus(); win.print(); }, 300); };
    win.onafterprint = () => { win.close(); };
  };

  return (
      <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        {/* ─── Summary Card ──────────────────────────────────────────── */}
        {binInfo && (
          <Paper
            elevation={0}
            sx={{ flexShrink: 0, mb: 1.5, borderRadius: `${BORDER_RADIUS.lg}px`, border: '1px solid', borderColor: COLORS.border, overflow: 'hidden' }}
          >
            <Box sx={{ px: 2.5, py: 1.5, bgcolor: COLORS.background, borderBottom: '1px solid', borderColor: COLORS.border, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5 }}>
                <Box sx={{ width: 44, height: 44, borderRadius: `${BORDER_RADIUS.md}px`, bgcolor: COLORS.primary, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <InventoryIcon sx={{ color: '#fff', fontSize: 22 }} />
                </Box>
                <Box>
                  <Typography sx={{ fontWeight: 700, fontSize: '1.375rem', fontFamily: 'monospace', lineHeight: 1.1, color: COLORS.textPrimary }}>
                    {binInfo.Bin_Number}
                  </Typography>
                  <Typography sx={{ color: COLORS.textSecondary, ...TYPOGRAPHY.body, mt: 0.25 }}>
                    Bin Lifecycle Record
                  </Typography>
                </Box>
              </Box>
              <Box sx={{ display: 'flex', gap: 0.75 }}>
                <Button size="small" variant="outlined" startIcon={<ArrowBackIcon sx={{ fontSize: 14 }} />} onClick={() => navigate('/admin/bin-summary')} sx={{ fontSize: '0.72rem', py: 0.25, px: 1.25, minHeight: 32, borderRadius: 1.5, fontWeight: 600, fontFamily: FONT_FAMILY }}>
                  Back
                </Button>
                <Button size="small" variant="outlined" startIcon={<InventoryIcon sx={{ fontSize: 14 }} />} onClick={() => navigate(`/admin/audit/log?binNumber=${binNumber}`)} sx={{ fontSize: '0.72rem', py: 0.25, px: 1.25, minHeight: 32, borderRadius: 1.5, fontWeight: 600, fontFamily: FONT_FAMILY }}>
                  Audit Trail
                </Button>
              </Box>
            </Box>
            <Box sx={{ px: 2.5, py: 1, display: 'flex', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
              <Chip
                label={binInfo.Current_Status || 'N/A'}
                sx={{
                  height: 22, fontSize: '0.7rem', fontWeight: 600, px: 0.5, fontFamily: FONT_FAMILY,
                  borderRadius: `${BORDER_RADIUS.xs}px`,
                  bgcolor: binInfo.Current_Status === 'Available' ? '#E8F5E9' : binInfo.Current_Status === 'In Use' ? '#E3F0FF' : '#FFF3E0',
                  color: binInfo.Current_Status === 'Available' ? '#2E7D32' : binInfo.Current_Status === 'In Use' ? '#1565C0' : '#E65100',
                }}
              />
              <Divider orientation="vertical" flexItem sx={{ height: 18, alignSelf: 'center' }} />
              {[
                { label: 'Type', value: binInfo.Bin_Type_Name },
                { label: 'Category', value: binInfo.Bin_Category_Name },
                { label: 'Bay', value: binInfo.Current_Bay },
                { label: 'Tank', value: binInfo.Current_Tank },
                { label: 'Cycles', value: stats?.cycleCount ?? 0 },
                { label: 'Total Ops', value: totalOps },
              ].map((item, i) => (
                <Box key={item.label} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <Typography sx={{ color: COLORS.textSecondary, ...TYPOGRAPHY.caption }}>{item.label}:</Typography>
                  <Typography sx={{ fontWeight: 600, color: COLORS.textPrimary, fontFamily: FONT_FAMILY, fontSize: '0.78rem' }}>{item.value ?? '\u2014'}</Typography>
                  {i < 5 && <Divider orientation="vertical" flexItem sx={{ height: 16, alignSelf: 'center' }} />}
                </Box>
              ))}
              <Box sx={{ flex: 1 }} />
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <AccessTimeIcon sx={{ fontSize: 12, color: COLORS.textSecondary }} />
                <Typography sx={{ color: COLORS.textSecondary, fontFamily: FONT_FAMILY, fontSize: '0.7rem' }}>
                  Updated: {binInfo.Last_Updated ? formatDate(binInfo.Last_Updated) : '\u2014'}
                </Typography>
              </Box>
            </Box>
          </Paper>
        )}  

        {error && <Alert severity="error" sx={{ mb: 1, flexShrink: 0, fontSize: '0.78rem', borderRadius: `${BORDER_RADIUS.sm}px`, fontFamily: FONT_FAMILY }} onClose={() => setError('')}>{error}</Alert>}
        {loading && <LoadingSpinner />}

        {!loading && hasSearched && !error && operations.length === 0 && (
          <Paper variant="outlined" sx={{ p: 4, textAlign: 'center', border: '1px dashed', borderColor: COLORS.border, borderRadius: `${BORDER_RADIUS.lg}px` }}>
            <InventoryIcon sx={{ fontSize: 36, color: COLORS.textSecondary, mb: 1.5 }} />
            <Typography sx={{ color: COLORS.textSecondary, fontFamily: FONT_FAMILY, ...TYPOGRAPHY.body }}>
              {binNumber ? `Bin "${binNumber}" has no operational records.` : 'No bin number provided.'}
            </Typography>
          </Paper>
        )}

        {!loading && operations.length > 0 && (
          <>
            {/* ─── Search + Filter toolbar ──────────────────────────── */}
            <Box sx={{ overflow: 'auto', mb: 1 }}>
              <Paper elevation={0} sx={{ p: 1.25, display: 'flex', alignItems: 'center', gap: 1, border: '1px solid', borderColor: COLORS.border, borderRadius: `${BORDER_RADIUS.md}px`, bgcolor: COLORS.background, width: 'max-content', minWidth: '100%' }}>
                <TextField
                  size="small"
                  placeholder="Search timeline..."
                  value={searchText}
                  onChange={(e) => { setSearchText(e.target.value); setPage(0); }}
                  InputProps={{
                    startAdornment: <InputAdornment position="start"><SearchIcon sx={{ fontSize: 16, color: COLORS.textSecondary }} /></InputAdornment>,
                    endAdornment: searchText ? <InputAdornment position="end"><IconButton size="small" onClick={() => { setSearchText(''); setPage(0); }} sx={{ p: 0.25 }}><ClearIcon sx={{ fontSize: 14 }} /></IconButton></InputAdornment> : null,
                  }}
                  sx={{ width: 240, flexShrink: 0, '& .MuiOutlinedInput-root': { height: 36, fontSize: '0.75rem', fontFamily: FONT_FAMILY }, '& input::placeholder': { fontSize: '0.75rem', opacity: 1, color: COLORS.textSecondary, fontFamily: FONT_FAMILY } }}
                />
                <Divider orientation="vertical" flexItem sx={{ flexShrink: 0 }} />
                <FormControl size="small" sx={{ width: 130, flexShrink: 0 }}>
                  <InputLabel sx={{ fontSize: '0.75rem', fontFamily: FONT_FAMILY }}>Operation</InputLabel>
                  <Select value={operationFilter} label="Operation" onChange={(e) => { setOperationFilter(e.target.value); setPage(0); }} sx={{ fontSize: '0.78rem', fontFamily: FONT_FAMILY, height: 36, '& .MuiSelect-select': { py: 0.75 } }}>
                    <MenuItem value="" sx={{ fontSize: '0.78rem', fontFamily: FONT_FAMILY }}><em>All</em></MenuItem>
                    {operationOptions.map(opt => <MenuItem key={opt} value={opt} sx={{ fontSize: '0.78rem', fontFamily: FONT_FAMILY }}>{opt}</MenuItem>)}
                  </Select>
                </FormControl>
                <FormControl size="small" sx={{ width: 130, flexShrink: 0 }}>
                  <InputLabel sx={{ fontSize: '0.75rem', fontFamily: FONT_FAMILY }}>Operator</InputLabel>
                  <Select value={operatorFilter} label="Operator" onChange={(e) => { setOperatorFilter(e.target.value); setPage(0); }} sx={{ fontSize: '0.78rem', fontFamily: FONT_FAMILY, height: 36, '& .MuiSelect-select': { py: 0.75 } }}>
                    <MenuItem value="" sx={{ fontSize: '0.78rem', fontFamily: FONT_FAMILY }}><em>All</em></MenuItem>
                    {operatorOptions.map(opt => <MenuItem key={opt} value={opt} sx={{ fontSize: '0.78rem', fontFamily: FONT_FAMILY }}>{opt}</MenuItem>)}
                  </Select>
                </FormControl>
                <FormControl size="small" sx={{ width: 120, flexShrink: 0 }}>
                  <InputLabel sx={{ fontSize: '0.75rem', fontFamily: FONT_FAMILY }}>Status</InputLabel>
                  <Select value={statusFilter} label="Status" onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }} sx={{ fontSize: '0.78rem', fontFamily: FONT_FAMILY, height: 36, '& .MuiSelect-select': { py: 0.75 } }}>
                    <MenuItem value="" sx={{ fontSize: '0.78rem', fontFamily: FONT_FAMILY }}><em>All</em></MenuItem>
                    {statusOptions.map(opt => <MenuItem key={opt} value={opt} sx={{ fontSize: '0.78rem', fontFamily: FONT_FAMILY }}>{opt}</MenuItem>)}
                  </Select>
                </FormControl>
                <Divider orientation="vertical" flexItem sx={{ flexShrink: 0 }} />
                <TextField
                  size="small" type="date" InputLabelProps={{ shrink: true }}
                  value={fromDate} onChange={(e) => { setFromDate(e.target.value); setPage(0); }}
                  label="From"
                  sx={{ width: 120, flexShrink: 0, '& .MuiOutlinedInput-root': { height: 36, fontSize: '0.75rem', fontFamily: FONT_FAMILY }, '& .MuiInputLabel-root': { fontSize: '0.75rem', fontFamily: FONT_FAMILY } }}
                />
                <TextField
                  size="small" type="date" InputLabelProps={{ shrink: true }}
                  value={toDate} onChange={(e) => { setToDate(e.target.value); setPage(0); }}
                  label="To"
                  sx={{ width: 120, flexShrink: 0, '& .MuiOutlinedInput-root': { height: 36, fontSize: '0.75rem', fontFamily: FONT_FAMILY }, '& .MuiInputLabel-root': { fontSize: '0.75rem', fontFamily: FONT_FAMILY } }}
                />
                <Box sx={{ ml: 'auto', display: 'flex', gap: 0.5, alignItems: 'center', flexShrink: 0 }}>
                  {hasActiveFilters && (
                    <Tooltip title="Clear all filters">
                      <Button size="small" variant="text" startIcon={<ClearIcon sx={{ fontSize: 14 }} />} onClick={clearAllFilters} sx={{ fontSize: '0.7rem', color: COLORS.textSecondary, borderRadius: 1.5, whiteSpace: 'nowrap', fontFamily: FONT_FAMILY }}>
                        Clear
                      </Button>
                    </Tooltip>
                  )}
                  <Divider orientation="vertical" flexItem />
                  <Tooltip title="Refresh">
                    <IconButton size="small" onClick={handleRefresh} sx={{ p: 0.5 }}><RefreshIcon sx={{ fontSize: 18 }} /></IconButton>
                  </Tooltip>
                  <Tooltip title="Export Excel">
                    <IconButton size="small" onClick={handleExportExcel} disabled={!filteredOperations.length} sx={{ p: 0.5 }}><FileDownloadIcon sx={{ fontSize: 18 }} /></IconButton>
                  </Tooltip>
                  <Tooltip title="Export PDF">
                    <IconButton size="small" onClick={handleExportPdf} disabled={!filteredOperations.length} sx={{ p: 0.5 }}><PdfIcon sx={{ fontSize: 18 }} /></IconButton>
                  </Tooltip>
                  <Tooltip title="Print">
                    <IconButton size="small" onClick={handlePrint} disabled={!filteredOperations.length} sx={{ p: 0.5 }}><PrintIcon sx={{ fontSize: 18 }} /></IconButton>
                  </Tooltip>
                </Box>
              </Paper>
            </Box>

            {hasActiveFilters && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 1, flexWrap: 'wrap' }}>
                {activeFilterChips.map(chip => (
                  <Chip
                    key={chip.key}
                    label={chip.label}
                    size="small"
                    onDelete={() => removeFilter(chip.key)}
                    sx={{ height: 22, fontSize: '0.68rem', fontWeight: 500, fontFamily: FONT_FAMILY }}
                  />
                ))}
                <Typography sx={{ ml: 'auto', color: COLORS.textSecondary, fontSize: '0.68rem', fontFamily: FONT_FAMILY }}>
                  {filteredOperations.length} of {totalOps}
                </Typography>
              </Box>
            )}

            <TableContainer
              component={Paper}
              sx={{
                flex: 1, minHeight: 0, overflow: 'auto',
                border: '1px solid', borderColor: COLORS.border, borderRadius: `${BORDER_RADIUS.lg}px`,
              }}
            >
              <Table size="small" stickyHeader sx={{ minWidth: 1200 }}>
                <TableHead>
                  <TableRow>
                    {['Date & Time','Operation','Operator','Bay','Tank','Material','Batch','Status','Duration','Result','Remarks',''].map((label, i) => (
                      <TableCell
                        key={label || `view-${i}`}
                        sx={{
                          fontWeight: 600, fontSize: '0.7rem', whiteSpace: 'nowrap',
                          textTransform: 'uppercase', letterSpacing: '0.04em',
                          py: 0.5, px: 1, bgcolor: COLORS.background, color: COLORS.textSecondary,
                          fontFamily: FONT_FAMILY,
                          borderBottom: '1px solid', borderColor: COLORS.border,
                          width: i === 11 ? 48 : undefined,
                        }}
                      >
                        {label || ''}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {paginatedOps.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={12} align="center" sx={{ py: 6, borderBottom: 'none' }}>
                        <Typography sx={{ color: COLORS.textSecondary, fontFamily: FONT_FAMILY, fontSize: '0.8125rem' }}>
                          No operations match your filters.
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : paginatedOps.map((event, idx) => {
                    const opCfg = OPERATION_CONFIG[event.type] || { label: event.phase || 'Unknown', color: '#546E7A', bg: '#F5F5F5', icon: '●' };
                    const stInfo = getStatusInfo(event.type);
                    const d = event.details || {};
                    const durMin = durationToMinutes(event.duration);

                    return (
                      <TableRow
                        key={idx}
                        hover
                        sx={{
                          cursor: 'pointer',
                          '&:last-child td': { borderBottom: 0 },
                          transition: TRANSITIONS.fast,
                        }}
                        onClick={() => setDrawerEvent(event)}
                      >
                        <TableCell sx={{ fontFamily: FONT_FAMILY, fontSize: '0.8125rem', fontWeight: 400, py: 0.5, px: 1, whiteSpace: 'nowrap', color: COLORS.textSecondary, lineHeight: 1.4 }}>
                          {formatDateTime(event.timestamp)}
                        </TableCell>
                        <TableCell sx={{ py: 0.5, px: 1, lineHeight: 1.4 }}>
                          <Chip
                            label={opCfg.label}
                            sx={{
                              height: 22, fontSize: '0.7rem', fontWeight: 600, borderRadius: `${BORDER_RADIUS.xs}px`, fontFamily: FONT_FAMILY,
                              bgcolor: opCfg.bg, color: opCfg.color,
                              '& .MuiChip-label': { px: 0.75 },
                            }}
                          />
                        </TableCell>
                        <TableCell sx={{ py: 0.5, px: 1, lineHeight: 1.4 }}>
                          <Typography sx={{ fontSize: '0.8125rem', fontWeight: 500, display: 'block', lineHeight: 1.4, color: COLORS.textPrimary, fontFamily: FONT_FAMILY }}>
                            {event.operator || '\u2014'}
                          </Typography>
                          {event.operatorRole && (
                            <Typography sx={{ fontSize: '0.7rem', color: COLORS.textSecondary, display: 'block', lineHeight: 1.4, mt: 0.15, fontFamily: FONT_FAMILY }}>
                              {event.operatorRole}
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell sx={{ py: 0.5, px: 1, lineHeight: 1.4 }}>
                          {d.bay ? (
                            <Chip label={d.bay} variant="outlined" sx={{ height: 22, fontSize: '0.7rem', fontWeight: 500, borderRadius: `${BORDER_RADIUS.xs}px`, borderColor: COLORS.border, fontFamily: FONT_FAMILY }} />
                          ) : (
                            <Typography sx={{ fontSize: '0.8125rem', color: COLORS.textSecondary, fontFamily: FONT_FAMILY }}>\u2014</Typography>
                          )}
                        </TableCell>
                        <TableCell sx={{ py: 0.5, px: 1, lineHeight: 1.4 }}>
                          {d.tank ? (
                            <Chip label={d.tank} variant="outlined" sx={{ height: 22, fontSize: '0.7rem', fontWeight: 500, borderRadius: `${BORDER_RADIUS.xs}px`, borderColor: COLORS.border, fontFamily: FONT_FAMILY }} />
                          ) : (
                            <Typography sx={{ fontSize: '0.8125rem', color: COLORS.textSecondary, fontFamily: FONT_FAMILY }}>\u2014</Typography>
                          )}
                        </TableCell>
                        <TableCell sx={{ py: 0.5, px: 1, lineHeight: 1.4 }}>
                          <Typography sx={{ fontSize: '0.8125rem', fontWeight: 400, color: COLORS.textPrimary, fontFamily: FONT_FAMILY }}>
                            {d.material || '\u2014'}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ py: 0.5, px: 1, lineHeight: 1.4 }}>
                          <Typography sx={{ fontSize: '0.8125rem', fontWeight: 400, fontFamily: d.batch ? 'monospace' : FONT_FAMILY, color: COLORS.textPrimary }}>
                            {d.batch || '\u2014'}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ py: 0.5, px: 1, lineHeight: 1.4 }}>
                          <Chip
                            label={stInfo.label}
                            color={stInfo.color}
                            variant="outlined"
                            sx={{ height: 22, fontSize: '0.7rem', fontWeight: 600, borderRadius: `${BORDER_RADIUS.xs}px`, fontFamily: FONT_FAMILY }}
                          />
                        </TableCell>
                        <TableCell sx={{ py: 0.5, px: 1, lineHeight: 1.4 }}>
                          <Typography sx={{ fontSize: '0.8125rem', fontWeight: 400, fontFamily: FONT_FAMILY, color: COLORS.textSecondary, lineHeight: 1.4 }}>
                            {durMin !== null ? `${durMin}m` : '\u2014'}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ py: 0.5, px: 1, lineHeight: 1.4 }}>
                          {d.result ? (
                            <Chip
                              label={d.result}
                              color={d.result === 'PASS' ? 'success' : 'error'}
                              variant="outlined"
                              sx={{ height: 22, fontSize: '0.7rem', fontWeight: 600, borderRadius: `${BORDER_RADIUS.xs}px`, fontFamily: FONT_FAMILY }}
                            />
                          ) : (
                            <Typography sx={{ fontSize: '0.8125rem', color: COLORS.textSecondary, fontFamily: FONT_FAMILY }}>\u2014</Typography>
                          )}
                        </TableCell>
                        <TableCell sx={{ py: 0.5, px: 1, maxWidth: 160, lineHeight: 1.4 }}>
                          <Typography
                            sx={{
                              fontSize: '0.8125rem', fontWeight: 400, fontFamily: FONT_FAMILY, display: 'block',
                              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 160,
                              color: d.remarks ? COLORS.textPrimary : COLORS.textSecondary,
                            }}
                          >
                            {d.remarks || '\u2014'}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ py: 0.5, px: 1, textAlign: 'center', width: 48, lineHeight: 1.4 }}>
                          <Tooltip title="View details">
                            <ViewIcon sx={{ fontSize: 16, color: COLORS.textDisabled, cursor: 'pointer', '&:hover': { color: COLORS.primary } }} />
                          </Tooltip>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>

            {/* ─── Pagination ─────────────────────────────────────────── */}
            {filteredOperations.length > pageSize && (
              <Box sx={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', mt: 0.75, flexShrink: 0 }}>
                <TablePagination
                  component="div"
                  count={filteredOperations.length}
                  page={page}
                  onPageChange={(_, p) => setPage(p)}
                  rowsPerPage={pageSize}
                  onRowsPerPageChange={(e) => { setPageSize(Number(e.target.value)); setPage(0); }}
                  rowsPerPageOptions={[10, 25, 50, 100]}
                  sx={{ '.MuiTablePagination-toolbar': { minHeight: 36, fontSize: '0.68rem', fontFamily: FONT_FAMILY }, '.MuiTablePagination-selectLabel, .MuiTablePagination-displayedRows': { fontSize: '0.68rem', color: COLORS.textSecondary, fontFamily: FONT_FAMILY } }}
                />
              </Box>
            )}
          </>
        )}

        {/* ─── Operations Detail Drawer ───────────────────────────────── */}
        <Drawer anchor="right" open={Boolean(drawerEvent)} onClose={() => setDrawerEvent(null)} PaperProps={{ sx: { width: { xs: '100%', sm: 480 }, p: 0 } }}>
          {drawerEvent && (() => {
            const ev = drawerEvent;
            const opCfg = OPERATION_CONFIG[ev.type] || { label: ev.phase || 'Unknown', color: '#546E7A', bg: '#F5F5F5', icon: '●' };
            const stInfo = getStatusInfo(ev.type);
            const d = ev.details || {};
            const durMin = durationToMinutes(ev.duration);

            return (
              <Box>
                  <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: COLORS.border, bgcolor: COLORS.background, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <Box>
                    <Typography sx={{ fontSize: '0.7rem', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: COLORS.textSecondary, fontFamily: FONT_FAMILY }}>
                      Operation Detail
                    </Typography>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
                      <Box component="span" sx={{ color: opCfg.color, fontSize: '1rem' }}>{opCfg.icon}</Box>
                      <Typography sx={{ fontWeight: 700, fontSize: '0.875rem', fontFamily: FONT_FAMILY }}>{ev.title}</Typography>
                      <Chip label={opCfg.label} size="small" sx={{ height: 20, fontSize: '0.68rem', fontWeight: 600, fontFamily: FONT_FAMILY, bgcolor: opCfg.bg, color: opCfg.color, borderRadius: `${BORDER_RADIUS.xs}px` }} />
                      <Chip label={stInfo.label} size="small" color={stInfo.color} variant="outlined" sx={{ height: 20, fontSize: '0.68rem', fontWeight: 600, fontFamily: FONT_FAMILY, borderRadius: `${BORDER_RADIUS.xs}px` }} />
                    </Box>
                  </Box>
                  <IconButton size="small" onClick={() => setDrawerEvent(null)} sx={{ p: 0.5 }}><CloseIcon sx={{ fontSize: 16 }} /></IconButton>
                </Box>
                <Box sx={{ p: 2 }}>
                  <Grid container spacing={1.25}>
                    <Grid item xs={6}><Field label="Timestamp" value={formatDateTime(ev.timestamp)} mono /></Grid>
                    <Grid item xs={6}><Field label="Duration" value={durMin !== null ? formatMinDisplay(durMin) : '\u2014'} /></Grid>
                    <Grid item xs={6}><Field label="Operator" value={ev.operator || '\u2014'} /></Grid>
                    <Grid item xs={6}><Field label="Role" value={ev.operatorRole || '\u2014'} /></Grid>
                    {ev.startTime && ev.endTime && (
                      <>
                        <Grid item xs={6}><Field label="Start Time" value={formatDateTime(ev.startTime)} mono /></Grid>
                        <Grid item xs={6}><Field label="End Time" value={formatDateTime(ev.endTime)} mono /></Grid>
                      </>
                    )}
                    {d.material && <Grid item xs={6}><Field label="Material" value={d.material} /></Grid>}
                    {d.batch && <Grid item xs={6}><Field label="Batch" value={d.batch} mono /></Grid>}
                    {d.quantity && <Grid item xs={6}><Field label="Quantity" value={d.quantity} /></Grid>}
                    {d.bay && <Grid item xs={6}><Field label="Bay" value={d.bay} /></Grid>}
                    {d.tank && <Grid item xs={6}><Field label="Tank" value={d.tank} /></Grid>}
                    {d.condition && <Grid item xs={6}><Field label="Condition" value={d.condition} /></Grid>}
                    {d.method && <Grid item xs={6}><Field label="Cleaning Method" value={d.method} /></Grid>}
                    {d.agent && <Grid item xs={6}><Field label="Cleaning Agent" value={d.agent} /></Grid>}
                    {d.waterTemp && <Grid item xs={6}><Field label="Water Temp" value={d.waterTemp} /></Grid>}
                    {d.rinseCycles && <Grid item xs={6}><Field label="Rinse Cycles" value={d.rinseCycles} /></Grid>}
                    {d.result && (
                      <Grid item xs={6}>
                        <Typography sx={{ fontSize: '0.7rem', fontWeight: 500, fontFamily: FONT_FAMILY, color: COLORS.textSecondary, display: 'block', mb: 0.25 }}>Result</Typography>
                        <Chip label={d.result} size="small" color={d.result === 'PASS' ? 'success' : 'error'} sx={{ height: 22, fontSize: '0.7rem', fontWeight: 600, fontFamily: FONT_FAMILY, borderRadius: `${BORDER_RADIUS.xs}px` }} />
                      </Grid>
                    )}
                    {d.failureReason && <Grid item xs={12}><Field label="Failure Reason" value={d.failureReason} /></Grid>}
                    {d.remarks && <Grid item xs={12}><Field label="Remarks" value={`"${d.remarks}"`} /></Grid>}
                    {d.type && <Grid item xs={6}><Field label="Bin Type" value={d.type} /></Grid>}
                    {d.category && <Grid item xs={6}><Field label="Category" value={d.category} /></Grid>}
                    {d.capacity && <Grid item xs={6}><Field label="Capacity" value={d.capacity} /></Grid>}
                    {d.cycleNumber && <Grid item xs={6}><Field label="Cycle" value={`#${d.cycleNumber}`} /></Grid>}
                  </Grid>
                  {d.checks && (
                    <Box sx={{ mt: 2 }}>
                      <Typography sx={{ fontSize: '0.7rem', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: COLORS.textSecondary, display: 'block', mb: 0.75, fontFamily: FONT_FAMILY }}>Inspection Checks</Typography>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                        {Object.entries(d.checks).map(([check, value]) => (
                          <Chip
                            key={check}
                            label={`${check}: ${value}`}
                            size="small"
                            color={value === 'Pass' ? 'success' : value === 'Fail' ? 'error' : 'default'}
                            variant="outlined"
                            sx={{ height: 22, fontSize: '0.7rem', fontFamily: FONT_FAMILY, borderRadius: `${BORDER_RADIUS.xs}px` }}
                          />
                        ))}
                      </Box>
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
