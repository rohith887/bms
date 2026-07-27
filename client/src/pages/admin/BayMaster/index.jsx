import { useState, useEffect, useCallback } from 'react';
import {
  Box, TextField, Dialog, DialogTitle, DialogContent,
  DialogActions, Button, IconButton, Tooltip, Alert, Divider, Grid,
} from '@mui/material';
import { Add as AddIcon, Edit as EditIcon, Delete as DeleteIcon, Close as CloseIcon, Business as BusinessIcon } from '@mui/icons-material';
import PageHeader from '../../../components/common/PageHeader';
import DataTable from '../../../components/common/DataTable';
import StatusChip from '../../../components/common/StatusChip';
import EmptyState from '../../../components/common/EmptyState';
import FormCard from '../../../components/enterprise/FormCard';
import ConfirmationDialog from '../../../components/common/ConfirmationDialog';
import useAuth from '../../../hooks/useAuth';
import masterService from '../../../services/masterService';

export default function BayMaster() {
  const { user, logout } = useAuth();
  const [bays, setBays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingBay, setEditingBay] = useState(null);
  const [form, setForm] = useState({ bayCode: '', bayName: '', locationDescription: '' });
  const [deleteDialog, setDeleteDialog] = useState({ open: false, bay: null });
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [totalCount, setTotalCount] = useState(0);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('Bay_Code');
  const [sortOrder, setSortOrder] = useState('asc');

  const fetchBays = useCallback(async () => {
    setLoading(true);
    try {
      const res = await masterService.getBays({ all: 'true', page: page + 1, pageSize, search: search || undefined, sortBy, sortOrder });
      const data = res.data.data;
      if (data?.items) {
        setBays(data.items);
        setTotalCount(data.pagination.totalItems);
      } else {
        setBays(data || []);
        setTotalCount((data || []).length);
      }
    } catch (e) { setError('Failed to load bays'); } finally { setLoading(false); }
  }, [page, pageSize, search, sortBy, sortOrder]);

  useEffect(() => { fetchBays(); }, [fetchBays]);

  const handleSave = async () => {
    setSaving(true);
    try {
      if (editingBay) { await masterService.updateBay(editingBay.Bay_ID, form); }
      else { await masterService.createBay(form); }
      setDialogOpen(false); setEditingBay(null); setForm({ bayCode: '', bayName: '', locationDescription: '' }); fetchBays();
    } catch (e) { setError(e.response?.data?.error?.message || 'Save failed'); } finally { setSaving(false); }
  };

  const handleDeactivate = async () => {
    try {
      await masterService.deleteBay(deleteDialog.bay.Bay_ID);
      setDeleteDialog({ open: false, bay: null }); fetchBays();
    } catch (e) { setError(e.response?.data?.error?.message || 'Deactivation failed'); setDeleteDialog({ open: false, bay: null }); }
  };

  const openAdd = () => { setEditingBay(null); setForm({ bayCode: '', bayName: '', locationDescription: '' }); setDialogOpen(true); };
  const openEdit = (b) => { setEditingBay(b); setForm({ bayName: b.Bay_Name, locationDescription: b.Location_Description || '' }); setDialogOpen(true); };

  const columns = [
    { key: 'Bay_Code', label: 'Bay Code', sortable: true, minWidth: 120 },
    { key: 'Bay_Name', label: 'Name', sortable: true, minWidth: 180 },
    { key: 'Location_Description', label: 'Location', minWidth: 200, render: (r) => r.Location_Description || '\u2014' },
    { key: 'Status', label: 'Status', minWidth: 100, render: (r) => <StatusChip status={r.Is_Active ? 'Active' : 'Inactive'} type="user" /> },
    { key: 'actions', label: 'Actions', minWidth: 100, sx: { textAlign: 'right' }, cellSx: { textAlign: 'right' }, render: (r) => (
      <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'flex-end' }}>
        <Tooltip title="Edit"><IconButton size="small" onClick={() => openEdit(r)}><EditIcon fontSize="small" /></IconButton></Tooltip>
        {r.Is_Active === 1 && <Tooltip title="Deactivate"><IconButton size="small" color="error" onClick={() => setDeleteDialog({ open: true, bay: r })}><DeleteIcon fontSize="small" /></IconButton></Tooltip>}
      </Box>
    )},
  ];

  return (
      <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <PageHeader title="Bay Management" actionLabel="Add Bay" onAction={openAdd} subtitle="Manage storage bays and locations" />
        {error && <Alert severity="error" sx={{ mb: 1, flexShrink: 0 }} onClose={() => setError('')}>{error}</Alert>}
        {bays.length === 0 && !loading ? (
          <EmptyState icon={<BusinessIcon sx={{ fontSize: 48 }} />} title="No bays found" message="Create the first bay to organize storage locations." actionLabel="Add Bay" onAction={openAdd} />
        ) : (
          <DataTable
            columns={columns}
            rows={bays}
            keyField="Bay_ID"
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
            onRefresh={fetchBays}
            sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}
          />
        )}

        <Dialog open={dialogOpen} onClose={() => !saving && setDialogOpen(false)} maxWidth="sm" fullWidth>
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            {editingBay ? 'Edit Bay' : 'Add Bay'}
            <IconButton size="small" onClick={() => setDialogOpen(false)} disabled={saving} aria-label="Close"><CloseIcon fontSize="small" /></IconButton>
          </DialogTitle>
          <Divider />
          <DialogContent>
            <FormCard title={editingBay ? 'Edit Bay Details' : 'New Bay Details'}>
              <Grid container spacing={2}>
                {!editingBay && (
                  <Grid item xs={12}>
                    <TextField label="Bay Code" value={form.bayCode} onChange={e => setForm({ ...form, bayCode: e.target.value })} required fullWidth size="small" />
                  </Grid>
                )}
                <Grid item xs={12}>
                  <TextField label="Bay Name" value={form.bayName} onChange={e => setForm({ ...form, bayName: e.target.value })} required fullWidth size="small" />
                </Grid>
                {editingBay && (
                  <Grid item xs={12}>
                    <TextField label="Location Description" value={form.locationDescription} onChange={e => setForm({ ...form, locationDescription: e.target.value })} multiline rows={2} fullWidth size="small" />
                  </Grid>
                )}
              </Grid>
            </FormCard>
          </DialogContent>
          <Divider />
          <DialogActions sx={{ px: 3, pb: 1.5, gap: 1 }}>
            <Button onClick={() => setDialogOpen(false)} disabled={saving} color="inherit" sx={{ minHeight: 36 }}>Cancel</Button>
            <Button variant="contained" onClick={handleSave} disabled={saving} sx={{ minHeight: 36 }}>{saving ? 'Saving...' : 'Save'}</Button>
          </DialogActions>
        </Dialog>

        <ConfirmationDialog open={deleteDialog.open} title="Deactivate Bay" message={`Are you sure you want to deactivate ${deleteDialog.bay?.Bay_Code}?`} severity="warning" confirmLabel="Deactivate" onConfirm={handleDeactivate} onCancel={() => setDeleteDialog({ open: false, bay: null })} />
      </Box>
  );
}
