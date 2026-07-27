import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Typography, TextField, MenuItem, Button, Paper, Alert } from '@mui/material';
import PageHeader from '../../../components/common/PageHeader';
import useAuth from '../../../hooks/useAuth';
import capaService from '../../../services/capaService';

const CAPA_TYPES = ['CORRECTIVE', 'PREVENTIVE', 'CAPA', 'DEV_CAPA', 'COMP_CAPA', 'REGULATORY', 'AUDIT_CAPA', 'RISK_CAPA'];
const SEVERITY_PRIORITY = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const SOURCE_MODULES = ['DEVIATION', 'CHANGE_CONTROL', 'QUALIFICATION', 'CALIBRATION', 'PM', 'AUDIT', 'RISK', 'MANUAL'];

export default function CapaCreate() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: '', description: '', capaType: 'CAPA',
    severity: 'MEDIUM', priority: 'MEDIUM', sourceModule: 'MANUAL',
    sourceRecordId: '', department: '', owner: '',
    targetCompletionDate: '',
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
      const res = await capaService.createCapa({
        ...form,
        sourceRecordId: form.sourceRecordId ? parseInt(form.sourceRecordId) : null,
        owner: form.owner ? parseInt(form.owner) : null,
        targetCompletionDate: form.targetCompletionDate || null,
      });
      navigate(`/admin/capa/${res.data?.data?.capaId}`);
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to create CAPA');
    } finally { setSubmitting(false); }
  };

  return (
      <Box>
        <PageHeader title="New CAPA" />
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Paper component="form" onSubmit={handleSubmit} sx={{ p: 3, maxWidth: 700 }}>
        <TextField label="Title" required fullWidth sx={{ mb: 2 }} value={form.title} onChange={handleChange('title')} />
        <TextField label="Description" fullWidth multiline minRows={3} sx={{ mb: 2 }} value={form.description} onChange={handleChange('description')} />
        <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
          <TextField select label="CAPA Type" required sx={{ minWidth: 200 }} value={form.capaType} onChange={handleChange('capaType')}>
            {CAPA_TYPES.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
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
          <TextField label="Source Record ID" type="number" sx={{ minWidth: 150 }} value={form.sourceRecordId} onChange={handleChange('sourceRecordId')} />
          <TextField label="Department" sx={{ minWidth: 150 }} value={form.department} onChange={handleChange('department')} />
        </Box>
        <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
          <TextField label="Owner (User ID)" type="number" sx={{ minWidth: 150 }} value={form.owner} onChange={handleChange('owner')} />
          <TextField label="Target Completion Date" type="date" sx={{ minWidth: 200 }} value={form.targetCompletionDate}
            onChange={handleChange('targetCompletionDate')} InputLabelProps={{ shrink: true }} />
        </Box>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <Button type="submit" variant="contained" disabled={submitting}>{submitting ? 'Creating...' : 'Create'}</Button>
          <Button variant="outlined" onClick={() => navigate('/admin/capa/list')}>Cancel</Button>
        </Box>
      </Paper>
      </Box>
  );
}
