import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Typography, TextField, MenuItem, Button, Paper, Alert } from '@mui/material';
import PageHeader from '../../../components/common/PageHeader';
import useAuth from '../../../hooks/useAuth';
import deviationService from '../../../services/deviationService';

const CATEGORIES = ['EQUIPMENT', 'CALIBRATION', 'QUALIFICATION', 'PREVENTIVE_MAINTENANCE', 'WAREHOUSE', 'BIN_MANAGEMENT', 'MATERIAL', 'CLEANING', 'QA_INSPECTION', 'MANUFACTURING', 'SOFTWARE', 'DOCUMENTATION', 'TRAINING', 'SECURITY', 'GENERAL', 'OTHER'];
const SEVERITY_PRIORITY = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const SOURCE_MODULES = ['QA', 'QUALIFICATION', 'CALIBRATION', 'PM', 'WAREHOUSE', 'MANUAL', 'SYSTEM'];

export default function DeviationCreate() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: '', description: '', deviationCategory: 'EQUIPMENT',
    severity: 'MEDIUM', priority: 'MEDIUM', sourceModule: 'MANUAL',
    department: '', affectedBatch: '', affectedProduct: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) { setError('Title is required'); return; }
    setSubmitting(true);
    setError('');
    try {
      const res = await deviationService.createDeviation(form);
      navigate(`/admin/deviation/${res.data?.data?.deviationId}`);
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to create deviation');
    } finally { setSubmitting(false); }
  };

  return (
      <Box>
        <PageHeader title="New Deviation" />
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Paper component="form" onSubmit={handleSubmit} sx={{ p: 3, maxWidth: 700 }}>
        <TextField label="Title" required fullWidth sx={{ mb: 2 }} value={form.title} onChange={handleChange('title')} />
        <TextField label="Description" fullWidth multiline minRows={3} sx={{ mb: 2 }} value={form.description} onChange={handleChange('description')} />
        <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
          <TextField select label="Category" required sx={{ minWidth: 200 }} value={form.deviationCategory} onChange={handleChange('deviationCategory')}>
            {CATEGORIES.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
          </TextField>
          <TextField select label="Severity" sx={{ minWidth: 130 }} value={form.severity} onChange={handleChange('severity')}>
            {SEVERITY_PRIORITY.map((p) => <MenuItem key={p} value={p}>{p}</MenuItem>)}
          </TextField>
          <TextField select label="Priority" sx={{ minWidth: 130 }} value={form.priority} onChange={handleChange('priority')}>
            {SEVERITY_PRIORITY.map((p) => <MenuItem key={p} value={p}>{p}</MenuItem>)}
          </TextField>
        </Box>
        <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
          <TextField select label="Source Module" sx={{ minWidth: 170 }} value={form.sourceModule} onChange={handleChange('sourceModule')}>
            {SOURCE_MODULES.map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
          </TextField>
          <TextField label="Department" sx={{ minWidth: 170 }} value={form.department} onChange={handleChange('department')} />
        </Box>
        <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
          <TextField label="Affected Batch/Lot" sx={{ minWidth: 200 }} value={form.affectedBatch} onChange={handleChange('affectedBatch')} />
          <TextField label="Affected Product" sx={{ minWidth: 200 }} value={form.affectedProduct} onChange={handleChange('affectedProduct')} />
        </Box>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <Button type="submit" variant="contained" disabled={submitting}>{submitting ? 'Creating...' : 'Create'}</Button>
          <Button variant="outlined" onClick={() => navigate('/admin/deviation/list')}>Cancel</Button>
        </Box>
      </Paper>
      </Box>
  );
}
