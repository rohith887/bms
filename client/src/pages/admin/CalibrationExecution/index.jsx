import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Typography, Paper, Chip, Button, TextField, MenuItem, Grid, Alert,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Dialog, DialogTitle, DialogContent, DialogActions,
} from '@mui/material';
import PageHeader from '../../../components/common/PageHeader';
import useAuth from '../../../hooks/useAuth';
import calibrationService from '../../../services/calibrationService';
import { STATUS_COLORS } from '../../../constants/statusColors';

const STATUSES = ['DRAFT', 'SUBMITTED', 'IN_PROGRESS', 'PENDING_APPROVAL', 'COMPLETED', 'CANCELLED'];

export default function CalibrationExecution() {
  const { user, logout } = useAuth();
  const { calibrationId } = useParams();
  const navigate = useNavigate();
  const [calibration, setCalibration] = useState(null);
  const [criteriaResults, setCriteriaResults] = useState([]);
  const [dialog, setDialog] = useState(null);
  const [dialogData, setDialogData] = useState({});
  const [resultEdits, setResultEdits] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchCalibration = () => {
    calibrationService.getCalibration(calibrationId)
      .then((res) => {
        const d = res.data?.data;
        setCalibration(d?.calibration);
        setCriteriaResults(d?.criteriaResults || []);
      })
      .catch(() => navigate('/admin/calibration/schedule'));
  };

  useEffect(() => { fetchCalibration(); }, [calibrationId]);

  const c = calibration || {};

  const handleResultChange = (resultId, field, value) => {
    setResultEdits((prev) => ({ ...prev, [resultId]: { ...(prev[resultId] || {}), [field]: value } }));
  };

  const handleSaveResults = async () => {
    setSaving(true);
    setError('');
    try {
      const updates = criteriaResults
        .filter((r) => resultEdits[r.Criterion_Result_ID])
        .map((r) => {
          const edit = resultEdits[r.Criterion_Result_ID];
          return {
            criterionResultId: r.Criterion_Result_ID,
            actualValue: edit.actualValue ?? r.Actual_Value,
            result: edit.result ?? r.Result,
            comments: edit.comments ?? r.Comments,
          };
        });
      if (updates.length > 0) {
        await calibrationService.bulkUpdateCriteriaResults(calibrationId, { results: updates });
      }
      setResultEdits({});
      fetchCalibration();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to save results');
    } finally { setSaving(false); }
  };

  const handleLifecycleAction = async () => {
    setError('');
    setSaving(true);
    try {
      const payload = { ...dialogData };
      switch (dialog) {
        case 'submit':
          await calibrationService.submitCalibration(calibrationId, payload);
          break;
        case 'start':
          await calibrationService.startCalibration(calibrationId, payload);
          break;
        case 'submitForApproval':
          await calibrationService.submitForApproval(calibrationId, payload);
          break;
        case 'complete':
          await calibrationService.completeCalibration(calibrationId, payload);
          break;
        case 'reject':
          await calibrationService.rejectCalibration(calibrationId, payload);
          break;
        case 'makeEffective':
          await calibrationService.makeEffective(calibrationId, payload);
          break;
        case 'cancel':
          await calibrationService.cancelCalibration(calibrationId, payload);
          break;
      }
      setDialog(null);
      setDialogData({});
      fetchCalibration();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Action failed');
    } finally { setSaving(false); }
  };

  const availableActions = [];
  const s = c.Status;
  if (s === 'DRAFT') availableActions.push({ label: 'Submit', key: 'submit', needsReason: true });
  if (s === 'SUBMITTED') availableActions.push({ label: 'Start (e-sig)', key: 'start', needsSig: true, needsReason: true });
  if (s === 'IN_PROGRESS') availableActions.push({ label: 'Submit for Approval (e-sig)', key: 'submitForApproval', needsSig: true, needsReason: true });
  if (s === 'PENDING_APPROVAL') availableActions.push({ label: 'Complete', key: 'complete', needsReason: true });
  if (s === 'PENDING_APPROVAL') availableActions.push({ label: 'Reject', key: 'reject', needsReason: true });
  if (s === 'COMPLETED') availableActions.push({ label: 'Make Effective', key: 'makeEffective', needsReason: true });
  if (!['COMPLETED', 'CANCELLED'].includes(s)) availableActions.push({ label: 'Cancel', key: 'cancel', needsReason: true });

  if (!calibration) {
    return (
      <Box sx={{ p: 3 }}><Typography>Loading execution workspace...</Typography></Box>
    );
  }

  return (
      <Box>
        <PageHeader title={(c.Calibration_Number || 'Calibration') + ' — Execution'} subtitle={c.Title}>
          <Chip label={c.Status || '—'} color={STATUS_COLORS[c.Status] || 'default'} sx={{ mr: 1 }} />
          <Button variant="outlined" size="small" onClick={() => navigate(`/admin/calibration/${calibrationId}`)}>Back to Detail</Button>
        </PageHeader>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Box sx={{ display: 'flex', gap: 1, mb: 2, flexWrap: 'wrap' }}>
        {availableActions.map((a) => (
          <Button key={a.key} variant="contained" size="small" onClick={() => { setDialog(a.key); setDialogData({}); setError(''); }}>
            {a.label}
          </Button>
        ))}
      </Box>

      <Paper sx={{ p: 3, mb: 3 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6">Criteria Results</Typography>
          <Button variant="contained" size="small" onClick={handleSaveResults} disabled={saving}>
            {saving ? 'Saving...' : 'Save Results'}
          </Button>
        </Box>
        {criteriaResults.length === 0 ? (
          <Typography color="text.secondary">No criteria defined for this calibration</Typography>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem' }}>Criterion</TableCell>
                  <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem' }}>Expected Value</TableCell>
                  <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem' }}>Actual Value</TableCell>
                  <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem' }}>Result</TableCell>
                  <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem' }}>Comments</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {criteriaResults.map((r) => {
                  const edit = resultEdits[r.Criterion_Result_ID] || {};
                  return (
                    <TableRow key={r.Criterion_Result_ID}>
                      <TableCell sx={{ minWidth: 180 }}>{r.Criterion_Title || '—'}</TableCell>
                      <TableCell>{r.Expected_Value || '—'}</TableCell>
                      <TableCell>
                        <TextField size="small" sx={{ width: 140 }}
                          value={edit.actualValue !== undefined ? edit.actualValue : (r.Actual_Value || '')}
                          onChange={(e) => handleResultChange(r.Criterion_Result_ID, 'actualValue', e.target.value)} />
                      </TableCell>
                      <TableCell>
                        <TextField select size="small" sx={{ width: 120 }}
                          value={edit.result !== undefined ? edit.result : (r.Result || '')}
                          onChange={(e) => handleResultChange(r.Criterion_Result_ID, 'result', e.target.value)}>
                          <MenuItem value=""><em>—</em></MenuItem>
                          <MenuItem value="PASS">PASS</MenuItem>
                          <MenuItem value="FAIL">FAIL</MenuItem>
                          <MenuItem value="N/A">N/A</MenuItem>
                        </TextField>
                      </TableCell>
                      <TableCell>
                        <TextField size="small" sx={{ width: 160 }}
                          value={edit.comments !== undefined ? edit.comments : (r.Comments || '')}
                          onChange={(e) => handleResultChange(r.Criterion_Result_ID, 'comments', e.target.value)} />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      <Paper sx={{ p: 3 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>Calibration Details</Typography>
        <Grid container spacing={2}>
          <Grid item xs={6}><Typography variant="caption" color="text.secondary">Equipment Type</Typography><Typography variant="body2">{c.Equipment_Type || '—'}</Typography></Grid>
          <Grid item xs={6}><Typography variant="caption" color="text.secondary">Equipment ID</Typography><Typography variant="body2">{c.Equipment_ID || '—'}</Typography></Grid>
          <Grid item xs={6}><Typography variant="caption" color="text.secondary">Activity Type</Typography><Typography variant="body2">{c.Activity_Type || '—'}</Typography></Grid>
          <Grid item xs={6}><Typography variant="caption" color="text.secondary">Criticality</Typography><Typography variant="body2">{c.Criticality || '—'}</Typography></Grid>
          <Grid item xs={6}><Typography variant="caption" color="text.secondary">Due Date</Typography><Typography variant="body2">{c.Due_Date ? new Date(c.Due_Date).toLocaleDateString() : '—'}</Typography></Grid>
          <Grid item xs={6}><Typography variant="caption" color="text.secondary">Last Calibrated</Typography><Typography variant="body2">{c.Last_Calibrated ? new Date(c.Last_Calibrated).toLocaleDateString() : '—'}</Typography></Grid>
          <Grid item xs={6}><Typography variant="caption" color="text.secondary">Assigned To</Typography><Typography variant="body2">{c.Assigned_To_Name || '—'}</Typography></Grid>
        </Grid>
      </Paper>

      <Dialog open={!!dialog} onClose={() => setDialog(null)} maxWidth="sm" fullWidth>
        <DialogTitle>
          {dialog === 'submit' && 'Submit Calibration'}
          {dialog === 'start' && 'Start Calibration (e-Signature Required)'}
          {dialog === 'submitForApproval' && 'Submit for Approval (e-Signature Required)'}
          {dialog === 'complete' && 'Complete Calibration'}
          {dialog === 'reject' && 'Reject Calibration'}
          {dialog === 'makeEffective' && 'Make Effective'}
          {dialog === 'cancel' && 'Cancel Calibration'}
        </DialogTitle>
        <DialogContent>
          {['start', 'submitForApproval'].includes(dialog) && (
            <TextField fullWidth label="Electronic Signature Password" type="password" sx={{ mt: 2 }}
              value={dialogData.signaturePassword || ''}
              onChange={(e) => setDialogData((d) => ({ ...d, signaturePassword: e.target.value }))} />
          )}
          <TextField fullWidth label="Reason / Notes" multiline minRows={2} sx={{ mt: 2 }}
            value={dialogData.reason || ''}
            onChange={(e) => setDialogData((d) => ({ ...d, reason: e.target.value }))} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setDialog(null); setError(''); }}>Cancel</Button>
          <Button variant="contained" onClick={handleLifecycleAction} disabled={saving}>{saving ? 'Processing...' : 'Confirm'}</Button>
        </DialogActions>
      </Dialog>
      </Box>
  );
}
