import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Typography, Paper, Grid, TextField, Button, Alert, Chip, Table,
  TableBody, TableCell, TableContainer, TableHead, TableRow, Dialog,
  DialogTitle, DialogContent, DialogActions,
} from '@mui/material';
import PageHeader from '../../../components/common/PageHeader';
import useAuth from '../../../hooks/useAuth';
import capaService from '../../../services/capaService';

export default function CapaWorkspace() {
  const { user, logout } = useAuth();
  const { capaId } = useParams();
  const navigate = useNavigate();
  const [capa, setCapa] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [rcaForm, setRcaForm] = useState({ rootCauseSummary: '', reason: '' });
  const [actionForm, setActionForm] = useState({ correctiveActionPlan: '', preventiveActionPlan: '', reason: '' });
  const [taskDialog, setTaskDialog] = useState(false);
  const [taskForm, setTaskForm] = useState({ description: '', assignedTo: '', dueDate: '' });
  const [error, setError] = useState('');

  const fetchData = () => {
    capaService.getCapa(capaId).then((res) => {
      const d = res.data?.data;
      setCapa(d?.capa);
      setTasks(d?.tasks || []);
      setRcaForm((f) => ({ ...f, rootCauseSummary: d?.capa?.Root_Cause_Summary || '' }));
      setActionForm((f) => ({ ...f, correctiveActionPlan: d?.capa?.Corrective_Action_Plan || '', preventiveActionPlan: d?.capa?.Preventive_Action_Plan || '' }));
    }).catch(() => navigate('/admin/capa/list'));
  };

  useEffect(() => { fetchData(); }, [capaId]);

  const handleRcaSubmit = async () => {
    try {
      await capaService.confirmRootCause(capaId, rcaForm);
      fetchData();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to save root cause');
    }
  };

  const handleActionPlanSubmit = async () => {
    try {
      await capaService.defineActionPlan(capaId, actionForm);
      fetchData();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to save action plan');
    }
  };

  const handleTaskSubmit = async () => {
    if (!taskForm.description.trim()) return;
    try {
      await capaService.createTask(capaId, { ...taskForm, assignedTo: taskForm.assignedTo ? parseInt(taskForm.assignedTo) : null });
      setTaskDialog(false);
      setTaskForm({ description: '', assignedTo: '', dueDate: '' });
      fetchData();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to create task');
    }
  };

  if (!capa) return null;

  return (
      <Box>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <PageHeader title={'CAPA Workspace — ' + capa.Capa_Number} />

      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" sx={{ mb: 2 }}>Root Cause Analysis</Typography>
            <TextField label="Root Cause Summary" fullWidth multiline minRows={4} sx={{ mb: 2 }}
              value={rcaForm.rootCauseSummary} onChange={(e) => setRcaForm((f) => ({ ...f, rootCauseSummary: e.target.value }))} />
            <TextField label="Reason" fullWidth sx={{ mb: 2 }}
              value={rcaForm.reason} onChange={(e) => setRcaForm((f) => ({ ...f, reason: e.target.value }))} />
            <Button variant="contained" onClick={handleRcaSubmit}>Save RCA</Button>
          </Paper>
        </Grid>

        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" sx={{ mb: 2 }}>Action Plan</Typography>
            <TextField label="Corrective Action Plan" fullWidth multiline minRows={3} sx={{ mb: 2 }}
              value={actionForm.correctiveActionPlan} onChange={(e) => setActionForm((f) => ({ ...f, correctiveActionPlan: e.target.value }))} />
            <TextField label="Preventive Action Plan" fullWidth multiline minRows={3} sx={{ mb: 2 }}
              value={actionForm.preventiveActionPlan} onChange={(e) => setActionForm((f) => ({ ...f, preventiveActionPlan: e.target.value }))} />
            <TextField label="Reason" fullWidth sx={{ mb: 2 }}
              value={actionForm.reason} onChange={(e) => setActionForm((f) => ({ ...f, reason: e.target.value }))} />
            <Button variant="contained" onClick={handleActionPlanSubmit}>Save Action Plan</Button>
          </Paper>
        </Grid>

        <Grid item xs={12}>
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
                      <TableCell><Chip label={t.Status} size="small" variant="outlined" /></TableCell>
                    </TableRow>
                  ))}
                  {tasks.length === 0 && (
                    <TableRow><TableCell colSpan={5} align="center">No tasks created yet</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </Grid>
      </Grid>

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
