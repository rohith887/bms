import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  Box, IconButton, Tooltip, Alert, TextField, InputAdornment,
  Dialog, DialogTitle, DialogContent, DialogActions, Button, Typography,
  Divider, Chip, LinearProgress, Paper, Snackbar, Portal, Grid, MenuItem,
  Select, FormControl, InputLabel, Collapse,
} from '@mui/material';
import {
  Visibility as VisibilityIcon, Edit as EditIcon, Delete as DeleteIcon,
  Inventory2 as Inventory2Icon, Download as DownloadIcon, Print as PrintIcon,
  Search as SearchIcon, QrCode as QrCodeIcon, ContentCopy as ContentCopyIcon,
  Close as CloseIcon, FilterList as FilterListIcon,
  ExpandMore as ExpandMoreIcon, ExpandLess as ExpandLessIcon,
  Clear as ClearIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import LoadingSpinner from '../../../components/common/LoadingSpinner';
import PageHeader from '../../../components/common/PageHeader';
import DataTable from '../../../components/common/DataTable';
import StatusChip from '../../../components/common/StatusChip';
import EmptyState from '../../../components/common/EmptyState';
import ConfirmationDialog from '../../../components/common/ConfirmationDialog';
import useAuth from '../../../hooks/useAuth';
import { useNotification } from '../../../contexts/NotificationContext';
import binService from '../../../services/binService';
import masterService from '../../../services/masterService';
import CommonQrPreview from '../../../components/common/QrPreviewDialog';
import { formatRegisteredOn } from '../../../utils/formatters';

// QR_Image values are root-relative paths like `/uploads/bin_qr/BIN000001.png`.
// They are served directly (not under /api) via Express static middleware
// and the Vite dev proxy handles `/uploads` → backend.
// No prefix needed in either dev or production.
const getQrUrl = (path) => {
  if (!path) return null;
  return path.startsWith('http') ? path : `${window.location.origin}${path}`;
};
function copyToClipboard(text) {
  navigator.clipboard.writeText(text);
}

function formatBinCode(binCode) {
  if (!binCode) return null;
  return String(binCode).toUpperCase();
}

// ─── Filter constants ─────────────────────────────────────────────────────────

const WORKFLOW_STATUSES = [
  'Awaiting_Loading',
  'Loading_In_Progress',
  'Cleaning_In_Progress',
  'Awaiting_QA',
  'Awaiting_Unloading',
  'Unloading_In_Progress',
  'QA_Passed',
  'QA_Failed',
  'Awaiting_Reinspection',
];

const WORKFLOW_STATUS_LABELS = {
  Awaiting_Loading:      'Awaiting Loading',
  Loading_In_Progress:   'Loading In Progress',
  Cleaning_In_Progress:  'Cleaning In Progress',
  Awaiting_QA:           'Awaiting QA Inspection',
  Awaiting_Unloading:    'Awaiting Unloading',
  Unloading_In_Progress: 'Unloading In Progress',
  QA_Passed:             'QA Passed',
  QA_Failed:             'QA Failed',
  Awaiting_Reinspection: 'Awaiting Reinspection',
};

const EMPTY_FILTERS = {
  workflowStatus: '',
  activeStatus:   '',
  binType:        '',
  category:       '',
};

// ─── Workflow Status Chip Color Helper ───────────────────────────────────────

function getWorkflowStatusChipColor(status) {
  const normalized = (status || '').toLowerCase().trim();
  switch (normalized) {
    case 'available':
      return { bgcolor: '#E8F5E9', color: '#2E7D32', border: '#A5D6A7' };
    case 'reserved':
      return { bgcolor: '#E3F2FD', color: '#1565C0', border: '#90CAF9' };
    case 'loading in progress':
      return { bgcolor: '#FFF3E0', color: '#E65100', border: '#FFCC80' };
    case 'loading completed':
      return { bgcolor: '#E8F5E9', color: '#2E7D32', border: '#A5D6A7' };
    case 'unloading in progress':
      return { bgcolor: '#F3E5F5', color: '#6A1B9A', border: '#CE93D8' };
    case 'unloading completed':
      return { bgcolor: '#E8F5E9', color: '#2E7D32', border: '#A5D6A7' };
    case 'put away in progress':
      return { bgcolor: '#E8EAF6', color: '#283593', border: '#9FA8DA' };
    case 'put away completed':
      return { bgcolor: '#E8F5E9', color: '#2E7D32', border: '#A5D6A7' };
    case 'picking in progress':
      return { bgcolor: '#E0F7FA', color: '#00695C', border: '#80DEEA' };
    case 'picking completed':
      return { bgcolor: '#E8F5E9', color: '#2E7D32', border: '#A5D6A7' };
    case 'quality inspection':
      return { bgcolor: '#FFFDE7', color: '#F57F17', border: '#FFF176' };
    case 'awaiting approval':
      return { bgcolor: '#E3F2FD', color: '#1565C0', border: '#90CAF9' };
    case 'on hold':
      return { bgcolor: '#FFEBEE', color: '#C62828', border: '#EF9A9A' };
    case 'released':
      return { bgcolor: '#E8F5E9', color: '#2E7D32', border: '#A5D6A7' };
    case 'closed':
      return { bgcolor: '#F5F5F5', color: '#616161', border: '#BDBDBD' };
    default:
      return { bgcolor: '#F5F5F5', color: '#616161', border: '#BDBDBD' };
  }
}

// ─── Bin Information Preview Dialog ─────────────────────────────────────────

function QrPreviewDialog({ open, bin, onClose }) {
  const { notifySuccess } = useNotification();

  if (!bin) return null;

  const binCode = bin.Bin_Code || bin.Bin_Number;

  // Static hardcoded placeholder data for the Bin Information card
  const staticBinInfo = {
    binCode: 'BIN000001',
    binNumber: 'BIN-001',
    binName: 'Raw Material Bin',
    category: 'Primary Production',
    binType: 'Intermediate Bulk Container',
    capacity: '120.000 L',
    workflowStatus: 'Loading In Progress',
    location: 'Production Block A',
    zone: 'Warehouse 01',
    rack: 'R-12',
    shelf: 'S-03',
    createdBy: 'System Administrator',
    createdDate: '15 Jun 2026',
    lastUpdated: '20 Jun 2026',
    description: 'Intermediate storage bin used for production.',
  };

  const handleDownload = () => {
    notifySuccess(`Bin info for ${binCode} downloaded`);
  };

  const handlePrint = () => {
    const statusColors = getWorkflowStatusChipColor(staticBinInfo.workflowStatus);
    const printWin = window.open('', '_blank', 'width=800,height=900');
    if (!printWin) {
      notifySuccess('Please allow pop-ups to print');
      return;
    }
    const htmlContent = `
      <!DOCTYPE html>
      <html><head><title>PBLMS — Bin Information — ${staticBinInfo.binCode}</title>
      <style>
        @page { size: A4 portrait; margin: 20mm; }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
          font-family: 'Segoe UI', 'Inter', Arial, sans-serif;
          padding: 32px;
          color: #243447;
          background: #fff;
        }
        .card {
          border: 1px solid #D8E2EC;
          border-radius: 12px;
          padding: 32px;
          max-width: 600px;
          margin: 0 auto;
        }
        .header {
          text-align: center;
          margin-bottom: 24px;
          padding-bottom: 16px;
          border-bottom: 2px solid #E8EDF2;
        }
        .header .logo {
          font-size: 14px;
          font-weight: 800;
          color: #0F4C81;
          letter-spacing: 3px;
          text-transform: uppercase;
          margin-bottom: 4px;
        }
        .header .logo-sub {
          font-size: 9px;
          color: #607080;
          letter-spacing: 1.5px;
          text-transform: uppercase;
          margin-bottom: 12px;
        }
        .header h1 {
          font-size: 22px;
          font-weight: 700;
          color: #0F4C81;
          margin-bottom: 4px;
        }
        .header .subtitle {
          font-size: 12px;
          color: #607080;
        }
        .section-title {
          font-size: 11px;
          font-weight: 700;
          color: #0F4C81;
          text-transform: uppercase;
          letter-spacing: 1.5px;
          margin-bottom: 16px;
        }
        .info-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 0;
        }
        .info-item {
          padding: 10px 0;
          border-bottom: 1px solid #F0F2F5;
        }
        .info-item.full-width {
          grid-column: 1 / -1;
        }
        .info-label {
          font-size: 10px;
          color: #607080;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          margin-bottom: 3px;
        }
        .info-value {
          font-size: 13px;
          color: #243447;
          font-weight: 500;
        }
        .chip {
          display: inline-block;
          padding: 3px 10px;
          border-radius: 12px;
          font-size: 11px;
          font-weight: 600;
        }
        .chip-status {
          background: ${statusColors.bgcolor};
          color: ${statusColors.color};
          border: 1px solid ${statusColors.border};
        }
        .chip-category {
          background: #E3F2FD;
          color: #1565C0;
          border: 1px solid #90CAF9;
        }
        .chip-type {
          background: #F3E5F5;
          color: #6A1B9A;
          border: 1px solid #CE93D8;
        }
        .divider {
          border: none;
          border-top: 1px solid #E8EDF2;
          margin: 16px 0;
        }
        .footer {
          text-align: center;
          margin-top: 24px;
          padding-top: 16px;
          border-top: 1px solid #E8EDF2;
          font-size: 10px;
          color: #9E9E9E;
        }
        @media print {
          body { padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .card { border: 1px solid #D8E2EC; box-shadow: none; }
        }
      </style></head><body>
        <div class="card">
          <div class="header">
            <div class="logo">PAMS</div>
            <div class="logo-sub">Pharmaceutical Asset Management System</div>
            <h1>${staticBinInfo.binCode}</h1>
            <div class="subtitle">Bin Information Card</div>
          </div>
          <div class="section-title">Bin Information</div>
          <div class="info-grid">
            <div class="info-item">
              <div class="info-label">Bin Code</div>
              <div class="info-value">${staticBinInfo.binCode}</div>
            </div>
            <div class="info-item">
              <div class="info-label">Bin Number</div>
              <div class="info-value">${staticBinInfo.binNumber}</div>
            </div>
            <div class="info-item full-width">
              <div class="info-label">Bin Name</div>
              <div class="info-value">${staticBinInfo.binName}</div>
            </div>
            <div class="info-item">
              <div class="info-label">Category</div>
              <div class="info-value"><span class="chip chip-category">${staticBinInfo.category}</span></div>
            </div>
            <div class="info-item">
              <div class="info-label">Bin Type</div>
              <div class="info-value"><span class="chip chip-type">${staticBinInfo.binType}</span></div>
            </div>
            <div class="info-item">
              <div class="info-label">Capacity</div>
              <div class="info-value">${staticBinInfo.capacity}</div>
            </div>
            <div class="info-item">
              <div class="info-label">Workflow Status</div>
              <div class="info-value"><span class="chip chip-status">${staticBinInfo.workflowStatus}</span></div>
            </div>
          </div>
          <hr class="divider" />
          <div class="info-grid">
            <div class="info-item">
              <div class="info-label">Location</div>
              <div class="info-value">${staticBinInfo.location}</div>
            </div>
            <div class="info-item">
              <div class="info-label">Zone</div>
              <div class="info-value">${staticBinInfo.zone}</div>
            </div>
            <div class="info-item">
              <div class="info-label">Rack</div>
              <div class="info-value">${staticBinInfo.rack}</div>
            </div>
            <div class="info-item">
              <div class="info-label">Shelf</div>
              <div class="info-value">${staticBinInfo.shelf}</div>
            </div>
          </div>
          <hr class="divider" />
          <div class="info-grid">
            <div class="info-item">
              <div class="info-label">Created By</div>
              <div class="info-value">${staticBinInfo.createdBy}</div>
            </div>
            <div class="info-item">
              <div class="info-label">Created Date</div>
              <div class="info-value">${staticBinInfo.createdDate}</div>
            </div>
            <div class="info-item">
              <div class="info-label">Last Updated</div>
              <div class="info-value">${staticBinInfo.lastUpdated}</div>
            </div>
          </div>
          <hr class="divider" />
          <div class="info-item full-width" style="padding: 10px 0; border: none;">
            <div class="info-label">Description</div>
            <div class="info-value">${staticBinInfo.description}</div>
          </div>
          <div class="footer">
            PAMS &mdash; Pharmaceutical Asset Management System &mdash; Generated on ${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
          </div>
        </div>
      </body></html>
    `;
    printWin.document.write(htmlContent);
    printWin.document.close();

    // Wait for the document to fully render before triggering print
    printWin.onload = () => {
      setTimeout(() => {
        printWin.focus();
        printWin.print();
      }, 300);
    };

    // Close the print window only after printing completes or is cancelled
    printWin.onafterprint = () => {
      printWin.close();
    };
  };

  const handleCopyBinCode = () => {
    copyToClipboard(staticBinInfo.binCode);
    notifySuccess(`Bin code ${staticBinInfo.binCode} copied to clipboard`);
  };

  // Two-column info row helper
  const InfoRow = ({ label, value }) => (
    <Box sx={{ display: 'flex', py: 1, borderBottom: '1px solid', borderColor: 'grey.100' }}>
      <Typography
        variant="body2"
        sx={{ width: '40%', color: 'text.secondary', fontWeight: 600, fontSize: '0.8rem' }}
      >
        {label}
      </Typography>
      <Typography variant="body2" sx={{ width: '60%', fontWeight: 500, fontSize: '0.8rem', color: 'text.primary' }}>
        {value}
      </Typography>
    </Box>
  );

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ textAlign: 'center', pb: 1, pt: 2 }}>
        <Typography variant="h6" sx={{ fontWeight: 700, fontSize: '0.95rem' }}>
          {staticBinInfo.binCode}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Bin Preview
        </Typography>
      </DialogTitle>
      <Divider />
      <DialogContent sx={{ py: 3, px: 3 }}>
        <Paper
          elevation={0}
          sx={{
            p: 3,
            border: '1px solid',
            borderColor: 'grey.200',
            borderRadius: 2,
            bgcolor: '#FAFBFC',
          }}
        >
          {/* Section Title */}
          <Typography
            variant="subtitle2"
            sx={{
              fontWeight: 700,
              fontSize: '0.75rem',
              letterSpacing: 1.5,
              textTransform: 'uppercase',
              color: 'primary.main',
              mb: 2,
            }}
          >
            BIN INFORMATION
          </Typography>

          {/* Info Rows */}
          <InfoRow label="Bin Code" value={staticBinInfo.binCode} />
          <InfoRow label="Bin Number" value={staticBinInfo.binNumber} />
          <InfoRow label="Bin Name" value={staticBinInfo.binName} />

          {/* Category Chip */}
          <Box sx={{ display: 'flex', py: 1, borderBottom: '1px solid', borderColor: 'grey.100' }}>
            <Typography variant="body2" sx={{ width: '40%', color: 'text.secondary', fontWeight: 600, fontSize: '0.8rem' }}>
              Category
            </Typography>
            <Box sx={{ width: '60%' }}>
              <Chip
                label={staticBinInfo.category}
                size="small"
                color="primary"
                variant="outlined"
                sx={{ fontSize: '0.72rem', height: 24, fontWeight: 600 }}
              />
            </Box>
          </Box>

          {/* Bin Type Chip */}
          <Box sx={{ display: 'flex', py: 1, borderBottom: '1px solid', borderColor: 'grey.100' }}>
            <Typography variant="body2" sx={{ width: '40%', color: 'text.secondary', fontWeight: 600, fontSize: '0.8rem' }}>
              Bin Type
            </Typography>
            <Box sx={{ width: '60%' }}>
              <Chip
                label={staticBinInfo.binType}
                size="small"
                color="secondary"
                variant="outlined"
                sx={{ fontSize: '0.72rem', height: 24, fontWeight: 600 }}
              />
            </Box>
          </Box>

          <InfoRow label="Capacity" value={staticBinInfo.capacity} />

          {/* Workflow Status Chip */}
          <Box sx={{ display: 'flex', py: 1, borderBottom: '1px solid', borderColor: 'grey.100' }}>
            <Typography variant="body2" sx={{ width: '40%', color: 'text.secondary', fontWeight: 600, fontSize: '0.8rem' }}>
              Workflow Status
            </Typography>
            <Box sx={{ width: '60%' }}>
              <Chip
                label={staticBinInfo.workflowStatus}
                size="small"
                sx={{
                  fontSize: '0.72rem',
                  height: 24,
                  fontWeight: 600,
                  bgcolor: getWorkflowStatusChipColor(staticBinInfo.workflowStatus).bgcolor,
                  color: getWorkflowStatusChipColor(staticBinInfo.workflowStatus).color,
                  border: `1px solid ${getWorkflowStatusChipColor(staticBinInfo.workflowStatus).border}`,
                }}
              />
            </Box>
          </Box>

          <InfoRow label="Location" value={staticBinInfo.location} />
          <InfoRow label="Zone" value={staticBinInfo.zone} />
          <InfoRow label="Rack" value={staticBinInfo.rack} />
          <InfoRow label="Shelf" value={staticBinInfo.shelf} />

          <Divider sx={{ my: 1.5 }} />

          <InfoRow label="Created By" value={staticBinInfo.createdBy} />
          <InfoRow label="Created Date" value={staticBinInfo.createdDate} />
          <InfoRow label="Last Updated" value={staticBinInfo.lastUpdated} />

          {/* Description - full width */}
          <Box sx={{ pt: 1.5 }}>
            <Typography variant="body2" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.8rem', mb: 0.5 }}>
              Description
            </Typography>
            <Typography variant="body2" sx={{ fontSize: '0.8rem', color: 'text.primary', lineHeight: 1.6 }}>
              {staticBinInfo.description}
            </Typography>
          </Box>
        </Paper>
      </DialogContent>
      <Divider />
      <DialogActions sx={{ justifyContent: 'center', gap: 1, px: 3, pb: 2, flexWrap: 'wrap' }}>
        <Button variant="outlined" startIcon={<DownloadIcon />} onClick={handleDownload} size="small">
          Download
        </Button>
        <Button variant="outlined" startIcon={<PrintIcon />} onClick={handlePrint} size="small">
          Print
        </Button>
        <Button variant="contained" startIcon={<CloseIcon />} onClick={onClose} size="small">
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── Register Bin Dialog ─────────────────────────────────────────────────────

const CAPACITY_UNITS = ['L', 'kg', 'g', 'mL', 'units'];

function getRegisterFieldError(form, field) {
  if (!form._touched?.[field]) return null;
  switch (field) {
    case 'binTypeId':   return !form.binTypeId ? 'Bin Type is required' : null;
    case 'binCategoryId': return !form.binCategoryId ? 'Bin Category is required' : null;
    case 'capacity':    return (!form.capacity || parseFloat(form.capacity) <= 0) ? 'Capacity must be greater than zero' : null;
    case 'capacityUnit': return !form.capacityUnit.trim() ? 'Unit is required' : null;
    default: return null;
  }
}

const EMPTY_REGISTER_FORM = { binTypeId: '', binCategoryId: '', capacity: '', capacityUnit: 'L', _touched: {} };

function RegisterBinDialog({ open, onClose, onSuccess }) {
  const { notifySuccess, notifyFromApiError } = useNotification();
  const [form, setForm] = useState(EMPTY_REGISTER_FORM);
  const [binTypes, setBinTypes] = useState([]);
  const [binCategories, setBinCategories] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!open) return;
    masterService.getBinTypes().then(r => setBinTypes(r.data?.data || [])).catch(() => {});
    masterService.getBinCategories().then(r => setBinCategories(r.data?.data || [])).catch(() => {});
  }, [open]);

  const handleClose = () => {
    if (submitting) return;
    setForm(EMPTY_REGISTER_FORM);
    setError(null);
    onClose();
  };

  const handleChange = (field) => (e) => {
    setForm(prev => ({ ...prev, [field]: e.target.value, _touched: { ...prev._touched, [field]: true } }));
  };

  const isValid =
    form.binTypeId !== '' &&
    form.binCategoryId !== '' &&
    parseFloat(form.capacity) > 0 &&
    form.capacityUnit.trim().length > 0;

  const handleSubmit = async (e) => {
    e?.preventDefault();
    setError(null);
    setForm(prev => ({ ...prev, _touched: { binTypeId: true, binCategoryId: true, capacity: true, capacityUnit: true } }));
    if (!isValid) return;
    setSubmitting(true);
    try {
      const res = await binService.registerBin({
        binTypeId: parseInt(form.binTypeId, 10),
        binCategoryId: parseInt(form.binCategoryId, 10),
        capacity: parseFloat(form.capacity),
        capacityUnit: form.capacityUnit.trim(),
      });
      const created = res.data?.data;
      notifySuccess(`Bin ${created?.Bin_Code || created?.Bin_Number || ''} registered successfully`);
      setForm(EMPTY_REGISTER_FORM);
      setError(null);
      onSuccess(created);
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to create bin');
    } finally {
      setSubmitting(false);
    }
  };

  const fe = (field) => getRegisterFieldError(form, field);

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{ sx: { borderRadius: 3, maxWidth: 680 } }}
    >
      {/* Header */}
      <DialogTitle sx={{ pb: 1, pt: 2.5, px: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box sx={{ width: 36, height: 36, borderRadius: 2, bgcolor: 'primary.main', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Inventory2Icon sx={{ color: '#fff', fontSize: 18 }} />
            </Box>
            <Box>
              <Typography sx={{ fontWeight: 700, fontSize: '1rem', lineHeight: 1.2 }}>Register Bin</Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.72rem' }}>
                Register a new pharmaceutical storage bin
              </Typography>
            </Box>
          </Box>
          <IconButton onClick={handleClose} size="small" disabled={submitting}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>
      </DialogTitle>
      <Divider />

      <DialogContent sx={{ px: 3, pt: 2.5, pb: 1 }}>
        <Box component="form" id="register-bin-form" onSubmit={handleSubmit} noValidate>
          {error && (
            <Alert severity="error" sx={{ mb: 2, borderRadius: 1.5, fontSize: '0.78rem' }} onClose={() => setError(null)}>
              {error}
            </Alert>
          )}

          {/* Section label */}
          <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.65rem', letterSpacing: 0.8, textTransform: 'uppercase', color: 'text.secondary', mb: 1.5, display: 'block' }}>
            Bin Details
          </Typography>

          {/* Fields */}
          <Grid container spacing={1.5}>
            <Grid item xs={12} sm={6}>
              <TextField label="Bin Type" value={form.binTypeId} onChange={handleChange('binTypeId')} required fullWidth size="small" select error={Boolean(fe('binTypeId'))} helperText={fe('binTypeId')}>
                {binTypes.map(t => <MenuItem key={t.Bin_Type_ID} value={t.Bin_Type_ID}>{t.Type_Name}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField label="Bin Category" value={form.binCategoryId} onChange={handleChange('binCategoryId')} required fullWidth size="small" select error={Boolean(fe('binCategoryId'))} helperText={fe('binCategoryId')}>
                {binCategories.map(c => <MenuItem key={c.Bin_Category_ID} value={c.Bin_Category_ID}>{c.Category_Name}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField label="Capacity" type="number" value={form.capacity} onChange={handleChange('capacity')} required fullWidth size="small" error={Boolean(fe('capacity'))} helperText={fe('capacity')} inputProps={{ min: 0.001, step: 0.001 }} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField label="Unit" value={form.capacityUnit} onChange={handleChange('capacityUnit')} required fullWidth size="small" select error={Boolean(fe('capacityUnit'))} helperText={fe('capacityUnit')}>
                {CAPACITY_UNITS.map(u => <MenuItem key={u} value={u}>{u}</MenuItem>)}
              </TextField>
            </Grid>
          </Grid>

          {/* System Generated Info */}
          <Box sx={{ mt: 2, px: 1.75, py: 1.25, bgcolor: '#F5F7FA', borderRadius: 2, border: '1px solid', borderColor: 'grey.100', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.25 }}>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.6rem', fontWeight: 700, letterSpacing: 0.6, textTransform: 'uppercase', mr: 0.5 }}>
              System
            </Typography>
            <Chip label="Bin No: AUTO" size="small" sx={{ height: 20, fontSize: '0.6rem', fontWeight: 600, bgcolor: '#E3F2FD', color: '#1565C0', borderRadius: 1 }} />
            <Chip label="ID: AUTO" size="small" sx={{ height: 20, fontSize: '0.6rem', fontWeight: 600, bgcolor: '#E3F2FD', color: '#1565C0', borderRadius: 1 }} />
            <Chip label="Available" size="small" sx={{ height: 20, fontSize: '0.6rem', fontWeight: 600, bgcolor: '#E8F5E9', color: '#2E7D32', borderRadius: 1 }} />
            <Chip label="Cycles: 0" size="small" sx={{ height: 20, fontSize: '0.6rem', fontWeight: 600, bgcolor: '#F5F5F5', color: '#616161', borderRadius: 1 }} />
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.4 }}>
              <QrCodeIcon sx={{ fontSize: 13, color: 'text.disabled' }} />
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.58rem' }}>QR Auto</Typography>
            </Box>
          </Box>
        </Box>
      </DialogContent>

      <Divider />
      <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
        <Button variant="outlined" onClick={handleClose} disabled={submitting} sx={{ borderRadius: 1.5 }}>
          Cancel
        </Button>
        <Button
          type="submit"
          form="register-bin-form"
          variant="contained"
          disabled={!isValid || submitting}
          sx={{ borderRadius: 1.5, minWidth: 110 }}
        >
          {submitting ? 'Creating...' : 'Create Bin'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── Bulk QR Generation Dialog ──────────────────────────────────────────────

function BulkQrDialog({ open, bins, onClose, onComplete }) {
  const { notifySuccess, notifyError } = useNotification();
  const [status, setStatus] = useState('idle'); // idle | running | done
  const [progress, setProgress] = useState({ total: 0, completed: 0, generated: 0, skipped: 0, failed: 0 });
  const [results, setResults] = useState([]);

  // Find bins needing QR generation: those with Bin_Code but no QR_Image
  const binsNeedingQr = bins.filter((b) => b.Bin_Code && !b.QR_Image);
  const countMissing = binsNeedingQr.length;

  const handleStart = async () => {
    setStatus('running');
    setProgress({ total: binsNeedingQr.length, completed: 0, generated: 0, skipped: 0, failed: 0 });
    setResults([]);

    let generated = 0;
    let skipped = 0;
    let failed = 0;
    const allResults = [];

    for (let i = 0; i < binsNeedingQr.length; i++) {
      const bin = binsNeedingQr[i];
      const binCode = bin.Bin_Code;
      try {
        const res = await binService.regenerateQr(bin.Bin_ID);
        const updated = res.data?.data;
        if (updated?.QR_Image) {
          generated++;
          allResults.push({ binCode, status: 'generated', qrImage: updated.QR_Image });
          if (onComplete) onComplete(bin.Bin_ID, updated);
        } else {
          skipped++;
          allResults.push({ binCode, status: 'skipped', reason: 'No image returned' });
        }
      } catch (e) {
        failed++;
        allResults.push({ binCode, status: 'failed', reason: e.response?.data?.error?.message || e.message });
      }
      setProgress({ total: binsNeedingQr.length, completed: i + 1, generated, skipped, failed });
      setResults([...allResults]);
    }

    setStatus('done');
    if (generated > 0) notifySuccess(`Generated ${generated} QR code${generated !== 1 ? 's' : ''}`);
    if (failed > 0) notifyError(`${failed} generation${failed !== 1 ? 's' : ''} failed`);
  };

  return (
    <Dialog open={open} onClose={status === 'running' ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <QrCodeIcon sx={{ fontSize: 24, color: 'primary.main' }} />
        Generate Missing QR Codes
      </DialogTitle>
      <Divider />
      <DialogContent sx={{ py: 2 }}>
        {status === 'idle' && (
          <Box>
            <Typography variant="body2" sx={{ mb: 2 }}>
              {countMissing === 0
                ? 'All bins have QR codes. No missing QR codes detected.'
                : `${countMissing} bin${countMissing !== 1 ? 's' : ''} found without QR code${countMissing !== 1 ? 's' : ''}.`}
            </Typography>
            {countMissing > 0 && (
              <Paper variant="outlined" sx={{ p: 1.5, maxHeight: 200, overflowY: 'auto', mb: 2 }}>
                {binsNeedingQr.map((b) => (
                  <Chip
                    key={b.Bin_ID}
                    label={b.Bin_Code || b.Bin_Number}
                    size="small"
                    variant="outlined"
                    sx={{ mr: 0.5, mb: 0.5, fontSize: '0.65rem', height: 22 }}
                  />
                ))}
              </Paper>
            )}
          </Box>
        )}

        {status === 'running' && (
          <Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                Generating QR codes...
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {progress.completed} / {progress.total}
              </Typography>
            </Box>
            <LinearProgress
              variant="determinate"
              value={progress.total > 0 ? (progress.completed / progress.total) * 100 : 0}
              sx={{ height: 6, borderRadius: 3, mb: 1.5 }}
            />
            <Box sx={{ display: 'flex', gap: 2 }}>
              <Chip size="small" label={`Generated: ${progress.generated}`} color="success" variant="outlined" />
              <Chip size="small" label={`Skipped: ${progress.skipped}`} color="default" variant="outlined" />
              <Chip size="small" label={`Failed: ${progress.failed}`} color="error" variant="outlined" />
            </Box>
          </Box>
        )}

        {status === 'done' && (
          <Box>
            <Typography variant="body2" sx={{ mb: 1, fontWeight: 600 }}>
              Generation complete
            </Typography>
            <Box sx={{ display: 'flex', gap: 2, mb: 1.5 }}>
              <Chip size="small" label={`Generated: ${progress.generated}`} color="success" />
              <Chip size="small" label={`Skipped: ${progress.skipped}`} color="default" />
              <Chip size="small" label={`Failed: ${progress.failed}`} color="error" />
            </Box>
            {progress.failed > 0 && (
              <Paper variant="outlined" sx={{ p: 1.5, maxHeight: 150, overflowY: 'auto' }}>
                {results.filter((r) => r.status === 'failed').map((r, i) => (
                  <Typography key={i} variant="caption" color="error.main" sx={{ display: 'block', fontSize: '0.65rem' }}>
                    {r.binCode}: {r.reason}
                  </Typography>
                ))}
              </Paper>
            )}
          </Box>
        )}
      </DialogContent>
      <Divider />
      <DialogActions sx={{ px: 3, pb: 1.5, gap: 1 }}>
        {status === 'idle' && countMissing > 0 && (
          <Button variant="contained" onClick={handleStart} startIcon={<QrCodeIcon />}>
            Generate {countMissing} QR Code{countMissing !== 1 ? 's' : ''}
          </Button>
        )}
        <Button onClick={onClose} disabled={status === 'running'} color="inherit">
          {status === 'done' ? 'Close' : 'Cancel'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── QR Thumbnail Component ──────────────────────────────────────────────────

function QrThumbnail({ bin, onClick }) {
  const [imgError, setImgError] = useState(false);
  const qrSrc = getQrUrl(bin.QR_Image);

  useEffect(() => {
    setImgError(false);
  }, [bin.QR_Image]);

  if (!qrSrc || imgError) {
    return (
      <Tooltip title={!bin.QR_Image ? 'No QR code generated' : 'QR image missing or broken — click to regenerate'}>
        <Box
          onClick={(e) => { e.stopPropagation(); onClick(); }}
          sx={{
            width: 36, height: 36, borderRadius: 1,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            border: '1px dashed', borderColor: 'warning.main',
            bgcolor: '#FFF8E1', cursor: 'pointer',
            '&:hover': { bgcolor: '#FFF3CD', borderColor: 'warning.dark' },
          }}
          role="button"
          tabIndex={0}
          aria-label="Missing QR code — click to regenerate"
        >
          <QrCodeIcon sx={{ fontSize: 18, color: 'warning.main' }} />
        </Box>
      </Tooltip>
    );
  }

  return (
    <Tooltip title="Click to preview QR code">
      <Box
        component="img"
        src={qrSrc}
        alt={`QR for ${bin.Bin_Code || bin.Bin_Number}`}
        onError={() => setImgError(true)}
        onClick={(e) => { e.stopPropagation(); onClick(); }}
        sx={{
          width: 36, height: 36, display: 'block', borderRadius: 1,
          border: '1px solid', borderColor: 'grey.200',
          cursor: 'pointer',
          transition: 'transform 0.15s ease, box-shadow 0.15s ease',
          '&:hover': {
            transform: 'scale(2.5)',
            boxShadow: '0 4px 20px rgba(0,0,0,0.25)',
            zIndex: 100,
            position: 'relative',
            borderRadius: 2,
          },
        }}
        role="button"
        tabIndex={0}
        aria-label={`Preview QR code for ${bin.Bin_Code || bin.Bin_Number}`}
      />
    </Tooltip>
  );
}

// ─── Main BinMaster Component ────────────────────────────────────────────────

export default function BinMaster() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { notifySuccess, notifyFromApiError } = useNotification();

  const [bins, setBins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [deleteDialog, setDeleteDialog] = useState({ open: false, bin: null });

  // QR dialog state
  const [previewBin, setPreviewBin] = useState(null);
  const [qrPreviewBin, setQrPreviewBin] = useState(null);
  const [bulkDialogOpen, setBulkDialogOpen] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(false);

  // ─── Filter state ─────────────────────────────────────────────────────────
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [showFilters, setShowFilters] = useState(false);

  // Derived unique option lists from loaded bins
  const binTypeOptions = useMemo(() => {
    const seen = new Set();
    return bins.map(b => b.Bin_Type_Name).filter(v => v && !seen.has(v) && seen.add(v));
  }, [bins]);

  const categoryOptions = useMemo(() => {
    const seen = new Set();
    return bins.map(b => b.Bin_Category_Name).filter(v => v && !seen.has(v) && seen.add(v));
  }, [bins]);

  // Active filter chips for display
  const activeFilterChips = useMemo(() => {
    const chips = [];
    if (filters.workflowStatus) chips.push({ key: 'workflowStatus', label: `Status: ${WORKFLOW_STATUS_LABELS[filters.workflowStatus] || filters.workflowStatus}` });
    if (filters.activeStatus)   chips.push({ key: 'activeStatus',   label: `Active: ${filters.activeStatus}` });
    if (filters.binType)        chips.push({ key: 'binType',        label: `Type: ${filters.binType}` });
    if (filters.category)       chips.push({ key: 'category',       label: `Category: ${filters.category}` });
    return chips;
  }, [filters]);

  const hasActiveFilters = activeFilterChips.length > 0;

  const removeFilter = (key) => setFilters(prev => ({ ...prev, [key]: '' }));
  const clearAllFilters = () => setFilters(EMPTY_FILTERS);
  const setFilter = (key, value) => setFilters(prev => ({ ...prev, [key]: value }));

  // Apply filters to the loaded bins (frontend, no API calls)
  const filteredBins = useMemo(() => {
    return bins.filter(bin => {
      if (filters.workflowStatus && bin.Current_Status !== filters.workflowStatus) return false;
      if (filters.activeStatus === 'Active'   && bin.Is_Active !== 1) return false;
      if (filters.activeStatus === 'Inactive' && bin.Is_Active === 1) return false;
      if (filters.binType && bin.Bin_Type_Name !== filters.binType) return false;
      if (filters.category && bin.Bin_Category_Name !== filters.category) return false;
      return true;
    });
  }, [bins, filters]);

  const fetchBins = useCallback(async (searchTerm) => {
    try {
      const res = await binService.getBins(searchTerm ? { search: searchTerm } : {});
      setBins(res.data.data || []);
    } catch {
      setError('Failed to load bins');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchBins(search); }, [fetchBins, search]);

  const handleDeactivate = async ({ reason: reasonForChange, signaturePassword } = {}) => {
    try {
      await binService.deactivateBin(deleteDialog.bin.Bin_ID, { reasonForChange, signaturePassword });
      setDeleteDialog({ open: false, bin: null });
      fetchBins(search);
    } catch (e) {
      setError(e.response?.data?.error?.message || 'Deactivation failed');
      setDeleteDialog({ open: false, bin: null });
    }
  };

  const handleDownloadQr = async (e, bin) => {
    e.stopPropagation();
    if (!bin.QR_Image) { 
      notifyFromApiError('No QR code available for this bin');
      return;
    }
    try {
      const qrSrc = getQrUrl(bin.QR_Image);
      const a = document.createElement('a');
      a.href = qrSrc;
      a.download = `${bin.Bin_Code || bin.Bin_Number}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      notifySuccess(`QR code downloaded for ${bin.Bin_Code || bin.Bin_Number}`);
    } catch {
      notifyFromApiError('Failed to download QR code');
    }
  };

  const handlePrintQr = async (e, bin) => {
    e.stopPropagation();
    if (!bin.QR_Image) {
      notifyFromApiError('No QR code available for this bin');
      return;
    }
    const qrSrc = getQrUrl(bin.QR_Image);
    const binCode = bin.Bin_Code || bin.Bin_Number;

    // Pre-fetch the QR image and convert to base64 data URL
    // This ensures the image is fully available before we write it to the print window
    let qrDataUrl = qrSrc;
    try {
      const response = await fetch(qrSrc);
      const blob = await response.blob();
      qrDataUrl = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.readAsDataURL(blob);
      });
    } catch {
      // If fetch fails (CORS, network), fall back to the original URL
      // and rely on the image load handler below
    }

    const win = window.open('', '_blank', 'width=600,height=700');
    if (!win) {
      notifyFromApiError('Please allow pop-ups to print');
      return;
    }
    win.document.write(`
      <html><head><title>PBLMS — QR Label — ${binCode}</title>
      <style>
        @page { size: A6; margin: 8mm; }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
          font-family: 'Inter', 'Segoe UI', Arial, sans-serif;
          display: flex; justify-content: center; align-items: center;
          min-height: 100vh; background: #fff;
        }
        .label {
          text-align: center; padding: 24px; max-width: 105mm;
          border: 2px dashed #D8E2EC; border-radius: 12px;
        }
        .logo {
          font-size: 18px; font-weight: 800; color: #0F4C81;
          letter-spacing: 3px; margin-bottom: 4px;
        }
        .subtitle {
          font-size: 9px; color: #607080; margin-bottom: 16px;
          text-transform: uppercase; letter-spacing: 2px;
        }
        .qr-wrapper {
          display: inline-block; padding: 12px;
          border: 1px solid #D8E2EC; border-radius: 8px;
          background: #fff;
        }
        .qr-wrapper img { width: 180px; height: 180px; display: block; }
        .code {
          font-size: 26px; font-weight: 700; margin-top: 12px;
          letter-spacing: 3px; color: #243447; font-family: 'Courier New', monospace;
        }
        .meta { margin-top: 12px; }
        .meta-row {
          display: flex; justify-content: space-between;
          font-size: 10px; color: #607080; padding: 3px 0;
          border-bottom: 1px dotted #E0E0E0;
        }
        .meta-row:last-child { border-bottom: none; }
        .meta-label { font-weight: 600; color: #243447; }
        @media print {
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .label { border: 2px dashed #D8E2EC; }
        }
      </style></head><body>
        <div class="label">
          <div class="logo">PBLMS</div>
          <div class="subtitle">Pharmaceutical Bin Lifecycle</div>
          <div class="qr-wrapper">
            <img id="qr-img" src="${qrDataUrl}" alt="${binCode}" />
          </div>
          <div class="code">${binCode}</div>
          <div class="meta">
            <div class="meta-row"><span class="meta-label">Bin Number</span><span>${bin.Bin_Number || '\u2014'}</span></div>
            <div class="meta-row"><span class="meta-label">Type</span><span>${bin.Bin_Type_Name || '\u2014'}</span></div>
            <div class="meta-row"><span class="meta-label">Category</span><span>${bin.Bin_Category_Name || '\u2014'}</span></div>
            ${bin.Capacity != null ? `<div class="meta-row"><span class="meta-label">Capacity</span><span>${bin.Capacity} ${bin.Capacity_Unit || ''}</span></div>` : ''}
          </div>
        </div>
      </body></html>
    `);
    win.document.close();

    // Wait for the document and image to fully render before printing
    const triggerPrint = () => {
      setTimeout(() => {
        win.focus();
        win.print();
      }, 200);
    };

    // Check if the image is already loaded (base64 data URLs load synchronously)
    const img = win.document.getElementById('qr-img');
    if (img && img.complete && img.naturalWidth > 0) {
      triggerPrint();
    } else if (img) {
      img.onload = triggerPrint;
      img.onerror = triggerPrint; // Print anyway even if image fails
    } else {
      triggerPrint();
    }

    // Close only after print dialog finishes
    win.onafterprint = () => {
      win.close();
    };
  };

  const handleBulkComplete = (binId, updated) => {
    if (updated?.QR_Image) {
      setBins((prev) =>
        prev.map((b) =>
          b.Bin_ID === binId ? { ...b, QR_Image: updated.QR_Image, QR_Value: updated.QR_Value } : b,
        ),
      );
    }
  };

  const handlePreviewClose = () => {
    setPreviewBin(null);
    // Refresh bins list to pick up any QR regenerations done in preview
    fetchBins(search);
  };

  const columns = [
    {
      key: 'Bin_Code',
      label: 'Bin Code',
      sortable: true,
      minWidth: 130,
      render: (r) => (
        <Box
          onClick={(e) => { e.stopPropagation(); setPreviewBin(r); }}
          sx={{
            cursor: 'pointer',
            font: 'inherit',
            fontSize: 'inherit',
            fontWeight: 'inherit',
            lineHeight: 'inherit',
            letterSpacing: 'inherit',
            color: 'primary.main',
            '&:hover': { textDecoration: 'underline', color: 'primary.dark' },
          }}
          role="button"
          tabIndex={0}
          aria-label={`Open preview for ${r.Bin_Code || r.Bin_Number}`}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); setPreviewBin(r); } }}
        >
          {r.Bin_Code || r.Bin_Number || '\u2014'}
        </Box>
      ),
    },
    { key: 'Bin_Number', label: 'Bin Number', sortable: true, minWidth: 120 },
    {
      key: 'Created_At',
      label: 'Registered On',
      minWidth: 150,
      render: (r) => formatRegisteredOn(r.Created_At),
    },
    { key: 'Bin_Type_Name', label: 'Type', minWidth: 120, render: (r) => r.Bin_Type_Name || '\u2014' },
    { key: 'Bin_Category_Name', label: 'Category', minWidth: 130, render: (r) => r.Bin_Category_Name || '\u2014' },
    {
      key: 'Current_Status',
      label: 'Status',
      sortable: true,
      minWidth: 160,
      render: (r) => <StatusChip status={r.Current_Status} />,
    },
    {
      key: 'Is_Active',
      label: 'Active',
      minWidth: 80,
      render: (r) => <StatusChip status={r.Is_Active ? 'Active' : 'Inactive'} type="user" />,
    },
    {
      key: 'qr_preview',
      label: 'QR',
      minWidth: 70,
      sx: { textAlign: 'center' },
      cellSx: { textAlign: 'center' },
      render: (r) => (
        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 40 }}>
          <QrThumbnail bin={r} onClick={() => setQrPreviewBin(r)} />
        </Box>
      ),
    },
    {
      key: 'qr_actions',
      label: 'QR Actions',
      minWidth: 110,
      cellSx: { textAlign: 'center' },
      render: (r) => (
        <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'center' }} onClick={(e) => e.stopPropagation()}>
          <Tooltip title="Preview Bin Info">
            <IconButton
              size="small"
              onClick={(e) => { e.stopPropagation(); setPreviewBin(r); }}
              aria-label={`Preview bin info for ${r.Bin_Code || r.Bin_Number}`}
            >
              <VisibilityIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title={r.QR_Image ? 'Download QR' : 'No QR to download'}>
            <span>
              <IconButton
                size="small"
                disabled={!r.QR_Image}
                onClick={(e) => handleDownloadQr(e, r)}
                aria-label={`Download QR for ${r.Bin_Code || r.Bin_Number}`}
              >
                <DownloadIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title={r.QR_Image ? 'Print QR Label' : 'No QR to print'}>
            <span>
              <IconButton
                size="small"
                disabled={!r.QR_Image}
                onClick={(e) => handlePrintQr(e, r)}
                aria-label={`Print QR for ${r.Bin_Code || r.Bin_Number}`}
              >
                <PrintIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        </Box>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      minWidth: 140,
      sx: { textAlign: 'right' },
      cellSx: { textAlign: 'right' },
      render: (r) => (
        <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'flex-end' }} onClick={(e) => e.stopPropagation()}>
          <Tooltip title="View Details">
            <IconButton size="small" onClick={() => navigate(`/admin/bins/${r.Bin_ID}`)} aria-label={`View details for ${r.Bin_Number}`}>
              <VisibilityIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          {r.Current_Status === 'Awaiting_Loading' && (
            <Tooltip title="Edit Bin">
              <IconButton size="small" onClick={() => navigate(`/admin/bins/${r.Bin_ID}/edit`)} aria-label={`Edit ${r.Bin_Number}`}>
                <EditIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          {r.Is_Active === 1 && r.Current_Status === 'Awaiting_Loading' && (
            <Tooltip title="Deactivate Bin">
              <IconButton size="small" color="error" onClick={() => setDeleteDialog({ open: true, bin: r })} aria-label={`Deactivate ${r.Bin_Number}`}>
                <DeleteIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Box>
      ),
    },
  ];

  // Debounced search
  const searchTimeout = useRef(null);
  const handleSearchChange = (val) => {
    clearTimeout(searchTimeout.current);
    setLoading(true);
    searchTimeout.current = setTimeout(() => setSearch(val), 400);
  };

  // Count bins with missing QR codes
  const missingQrCount = bins.filter((b) => b.Bin_Code && !b.QR_Image).length;

  return (
      <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <PageHeader
          title="Bin Master"
          actionLabel="Register Bin"
          onAction={() => setRegisterOpen(true)}
          subtitle="Manage all pharmaceutical bins in the system"
        >
          {/* Bulk QR generation action */}
          {missingQrCount > 0 && (
            <Button
              variant="outlined"
              size="small"
              startIcon={<QrCodeIcon />}
              onClick={() => setBulkDialogOpen(true)}
              sx={{ fontSize: '0.72rem', minHeight: 32 }}
            >
              Generate Missing QR ({missingQrCount})
            </Button>
          )}
        </PageHeader>

        {error && (
          <Alert severity="error" sx={{ mb: 1, flexShrink: 0 }} onClose={() => setError('')}>
            {error}
          </Alert>
        )}

        {/* ─── Search + Filter toolbar ─────────────────────────────── */}
        <Box sx={{ flexShrink: 0, mb: 1 }}>
          {/* Row 1: Search + toggle */}
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: showFilters ? 1 : 0 }}>
            <TextField
              size="small"
              placeholder="Search by Bin Code, Bin Number, Type, Category..."
              onChange={(e) => handleSearchChange(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" />
                  </InputAdornment>
                ),
              }}
              sx={{ flex: 1, maxWidth: 380 }}
            />
            <Button
              size="small"
              variant={showFilters ? 'contained' : 'outlined'}
              startIcon={<FilterListIcon sx={{ fontSize: 15 }} />}
              onClick={() => setShowFilters(p => !p)}
              endIcon={showFilters ? <ExpandLessIcon sx={{ fontSize: 14 }} /> : <ExpandMoreIcon sx={{ fontSize: 14 }} />}
              sx={{ fontSize: '0.72rem', borderRadius: 1.5, whiteSpace: 'nowrap' }}
            >
              Filters {hasActiveFilters ? `(${activeFilterChips.length})` : ''}
            </Button>
            {hasActiveFilters && (
              <Button
                size="small"
                variant="text"
                startIcon={<ClearIcon sx={{ fontSize: 14 }} />}
                onClick={clearAllFilters}
                sx={{ fontSize: '0.7rem', color: 'text.secondary', borderRadius: 1.5, whiteSpace: 'nowrap' }}
              >
                Clear All
              </Button>
            )}
          </Box>

          {/* Row 2: Filter dropdowns (collapsible) */}
          <Collapse in={showFilters}>
            <Paper
              elevation={0}
              sx={{ p: 1.5, borderRadius: 2, border: '1px solid', borderColor: 'grey.200', bgcolor: '#FAFBFC', display: 'flex', gap: 1.25, flexWrap: 'wrap', alignItems: 'center' }}
            >
              <FormControl size="small" sx={{ minWidth: 175 }}>
                <InputLabel sx={{ fontSize: '0.78rem' }}>Workflow Status</InputLabel>
                <Select
                  value={filters.workflowStatus}
                  label="Workflow Status"
                  onChange={(e) => setFilter('workflowStatus', e.target.value)}
                  sx={{ fontSize: '0.78rem' }}
                >
                  <MenuItem value=""><em>All Statuses</em></MenuItem>
                  {WORKFLOW_STATUSES.map(s => (
                    <MenuItem key={s} value={s} sx={{ fontSize: '0.78rem' }}>
                      {WORKFLOW_STATUS_LABELS[s] || s}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <FormControl size="small" sx={{ minWidth: 130 }}>
                <InputLabel sx={{ fontSize: '0.78rem' }}>Active Status</InputLabel>
                <Select
                  value={filters.activeStatus}
                  label="Active Status"
                  onChange={(e) => setFilter('activeStatus', e.target.value)}
                  sx={{ fontSize: '0.78rem' }}
                >
                  <MenuItem value=""><em>All</em></MenuItem>
                  <MenuItem value="Active"   sx={{ fontSize: '0.78rem' }}>Active</MenuItem>
                  <MenuItem value="Inactive" sx={{ fontSize: '0.78rem' }}>Inactive</MenuItem>
                </Select>
              </FormControl>

              <FormControl size="small" sx={{ minWidth: 140 }}>
                <InputLabel sx={{ fontSize: '0.78rem' }}>Bin Type</InputLabel>
                <Select
                  value={filters.binType}
                  label="Bin Type"
                  onChange={(e) => setFilter('binType', e.target.value)}
                  sx={{ fontSize: '0.78rem' }}
                >
                  <MenuItem value=""><em>All Types</em></MenuItem>
                  {binTypeOptions.map(t => (
                    <MenuItem key={t} value={t} sx={{ fontSize: '0.78rem' }}>{t}</MenuItem>
                  ))}
                </Select>
              </FormControl>

              <FormControl size="small" sx={{ minWidth: 150 }}>
                <InputLabel sx={{ fontSize: '0.78rem' }}>Category</InputLabel>
                <Select
                  value={filters.category}
                  label="Category"
                  onChange={(e) => setFilter('category', e.target.value)}
                  sx={{ fontSize: '0.78rem' }}
                >
                  <MenuItem value=""><em>All Categories</em></MenuItem>
                  {categoryOptions.map(c => (
                    <MenuItem key={c} value={c} sx={{ fontSize: '0.78rem' }}>{c}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Paper>
          </Collapse>

          {/* Row 3: Active filter chips + record count */}
          {(hasActiveFilters || (!loading && bins.length > 0)) && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.75, flexWrap: 'wrap' }}>
              {activeFilterChips.map(chip => (
                <Chip
                  key={chip.key}
                  label={chip.label}
                  size="small"
                  onDelete={() => removeFilter(chip.key)}
                  sx={{ height: 22, fontSize: '0.68rem', fontWeight: 500 }}
                />
              ))}
              {!loading && bins.length > 0 && (
                <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.68rem', ml: 'auto' }}>
                  Showing {filteredBins.length} of {bins.length} bin{bins.length !== 1 ? 's' : ''}
                </Typography>
              )}
            </Box>
          )}
        </Box>

        {/* Scrollable table area — takes remaining viewport */}
        <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          {loading ? (
            <LoadingSpinner />
          ) : filteredBins.length === 0 ? (
            hasActiveFilters ? (
              <EmptyState
                icon={<FilterListIcon sx={{ fontSize: 48 }} />}
                title="No bins match your filters"
                message="Try adjusting or clearing your filters to see more results."
                actionLabel="Clear Filters"
                onAction={clearAllFilters}
              />
            ) : (
              <EmptyState
                icon={<Inventory2Icon sx={{ fontSize: 48 }} />}
                title="No bins found"
                message={search ? 'No bins match your search. Try a different term.' : 'Create the first bin to start tracking pharmaceutical inventory.'}
                actionLabel="Register Bin"
                onAction={() => setRegisterOpen(true)}
              />
            )
          ) : (
            <DataTable
              columns={columns}
              rows={filteredBins}
              keyField="Bin_ID"
              onRowClick={(r) => navigate(`/admin/bins/${r.Bin_ID}`)}
              hideToolbar
              sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}
            />
          )}
        </Box>

        {/* Bin Info Preview Dialog */}
        <QrPreviewDialog
          open={Boolean(previewBin)}
          bin={previewBin}
          onClose={handlePreviewClose}
        />

        {/* QR Code Preview Dialog */}
        <CommonQrPreview
          open={Boolean(qrPreviewBin)}
          bin={qrPreviewBin}
          onClose={() => { setQrPreviewBin(null); fetchBins(search); }}
        />

        {/* Register Bin Dialog */}
        <RegisterBinDialog
          open={registerOpen}
          onClose={() => setRegisterOpen(false)}
          onSuccess={() => {
            setRegisterOpen(false);
            fetchBins(search);
          }}
        />

        {/* Bulk QR Generation Dialog */}
        <BulkQrDialog
          open={bulkDialogOpen}
          bins={bins}
          onClose={() => setBulkDialogOpen(false)}
          onComplete={handleBulkComplete}
        />

        {/* Delete Confirmation Dialog */}
        <ConfirmationDialog
          open={deleteDialog.open}
          title="Deactivate Bin"
          message={`Are you sure you want to deactivate ${deleteDialog.bin?.Bin_Number || 'this bin'}? This action cannot be undone while the bin is in use.`}
          severity="warning"
          confirmLabel="Deactivate"
          onConfirm={handleDeactivate}
          onCancel={() => setDeleteDialog({ open: false, bin: null })}
          requireReason
          requireSignature
          signatureMeaning="Reject"
        />
      </Box>
  );
}