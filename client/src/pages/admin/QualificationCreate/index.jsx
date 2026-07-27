import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Paper, Typography, TextField, MenuItem, Grid, Button, Divider,
} from '@mui/material';
import PageHeader from '../../../components/common/PageHeader';
import LoadingSpinner from '../../../components/common/LoadingSpinner';
import DataTable from '../../../components/common/DataTable';
import useAuth from '../../../hooks/useAuth';
import { useNotification } from '../../../contexts/NotificationContext';
import qualificationService from '../../../services/qualificationService';
import { routePaths } from '../../../constants/routePaths';

const EQUIPMENT_TYPES = [
  'ANALYTICAL_INSTRUMENT', 'MANUFACTURING_EQUIPMENT', 'UTILITY_SYSTEM',
  'COMPUTER_SYSTEM', 'PACKAGING_EQUIPMENT', 'LABORATORY_EQUIPMENT', 'OTHER',
];
const CRITICALITY_OPTIONS = ['LOW', 'MEDIUM', 'HIGH', 'GMP_CRITICAL'];
const ACTIVITY_TYPES = ['IQ', 'OQ', 'PQ', 'IQ_OQ', 'OQ_PQ', 'IQ_OQ_PQ', 'REQUALIFICATION', 'PERIODIC'];

const EMPTY_FORM = {
  templateId: '',
  title: '',
  description: '',
  equipmentType: '',
  equipmentId: '',
  activityType: '',
  equipmentCriticality: 'MEDIUM',
  assignedTo: '',
};

export default function QualificationCreate() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { notifySuccess, notifyFromApiError } = useNotification();

  const [templates, setTemplates] = useState([]);
  const [templatesLoading, setTemplatesLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const fetchTemplates = useCallback(async () => {
    setTemplatesLoading(true);
    try {
      const res = await qualificationService.getTemplates({ isActive: true });
      setTemplates(res.data?.data?.items || res.data?.data || []);
    } catch (err) {
      notifyFromApiError(err);
    } finally {
      setTemplatesLoading(false);
    }
  }, [notifyFromApiError]);

  useEffect(() => { fetchTemplates(); }, [fetchTemplates]);

  const selectedTemplate = templates.find((t) => t.Template_ID === parseInt(form.templateId));

  const validate = () => {
    const errs = {};
    if (!form.templateId) errs.templateId = 'Template is required';
    if (!form.title.trim()) errs.title = 'Title is required';
    if (!form.equipmentType) errs.equipmentType = 'Equipment type is required';
    if (!form.equipmentId.trim()) errs.equipmentId = 'Equipment ID is required';
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setSubmitting(true);
    try {
      const res = await qualificationService.createQualification({
        templateId: parseInt(form.templateId),
        title: form.title.trim(),
        description: form.description.trim() || null,
        equipmentType: form.equipmentType,
        equipmentId: form.equipmentId.trim(),
        equipmentCriticality: form.equipmentCriticality,
        assignedTo: form.assignedTo ? parseInt(form.assignedTo) : null,
      });
      notifySuccess('Qualification created');
      const created = res.data?.data;
      navigate(`${routePaths.ADMIN_QUALIFICATION_DETAIL}/${created?.Qualification_ID || created?.id}`, { replace: true });
    } catch (err) {
      notifyFromApiError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleChange = (field) => (e) => {
    const value = e.target.value;
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'templateId') {
        const t = templates.find((t) => t.Template_ID === parseInt(value));
        if (t) {
          next.equipmentType = t.Equipment_Type || prev.equipmentType;
          next.activityType = t.Activity_Type || prev.activityType;
        }
      }
      return next;
    });
    if (formErrors[field]) setFormErrors((prev) => ({ ...prev, [field]: '' }));
  };

  return (
      <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <PageHeader
          title="New Qualification"
          subtitle="Create a new qualification record from a template"
          onBack={() => navigate(routePaths.ADMIN_QUALIFICATION_DASHBOARD)}
        />

        {templatesLoading ? <LoadingSpinner fullScreen /> : (
          <Box sx={{ p: 3, overflow: 'auto', flex: 1, maxWidth: 800, mx: 'auto' }}>
            <Paper sx={{ p: 3 }}>
              <Typography variant="h6" sx={{ mb: 2.5 }}>Qualification Details</Typography>
              <Grid container spacing={2}>
                <Grid item xs={12}>
                  <TextField select label="Template" fullWidth size="small" required
                    value={form.templateId}
                    onChange={handleChange('templateId')}
                    error={!!formErrors.templateId}
                    helperText={formErrors.templateId || 'Select a qualification template'}
                  >
                    <MenuItem value=""><em>Select template...</em></MenuItem>
                    {templates.map((t) => (
                      <MenuItem key={t.Template_ID} value={t.Template_ID}>
                        {t.Template_Name} v{t.Template_Version} — {t.Activity_Type}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>

                {selectedTemplate && (
                  <Grid item xs={12}>
                    <Paper variant="outlined" sx={{ p: 1.5, bgcolor: 'grey.50' }}>
                      <Grid container spacing={1}>
                        <Grid item xs={4}>
                          <Typography variant="caption" color="text.secondary">Activity Type</Typography>
                          <Typography variant="body2">{selectedTemplate.Activity_Type}</Typography>
                        </Grid>
                        <Grid item xs={4}>
                          <Typography variant="caption" color="text.secondary">Equipment</Typography>
                          <Typography variant="body2">{selectedTemplate.Equipment_Type?.replace(/_/g, ' ')}</Typography>
                        </Grid>
                        <Grid item xs={4}>
                          <Typography variant="caption" color="text.secondary">Criteria</Typography>
                          <Typography variant="body2">{selectedTemplate.Criteria_Count || 0} items</Typography>
                        </Grid>
                      </Grid>
                    </Paper>
                  </Grid>
                )}

                <Grid item xs={12}>
                  <TextField label="Title" fullWidth size="small" required
                    value={form.title} onChange={handleChange('title')}
                    error={!!formErrors.title} helperText={formErrors.title} />
                </Grid>
                <Grid item xs={12}>
                  <TextField label="Description" fullWidth size="small" multiline minRows={2}
                    value={form.description} onChange={handleChange('description')} />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField select label="Equipment Type" fullWidth size="small" required
                    value={form.equipmentType} onChange={handleChange('equipmentType')}
                    error={!!formErrors.equipmentType} helperText={formErrors.equipmentType}>
                    <MenuItem value=""><em>Select...</em></MenuItem>
                    {EQUIPMENT_TYPES.map((t) => <MenuItem key={t} value={t}>{t.replace(/_/g, ' ')}</MenuItem>)}
                  </TextField>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField label="Equipment ID" fullWidth size="small" required
                    value={form.equipmentId} onChange={handleChange('equipmentId')}
                    error={!!formErrors.equipmentId} helperText={formErrors.equipmentId || 'e.g., EQ-001'} />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField select label="Criticality" fullWidth size="small"
                    value={form.equipmentCriticality} onChange={handleChange('equipmentCriticality')}>
                    {CRITICALITY_OPTIONS.map((c) => <MenuItem key={c} value={c}>{c.replace(/_/g, ' ')}</MenuItem>)}
                  </TextField>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField label="Assigned To (User ID)" fullWidth size="small" type="number"
                    value={form.assignedTo} onChange={handleChange('assignedTo')}
                    helperText="Optional user ID to assign" />
                </Grid>
              </Grid>

              <Divider sx={{ my: 3 }} />

              <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
                <Button color="inherit" onClick={() => navigate(routePaths.ADMIN_QUALIFICATION_DASHBOARD)}
                  disabled={submitting}>Cancel</Button>
                <Button variant="contained" onClick={handleSubmit} disabled={submitting}>
                  {submitting ? 'Creating...' : 'Create Qualification'}
                </Button>
              </Box>
            </Paper>
          </Box>
        )}
      </Box>
  );
}
