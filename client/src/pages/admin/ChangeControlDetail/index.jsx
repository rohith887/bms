import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Typography, Paper, Tabs, Tab, Chip, Button, Grid, TextField, Alert, Dialog, DialogTitle,
  DialogContent, DialogActions, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
} from '@mui/material';
import PageHeader from '../../../components/common/PageHeader';
import useAuth from '../../../hooks/useAuth';
import changeControlService from '../../../services/changeControlService';
import { CHANGE_CONTROL_STATUS_COLORS } from '../../../constants/statusColors';

const CATEGORIES = ['EQUIPMENT', 'PROCESS', 'SOFTWARE', 'PROCEDURE', 'DOCUMENT', 'MATERIAL', 'FACILITY', 'VALIDATION', 'CALIBRATION', 'MAINTENANCE', 'SECURITY', 'CONFIGURATION', 'GENERAL'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

const nextAction = (status) => {
  const m = {
    DRAFT: 'submit', SUBMITTED: 'impact-assessment', IMPACT_ASSESSMENT: 'risk-assessment',
    RISK_ASSESSMENT: 'submit-for-approval', APPROVED: 'start-implementation',
    IMPLEMENTATION: 'complete-implementation', VERIFICATION: 'complete-verification',
    EFFECTIVENESS_REVIEW: 'effectiveness-review',
  };
  return m[status] || null;
};

export default function ChangeControlDetail() {
  const { user, logout } = useAuth();
  const { changeId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState(0);
  const [dialog, setDialog] = useState(null);
  const [dialogData, setDialogData] = useState({});
  const [error, setError] = useState('');

  const fetchData = async () => {
    try {
      const res = await changeControlService.getChangeRequest(changeId);
      setData(res.data?.data);
    } catch { setData(null); }
  };

  useEffect(() => { fetchData(); }, [changeId]);

  const handleLifecycleAction = async (action) => {
    setError('');
    try {
      const serviceMap = {
        submit: 'submit', 'impact-assessment': 'performImpactAssessment', 'risk-assessment': 'performRiskAssessment',
        'submit-for-approval': 'submitForApproval', 'start-implementation': 'startImplementation',
        'complete-implementation': 'completeImplementation', 'complete-verification': 'completeVerification',
        'effectiveness-review': 'completeEffectivenessReview', cancel: 'cancel',
      };
      const method = serviceMap[action];
      if (!method) return;

      const payload = { ...dialogData };
      if (!['cancel', 'complete-implementation', 'complete-verification'].includes(action)) {
        payload.reasonForChange = payload.reasonForChange || 'Proceeding with workflow';
      }

      const body = {};
      if (action === 'submit') { body.signaturePassword = payload.signaturePassword; body.reasonForChange = payload.reasonForChange; }
      else if (action === 'impact-assessment') { body.impactAssessment = payload.impactAssessment; body.reasonForChange = payload.reasonForChange; }
      else if (action === 'risk-assessment') { body.riskAssessment = payload.riskAssessment; body.riskLevel = payload.riskLevel; body.reasonForChange = payload.reasonForChange; }
      else if (action === 'submit-for-approval') { body.signaturePassword = payload.signaturePassword; body.implementationPlan = payload.implementationPlan; body.rollbackPlan = payload.rollbackPlan; body.reasonForChange = payload.reasonForChange; }
      else if (action === 'start-implementation') { body.signaturePassword = payload.signaturePassword; body.verificationPlan = payload.verificationPlan; body.reasonForChange = payload.reasonForChange; }
      else if (action === 'complete-implementation') { body.reasonForChange = payload.reasonForChange; }
      else if (action === 'complete-verification') { body.reasonForChange = payload.reasonForChange; }
      else if (action === 'effectiveness-review') { body.effectivenessCheck = payload.effectivenessCheck; body.closureReport = payload.closureReport; body.reasonForChange = payload.reasonForChange; }
      else if (action === 'cancel') { body.reasonForChange = payload.reasonForChange; }

      await changeControlService[method](changeId, body);
      setDialog(null);
      fetchData();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Action failed');
    }
  };

  const openDialog = (action) => {
    setDialog(action);
    setDialogData({});
    setError('');
  };

  if (!data) {
    return (
        <Box sx={{ p: 3 }}><Typography>Loading...</Typography></Box>
    );
  }

  const cr = data.changeRequest;
  const action = nextAction(cr?.Status);

  return (
      <Box>
        <PageHeader title={cr?.CC_Number || 'Change Request'} subtitle={cr?.Title} />
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
          <Chip label={cr?.Status} color={CHANGE_CONTROL_STATUS_COLORS[cr?.Status] || 'default'} />
          <Chip label={`${cr?.Category} - ${cr?.Priority}`} variant="outlined" />
        </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Box sx={{ mb: 2, display: 'flex', gap: 1 }}>
        {action && <Button variant="contained" onClick={() => openDialog(action)}>Proceed</Button>}
        {cr?.Status !== 'CLOSED' && cr?.Status !== 'CANCELLED' && cr?.Status !== 'DRAFT' && (
          <Button variant="outlined" color="error" onClick={() => openDialog('cancel')}>Cancel</Button>
        )}
      </Box>

      <Paper sx={{ mb: 3 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)}>
          <Tab label="Details" />
          <Tab label="Impact & Risk" />
          <Tab label="Plans" />
          <Tab label="Timeline" />
          <Tab label="Related Records" />
        </Tabs>
      </Paper>

      {tab === 0 && (
        <Paper sx={{ p: 3 }}>
          <Grid container spacing={2}>
            <Grid item xs={12}><Typography variant="subtitle2">Description</Typography><Typography>{cr?.Description || '—'}</Typography></Grid>
            <Grid item xs={12}><Typography variant="subtitle2">Reason for Change</Typography><Typography>{cr?.Reason_For_Change || '—'}</Typography></Grid>
            <Grid item xs={6}><Typography variant="subtitle2">Created By</Typography><Typography>{cr?.Created_By_Name || '—'}</Typography></Grid>
            <Grid item xs={6}><Typography variant="subtitle2">Created At</Typography><Typography>{cr?.Created_At ? new Date(cr.Created_At).toLocaleString() : '—'}</Typography></Grid>
            <Grid item xs={6}><Typography variant="subtitle2">Closed At</Typography><Typography>{cr?.Updated_At && cr?.Status === 'CLOSED' ? new Date(cr.Updated_At).toLocaleString() : '—'}</Typography></Grid>
          </Grid>
        </Paper>
      )}

      {tab === 1 && (
        <Paper sx={{ p: 3 }}>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>Impact Assessment</Typography>
          <Typography sx={{ mb: 2 }}>{cr?.Impact_Assessment || '—'}</Typography>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>Risk Assessment</Typography>
          <Typography sx={{ mb: 1 }}>{cr?.Risk_Assessment || '—'}</Typography>
          {cr?.Risk_Level && <Chip label={`Risk Level: ${cr.Risk_Level}`} color={cr.Risk_Level === 'HIGH' || cr.Risk_Level === 'CRITICAL' ? 'error' : 'warning'} sx={{ mt: 1 }} />}
        </Paper>
      )}

      {tab === 2 && (
        <Paper sx={{ p: 3 }}>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>Implementation Plan</Typography><Typography sx={{ mb: 2 }}>{cr?.Implementation_Plan || '—'}</Typography>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>Rollback Plan</Typography><Typography sx={{ mb: 2 }}>{cr?.Rollback_Plan || '—'}</Typography>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>Verification Plan</Typography><Typography sx={{ mb: 2 }}>{cr?.Verification_Plan || '—'}</Typography>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>Effectiveness Check</Typography><Typography sx={{ mb: 2 }}>{cr?.Effectiveness_Check || '—'}</Typography>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>Closure Report</Typography><Typography>{cr?.Closure_Report || '—'}</Typography>
        </Paper>
      )}

      {tab === 3 && (
        <Paper sx={{ p: 3 }}>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Date</TableCell>
                  <TableCell>Action</TableCell>
                  <TableCell>From</TableCell>
                  <TableCell>To</TableCell>
                  <TableCell>Performed By</TableCell>
                  <TableCell>Reason</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(data.timeline || []).map((t) => (
                  <TableRow key={t.Timeline_ID}>
                    <TableCell>{t.Performed_At ? new Date(t.Performed_At).toLocaleString() : ''}</TableCell>
                    <TableCell>{t.Action}</TableCell>
                    <TableCell>{t.From_Status || '—'}</TableCell>
                    <TableCell>{t.To_Status}</TableCell>
                    <TableCell>{t.Performed_By_Name || ''}</TableCell>
                    <TableCell>{t.Reason_For_Change || '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      {tab === 4 && (
        <Paper sx={{ p: 3 }}>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Module</TableCell>
                  <TableCell>Entity ID</TableCell>
                  <TableCell>Relationship</TableCell>
                  <TableCell>Notes</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(data.relatedRecords || []).map((r) => (
                  <TableRow key={r.Related_Record_ID}>
                    <TableCell>{r.Related_Module_Type}</TableCell>
                    <TableCell>{r.Related_Entity_ID}</TableCell>
                    <TableCell>{r.Relationship_Type || '—'}</TableCell>
                    <TableCell>{r.Notes || '—'}</TableCell>
                  </TableRow>
                ))}
                {(!data.relatedRecords || data.relatedRecords.length === 0) && (
                  <TableRow><TableCell colSpan={4} align="center">No related records</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      <Dialog open={!!dialog} onClose={() => setDialog(null)} maxWidth="sm" fullWidth>
        <DialogTitle>
          {dialog === 'submit' && 'Submit Change Request'}
          {dialog === 'impact-assessment' && 'Perform Impact Assessment'}
          {dialog === 'risk-assessment' && 'Perform Risk Assessment'}
          {dialog === 'submit-for-approval' && 'Submit for Approval'}
          {dialog === 'start-implementation' && 'Start Implementation'}
          {dialog === 'complete-implementation' && 'Complete Implementation'}
          {dialog === 'complete-verification' && 'Complete Verification'}
          {dialog === 'effectiveness-review' && 'Complete Effectiveness Review'}
          {dialog === 'cancel' && 'Cancel Change Request'}
        </DialogTitle>
        <DialogContent>
          {['submit', 'submit-for-approval', 'start-implementation'].includes(dialog) && (
            <TextField fullWidth label="Electronic Signature Password" type="password" sx={{ mt: 2 }} value={dialogData.signaturePassword || ''} onChange={(e) => setDialogData((d) => ({ ...d, signaturePassword: e.target.value }))} />
          )}
          {dialog === 'impact-assessment' && (
            <TextField fullWidth label="Impact Assessment" multiline minRows={4} sx={{ mt: 2 }} value={dialogData.impactAssessment || ''} onChange={(e) => setDialogData((d) => ({ ...d, impactAssessment: e.target.value }))} />
          )}
          {dialog === 'risk-assessment' && (
            <>
              <TextField fullWidth label="Risk Assessment" multiline minRows={4} sx={{ mt: 2 }} value={dialogData.riskAssessment || ''} onChange={(e) => setDialogData((d) => ({ ...d, riskAssessment: e.target.value }))} />
              <TextField select label="Risk Level" fullWidth sx={{ mt: 2 }} value={dialogData.riskLevel || ''} onChange={(e) => setDialogData((d) => ({ ...d, riskLevel: e.target.value }))}>
                {['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((l) => <MenuItem key={l} value={l}>{l}</MenuItem>)}
              </TextField>
            </>
          )}
          {dialog === 'submit-for-approval' && (
            <>
              <TextField fullWidth label="Implementation Plan" multiline minRows={3} sx={{ mt: 2 }} value={dialogData.implementationPlan || ''} onChange={(e) => setDialogData((d) => ({ ...d, implementationPlan: e.target.value }))} />
              <TextField fullWidth label="Rollback Plan" multiline minRows={3} sx={{ mt: 2 }} value={dialogData.rollbackPlan || ''} onChange={(e) => setDialogData((d) => ({ ...d, rollbackPlan: e.target.value }))} />
            </>
          )}
          {dialog === 'start-implementation' && (
            <TextField fullWidth label="Verification Plan" multiline minRows={3} sx={{ mt: 2 }} value={dialogData.verificationPlan || ''} onChange={(e) => setDialogData((d) => ({ ...d, verificationPlan: e.target.value }))} />
          )}
          {dialog === 'effectiveness-review' && (
            <>
              <TextField fullWidth label="Effectiveness Check" multiline minRows={3} sx={{ mt: 2 }} value={dialogData.effectivenessCheck || ''} onChange={(e) => setDialogData((d) => ({ ...d, effectivenessCheck: e.target.value }))} />
              <TextField fullWidth label="Closure Report" multiline minRows={3} sx={{ mt: 2 }} value={dialogData.closureReport || ''} onChange={(e) => setDialogData((d) => ({ ...d, closureReport: e.target.value }))} />
            </>
          )}
          {dialog && !['submit', 'impact-assessment', 'risk-assessment', 'submit-for-approval', 'start-implementation', 'effectiveness-review'].includes(dialog) && (
            <TextField fullWidth label="Reason" multiline minRows={2} sx={{ mt: 2 }} value={dialogData.reasonForChange || ''} onChange={(e) => setDialogData((d) => ({ ...d, reasonForChange: e.target.value }))} />
          )}
          {['submit', 'impact-assessment', 'risk-assessment', 'submit-for-approval', 'start-implementation'].includes(dialog) && (
            <TextField fullWidth label="Reason for Change" multiline minRows={2} sx={{ mt: 2 }} value={dialogData.reasonForChange || ''} onChange={(e) => setDialogData((d) => ({ ...d, reasonForChange: e.target.value }))} />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(null)}>Cancel</Button>
          <Button variant="contained" onClick={() => handleLifecycleAction(dialog)}>Confirm</Button>
        </DialogActions>
      </Dialog>
      </Box>
  );
}
