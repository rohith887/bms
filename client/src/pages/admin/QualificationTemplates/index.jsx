import { useState, useEffect, useCallback } from 'react';
import {
  Box, Chip, IconButton, Typography, TextField, MenuItem, Dialog,
  DialogTitle, DialogContent, DialogActions, Button, Grid, Divider,
} from '@mui/material';
import { useNavigate } from 'react-router-dom';
import DeleteIcon from '@mui/icons-material/Delete';
import AddIcon from '@mui/icons-material/Add';
import PageHeader from '../../../components/common/PageHeader';
import DataTable from '../../../components/common/DataTable';
import LoadingSpinner from '../../../components/common/LoadingSpinner';
import EmptyState from '../../../components/common/EmptyState';
import ConfirmationDialog from '../../../components/common/ConfirmationDialog';
import useAuth from '../../../hooks/useAuth';
import { useNotification } from '../../../contexts/NotificationContext';
import qualificationService from '../../../services/qualificationService';
import { routePaths } from '../../../constants/routePaths';

const ACTIVITY_TYPES = ['IQ', 'OQ', 'PQ', 'IQ_OQ', 'OQ_PQ', 'IQ_OQ_PQ', 'REQUALIFICATION', 'PERIODIC'];
const EQUIPMENT_TYPES = [
  'ANALYTICAL_INSTRUMENT', 'MANUFACTURING_EQUIPMENT', 'UTILITY_SYSTEM',
  'COMPUTER_SYSTEM', 'PACKAGING_EQUIPMENT', 'LABORATORY_EQUIPMENT', 'OTHER',
];

const EMPTY_FORM = {
  templateName: '',
  equipmentType: '',
  activityType: '',
  description: '',
  effectivePeriodDays: '',
  requiresSignature: true,
  requiresDualApproval: false,
};

export default function QualificationTemplates() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { notifySuccess, notifyFromApiError } = useNotification();

  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleteId, setDeleteId] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Create template dialog state
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});

  const fetchTemplates = useCallback(async () => {
    setLoading(true);
    try {
      const res = await qualificationService.getTemplates({ isActive: true });
      setTemplates(res.data?.data?.items || res.data?.data || []);
    } catch (err) {
      notifyFromApiError(err);
    } finally {
      setLoading(false);
    }
  }, [notifyFromApiError]);

  useEffect(() => { fetchTemplates(); }, [fetchTemplates]);

  const handleDelete = async () => {
    if (!deleteId) return;
    setDeleting(true);
    try {
      await qualificationService.deactivateTemplate(deleteId, { reasonForChange: 'Deactivated by administrator' });
      notifySuccess('Template deactivated');
      setDeleteId(null);
      fetchTemplates();
    } catch (err) {
      notifyFromApiError(err);
    } finally {
      setDeleting(false);
    }
  };

  const validateForm = () => {
    const errs = {};
    if (!form.templateName.trim()) errs.templateName = 'Name is required';
    if (!form.equipmentType) errs.equipmentType = 'Equipment type is required';
    if (!form.activityType) errs.activityType = 'Activity type is required';
    if (form.effectivePeriodDays && isNaN(Number(form.effectivePeriodDays))) {
      errs.effectivePeriodDays = 'Must be a number';
    }
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleCreate = async () => {
    if (!validateForm()) return;
    setCreating(true);
    try {
      await qualificationService.createTemplate({
        moduleType: 'QUALIFICATION',
        templateName: form.templateName.trim(),
        equipmentType: form.equipmentType,
        activityType: form.activityType,
        description: form.description.trim() || null,
        effectivePeriodDays: form.effectivePeriodDays ? Number(form.effectivePeriodDays) : null,
        requiresSignature: form.requiresSignature ? 1 : 0,
        requiresDualApproval: form.requiresDualApproval ? 1 : 0,
        protocolContent: null,
      });
      notifySuccess('Template created successfully');
      setCreateOpen(false);
      setForm(EMPTY_FORM);
      setFormErrors({});
      fetchTemplates();
    } catch (err) {
      notifyFromApiError(err);
    } finally {
      setCreating(false);
    }
  };

  const handleCloseCreate = () => {
    setCreateOpen(false);
    setForm(EMPTY_FORM);
    setFormErrors({});
  };

  const handleFormChange = (field) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (formErrors[field]) setFormErrors((prev) => ({ ...prev, [field]: '' }));
  };

  const columns = [
    { key: 'Template_Name', label: 'Name', sortable: true, minWidth: 180 },
    { key: 'Equipment_Type', label: 'Equipment Type', sortable: true, minWidth: 130 },
    {
      key: 'Activity_Type', label: 'Type', sortable: true, minWidth: 90,
      render: (r) => <Chip label={r.Activity_Type} size="small" color="primary" />,
    },
    { key: 'Template_Version', label: 'Version', minWidth: 70 },
    { key: 'Effective_Period_Days', label: 'Period (days)', minWidth: 110 },
    { key: 'Criteria_Count', label: 'Criteria', minWidth: 60 },
    { key: 'Created_By_Name', label: 'Created By', minWidth: 120 },
    {
      key: 'Created_At', label: 'Created', sortable: true, minWidth: 140,
      render: (r) => new Date(r.Created_At).toLocaleDateString(),
    },
    {
      key: 'actions', label: '', minWidth: 50,
      render: (r) => (
        <IconButton size="small" onClick={(e) => { e.stopPropagation(); setDeleteId(r.Template_ID); }}>
          <DeleteIcon fontSize="small" />
        </IconButton>
      ),
    },
  ];

  return (
    <>
      <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <PageHeader
          title="Qualification Templates"
          subtitle="Manage IQ/OQ/PQ protocol templates"
          actionLabel="Create Template"
          actionIcon={<AddIcon />}
          onAction={() => setCreateOpen(true)}
          onBack={() => navigate(routePaths.ADMIN_QUALIFICATION_DASHBOARD)}
        />

        {loading ? <LoadingSpinner fullScreen /> : (
          <Box sx={{ p: 3, overflow: 'auto', flex: 1 }}>
            {templates.length === 0 ? (
              <EmptyState message="No templates found. Create one to get started." />
            ) : (
              <DataTable
                columns={columns}
                rows={templates}
                onRowClick={(row) => navigate(`/admin/qualification/templates/${row.Template_ID}`)}
              />
            )}
          </Box>
        )}
      </Box>

      {/* Create Template Dialog */}
      <Dialog open={createOpen} onClose={handleCloseCreate} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          Create Qualification Template
        </DialogTitle>
        <Divider />
        <DialogContent sx={{ pt: 2.5 }}>
          <Grid container spacing={2}>
            <Grid item xs={12}>
              <TextField
                label="Template Name"
                fullWidth
                size="small"
                required
                value={form.templateName}
                onChange={handleFormChange('templateName')}
                error={!!formErrors.templateName}
                helperText={formErrors.templateName}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                select
                label="Equipment Type"
                fullWidth
                size="small"
                required
                value={form.equipmentType}
                onChange={handleFormChange('equipmentType')}
                error={!!formErrors.equipmentType}
                helperText={formErrors.equipmentType}
              >
                <MenuItem value=""><em>Select...</em></MenuItem>
                {EQUIPMENT_TYPES.map((t) => (
                  <MenuItem key={t} value={t}>{t.replace(/_/g, ' ')}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                select
                label="Activity Type"
                fullWidth
                size="small"
                required
                value={form.activityType}
                onChange={handleFormChange('activityType')}
                error={!!formErrors.activityType}
                helperText={formErrors.activityType}
              >
                <MenuItem value=""><em>Select...</em></MenuItem>
                {ACTIVITY_TYPES.map((t) => (
                  <MenuItem key={t} value={t}>{t}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12}>
              <TextField
                label="Description"
                fullWidth
                size="small"
                multiline
                minRows={2}
                value={form.description}
                onChange={handleFormChange('description')}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Effective Period (days)"
                fullWidth
                size="small"
                type="number"
                inputProps={{ min: 1 }}
                value={form.effectivePeriodDays}
                onChange={handleFormChange('effectivePeriodDays')}
                error={!!formErrors.effectivePeriodDays}
                helperText={formErrors.effectivePeriodDays || 'Leave blank for no expiry'}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                select
                label="Requires E-Signature"
                fullWidth
                size="small"
                value={form.requiresSignature ? '1' : '0'}
                onChange={(e) => setForm((p) => ({ ...p, requiresSignature: e.target.value === '1' }))}
              >
                <MenuItem value="1">Yes</MenuItem>
                <MenuItem value="0">No</MenuItem>
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                select
                label="Requires Dual Approval"
                fullWidth
                size="small"
                value={form.requiresDualApproval ? '1' : '0'}
                onChange={(e) => setForm((p) => ({ ...p, requiresDualApproval: e.target.value === '1' }))}
              >
                <MenuItem value="0">No</MenuItem>
                <MenuItem value="1">Yes</MenuItem>
              </TextField>
            </Grid>
          </Grid>
        </DialogContent>
        <Divider />
        <DialogActions sx={{ px: 3, py: 1.5, gap: 1 }}>
          <Button onClick={handleCloseCreate} color="inherit" disabled={creating}>
            Cancel
          </Button>
          <Button variant="contained" onClick={handleCreate} disabled={creating}>
            {creating ? 'Creating...' : 'Create Template'}
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmationDialog
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="Deactivate Template"
        loading={deleting}
      >
        <Typography>Are you sure you want to deactivate this template?</Typography>
      </ConfirmationDialog>
    </>
  );
}
