import { useState, useEffect, useCallback } from 'react';
import { Box, Button, TextField, Dialog, DialogTitle, DialogContent, DialogActions, Alert, Typography } from '@mui/material';
import PageHeader from '../../../components/common/PageHeader';
import DataTable from '../../../components/common/DataTable';
import useAuth from '../../../hooks/useAuth';
import documentService from '../../../services/documentService';

export default function DMSCategories() {
  const { user, logout } = useAuth();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState(false);
  const [form, setForm] = useState({ categoryName: '', categoryCode: '', description: '', department: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const res = await documentService.getCategories();
      setCategories(res.data?.data || []);
    } catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => { fetch(); }, [fetch]);

  const handleCreate = async () => {
    if (!form.categoryName.trim() || !form.categoryCode.trim()) { setError('Name and code are required'); return; }
    setSaving(true); setError('');
    try {
      await documentService.manageCategory({ action: 'CREATE', ...form });
      setDialog(false); setForm({ categoryName: '', categoryCode: '', description: '', department: '' });
      fetch();
    } catch (e) { setError(e.response?.data?.error?.message || 'Failed'); }
    finally { setSaving(false); }
  };

  const columns = [
    { key: 'Category_Code', label: 'Code', minWidth: 100 },
    { key: 'Category_Name', label: 'Name', minWidth: 200 },
    { key: 'Description', label: 'Description', minWidth: 250 },
    { key: 'Department', label: 'Department', minWidth: 130 },
    { key: 'Sort_Order', label: 'Order', minWidth: 60 },
  ];

  return (
    <>
      <Box>
        <PageHeader title="Document Categories" subtitle="Manage document classification hierarchy"
          actionLabel="Add Category" onAction={() => setDialog(true)} />
        <DataTable columns={columns} rows={categories} loading={loading}
          emptyMessage="No categories defined" />
      </Box>
      <Dialog open={dialog} onClose={() => setDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>New Category</DialogTitle>
        <DialogContent>
          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
          <TextField label="Category Name" required fullWidth sx={{ mt: 2, mb: 2 }} value={form.categoryName}
            onChange={(e) => setForm(f => ({ ...f, categoryName: e.target.value }))} />
          <TextField label="Category Code" required fullWidth sx={{ mb: 2 }} value={form.categoryCode}
            onChange={(e) => setForm(f => ({ ...f, categoryCode: e.target.value }))} />
          <TextField label="Description" fullWidth multiline minRows={2} sx={{ mb: 2 }} value={form.description}
            onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))} />
          <TextField label="Department" fullWidth value={form.department}
            onChange={(e) => setForm(f => ({ ...f, department: e.target.value }))} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreate} disabled={saving}>{saving ? 'Creating...' : 'Create'}</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
