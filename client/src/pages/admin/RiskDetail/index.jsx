import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Typography, Paper, Tabs, Tab, Chip, Button, Dialog, DialogTitle,
  DialogContent, DialogActions, TextField, MenuItem, Alert, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, Grid,
} from '@mui/material';

import PageHeader from '../../../components/common/PageHeader';
import useAuth from '../../../hooks/useAuth';
import riskService from '../../../services/riskService';

const STATUSES = ['DRAFT', 'ASSESSMENT', 'MITIGATION_PLANNED', 'MITIGATION_IMPLEMENTED', 'RESIDUAL_RISK_REVIEW', 'APPROVED', 'MONITORING', 'CLOSED', 'CANCELLED'];
const TASK_STATUSES = ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'SKIPPED'];

const VALID_TRANSITIONS = {
  DRAFT: ['ASSESSMENT'],
  ASSESSMENT: ['MITIGATION_PLANNED'],
  MITIGATION_PLANNED: ['MITIGATION_IMPLEMENTED'],
  MITIGATION_IMPLEMENTED: ['RESIDUAL_RISK_REVIEW'],
  RESIDUAL_RISK_REVIEW: ['APPROVED'],
  APPROVED: ['MONITORING'],
  MONITORING: ['MONITORING'],
};

function RpnBadge({ rpn, level }) {
  if (!rpn) return <Chip label="—" size="small" variant="outlined" />;
  const color = level === 'HIGH' ? 'error' : level === 'MEDIUM' ? 'warning' : 'success';
  return <Chip label={`${rpn} (${level || 'N/A'})`} color={color} size="small" />;
}

export default function RiskDetail() {
  const { user, logout } = useAuth();
  const { riskId } = useParams();
  const navigate = useNavigate();
  const [risk, setRisk] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [timeline, setTimeline] = useState([]);
  const [reviewHistory, setReviewHistory] = useState([]);
  const [tab, setTab] = useState(0);
  const [actionDialog, setActionDialog] = useState(null);
  const [actionData, setActionData] = useState({});
  const [taskDialog, setTaskDialog] = useState(false);
  const [taskForm, setTaskForm] = useState({ taskTitle: '', description: '', assignedTo: '', dueDate: '' });
  const [reviewHistoryDialog, setReviewHistoryDialog] = useState(false);
  const [selectedReview, setSelectedReview] = useState(null);
  const [error, setError] = useState('');

  const fetchRisk = () => {
    riskService.getRisk(riskId).then((res) => {
      const d = res.data?.data;
      setRisk(d?.risk);
      setTasks(d?.tasks || []);
      setTimeline(d?.timeline || []);
      setReviewHistory(d?.reviewHistory || []);
    }).catch(() => navigate('/admin/risk/list'));
  };

  useEffect(() => { fetchRisk(); }, [riskId]);

  const handleAction = async () => {
    setError('');
    try {
      if (actionDialog === 'submitAssessment') {
        await riskService.submitAssessment(riskId, actionData);
      } else if (actionDialog === 'planMitigation') {
        if (!actionData.mitigationStrategy) { setError('Mitigation strategy is required'); return; }
        await riskService.planMitigation(riskId, actionData);
      } else if (actionDialog === 'implementMitigation') {
        await riskService.implementMitigation(riskId, actionData);
      } else if (actionDialog === 'reviewResidualRisk') {
        if (!actionData.residualSeverity || !actionData.residualOccurrence || !actionData.residualDetectability) { setError('All residual scores are required'); return; }
        await riskService.reviewResidualRisk(riskId, actionData);
      } else if (actionDialog === 'acceptRisk') {
        if (!actionData.signaturePassword) { setError('Signature password is required'); return; }
        await riskService.acceptRisk(riskId, actionData);
      } else if (actionDialog === 'rejectRisk') {
        await riskService.rejectRisk(riskId, actionData);
      } else if (actionDialog === 'startMonitoring') {
        await riskService.startMonitoring(riskId, actionData);
      } else if (actionDialog === 'performReview') {
        await riskService.performReview(riskId, actionData);
      } else if (actionDialog === 'closeRisk') {
        if (!actionData.signaturePassword) { setError('Signature password is required'); return; }
        await riskService.closeRisk(riskId, actionData);
      } else if (actionDialog === 'cancelRisk') {
        if (!actionData.reason) { setError('Reason is required'); return; }
        await riskService.cancelRisk(riskId, actionData);
      }
      setActionDialog(null);
      setActionData({});
      fetchRisk();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Action failed');
    }
  };

  const handleTaskSubmit = async () => {
    if (!taskForm.taskTitle.trim()) return;
    try {
      await riskService.createTask(riskId, { ...taskForm, assignedTo: taskForm.assignedTo ? parseInt(taskForm.assignedTo) : null });
      setTaskDialog(false);
      setTaskForm({ taskTitle: '', description: '', assignedTo: '', dueDate: '' });
      fetchRisk();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to create task');
    }
  };

  const handleTaskComplete = async (taskId) => {
    try {
      await riskService.completeTask(taskId, { completionNotes: 'Completed' });
      fetchRisk();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to complete task');
    }
  };

  const handleTaskSkip = async (taskId) => {
    try {
      await riskService.skipTask(taskId, { reason: 'Skipped' });
      fetchRisk();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to skip task');
    }
  };

  const getAvailableActions = (status) => {
    const transition = VALID_TRANSITIONS[status] || [];
    const actionMap = {
      ASSESSMENT: 'submitAssessment',
      MITIGATION_PLANNED: 'planMitigation',
      MITIGATION_IMPLEMENTED: 'implementMitigation',
      RESIDUAL_RISK_REVIEW: 'acceptRisk',
    };
    const actions = [];
    if (status === 'RESIDUAL_RISK_REVIEW') {
      actions.push({ key: 'rejectRisk', label: 'Reject (Back to Plan)' });
    }
    if (status === 'MONITORING') {
      actions.push({ key: 'performReview', label: 'Perform Review' });
      actions.push({ key: 'closeRisk', label: 'Close' });
    }
    transition.forEach((next) => {
      const actionKey = actionMap[next];
      if (actionKey && actionKey !== 'acceptRisk') {
        actions.push({ key: actionKey, label: `Proceed to ${next.replace('_', ' ')}` });
      }
    });
    if (status === 'RESIDUAL_RISK_REVIEW') {
      actions.push({ key: 'acceptRisk', label: 'Accept & Approve' });
    }
    if (!['CLOSED', 'CANCELLED'].includes(status)) {
      actions.push({ key: 'cancelRisk', label: 'Cancel' });
    }
    return actions;
  };

  if (!risk) {
    return (
        <Box sx={{ p: 3 }}><Typography>Loading...</Typography></Box>
    );
  }

  const actions = getAvailableActions(risk.Status);

  return (
      <Box>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <PageHeader title={risk.Risk_Number} subtitle={risk.Title}>
          <Chip label={risk.Status?.replace('_', ' ')} color={risk.Status === 'CLOSED' ? 'success' : risk.Status === 'CANCELLED' ? 'error' : 'primary'} />
          <RpnBadge rpn={risk.Residual_RPN || risk.Initial_RPN} level={risk.Residual_Risk_Level} />
          {risk.Business_Process && <Chip label={risk.Business_Process} variant="outlined" size="small" />}
        </PageHeader>

      <Box sx={{ display: 'flex', gap: 1, mb: 3, flexWrap: 'wrap' }}>
        {actions.map((a) => (
          <Button key={a.key} variant="contained" size="small" onClick={() => setActionDialog(a.key)}>
            {a.label}
          </Button>
        ))}
      </Box>

      <Paper sx={{ mb: 3 }}>
        <Tabs value={tab} onChange={(e, v) => setTab(v)}>
          <Tab label="Assessment" />
          <Tab label="Mitigation & Tasks" />
          <Tab label="Timeline" />
          <Tab label={`Review History (${reviewHistory.length})`} />
        </Tabs>
      </Paper>

      {tab === 0 && (
        <Grid container spacing={3}>
          <Grid item xs={12} md={6}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="subtitle2" color="text.secondary">Hazard Description</Typography>
              <Typography variant="body1" sx={{ mt: 1 }}>{risk.Hazard_Description || '—'}</Typography>
            </Paper>
          </Grid>
          <Grid item xs={12} md={6}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="subtitle2" color="text.secondary">Hazard Location</Typography>
              <Typography variant="body1" sx={{ mt: 1 }}>{risk.Hazard_Location || '—'}</Typography>
            </Paper>
          </Grid>
          <Grid item xs={12}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="subtitle2" color="text.secondary">Potential Consequence</Typography>
              <Typography variant="body1" sx={{ mt: 1 }}>{risk.Potential_Consequence || '—'}</Typography>
            </Paper>
          </Grid>
          <Grid item xs={12} sm={4}>
            <Paper sx={{ p: 2, textAlign: 'center', bgcolor: risk.Initial_Severity >= 4 ? '#ffebee' : risk.Initial_Severity >= 3 ? '#fff8e1' : '#e8f5e9' }}>
              <Typography variant="h4">{risk.Initial_Severity}</Typography>
              <Typography variant="body2" color="text.secondary">Severity (1-5)</Typography>
            </Paper>
          </Grid>
          <Grid item xs={12} sm={4}>
            <Paper sx={{ p: 2, textAlign: 'center', bgcolor: risk.Initial_Occurrence >= 4 ? '#ffebee' : risk.Initial_Occurrence >= 3 ? '#fff8e1' : '#e8f5e9' }}>
              <Typography variant="h4">{risk.Initial_Occurrence}</Typography>
              <Typography variant="body2" color="text.secondary">Occurrence (1-5)</Typography>
            </Paper>
          </Grid>
          <Grid item xs={12} sm={4}>
            <Paper sx={{ p: 2, textAlign: 'center', bgcolor: risk.Initial_Detectability >= 4 ? '#ffebee' : risk.Initial_Detectability >= 3 ? '#fff8e1' : '#e8f5e9' }}>
              <Typography variant="h4">{risk.Initial_Detectability}</Typography>
              <Typography variant="body2" color="text.secondary">Detectability (1-5)</Typography>
            </Paper>
          </Grid>
          <Grid item xs={12}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="subtitle2" color="text.secondary">Initial RPN</Typography>
              <Typography variant="h5" sx={{ fontWeight: 600 }}>{risk.Initial_RPN}</Typography>
            </Paper>
          </Grid>
          <Grid item xs={12}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="subtitle2" color="text.secondary">Current Controls</Typography>
              <Typography variant="body1" sx={{ mt: 1 }}>{risk.Current_Controls || '—'}</Typography>
            </Paper>
          </Grid>
        </Grid>
      )}

      {tab === 1 && (
        <Grid container spacing={3}>
          <Grid item xs={12}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="subtitle2" color="text.secondary">Mitigation Strategy</Typography>
              <Typography variant="body1" sx={{ mt: 1 }}>{risk.Mitigation_Strategy || '—'}</Typography>
            </Paper>
          </Grid>
          <Grid item xs={12}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="subtitle2" color="text.secondary">Mitigation Plan</Typography>
              <Typography variant="body1" sx={{ mt: 1 }}>{risk.Mitigation_Plan || '—'}</Typography>
            </Paper>
          </Grid>
          <Grid item xs={12}>
            <Paper sx={{ p: 2 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>Mitigation Tasks</Typography>
                <Button size="small" variant="outlined" onClick={() => setTaskDialog(true)}>Add Task</Button>
              </Box>
              {tasks.length === 0 ? (
                <Typography color="text.secondary">No tasks defined</Typography>
              ) : (
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Title</TableCell>
                        <TableCell>Assigned To</TableCell>
                        <TableCell>Due Date</TableCell>
                        <TableCell>Status</TableCell>
                        <TableCell>Actions</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {tasks.map((t) => (
                        <TableRow key={t.Mitigation_Task_ID}>
                          <TableCell>{t.Task_Title}</TableCell>
                          <TableCell>{t.Assigned_To_Name || t.Assigned_To}</TableCell>
                          <TableCell>{t.Due_Date ? new Date(t.Due_Date).toLocaleDateString() : '—'}</TableCell>
                          <TableCell><Chip label={t.Status} size="small" color={t.Status === 'COMPLETED' ? 'success' : t.Status === 'SKIPPED' ? 'default' : 'warning'} /></TableCell>
                          <TableCell>
                            {t.Status === 'PENDING' || t.Status === 'IN_PROGRESS' ? (
                              <>
                                <Button size="small" onClick={() => handleTaskComplete(t.Mitigation_Task_ID)}>Complete</Button>
                                <Button size="small" onClick={() => handleTaskSkip(t.Mitigation_Task_ID)}>Skip</Button>
                              </>
                            ) : '—'}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </Paper>
          </Grid>
        </Grid>
      )}

      {tab === 2 && (
        <Paper sx={{ p: 2 }}>
          {timeline.length === 0 ? (
            <Typography color="text.secondary">No timeline entries</Typography>
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Date</TableCell>
                    <TableCell>Action</TableCell>
                    <TableCell>From</TableCell>
                    <TableCell>To</TableCell>
                    <TableCell>Reason</TableCell>
                    <TableCell>Performed By</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {timeline.map((t) => (
                    <TableRow key={t.Timeline_ID}>
                      <TableCell>{t.Performed_At ? new Date(t.Performed_At).toLocaleString() : ''}</TableCell>
                      <TableCell><Chip label={t.Action} size="small" /></TableCell>
                      <TableCell>{t.From_Status || '—'}</TableCell>
                      <TableCell>{t.To_Status}</TableCell>
                      <TableCell>{t.Reason || '—'}</TableCell>
                      <TableCell>{t.Performed_By_Name || t.Performed_By}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Paper>
      )}

      {tab === 3 && (
        <Paper sx={{ p: 2 }}>
          {reviewHistory.length === 0 ? (
            <Typography color="text.secondary">No reviews performed yet</Typography>
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Review Date</TableCell>
                    <TableCell>Reviewed By</TableCell>
                    <TableCell>S/O/D</TableCell>
                    <TableCell>Residual RPN</TableCell>
                    <TableCell>Risk Level</TableCell>
                    <TableCell>Accepted</TableCell>
                    <TableCell>Notes</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {reviewHistory.map((rh) => (
                    <TableRow key={rh.Review_ID} hover sx={{ cursor: 'pointer' }} onClick={() => { setSelectedReview(rh); setReviewHistoryDialog(true); }}>
                      <TableCell>{rh.Review_Date ? new Date(rh.Review_Date).toLocaleDateString() : ''}</TableCell>
                      <TableCell>{rh.Reviewed_By_Name || rh.Reviewed_By}</TableCell>
                      <TableCell>{rh.Residual_Severity}/{rh.Residual_Occurrence}/{rh.Residual_Detectability}</TableCell>
                      <TableCell><RpnBadge rpn={rh.Residual_RPN} level={rh.Risk_Level} /></TableCell>
                      <TableCell><Chip label={rh.Risk_Level} size="small" color={rh.Risk_Level === 'HIGH' ? 'error' : rh.Risk_Level === 'MEDIUM' ? 'warning' : 'success'} /></TableCell>
                      <TableCell>{rh.Is_Risk_Accepted ? 'Yes' : 'No'}</TableCell>
                      <TableCell style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis' }}>{rh.Review_Notes || '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Paper>
      )}

      <Dialog open={!!actionDialog} onClose={() => setActionDialog(null)} maxWidth="sm" fullWidth>
        <DialogTitle>{
          actionDialog === 'submitAssessment' ? 'Submit Assessment' :
          actionDialog === 'planMitigation' ? 'Plan Mitigation' :
          actionDialog === 'implementMitigation' ? 'Implement Mitigation' :
          actionDialog === 'reviewResidualRisk' ? 'Review Residual Risk' :
          actionDialog === 'acceptRisk' ? 'Accept & Approve Risk' :
          actionDialog === 'rejectRisk' ? 'Reject Risk' : 
          actionDialog === 'startMonitoring' ? 'Start Monitoring' :
          actionDialog === 'performReview' ? 'Perform Periodic Review' :
          actionDialog === 'closeRisk' ? 'Close Risk' :
          actionDialog === 'cancelRisk' ? 'Cancel Risk' : 'Action'
        }</DialogTitle>
        <DialogContent>
          {(actionDialog === 'submitAssessment' || actionDialog === 'implementMitigation') && (
            <TextField label="Notes" fullWidth multiline minRows={2} sx={{ mt: 1 }} value={actionData.reason || ''} onChange={(e) => setActionData((d) => ({ ...d, reason: e.target.value }))} />
          )}
          {actionDialog === 'planMitigation' && (
            <>
              <TextField label="Mitigation Strategy" required fullWidth multiline minRows={2} sx={{ mt: 1, mb: 2 }} value={actionData.mitigationStrategy || ''} onChange={(e) => setActionData((d) => ({ ...d, mitigationStrategy: e.target.value }))} />
              <TextField label="Mitigation Plan" fullWidth multiline minRows={2} sx={{ mb: 2 }} value={actionData.mitigationPlan || ''} onChange={(e) => setActionData((d) => ({ ...d, mitigationPlan: e.target.value }))} />
              <TextField label="Notes" fullWidth multiline minRows={1} value={actionData.reason || ''} onChange={(e) => setActionData((d) => ({ ...d, reason: e.target.value }))} />
            </>
          )}
          {actionDialog === 'reviewResidualRisk' && (
            <>
              <Box sx={{ display: 'flex', gap: 2, mt: 2, mb: 2 }}>
                <TextField select label="Residual Severity" required sx={{ minWidth: 150 }} value={actionData.residualSeverity || ''} onChange={(e) => setActionData((d) => ({ ...d, residualSeverity: parseInt(e.target.value) }))}>
                  {[1,2,3,4,5].map((v) => <MenuItem key={v} value={v}>{v}</MenuItem>)}
                </TextField>
                <TextField select label="Residual Occurrence" required sx={{ minWidth: 150 }} value={actionData.residualOccurrence || ''} onChange={(e) => setActionData((d) => ({ ...d, residualOccurrence: parseInt(e.target.value) }))}>
                  {[1,2,3,4,5].map((v) => <MenuItem key={v} value={v}>{v}</MenuItem>)}
                </TextField>
                <TextField select label="Residual Detectability" required sx={{ minWidth: 150 }} value={actionData.residualDetectability || ''} onChange={(e) => setActionData((d) => ({ ...d, residualDetectability: parseInt(e.target.value) }))}>
                  {[1,2,3,4,5].map((v) => <MenuItem key={v} value={v}>{v}</MenuItem>)}
                </TextField>
              </Box>
              {actionData.residualSeverity && actionData.residualOccurrence && actionData.residualDetectability && (
                <Paper sx={{ p: 1, mb: 2, textAlign: 'center', bgcolor: '#f5f5f5' }}>
                  <Typography>Residual RPN: <strong>{actionData.residualSeverity * actionData.residualOccurrence * actionData.residualDetectability}</strong></Typography>
                </Paper>
              )}
              <TextField label="Acceptance Justification" fullWidth multiline minRows={2} sx={{ mb: 2 }} value={actionData.acceptanceJustification || ''} onChange={(e) => setActionData((d) => ({ ...d, acceptanceJustification: e.target.value }))} />
              <TextField label="Notes" fullWidth multiline minRows={1} value={actionData.reason || ''} onChange={(e) => setActionData((d) => ({ ...d, reason: e.target.value }))} />
            </>
          )}
          {actionDialog === 'acceptRisk' && (
            <>
              <TextField label="Signature Password" required type="password" fullWidth sx={{ mt: 2, mb: 2 }} value={actionData.signaturePassword || ''} onChange={(e) => setActionData((d) => ({ ...d, signaturePassword: e.target.value }))} />
              <TextField label="Acceptance Justification" fullWidth multiline minRows={2} sx={{ mb: 2 }} value={actionData.acceptanceJustification || ''} onChange={(e) => setActionData((d) => ({ ...d, acceptanceJustification: e.target.value }))} />
              <TextField label="Review Frequency (days)" type="number" fullWidth value={actionData.reviewFrequency || ''} onChange={(e) => setActionData((d) => ({ ...d, reviewFrequency: parseInt(e.target.value) }))} />
            </>
          )}
          {actionDialog === 'rejectRisk' && (
            <TextField label="Reason for Rejection" required fullWidth multiline minRows={2} sx={{ mt: 1 }} value={actionData.reason || ''} onChange={(e) => setActionData((d) => ({ ...d, reason: e.target.value }))} />
          )}
          {actionDialog === 'startMonitoring' && (
            <>
              <TextField label="Review Frequency (days)" type="number" fullWidth sx={{ mt: 2, mb: 2 }} value={actionData.reviewFrequency || ''} onChange={(e) => setActionData((d) => ({ ...d, reviewFrequency: parseInt(e.target.value) }))} />
              <TextField label="Notes" fullWidth multiline minRows={2} value={actionData.reason || ''} onChange={(e) => setActionData((d) => ({ ...d, reason: e.target.value }))} />
            </>
          )}
          {actionDialog === 'performReview' && (
            <>
              <Box sx={{ display: 'flex', gap: 2, mt: 2, mb: 2 }}>
                <TextField select label="Residual Severity" required sx={{ minWidth: 150 }} value={actionData.residualSeverity || ''} onChange={(e) => setActionData((d) => ({ ...d, residualSeverity: parseInt(e.target.value) }))}>
                  {[1,2,3,4,5].map((v) => <MenuItem key={v} value={v}>{v}</MenuItem>)}
                </TextField>
                <TextField select label="Residual Occurrence" required sx={{ minWidth: 150 }} value={actionData.residualOccurrence || ''} onChange={(e) => setActionData((d) => ({ ...d, residualOccurrence: parseInt(e.target.value) }))}>
                  {[1,2,3,4,5].map((v) => <MenuItem key={v} value={v}>{v}</MenuItem>)}
                </TextField>
                <TextField select label="Residual Detectability" required sx={{ minWidth: 150 }} value={actionData.residualDetectability || ''} onChange={(e) => setActionData((d) => ({ ...d, residualDetectability: parseInt(e.target.value) }))}>
                  {[1,2,3,4,5].map((v) => <MenuItem key={v} value={v}>{v}</MenuItem>)}
                </TextField>
              </Box>
              <TextField label="Review Notes" fullWidth multiline minRows={2} sx={{ mb: 2 }} value={actionData.reviewNotes || ''} onChange={(e) => setActionData((d) => ({ ...d, reviewNotes: e.target.value }))} />
              <TextField select label="Risk Accepted?" sx={{ minWidth: 150, mb: 2 }} value={actionData.isAccepted ?? 'true'} onChange={(e) => setActionData((d) => ({ ...d, isAccepted: e.target.value }))}>
                <MenuItem value="true">Yes</MenuItem>
                <MenuItem value="false">No</MenuItem>
              </TextField>
              <TextField label="Acceptance Justification" fullWidth multiline minRows={1} sx={{ mb: 2 }} value={actionData.acceptanceJustification || ''} onChange={(e) => setActionData((d) => ({ ...d, acceptanceJustification: e.target.value }))} />
              <TextField label="Review Frequency (days)" type="number" fullWidth value={actionData.reviewFrequency || ''} onChange={(e) => setActionData((d) => ({ ...d, reviewFrequency: parseInt(e.target.value) }))} />
            </>
          )}
          {actionDialog === 'closeRisk' && (
            <>
              <TextField label="Signature Password" required type="password" fullWidth sx={{ mt: 2, mb: 2 }} value={actionData.signaturePassword || ''} onChange={(e) => setActionData((d) => ({ ...d, signaturePassword: e.target.value }))} />
              <TextField label="Closing Notes" fullWidth multiline minRows={2} value={actionData.closingNotes || ''} onChange={(e) => setActionData((d) => ({ ...d, closingNotes: e.target.value }))} />
            </>
          )}
          {actionDialog === 'cancelRisk' && (
            <TextField label="Cancellation Reason" required fullWidth multiline minRows={2} sx={{ mt: 1 }} value={actionData.reason || ''} onChange={(e) => setActionData((d) => ({ ...d, reason: e.target.value }))} />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setActionDialog(null)}>Cancel</Button>
          <Button variant="contained" onClick={handleAction}>Confirm</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={taskDialog} onClose={() => setTaskDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add Mitigation Task</DialogTitle>
        <DialogContent>
          <TextField label="Task Title" required fullWidth sx={{ mt: 2, mb: 2 }} value={taskForm.taskTitle} onChange={(e) => setTaskForm((f) => ({ ...f, taskTitle: e.target.value }))} />
          <TextField label="Description" fullWidth multiline minRows={2} sx={{ mb: 2 }} value={taskForm.description} onChange={(e) => setTaskForm((f) => ({ ...f, description: e.target.value }))} />
          <Box sx={{ display: 'flex', gap: 2 }}>
            <TextField label="Assigned To (User ID)" type="number" sx={{ minWidth: 170 }} value={taskForm.assignedTo} onChange={(e) => setTaskForm((f) => ({ ...f, assignedTo: e.target.value }))} />
            <TextField label="Due Date" type="date" sx={{ minWidth: 170 }} value={taskForm.dueDate} onChange={(e) => setTaskForm((f) => ({ ...f, dueDate: e.target.value }))} InputLabelProps={{ shrink: true }} />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTaskDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleTaskSubmit}>Add</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={reviewHistoryDialog} onClose={() => setReviewHistoryDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle>Review Details — {selectedReview?.Review_Date ? new Date(selectedReview.Review_Date).toLocaleDateString() : ''}</DialogTitle>
        <DialogContent>
          {selectedReview && (
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid item xs={4}>
                <Paper sx={{ p: 2, textAlign: 'center' }}>
                  <Typography variant="h5">{selectedReview.Residual_Severity}</Typography>
                  <Typography variant="body2">Severity</Typography>
                </Paper>
              </Grid>
              <Grid item xs={4}>
                <Paper sx={{ p: 2, textAlign: 'center' }}>
                  <Typography variant="h5">{selectedReview.Residual_Occurrence}</Typography>
                  <Typography variant="body2">Occurrence</Typography>
                </Paper>
              </Grid>
              <Grid item xs={4}>
                <Paper sx={{ p: 2, textAlign: 'center' }}>
                  <Typography variant="h5">{selectedReview.Residual_Detectability}</Typography>
                  <Typography variant="body2">Detectability</Typography>
                </Paper>
              </Grid>
              <Grid item xs={12}>
                <Paper sx={{ p: 2 }}>
                  <Typography variant="subtitle2">Residual RPN: <strong>{selectedReview.Residual_RPN}</strong> ({selectedReview.Risk_Level})</Typography>
                </Paper>
              </Grid>
              {selectedReview.Review_Notes && (
                <Grid item xs={12}>
                  <Paper sx={{ p: 2 }}>
                    <Typography variant="subtitle2" color="text.secondary">Review Notes</Typography>
                    <Typography>{selectedReview.Review_Notes}</Typography>
                  </Paper>
                </Grid>
              )}
              {selectedReview.Acceptance_Justification && (
                <Grid item xs={12}>
                  <Paper sx={{ p: 2 }}>
                    <Typography variant="subtitle2" color="text.secondary">Acceptance Justification</Typography>
                    <Typography>{selectedReview.Acceptance_Justification}</Typography>
                  </Paper>
                </Grid>
              )}
              {selectedReview.Hazard_Snapshot && (
                <Grid item xs={12}>
                  <Paper sx={{ p: 2 }}>
                    <Typography variant="subtitle2" color="text.secondary">Hazard (at time of review)</Typography>
                    <Typography variant="body2">{selectedReview.Hazard_Snapshot}</Typography>
                  </Paper>
                </Grid>
              )}
              {selectedReview.Current_Controls_Snapshot && (
                <Grid item xs={12}>
                  <Paper sx={{ p: 2 }}>
                    <Typography variant="subtitle2" color="text.secondary">Current Controls (at time of review)</Typography>
                    <Typography variant="body2">{selectedReview.Current_Controls_Snapshot}</Typography>
                  </Paper>
                </Grid>
              )}
              <Grid item xs={12}>
                <Chip label={selectedReview.Is_Risk_Accepted ? 'Accepted' : 'Not Accepted'} color={selectedReview.Is_Risk_Accepted ? 'success' : 'default'} />
              </Grid>
            </Grid>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReviewHistoryDialog(false)}>Close</Button>
        </DialogActions>
      </Dialog>
      </Box>
  );
}
