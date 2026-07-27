import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, TextField, MenuItem, Button, Paper, Alert, Grid } from '@mui/material';
import PageHeader from '../../../components/common/PageHeader';
import useAuth from '../../../hooks/useAuth';
import documentService from '../../../services/documentService';

const DOC_TYPES = [
  { value: 'SOP', label: 'Standard Operating Procedure' },
  { value: 'WORK_INSTRUCTION', label: 'Work Instruction' },
  { value: 'FORM', label: 'Form' },
  { value: 'TEMPLATE', label: 'Template' },
  { value: 'SPECIFICATION', label: 'Specification' },
  { value: 'VALIDATION_PROTOCOL', label: 'Validation Protocol' },
  { value: 'VALIDATION_REPORT', label: 'Validation Report' },
  { value: 'MANUAL', label: 'Manual' },
  { value: 'POLICY', label: 'Policy' },
  { value: 'CERTIFICATE', label: 'Certificate' },
  { value: 'DRAWING', label: 'Drawing' },
  { value: 'CONTROLLED_DOCUMENT', label: 'Controlled Document' },
  { value: 'EXTERNAL_REFERENCE', label: 'External Reference' },
];
const CONFIDENTIALITY = ['PUBLIC','INTERNAL','CONFIDENTIAL','RESTRICTED'];

export default function DMSDocumentCreate() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState({
    title: '', documentType: 'SOP', categoryId: '', department: '',
    description: '', purpose: '', scope: '', confidentiality: 'INTERNAL',
    reviewPeriodDays: 730,
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    documentService.getCategories().then(r => setCategories(r.data?.data || [])).catch(() => {});
  }, []);

  const handleChange = (field) => (e) => setForm(f => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) { setError('Title is required'); return; }
    setSubmitting(true); setError('');
    try {
      const res = await documentService.createDocument({
        ...form,
        categoryId: form.categoryId ? parseInt(form.categoryId) : null,
        reviewPeriodDays: form.reviewPeriodDays ? parseInt(form.reviewPeriodDays) : null,
      });
      navigate(`/admin/documents/${res.data?.data?.documentId}`);
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to create document');
    } finally { setSubmitting(false); }
  };

  return (
      <Box>
        <PageHeader title="Create Document" subtitle="Register a new controlled document" />
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Paper component="form" onSubmit={handleSubmit} sx={{ p: 3, maxWidth: 800 }}>
          <TextField label="Title" required fullWidth sx={{ mb: 2 }}
            value={form.title} onChange={handleChange('title')} />
          <Grid container spacing={2} sx={{ mb: 2 }}>
            <Grid item xs={12} sm={6}>
              <TextField select label="Document Type" required fullWidth
                value={form.documentType} onChange={handleChange('documentType')}>
                {DOC_TYPES.map(t => <MenuItem key={t.value} value={t.value}>{t.label}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField select label="Category" fullWidth
                value={form.categoryId} onChange={handleChange('categoryId')}>
                <MenuItem value="">None</MenuItem>
                {categories.map(c => <MenuItem key={c.Category_ID} value={c.Category_ID}>{c.Category_Name}</MenuItem>)}
              </TextField>
            </Grid>
          </Grid>
          <Grid container spacing={2} sx={{ mb: 2 }}>
            <Grid item xs={12} sm={6}>
              <TextField label="Department" fullWidth value={form.department} onChange={handleChange('department')} />
            </Grid>
            <Grid item xs={12} sm={3}>
              <TextField select label="Confidentiality" fullWidth
                value={form.confidentiality} onChange={handleChange('confidentiality')}>
                {CONFIDENTIALITY.map(c => <MenuItem key={c} value={c}>{c}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={3}>
              <TextField label="Review Period (days)" type="number" fullWidth
                value={form.reviewPeriodDays} onChange={handleChange('reviewPeriodDays')} />
            </Grid>
          </Grid>
          <TextField label="Description" fullWidth multiline minRows={2} sx={{ mb: 2 }}
            value={form.description} onChange={handleChange('description')} />
          <TextField label="Purpose" fullWidth multiline minRows={2} sx={{ mb: 2 }}
            value={form.purpose} onChange={handleChange('purpose')} placeholder="Why does this document exist?" />
          <TextField label="Scope" fullWidth multiline minRows={2} sx={{ mb: 2 }}
            value={form.scope} onChange={handleChange('scope')} placeholder="What does this document cover?" />
          <Box sx={{ display: 'flex', gap: 2, mt: 2 }}>
            <Button type="submit" variant="contained" disabled={submitting}>{submitting ? 'Creating...' : 'Create Document'}</Button>
            <Button variant="outlined" onClick={() => navigate('/admin/documents/repository')}>Cancel</Button>
          </Box>
        </Paper>
      </Box>
  );
}
