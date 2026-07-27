import { useState, useEffect, useCallback } from 'react';
import {
  Box, TextField, MenuItem, Dialog, DialogTitle, DialogContent,
  DialogActions, Button, IconButton, Tooltip, Alert, Divider, Grid, Chip,
} from '@mui/material';
import { Add as AddIcon, Edit as EditIcon, Delete as DeleteIcon, Close as CloseIcon, Science as ScienceIcon } from '@mui/icons-material';
import PageHeader from '../../../components/common/PageHeader';
import DataTable from '../../../components/common/DataTable';
import StatusChip from '../../../components/common/StatusChip';
import EmptyState from '../../../components/common/EmptyState';
import FormCard from '../../../components/enterprise/FormCard';
import ConfirmationDialog from '../../../components/common/ConfirmationDialog';
import useAuth from '../../../hooks/useAuth';
import masterService from '../../../services/masterService';

const HAZARD_COLORS = { Low: 'success', Medium: 'warning', High: 'error' };

export default function MaterialMaster() {
  const { user, logout } = useAuth();
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState(null);
  const [form, setForm] = useState({ materialCode: '', materialName: '', materialCategory: '', hazardLevel: 'Low', tempMin: '', tempMax: '', handlingInstructions: '' });
  const [deleteDialog, setDeleteDialog] = useState({ open: false, material: null });
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [totalCount, setTotalCount] = useState(0);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('Material_Code');
  const [sortOrder, setSortOrder] = useState('asc');

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const res = await masterService.getMaterials({ all: 'true', page: page + 1, pageSize, search: search || undefined, sortBy, sortOrder });
      const data = res.data.data;
      if (data?.items) {
        setMaterials(data.items);
        setTotalCount(data.pagination.totalItems);
      } else {
        setMaterials(data || []);
        setTotalCount((data || []).length);
      }
    } catch { setError('Failed to load materials'); } finally { setLoading(false); }
  }, [page, pageSize, search, sortBy, sortOrder]);

  useEffect(() => { fetch(); }, [fetch]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = { materialCode: form.materialCode, materialName: form.materialName, materialCategory: form.materialCategory || null, hazardLevel: form.hazardLevel, tempMin: form.tempMin ? Number(form.tempMin) : null, tempMax: form.tempMax ? Number(form.tempMax) : null, handlingInstructions: form.handlingInstructions || null };
      if (editingMaterial) await masterService.updateMaterial(editingMaterial.Material_ID, payload);
      else await masterService.createMaterial(payload);
      setDialogOpen(false); setEditingMaterial(null); setForm({ materialCode: '', materialName: '', materialCategory: '', hazardLevel: 'Low', tempMin: '', tempMax: '', handlingInstructions: '' }); fetch();
    } catch (e) { setError(e.response?.data?.error?.message || 'Save failed'); } finally { setSaving(false); }
  };

  const handleDeactivate = async () => {
    try { await masterService.deleteMaterial(deleteDialog.material.Material_ID); setDeleteDialog({ open: false, material: null }); fetch(); }
    catch (e) { setError(e.response?.data?.error?.message || 'Deactivation failed'); setDeleteDialog({ open: false, material: null }); }
  };

  const openAdd = () => { setEditingMaterial(null); setForm({ materialCode: '', materialName: '', materialCategory: '', hazardLevel: 'Low', tempMin: '', tempMax: '', handlingInstructions: '' }); setDialogOpen(true); };
  const openEdit = (m) => { setEditingMaterial(m); setForm({ materialName: m.Material_Name, materialCategory: m.Material_Category || '', hazardLevel: m.Hazard_Level || 'Low', tempMin: m.Temp_Min ?? '', tempMax: m.Temp_Max ?? '', handlingInstructions: m.Handling_Instructions || '' }); setDialogOpen(true); };

const columns = [
  {
    key: 'Material_Code',
    label: 'Code',
    sortable: true,
    minWidth: 110,
  },
  {
    key: 'Material_Name',
    label: 'Name',
    sortable: true,
    minWidth: 220,
  },
  {
    key: 'Material_Category',
    label: 'Category',
    minWidth: 180,
    render: (r) => r.Material_Category || '—',
  },

  // ===== Improved Hazard Column =====
  {
    key: 'Hazard_Level',
    label: 'Hazard Classification',
    minWidth: 170,
    render: (r) => {
      const config = {
        Low: {
          label: 'LOW',
          bg: '#E8F5E9',
          color: '#2E7D32',
          border: '#A5D6A7',
        },
        Medium: {
          label: 'MEDIUM',
          bg: '#FFF8E1',
          color: '#EF6C00',
          border: '#FFCC80',
        },
        High: {
          label: 'HIGH',
          bg: '#FFEBEE',
          color: '#C62828',
          border: '#EF9A9A',
        },
      };

      const item = config[r.Hazard_Level] || {
        label: 'UNKNOWN',
        bg: '#F5F5F5',
        color: '#616161',
        border: '#E0E0E0',
      };

      return (
        <Chip
          label={item.label}
          size="small"
          sx={{
            bgcolor: item.bg,
            color: item.color,
            border: `1px solid ${item.border}`,
            fontWeight: 700,
            fontSize: '0.72rem',
            borderRadius: '6px',
            minWidth: 95,
          }}
        />
      );
    },
  },

  // ===== Improved Temperature Column =====
  {
    key: 'Temp_Range',
    label: 'Storage Temperature',
    minWidth: 180,
    render: (r) => {
      if (r.Temp_Min != null && r.Temp_Max != null) {
        return `${r.Temp_Min}°C – ${r.Temp_Max}°C`;
      }

      if (r.Temp_Min != null) {
        return `≥ ${r.Temp_Min}°C`;
      }

      if (r.Temp_Max != null) {
        return `≤ ${r.Temp_Max}°C`;
      }

      return 'Ambient';
    },
  },

  {
    key: 'Status',
    label: 'Status',
    minWidth: 110,
    render: (r) => (
      <StatusChip
        status={r.Is_Active ? 'Active' : 'Inactive'}
        type="user"
      />
    ),
  },

  {
    key: 'actions',
    label: 'Actions',
    minWidth: 120,
    sx: { textAlign: 'right' },
    cellSx: { textAlign: 'right' },
    render: (r) => (
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'flex-end',
          gap: 0.5,
        }}
      >
        <Tooltip title="Edit Material">
          <IconButton
            size="small"
            onClick={() => openEdit(r)}
          >
            <EditIcon fontSize="small" />
          </IconButton>
        </Tooltip>

        {r.Is_Active === 1 && (
          <Tooltip title="Deactivate Material">
            <IconButton
              size="small"
              color="error"
              onClick={() =>
                setDeleteDialog({
                  open: true,
                  material: r,
                })
              }
            >
              <DeleteIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      </Box>
    ),
  },
];

  return (
      <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <PageHeader title="Material Master" actionLabel="Add Material" onAction={openAdd} subtitle="Manage pharmaceutical materials and substances" />
        {error && <Alert severity="error" sx={{ mb: 1, flexShrink: 0 }} onClose={() => setError('')}>{error}</Alert>}
        {materials.length === 0 && !loading ? (
          <EmptyState icon={<ScienceIcon sx={{ fontSize: 48 }} />} title="No materials found" actionLabel="Add Material" onAction={openAdd} />
        ) : (
          <DataTable
            columns={columns}
            rows={materials}
            keyField="Material_ID"
            loading={loading}
            totalCount={totalCount}
            page={page}
            pageSize={pageSize}
            onPageChange={(e, p) => setPage(p)}
            onPageSizeChange={(e) => { setPageSize(Number(e.target.value)); setPage(0); }}
            search={search}
            onSearchChange={(v) => { setSearch(v); setPage(0); }}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSort={(col) => { setSortOrder(sortBy === col && sortOrder === 'asc' ? 'desc' : 'asc'); setSortBy(col); }}
            onRefresh={fetch}
            sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}
          />
        )}

        <Dialog open={dialogOpen} onClose={() => !saving && setDialogOpen(false)} maxWidth="sm" fullWidth>
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            {editingMaterial ? 'Edit Material' : 'Add Material'}
            <IconButton size="small" onClick={() => setDialogOpen(false)} disabled={saving} aria-label="Close"><CloseIcon fontSize="small" /></IconButton>
          </DialogTitle>
          <Divider />
          <DialogContent>
            <FormCard title={editingMaterial ? 'Edit Material Details' : 'New Material Details'}>
              <Grid container spacing={2}>
                {!editingMaterial && (
                  <Grid item xs={12}>
                    <TextField label="Material Code" value={form.materialCode} onChange={e => setForm({ ...form, materialCode: e.target.value })} required fullWidth size="small" />
                  </Grid>
                )}
                <Grid item xs={12} sm={6}>
                  <TextField label="Material Name" value={form.materialName} onChange={e => setForm({ ...form, materialName: e.target.value })} required fullWidth size="small" />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField label="Category" value={form.materialCategory} onChange={e => setForm({ ...form, materialCategory: e.target.value })} fullWidth size="small" />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField select label="Hazard Level" value={form.hazardLevel} onChange={e => setForm({ ...form, hazardLevel: e.target.value })} fullWidth size="small">
                    {['Low', 'Medium', 'High'].map(h => <MenuItem key={h} value={h}>{h}</MenuItem>)}
                  </TextField>
                </Grid>
                <Grid item xs={6} sm={3}>
                  <TextField label="Min Temp (°C)" type="number" value={form.tempMin} onChange={e => setForm({ ...form, tempMin: e.target.value })} fullWidth size="small" />
                </Grid>
                <Grid item xs={6} sm={3}>
                  <TextField label="Max Temp (°C)" type="number" value={form.tempMax} onChange={e => setForm({ ...form, tempMax: e.target.value })} fullWidth size="small" />
                </Grid>
                <Grid item xs={12}>
                  <TextField label="Handling Instructions" value={form.handlingInstructions} onChange={e => setForm({ ...form, handlingInstructions: e.target.value })} multiline rows={2} fullWidth size="small" helperText="Optional safety guidelines" />
                </Grid>
              </Grid>
            </FormCard>
          </DialogContent>
          <Divider />
          <DialogActions sx={{ px: 3, pb: 1.5, gap: 1 }}>
            <Button onClick={() => setDialogOpen(false)} disabled={saving} color="inherit" sx={{ minHeight: 36 }}>Cancel</Button>
            <Button variant="contained" onClick={handleSave} disabled={saving} sx={{ minHeight: 36 }}>{saving ? 'Saving...' : 'Save'}</Button>
          </DialogActions>
        </Dialog>

        <ConfirmationDialog open={deleteDialog.open} title="Deactivate Material" message={`Deactivate ${deleteDialog.material?.Material_Code}?`} severity="warning" confirmLabel="Deactivate" onConfirm={handleDeactivate} onCancel={() => setDialogOpen(false)} />
      </Box>
  );
}
