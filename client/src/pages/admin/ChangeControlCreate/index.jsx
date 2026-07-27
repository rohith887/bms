import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Typography, TextField, MenuItem, Button, Paper, Alert } from '@mui/material';
import PageHeader from '../../../components/common/PageHeader';
import useAuth from '../../../hooks/useAuth';
import changeControlService from '../../../services/changeControlService';

const CATEGORIES = ['EQUIPMENT', 'PROCESS', 'SOFTWARE', 'PROCEDURE', 'DOCUMENT', 'MATERIAL', 'FACILITY', 'VALIDATION', 'CALIBRATION', 'MAINTENANCE', 'SECURITY', 'CONFIGURATION', 'GENERAL'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

export default function ChangeControlCreate() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ title: '', description: '', reasonForChange: '', category: 'EQUIPMENT', priority: 'MEDIUM' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) { setError('Title is required'); return; }
    setSubmitting(true);
    setError('');
    try {
      const res = await changeControlService.createChangeRequest(form);
      navigate(`/admin/change-control/${res.data?.data?.changeId}`);
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to create change request');
    } finally { setSubmitting(false); }
  };

  return (
      <Box>
        <PageHeader title="New Change Request" />
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Paper component="form" onSubmit={handleSubmit} sx={{ p: 3, maxWidth: 700 }}>
        <TextField label="Title" required fullWidth sx={{ mb: 2 }} value={form.title} onChange={handleChange('title')} />
        <TextField label="Description" fullWidth multiline minRows={3} sx={{ mb: 2 }} value={form.description} onChange={handleChange('description')} />
        <TextField label="Reason for Change" fullWidth multiline minRows={2} sx={{ mb: 2 }} value={form.reasonForChange} onChange={handleChange('reasonForChange')} />
        <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
          <TextField select label="Category" required sx={{ minWidth: 200 }} value={form.category} onChange={handleChange('category')}>
            {CATEGORIES.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
          </TextField>
          <TextField select label="Priority" sx={{ minWidth: 150 }} value={form.priority} onChange={handleChange('priority')}>
            {PRIORITIES.map((p) => <MenuItem key={p} value={p}>{p}</MenuItem>)}
          </TextField>
        </Box>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <Button type="submit" variant="contained" disabled={submitting}>{submitting ? 'Creating...' : 'Create'}</Button>
          <Button variant="outlined" onClick={() => navigate('/admin/change-control/list')}>Cancel</Button>
        </Box>
      </Paper>
      </Box>
  );
}
