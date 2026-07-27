import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Typography, Paper, Tabs, Tab, Chip, Button, Dialog, DialogTitle,
  DialogContent, DialogActions, TextField, MenuItem, Alert, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, Grid,
} from '@mui/material';
import PageHeader from '../../../components/common/PageHeader';
import useAuth from '../../../hooks/useAuth';
import capaService from '../../../services/capaService';

const STATUSES = ['DRAFT', 'ASSIGNED', 'ROOT_CAUSE_CONFIRMED', 'ACTION_PLAN', 'PENDING_APPROVAL', 'APPROVED', 'IMPLEMENTATION', 'VERIFICATION', 'EFFECTIVENESS_REVIEW', 'CLOSED', 'CANCELLED'];
const EFFECTIVENESS_OUTCOMES = ['EFFECTIVE', 'PARTIALLY_EFFECTIVE', 'NOT_EFFECTIVE', 'REOPEN'];
const TASK_STATUSES = ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'SKIPPED'];

const VALID_TRANSITIONS = {
  DRAFT: ['ASSIGNED'],
  ASSIGNED: ['ROOT_CAUSE_CONFIRMED'],
  ROOT_CAUSE_CONFIRMED: ['ACTION_PLAN'],
  ACTION_PLAN: ['PENDING_APPROVAL'],
  PENDING_APPROVAL: ['APPROVED'],
  APPROVED: ['IMPLEMENTATION'],
  IMPLEMENTATION: ['VERIFICATION'],
  VERIFICATION: ['EFFECTIVENESS_REVIEW'],
  EFFECTIVENESS_REVIEW: ['CLOSED'],
};

export default function CapaDetail() {
  const { user, logout } = useAuth();
  const { capaId } = useParams();
  const navigate = useNavigate();
  const [capa, setCapa] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [timeline, setTimeline] = useState([]);
  const [tab, setTab] = useState(0);
  const [actionDialog, setActionDialog] = useState(null);
  const [actionData, setActionData] = useState({});
  const [taskDialog, setTaskDialog] = useState(false);
  const [taskForm, setTaskForm] = useState({ description: '', assignedTo: '', dueDate: '' });
  const [error, setError] = useState('');

  const fetchCapa = () => {
    capaService.getCapa(capaId).then((res) => {
      const d = res.data?.data;
      setCapa(d?.capa);
      setTasks(d?.tasks || []);
      setTimeline(d?.timeline || []);
    }).catch(() => navigate('/admin/capa/list'));
  };

  useEffect(() => { fetchCapa(); }, [capaId]);

  const handleAction = async () => {
    setError('');
    try {
      if (actionDialog === 'submitForApproval' || actionDialog === 'close') {
        if (!actionData.signaturePassword) { setError('Signature password is required'); return; }
        await capaService[actionDialog](capaId, actionData);
      } else if (actionDialog === 'assign') {
        if (!actionData.owner) { setError('Owner is required'); return; }
        await capaService.assign(capaId, actionData);
      } else if (actionDialog === 'effectivenessReview') {
        if (!actionData.effectivenessOutcome) { setError('Effectiveness outcome is required'); return; }
        if (actionData.effectivenessOutcome === 'REOPEN' && !actionData.newCapaId) { setError('New CAPA ID is required for reopen'); return; }
        await capaService.effectivenessReview(capaId, actionData);
      } else {
        await capaService[actionDialog](capaId, actionData);
      }
      setActionDialog(null);
      setActionData({});
      fetchCapa();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Action failed');
    }
  };

  const handleTaskSubmit = async () => {
    if (!taskForm.description.trim()) return;
    try {
      await capaService.createTask(capaId, { ...taskForm, assignedTo: taskForm.assignedTo ? parseInt(taskForm.assignedTo) : null });
      setTaskDialog(false);
      setTaskForm({ description: '', assignedTo: '', dueDate: '' });
      fetchCapa();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to create task');
    }
  };

  const getAvailableActions = (status) => {
    const actions = [];
    const transition = VALID_TRANSITIONS[status] || [];
    const actionMap = {
      ASSIGNED: 'assign',
      ROOT_CAUSE_CONFIRMED: 'confirmRootCause',
      ACTION_PLAN: 'defineActionPlan',
      PENDING_APPROVAL: 'submitForApproval',
      APPROVED: 'startImplementation',
      IMPLEMENTATION: 'completeImplementation',
      VERIFICATION: 'completeVerification',
      EFFECTIVENESS_REVIEW: 'effectivenessReview',
    };
    if (status === 'EFFECTIVENESS_REVIEW') actions.push({ key: 'close', label: 'Close' });
    transition.forEach((next) => {
      if (actionMap[next]) actions.push({ key: actionMap[next], label: next.replace(/_/g, ' ') });
    });
    if (!['CLOSED', 'CANCELLED'].includes(status)) actions.push({ key: 'cancel', label: 'Cancel' });
    return actions;
  };

  if (!capa) return null;

  return (
      <Box>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <PageHeader title={capa.Capa_Number} subtitle={capa.Title}>
          <Chip label={capa.Status} color={capa.Status === 'CLOSED' ? 'success' : capa.Status === 'CANCELLED' ? 'error' : 'primary'} />
          {getAvailableActions(capa.Status).map((a) => (
            <Button key={a.key} variant="outlined" size="small" onClick={() => { setActionData({}); setActionDialog(a.key); }}>{a.label}</Button>
          ))}
        </PageHeader>

      <Paper sx={{ mb: 2 }}>
        <Tabs value={tab} onChange={(e, v) => setTab(v)}>
          <Tab label="Details" />
          <Tab label={`Tasks (${tasks.length})`} />
          <Tab label="Timeline" />
          <Tab label="Related Records" />
        </Tabs>
      </Paper>

      {tab === 0 && (
        <Grid container spacing={2}>
          <Grid item xs={12} md={6}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="subtitle2" color="text.secondary">Description</Typography>
              <Typography>{capa.Description || '—'}</Typography>
            </Paper>
          </Grid>
          <Grid item xs={12} md={6}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="subtitle2" color="text.secondary">Details</Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1, mt: 1 }}>
                <Typography variant="body2">Type: <strong>{capa.Capa_Type}</strong></Typography>
                <Typography variant="body2">Source: <strong>{capa.Source_Module}</strong></Typography>
                <Typography variant="body2">Severity: <strong>{capa.Severity}</strong></Typography>
                <Typography variant="body2">Priority: <strong>{capa.Priority}</strong></Typography>
                <Typography variant="body2">Risk Level: <strong>{capa.Risk_Level || '—'}</strong></Typography>
                <Typography variant="body2">Department: <strong>{capa.Department || '—'}</strong></Typography>
                <Typography variant="body2">Owner: <strong>{capa.Owner_Name || '—'}</strong></Typography>
                <Typography variant="body2">Target Date: <strong>{capa.Target_Completion_Date || '—'}</strong></Typography>
              </Box>
            </Paper>
          </Grid>
          {capa.Root_Cause_Summary && (
            <Grid item xs={12}>
              <Paper sx={{ p: 2 }}>
                <Typography variant="subtitle2" color="text.secondary">Root Cause Summary</Typography>
                <Typography>{capa.Root_Cause_Summary}</Typography>
              </Paper>
            </Grid>
          )}
          {capa.Corrective_Action_Plan && (
            <Grid item xs={12} md={6}>
              <Paper sx={{ p: 2 }}>
                <Typography variant="subtitle2" color="text.secondary">Corrective Action Plan</Typography>
                <Typography>{capa.Corrective_Action_Plan}</Typography>
              </Paper>
            </Grid>
          )}
          {capa.Preventive_Action_Plan && (
            <Grid item xs={12} md={6}>
              <Paper sx={{ p: 2 }}>
                <Typography variant="subtitle2" color="text.secondary">Preventive Action Plan</Typography>
                <Typography>{capa.Preventive_Action_Plan}</Typography>
              </Paper>
            </Grid>
          )}
          {capa.Effectiveness_Outcome && (
            <Grid item xs={12}>
              <Paper sx={{ p: 2 }}>
                <Typography variant="subtitle2" color="text.secondary">Effectiveness</Typography>
                <Chip label={capa.Effectiveness_Outcome} color={capa.Effectiveness_Outcome === 'EFFECTIVE' ? 'success' : 'warning'} />
                {capa.Effectiveness_Check && <Typography sx={{ mt: 1 }}>{capa.Effectiveness_Check}</Typography>}
              </Paper>
            </Grid>
          )}
        </Grid>
      )}

      {tab === 1 && (
        <Paper sx={{ p: 2 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
            <Typography variant="h6">Tasks</Typography>
            <Button variant="contained" size="small" onClick={() => setTaskDialog(true)}>Add Task</Button>
          </Box>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>#</TableCell>
                  <TableCell>Description</TableCell>
                  <TableCell>Assigned To</TableCell>
                  <TableCell>Due Date</TableCell>
                  <TableCell>Status</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {tasks.map((t) => (
                  <TableRow key={t.Task_ID}>
                    <TableCell>{t.Task_Number}</TableCell>
                    <TableCell>{t.Description}</TableCell>
                    <TableCell>{t.Assigned_To_Name || '—'}</TableCell>
                    <TableCell>{t.Due_Date || '—'}</TableCell>
                    <TableCell><Chip label={t.Status} size="small" /></TableCell>
                  </TableRow>
                ))}
                {tasks.length === 0 && (
                  <TableRow><TableCell colSpan={5} align="center">No tasks</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      {tab === 2 && (
        <Paper sx={{ p: 2 }}>
          <Typography variant="h6" sx={{ mb: 2 }}>Timeline</Typography>
          {timeline.map((t) => (
            <Box key={t.Timeline_ID} sx={{ display: 'flex', gap: 2, mb: 1, alignItems: 'center' }}>
              <Chip label={t.Action} size="small" variant="outlined" />
              <Typography variant="body2">{t.From_Status || '—'} → {t.To_Status}</Typography>
              <Typography variant="caption" color="text.secondary">{t.Performed_By_Name} — {new Date(t.Performed_At).toLocaleString()}</Typography>
            </Box>
          ))}
          {timeline.length === 0 && <Typography color="text.secondary">No timeline entries</Typography>}
        </Paper>
      )}

      {tab === 3 && (
        <Paper sx={{ p: 2 }}>
          <Typography variant="h6" sx={{ mb: 2 }}>Related Records</Typography>
          <Typography color="text.secondary">Related records management coming soon.</Typography>
        </Paper>
      )}

      <Dialog open={!!actionDialog} onClose={() => setActionDialog(null)} maxWidth="sm" fullWidth>
        <DialogTitle>{actionDialog?.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase())}</DialogTitle>
        <DialogContent>
          {actionDialog === 'assign' && (
            <TextField label="Owner (User ID)" type="number" fullWidth sx={{ mt: 2 }} value={actionData.owner || ''}
              onChange={(e) => setActionData((f) => ({ ...f, owner: e.target.value }))} required />
          )}
          {actionDialog === 'confirmRootCause' && (
            <TextField label="Root Cause Summary" fullWidth multiline minRows={3} sx={{ mt: 2 }} value={actionData.rootCauseSummary || ''}
              onChange={(e) => setActionData((f) => ({ ...f, rootCauseSummary: e.target.value }))} />
          )}
          {actionDialog === 'defineActionPlan' && (
            <>
              <TextField label="Corrective Action Plan" fullWidth multiline minRows={3} sx={{ mt: 2 }} value={actionData.correctiveActionPlan || ''}
                onChange={(e) => setActionData((f) => ({ ...f, correctiveActionPlan: e.target.value }))} />
              <TextField label="Preventive Action Plan" fullWidth multiline minRows={3} sx={{ mt: 2 }} value={actionData.preventiveActionPlan || ''}
                onChange={(e) => setActionData((f) => ({ ...f, preventiveActionPlan: e.target.value }))} />
            </>
          )}
          {(actionDialog === 'submitForApproval' || actionDialog === 'close') && (
            <TextField label="Electronic Signature Password" type="password" fullWidth sx={{ mt: 2 }} value={actionData.signaturePassword || ''}
              onChange={(e) => setActionData((f) => ({ ...f, signaturePassword: e.target.value }))} required />
          )}
          {actionDialog === 'completeImplementation' && (
            <TextField label="Actual Completion Date" type="date" fullWidth sx={{ mt: 2 }} value={actionData.actualCompletionDate || ''}
              onChange={(e) => setActionData((f) => ({ ...f, actualCompletionDate: e.target.value }))} InputLabelProps={{ shrink: true }} />
          )}
          {actionDialog === 'effectivenessReview' && (
            <>
              <TextField label="Effectiveness Check" fullWidth multiline minRows={3} sx={{ mt: 2 }} value={actionData.effectivenessCheck || ''}
                onChange={(e) => setActionData((f) => ({ ...f, effectivenessCheck: e.target.value }))} />
              <TextField select label="Outcome" fullWidth sx={{ mt: 2 }} value={actionData.effectivenessOutcome || ''}
                onChange={(e) => setActionData((f) => ({ ...f, effectivenessOutcome: e.target.value }))}>
                {EFFECTIVENESS_OUTCOMES.map((o) => <MenuItem key={o} value={o}>{o}</MenuItem>)}
              </TextField>
              {actionData.effectivenessOutcome === 'REOPEN' && (
                <TextField label="New CAPA ID" type="number" fullWidth sx={{ mt: 2 }} value={actionData.newCapaId || ''}
                  onChange={(e) => setActionData((f) => ({ ...f, newCapaId: e.target.value }))} required />
              )}
            </>
          )}
          {actionDialog === 'close' && (
            <TextField label="Closure Report" fullWidth multiline minRows={3} sx={{ mt: 2 }} value={actionData.closureReport || ''}
              onChange={(e) => setActionData((f) => ({ ...f, closureReport: e.target.value }))} />
          )}
          {actionDialog && !['assign', 'confirmRootCause', 'defineActionPlan', 'submitForApproval', 'close', 'completeImplementation', 'effectivenessReview'].includes(actionDialog) && (
            <TextField label="Reason" fullWidth sx={{ mt: 2 }} value={actionData.reason || ''}
              onChange={(e) => setActionData((f) => ({ ...f, reason: e.target.value }))} />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setActionDialog(null)}>Cancel</Button>
          <Button variant="contained" onClick={handleAction}>Confirm</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={taskDialog} onClose={() => setTaskDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>New Task</DialogTitle>
        <DialogContent>
          <TextField label="Description" fullWidth multiline minRows={2} sx={{ mt: 2 }} value={taskForm.description}
            onChange={(e) => setTaskForm((f) => ({ ...f, description: e.target.value }))} required />
          <TextField label="Assigned To (User ID)" type="number" fullWidth sx={{ mt: 2 }} value={taskForm.assignedTo}
            onChange={(e) => setTaskForm((f) => ({ ...f, assignedTo: e.target.value }))} />
          <TextField label="Due Date" type="date" fullWidth sx={{ mt: 2 }} value={taskForm.dueDate}
            onChange={(e) => setTaskForm((f) => ({ ...f, dueDate: e.target.value }))} InputLabelProps={{ shrink: true }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTaskDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleTaskSubmit}>Create</Button>
        </DialogActions>
      </Dialog>
      </Box>
  );
}
