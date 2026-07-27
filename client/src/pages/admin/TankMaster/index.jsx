import { useState, useEffect, useCallback } from 'react';
import {
  Box, TextField, MenuItem, Dialog, DialogTitle, DialogContent,
  DialogActions, Button, IconButton, Tooltip, Alert, Divider, Grid,
} from '@mui/material';
import { Add as AddIcon, Edit as EditIcon, Delete as DeleteIcon, Close as CloseIcon, WaterDrop as WaterTankIcon } from '@mui/icons-material';

import PageHeader from '../../../components/common/PageHeader';
import DataTable from '../../../components/common/DataTable';
import StatusChip from '../../../components/common/StatusChip';
import EmptyState from '../../../components/common/EmptyState';
import FormCard from '../../../components/enterprise/FormCard';
import ConfirmationDialog from '../../../components/common/ConfirmationDialog';
import useAuth from '../../../hooks/useAuth';
import masterService from '../../../services/masterService';

export default function TankMaster() {
  const { user, logout } = useAuth();
  const [tanks, setTanks] = useState([]);
  const [bays, setBays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTank, setEditingTank] = useState(null);
  const [form, setForm] = useState({ bayId: '', tankCode: '', tankName: '', tankCapacity: '' });
  const [deleteDialog, setDeleteDialog] = useState({ open: false, tank: null });
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [totalCount, setTotalCount] = useState(0);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('Tank_Code');
  const [sortOrder, setSortOrder] = useState('asc');

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const [tRes, bRes] = await Promise.all([
        masterService.getTanks({ page: page + 1, pageSize, search: search || undefined, sortBy, sortOrder }),
        masterService.getBays(),
      ]);
      const tData = tRes.data.data;
      if (tData?.items) {
        setTanks(tData.items);
        setTotalCount(tData.pagination.totalItems);
      } else {
        setTanks(tData || []);
        setTotalCount((tData || []).length);
      }
      const bData = bRes.data.data;
      setBays(Array.isArray(bData) ? bData : bData?.items || []);
    } catch { setError('Failed to load tanks'); } finally { setLoading(false); }
  }, [page, pageSize, search, sortBy, sortOrder]);

  useEffect(() => { fetch(); }, [fetch]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = { bayId: Number(form.bayId), tankCode: form.tankCode, tankName: form.tankName, tankCapacity: form.tankCapacity ? Number(form.tankCapacity) : null };
      if (editingTank) await masterService.updateTank(editingTank.Tank_ID, payload);
      else await masterService.createTank(payload);
      setDialogOpen(false); setEditingTank(null); setForm({ bayId: '', tankCode: '', tankName: '', tankCapacity: '' }); fetch();
    } catch (e) { setError(e.response?.data?.error?.message || 'Save failed'); } finally { setSaving(false); }
  };

  const handleDeactivate = async () => {
    try { await masterService.deleteTank(deleteDialog.tank.Tank_ID); setDeleteDialog({ open: false, tank: null }); fetch(); }
    catch (e) { setError(e.response?.data?.error?.message || 'Deactivation failed'); setDeleteDialog({ open: false, tank: null }); }
  };

  const openAdd = () => { setEditingTank(null); setForm({ bayId: '', tankCode: '', tankName: '', tankCapacity: '' }); setDialogOpen(true); };
  const openEdit = (t) => { setEditingTank(t); setForm({ bayId: String(t.Bay_ID), tankName: t.Tank_Name, tankCapacity: t.Tank_Capacity || '' }); setDialogOpen(true); };

  const columns = [
    { key: 'Tank_Code', label: 'Tank Code', sortable: true, minWidth: 120 },
    { key: 'Tank_Name', label: 'Name', sortable: true, minWidth: 180 },
    { key: 'Bay', label: 'Bay', minWidth: 120, render: (r) => bays.find(b => b.Bay_ID === r.Bay_ID)?.Bay_Code || '\u2014' },
    { key: 'Tank_Capacity', label: 'Capacity', minWidth: 100, render: (r) => r.Tank_Capacity || '\u2014' },
    { key: 'Status', label: 'Status', minWidth: 100, render: (r) => <StatusChip status={r.Is_Active ? 'Active' : 'Inactive'} type="user" /> },
    { key: 'actions', label: 'Actions', minWidth: 100, sx: { textAlign: 'right' }, cellSx: { textAlign: 'right' }, render: (r) => (
      <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'flex-end' }}>
        <Tooltip title="Edit"><IconButton size="small" onClick={() => openEdit(r)}><EditIcon fontSize="small" /></IconButton></Tooltip>
        {r.Is_Active === 1 && <Tooltip title="Deactivate"><IconButton size="small" color="error" onClick={() => setDeleteDialog({ open: true, tank: r })}><DeleteIcon fontSize="small" /></IconButton></Tooltip>}
      </Box>
    )},
  ];

  return (
      <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <PageHeader title="Tank Management" actionLabel="Add Tank" onAction={openAdd} subtitle="Manage storage tanks associated with bays" />
        {error && <Alert severity="error" sx={{ mb: 1, flexShrink: 0 }} onClose={() => setError('')}>{error}</Alert>}
        {tanks.length === 0 && !loading ? (
          <EmptyState icon={<WaterTankIcon sx={{ fontSize: 48 }} />} title="No tanks found" actionLabel="Add Tank" onAction={openAdd} />
        ) : (
          <DataTable
            columns={columns}
            rows={tanks}
            keyField="Tank_ID"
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
            {editingTank ? 'Edit Tank' : 'Add Tank'}
            <IconButton size="small" onClick={() => setDialogOpen(false)} disabled={saving} aria-label="Close"><CloseIcon fontSize="small" /></IconButton>
          </DialogTitle>
          <Divider />
          <DialogContent>
            <FormCard title={editingTank ? 'Edit Tank Details' : 'New Tank Details'}>
              <Grid container spacing={2}>
                <Grid item xs={12}>
                  <TextField select label="Bay" value={form.bayId} onChange={e => setForm({ ...form, bayId: e.target.value })} required fullWidth size="small">
                    {bays.map(b => <MenuItem key={b.Bay_ID} value={b.Bay_ID}>{b.Bay_Code} — {b.Bay_Name}</MenuItem>)}
                  </TextField>
                </Grid>
                {!editingTank && (
                  <Grid item xs={12}>
                    <TextField label="Tank Code" value={form.tankCode} onChange={e => setForm({ ...form, tankCode: e.target.value })} required fullWidth size="small" />
                  </Grid>
                )}
                <Grid item xs={12} sm={6}>
                  <TextField label="Tank Name" value={form.tankName} onChange={e => setForm({ ...form, tankName: e.target.value })} required fullWidth size="small" />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField label="Capacity (L)" type="number" value={form.tankCapacity} onChange={e => setForm({ ...form, tankCapacity: e.target.value })} fullWidth size="small" helperText="Optional" />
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

        <ConfirmationDialog open={deleteDialog.open} title="Deactivate Tank" message={`Deactivate ${deleteDialog.tank?.Tank_Code}?`} severity="warning" confirmLabel="Deactivate" onConfirm={handleDeactivate} onCancel={() => setDeleteDialog({ open: false, tank: null })} />
      </Box>
  );
}
