import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Paper, Typography, Chip, Grid, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Button, IconButton, TextField,
  Dialog, DialogTitle, DialogContent, DialogActions, MenuItem, Divider,
  Select, FormControl, InputLabel,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import AddIcon from '@mui/icons-material/Add';
import SaveIcon from '@mui/icons-material/Save';
import PageHeader from '../../../components/common/PageHeader';
import LoadingSpinner from '../../../components/common/LoadingSpinner';
import ConfirmationDialog from '../../../components/common/ConfirmationDialog';
import useAuth from '../../../hooks/useAuth';
import { useNotification } from '../../../contexts/NotificationContext';
import qualificationService from '../../../services/qualificationService';
import { routePaths } from '../../../constants/routePaths';

const EQUIPMENT_TYPES = [
  'ANALYTICAL_INSTRUMENT', 'MANUFACTURING_EQUIPMENT', 'UTILITY_SYSTEM',
  'COMPUTER_SYSTEM', 'PACKAGING_EQUIPMENT', 'LABORATORY_EQUIPMENT', 'OTHER',
];
const ACTIVITY_TYPES = ['IQ', 'OQ', 'PQ', 'IQ_OQ', 'OQ_PQ', 'IQ_OQ_PQ', 'REQUALIFICATION', 'PERIODIC'];
const CRITERION_TYPES = ['PASS_FAIL', 'NUMERIC', 'TEXT', 'BOOLEAN'];

const EMPTY_CRITERION = {
  sectionName: '', criterionOrder: '', description: '',
  expectedResult: '', criterionType: 'PASS_FAIL',
  lowerLimit: '', upperLimit: '', unitOfMeasure: '',
  referenceDocument: '', isRequired: true,
};

export default function QualificationTemplateDetail() {
  const { templateId } = useParams();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { notifySuccess, notifyFromApiError } = useNotification();

  const [template, setTemplate] = useState(null);
  const [loading, setLoading] = useState(true);

  const [editMode, setEditMode] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [saving, setSaving] = useState(false);

  const [criterionDialog, setCriterionDialog] = useState({ open: false, mode: 'add', data: EMPTY_CRITERION });
  const [criterionSaving, setCriterionSaving] = useState(false);

  const [deleteConfirm, setDeleteConfirm] = useState(null);

  const fetchTemplate = useCallback(async () => {
    setLoading(true);
    try {
      const res = await qualificationService.getTemplate(templateId);
      setTemplate(res.data?.data || null);
      setEditForm(res.data?.data || {});
    } catch (err) {
      notifyFromApiError(err);
    } finally {
      setLoading(false);
    }
  }, [templateId, notifyFromApiError]);

  useEffect(() => { fetchTemplate(); }, [fetchTemplate]);

  const handleEditToggle = () => {
    if (editMode) {
      setEditForm(template);
    }
    setEditMode(!editMode);
  };

  const handleSaveTemplate = async () => {
    setSaving(true);
    try {
      const res = await qualificationService.updateTemplate(templateId, {
        templateName: editForm.Template_Name,
        moduleType: 'QUALIFICATION',
        equipmentType: editForm.Equipment_Type,
        activityType: editForm.Activity_Type,
        description: editForm.Description,
        effectivePeriodDays: editForm.Effective_Period_Days,
        requiresSignature: editForm.Requires_Signature ? 1 : 0,
        requiresDualApproval: editForm.Requires_Dual_Approval ? 1 : 0,
        protocolContent: null,
        reasonForChange: 'Template updated',
      });
      notifySuccess('Template updated');
      setTemplate(res.data?.data || editForm);
      setEditMode(false);
    } catch (err) {
      notifyFromApiError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleCriterionOpen = (mode, criterion) => {
    if (mode === 'add') {
      setCriterionDialog({ open: true, mode: 'add', data: { ...EMPTY_CRITERION } });
    } else {
      setCriterionDialog({
        open: true, mode: 'edit', data: {
          sectionName: criterion.Section_Name || '',
          criterionOrder: criterion.Criterion_Order || '',
          description: criterion.Description || '',
          expectedResult: criterion.Expected_Result || '',
          criterionType: criterion.Criterion_Type || 'PASS_FAIL',
          lowerLimit: criterion.Lower_Limit ?? '',
          upperLimit: criterion.Upper_Limit ?? '',
          unitOfMeasure: criterion.Unit_Of_Measure || '',
          referenceDocument: criterion.Reference_Document || '',
          isRequired: criterion.Is_Required ?? true,
        },
        editId: criterion.Criterion_ID,
      });
    }
  };

  const handleCriterionSave = async () => {
    const d = criterionDialog.data;
    setCriterionSaving(true);
    try {
      const payload = {
        templateId: parseInt(templateId),
        sectionName: d.sectionName,
        criterionOrder: parseInt(d.criterionOrder),
        description: d.description,
        expectedResult: d.expectedResult || null,
        criterionType: d.criterionType,
        lowerLimit: d.lowerLimit ? parseFloat(d.lowerLimit) : null,
        upperLimit: d.upperLimit ? parseFloat(d.upperLimit) : null,
        unitOfMeasure: d.unitOfMeasure || null,
        referenceDocument: d.referenceDocument || null,
        isRequired: d.isRequired ? 1 : 0,
      };
      if (criterionDialog.mode === 'add') {
        await qualificationService.addCriterion(templateId, payload);
        notifySuccess('Criterion added');
      } else {
        await qualificationService.updateCriterion(criterionDialog.editId, payload);
        notifySuccess('Criterion updated');
      }
      setCriterionDialog({ open: false, mode: 'add', data: EMPTY_CRITERION });
      fetchTemplate();
    } catch (err) {
      notifyFromApiError(err);
    } finally {
      setCriterionSaving(false);
    }
  };

  const handleCriterionDelete = async (criterionId) => {
    try {
      await qualificationService.removeCriterion(criterionId);
      notifySuccess('Criterion removed');
      setDeleteConfirm(null);
      fetchTemplate();
    } catch (err) {
      notifyFromApiError(err);
    }
  };

  if (loading) return <LoadingSpinner fullScreen />;

  const criteria = template?.criteria || template?.Criteria || [];

  return (
    <>
    <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <PageHeader
          title={template?.Template_Name || 'Template Detail'}
          subtitle={`v${template?.Template_Version || ''}`}
          onBack={() => navigate(routePaths.ADMIN_QUALIFICATION_TEMPLATES)}
        />

        <Box sx={{ p: 3, overflow: 'auto', flex: 1 }}>
          {template && (
            <>
              <Paper sx={{ p: 2, mb: 3 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                  <Typography variant="h6">Template Information</Typography>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    {editMode ? (
                      <>
                        <Button size="small" onClick={handleEditToggle} disabled={saving}>Cancel</Button>
                        <Button size="small" variant="contained" startIcon={<SaveIcon />} onClick={handleSaveTemplate} disabled={saving}>
                          {saving ? 'Saving...' : 'Save'}
                        </Button>
                      </>
                    ) : (
                      <Button size="small" startIcon={<EditIcon />} onClick={handleEditToggle}>Edit</Button>
                    )}
                  </Box>
                </Box>
                <Grid container spacing={2}>
                  {[
                    { label: 'Name', value: template.Template_Name, key: 'Template_Name' },
                    { label: 'Equipment Type', value: template.Equipment_Type, key: 'Equipment_Type' },
                    { label: 'Activity Type', value: template.Activity_Type, key: 'Activity_Type' },
                    { label: 'Version', value: `v${template.Template_Version}`, key: 'Template_Version' },
                    { label: 'Effective Period', value: template.Effective_Period_Days ? `${template.Effective_Period_Days} days` : 'No expiry', key: 'Effective_Period_Days' },
                    { label: 'E-Signature Required', value: template.Requires_Signature ? 'Yes' : 'No', key: 'Requires_Signature' },
                    { label: 'Dual Approval', value: template.Requires_Dual_Approval ? 'Yes' : 'No', key: 'Requires_Dual_Approval' },
                  ].map((f) => (
                    <Grid item xs={6} md={3} key={f.key}>
                      <Typography variant="caption" color="text.secondary">{f.label}</Typography>
                      {editMode ? (
                        f.key === 'Template_Name' ? (
                          <TextField size="small" fullWidth value={editForm.Template_Name || ''}
                            onChange={(e) => setEditForm((p) => ({ ...p, Template_Name: e.target.value }))} />
                        ) : f.key === 'Equipment_Type' ? (
                          <TextField select size="small" fullWidth value={editForm.Equipment_Type || ''}
                            onChange={(e) => setEditForm((p) => ({ ...p, Equipment_Type: e.target.value }))}>
                            {EQUIPMENT_TYPES.map((t) => <MenuItem key={t} value={t}>{t.replace(/_/g, ' ')}</MenuItem>)}
                          </TextField>
                        ) : f.key === 'Activity_Type' ? (
                          <TextField select size="small" fullWidth value={editForm.Activity_Type || ''}
                            onChange={(e) => setEditForm((p) => ({ ...p, Activity_Type: e.target.value }))}>
                            {ACTIVITY_TYPES.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
                          </TextField>
                        ) : f.key === 'Effective_Period_Days' ? (
                          <TextField size="small" fullWidth type="number" value={editForm.Effective_Period_Days || ''}
                            onChange={(e) => setEditForm((p) => ({ ...p, Effective_Period_Days: e.target.value }))} />
                        ) : f.key === 'E-Signature Required' ? (
                          <TextField select size="small" fullWidth value={editForm.Requires_Signature ? '1' : '0'}
                            onChange={(e) => setEditForm((p) => ({ ...p, Requires_Signature: e.target.value === '1' }))}>
                            <MenuItem value="1">Yes</MenuItem><MenuItem value="0">No</MenuItem>
                          </TextField>
                        ) : f.key === 'Dual Approval' ? (
                          <TextField select size="small" fullWidth value={editForm.Requires_Dual_Approval ? '1' : '0'}
                            onChange={(e) => setEditForm((p) => ({ ...p, Requires_Dual_Approval: e.target.value === '1' }))}>
                            <MenuItem value="1">Yes</MenuItem><MenuItem value="0">No</MenuItem>
                          </TextField>
                        ) : (
                          <Typography>{f.value}</Typography>
                        )
                      ) : (
                        <Typography>{f.value}</Typography>
                      )}
                    </Grid>
                  ))}
                </Grid>
                {template.Description && (
                  <Box sx={{ mt: 2 }}>
                    <Typography variant="caption" color="text.secondary">Description</Typography>
                    <Typography>{template.Description}</Typography>
                  </Box>
                )}
              </Paper>

              <Paper sx={{ p: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                  <Typography variant="h6">Criteria ({criteria.length})</Typography>
                  <Button size="small" variant="contained" startIcon={<AddIcon />}
                    onClick={() => handleCriterionOpen('add')}>
                    Add Criterion
                  </Button>
                </Box>
                {criteria.length === 0 ? (
                  <Typography color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
                    No criteria defined. Add criteria to define acceptance requirements.
                  </Typography>
                ) : (
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>#</TableCell>
                          <TableCell>Section</TableCell>
                          <TableCell>Description</TableCell>
                          <TableCell>Type</TableCell>
                          <TableCell>Expected Result</TableCell>
                          <TableCell>Required</TableCell>
                          <TableCell align="right">Actions</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {criteria.map((c, i) => (
                          <TableRow key={c.Criterion_ID}>
                            <TableCell>{c.Criterion_Order || i + 1}</TableCell>
                            <TableCell>{c.Section_Name}</TableCell>
                            <TableCell>{c.Description}</TableCell>
                            <TableCell><Chip label={c.Criterion_Type} size="small" /></TableCell>
                            <TableCell>{c.Expected_Result || '-'}</TableCell>
                            <TableCell>{c.Is_Required ? <Chip label="Required" size="small" color="warning" /> : '-'}</TableCell>
                            <TableCell align="right">
                              <IconButton size="small" onClick={() => handleCriterionOpen('edit', c)}>
                                <EditIcon fontSize="small" />
                              </IconButton>
                              <IconButton size="small" onClick={() => setDeleteConfirm(c.Criterion_ID)}>
                                <DeleteIcon fontSize="small" />
                              </IconButton>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </Paper>

              <Box sx={{ mt: 3, display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
                <Button variant="outlined" onClick={() => navigate(routePaths.ADMIN_QUALIFICATION_CREATE)}>
                  Create Qualification from Template
                </Button>
              </Box>
            </>
          )}
        </Box>
      </Box>

      <Dialog open={criterionDialog.open} onClose={() => setCriterionDialog({ open: false, mode: 'add', data: EMPTY_CRITERION })}
        maxWidth="md" fullWidth>
        <DialogTitle>{criterionDialog.mode === 'add' ? 'Add' : 'Edit'} Criterion</DialogTitle>
        <Divider />
        <DialogContent sx={{ pt: 2.5 }}>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={4}>
              <TextField label="Section Name" fullWidth size="small" value={criterionDialog.data.sectionName}
                onChange={(e) => setCriterionDialog((p) => ({ ...p, data: { ...p.data, sectionName: e.target.value } }))} />
            </Grid>
            <Grid item xs={12} sm={2}>
              <TextField label="Order" fullWidth size="small" type="number" value={criterionDialog.data.criterionOrder}
                onChange={(e) => setCriterionDialog((p) => ({ ...p, data: { ...p.data, criterionOrder: e.target.value } }))} />
            </Grid>
            <Grid item xs={12} sm={3}>
              <TextField select label="Type" fullWidth size="small" value={criterionDialog.data.criterionType}
                onChange={(e) => setCriterionDialog((p) => ({ ...p, data: { ...p.data, criterionType: e.target.value } }))}>
                {CRITERION_TYPES.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={3}>
              <TextField select label="Required" fullWidth size="small" value={criterionDialog.data.isRequired ? '1' : '0'}
                onChange={(e) => setCriterionDialog((p) => ({ ...p, data: { ...p.data, isRequired: e.target.value === '1' } }))}>
                <MenuItem value="1">Yes</MenuItem><MenuItem value="0">No</MenuItem>
              </TextField>
            </Grid>
            <Grid item xs={12}>
              <TextField label="Description" fullWidth size="small" multiline minRows={2} value={criterionDialog.data.description}
                onChange={(e) => setCriterionDialog((p) => ({ ...p, data: { ...p.data, description: e.target.value } }))} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField label="Expected Result" fullWidth size="small" value={criterionDialog.data.expectedResult}
                onChange={(e) => setCriterionDialog((p) => ({ ...p, data: { ...p.data, expectedResult: e.target.value } }))} />
            </Grid>
            <Grid item xs={12} sm={3}>
              <TextField label="Lower Limit" fullWidth size="small" type="number" value={criterionDialog.data.lowerLimit}
                onChange={(e) => setCriterionDialog((p) => ({ ...p, data: { ...p.data, lowerLimit: e.target.value } }))}
                disabled={criterionDialog.data.criterionType !== 'NUMERIC'} />
            </Grid>
            <Grid item xs={12} sm={3}>
              <TextField label="Upper Limit" fullWidth size="small" type="number" value={criterionDialog.data.upperLimit}
                onChange={(e) => setCriterionDialog((p) => ({ ...p, data: { ...p.data, upperLimit: e.target.value } }))}
                disabled={criterionDialog.data.criterionType !== 'NUMERIC'} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField label="Unit of Measure" fullWidth size="small" value={criterionDialog.data.unitOfMeasure}
                onChange={(e) => setCriterionDialog((p) => ({ ...p, data: { ...p.data, unitOfMeasure: e.target.value } }))} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField label="Reference Document" fullWidth size="small" value={criterionDialog.data.referenceDocument}
                onChange={(e) => setCriterionDialog((p) => ({ ...p, data: { ...p.data, referenceDocument: e.target.value } }))} />
            </Grid>
          </Grid>
        </DialogContent>
        <Divider />
        <DialogActions sx={{ px: 3, py: 1.5, gap: 1 }}>
          <Button onClick={() => setCriterionDialog({ open: false, mode: 'add', data: EMPTY_CRITERION })}
            color="inherit" disabled={criterionSaving}>Cancel</Button>
          <Button variant="contained" onClick={handleCriterionSave} disabled={criterionSaving}>
            {criterionSaving ? 'Saving...' : criterionDialog.mode === 'add' ? 'Add' : 'Update'}
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmationDialog
        open={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={() => handleCriterionDelete(deleteConfirm)}
        title="Remove Criterion"
      >
        <Typography>Are you sure you want to remove this criterion?</Typography>
      </ConfirmationDialog>
    </>
  );
}
