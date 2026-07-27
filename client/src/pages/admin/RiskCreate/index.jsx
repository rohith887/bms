import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Typography, TextField, MenuItem, Button, Paper, Alert } from '@mui/material';
import PageHeader from '../../../components/common/PageHeader';
import useAuth from '../../../hooks/useAuth';
import riskService from '../../../services/riskService';
import masterService from '../../../services/masterService';

const SOURCE_MODULES = ['MANUAL', 'EQUIPMENT', 'QUALIFICATION', 'CALIBRATION', 'PM', 'CHANGE_CONTROL', 'DEVIATION', 'CAPA'];
const BUSINESS_PROCESSES = ['', 'Warehouse', 'Manufacturing', 'Packaging', 'Laboratory', 'Engineering', 'QA', 'IT'];

export default function RiskCreate() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [riskTypes, setRiskTypes] = useState([]);
  const [form, setForm] = useState({
    title: '', riskTypeId: '', description: '',
    businessProcess: '', sourceModule: 'MANUAL', sourceModuleId: '',
    hazardDescription: '', hazardLocation: '', potentialConsequence: '',
    initialSeverity: 3, initialOccurrence: 3, initialDetectability: 3,
    currentControls: '',
    riskOwner: '', assignedReviewer: '', department: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    masterService.listItems('risk-types').then((res) => {
      const data = res.data?.data || [];
      setRiskTypes(Array.isArray(data) ? data : []);
    }).catch(() => {});
  }, []);

  const rpn = form.initialSeverity * form.initialOccurrence * form.initialDetectability;

  const handleChange = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) { setError('Title is required'); return; }
    if (!form.riskTypeId) { setError('Risk type is required'); return; }
    if (!form.riskOwner) { setError('Risk owner is required'); return; }
    setSubmitting(true);
    setError('');
    try {
      const res = await riskService.createRisk({
        ...form,
        riskTypeId: parseInt(form.riskTypeId),
        sourceModuleId: form.sourceModuleId ? parseInt(form.sourceModuleId) : null,
        riskOwner: parseInt(form.riskOwner),
        assignedReviewer: form.assignedReviewer ? parseInt(form.assignedReviewer) : null,
        businessProcess: form.businessProcess || null,
      });
      navigate(`/admin/risk/${res.data?.data?.riskId}`);
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to create risk');
    } finally { setSubmitting(false); }
  };

  return (
      <Box>
        <PageHeader title="New Risk Assessment" />
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Paper component="form" onSubmit={handleSubmit} sx={{ p: 3, maxWidth: 800 }}>
        <Typography variant="subtitle1" sx={{ mb: 2, fontWeight: 600 }}>General Information</Typography>
        <TextField label="Title" required fullWidth sx={{ mb: 2 }} value={form.title} onChange={handleChange('title')} />
        <TextField label="Description" fullWidth multiline minRows={2} sx={{ mb: 2 }} value={form.description} onChange={handleChange('description')} />
        <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
          <TextField select label="Risk Type" required sx={{ minWidth: 200 }} value={form.riskTypeId} onChange={handleChange('riskTypeId')}>
            <MenuItem value="">Select...</MenuItem>
            {riskTypes.map((t) => (
              <MenuItem key={t.Risk_Type_ID || t.Type_ID} value={t.Risk_Type_ID || t.Type_ID}>{t.Risk_Type_Name || t.Type_Name}</MenuItem>
            ))}
          </TextField>
          <TextField select label="Business Process" sx={{ minWidth: 170 }} value={form.businessProcess} onChange={handleChange('businessProcess')}>
            <MenuItem value="">None</MenuItem>
            {BUSINESS_PROCESSES.filter(Boolean).map((p) => <MenuItem key={p} value={p}>{p}</MenuItem>)}
          </TextField>
          <TextField label="Department" sx={{ minWidth: 150 }} value={form.department} onChange={handleChange('department')} />
        </Box>
        <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
          <TextField select label="Source Module" sx={{ minWidth: 170 }} value={form.sourceModule} onChange={handleChange('sourceModule')}>
            {SOURCE_MODULES.map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
          </TextField>
          <TextField label="Source Record ID" type="number" sx={{ minWidth: 150 }} value={form.sourceModuleId} onChange={handleChange('sourceModuleId')} />
          <TextField label="Risk Owner (User ID)" required type="number" sx={{ minWidth: 150 }} value={form.riskOwner} onChange={handleChange('riskOwner')} />
          <TextField label="Reviewer (User ID)" type="number" sx={{ minWidth: 150 }} value={form.assignedReviewer} onChange={handleChange('assignedReviewer')} />
        </Box>

        <Typography variant="subtitle1" sx={{ mt: 3, mb: 2, fontWeight: 600 }}>Hazard Identification (ICH Q9)</Typography>
        <TextField label="Hazard Description" fullWidth multiline minRows={2} sx={{ mb: 2 }} value={form.hazardDescription} onChange={handleChange('hazardDescription')} placeholder="Describe the potential source of harm..." />
        <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
          <TextField label="Hazard Location" sx={{ minWidth: 250 }} value={form.hazardLocation} onChange={handleChange('hazardLocation')} placeholder="Where does the hazard exist?" />
          <TextField label="Potential Consequence" fullWidth multiline minRows={2} sx={{ mb: 2 }} value={form.potentialConsequence} onChange={handleChange('potentialConsequence')} placeholder="What could happen if the hazard materializes?" />
        </Box>

        <Typography variant="subtitle1" sx={{ mt: 3, mb: 2, fontWeight: 600 }}>Initial Risk Assessment (S x O x D)</Typography>
        <Box sx={{ display: 'flex', gap: 2, mb: 1, flexWrap: 'wrap', alignItems: 'center' }}>
          <TextField select label="Severity (1-5)" required sx={{ minWidth: 150 }} value={form.initialSeverity} onChange={handleChange('initialSeverity')}>
            {[1,2,3,4,5].map((v) => <MenuItem key={v} value={v}>{v}</MenuItem>)}
          </TextField>
          <TextField select label="Occurrence (1-5)" required sx={{ minWidth: 150 }} value={form.initialOccurrence} onChange={handleChange('initialOccurrence')}>
            {[1,2,3,4,5].map((v) => <MenuItem key={v} value={v}>{v}</MenuItem>)}
          </TextField>
          <TextField select label="Detectability (1-5)" required sx={{ minWidth: 150 }} value={form.initialDetectability} onChange={handleChange('initialDetectability')}>
            {[1,2,3,4,5].map((v) => <MenuItem key={v} value={v}>{v}</MenuItem>)}
          </TextField>
          <Paper sx={{ p: 2, minWidth: 120, textAlign: 'center', bgcolor: rpn >= 50 ? '#ffebee' : rpn >= 25 ? '#fff8e1' : '#e8f5e9' }}>
            <Typography variant="h6">RPN: {rpn}</Typography>
          </Paper>
        </Box>
        <TextField label="Current Controls" fullWidth multiline minRows={2} sx={{ mb: 2 }} value={form.currentControls} onChange={handleChange('currentControls')} placeholder="Existing measures that prevent, detect, or mitigate this risk..." />

        <Box sx={{ display: 'flex', gap: 2, mt: 3 }}>
          <Button type="submit" variant="contained" disabled={submitting}>{submitting ? 'Creating...' : 'Create Risk'}</Button>
          <Button variant="outlined" onClick={() => navigate('/admin/risk/list')}>Cancel</Button>
        </Box>
      </Paper>
      </Box>
  );
}
