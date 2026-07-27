import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Typography, Paper, Tabs, Tab, Chip, Button, TextField, MenuItem,
  Dialog, DialogTitle, DialogContent, DialogActions, Alert, Grid,
} from '@mui/material';
import PageHeader from '../../../components/common/PageHeader';
import useAuth from '../../../hooks/useAuth';
import deviationService from '../../../services/deviationService';
import { DEVIATION_STATUS_COLORS } from '../../../constants/statusColors';

const TAB_IDS = ['details', 'investigation', 'capa', 'timeline', 'related', 'attachments'];
const STATUSES = ['DRAFT', 'REPORTED', 'QA_REVIEW', 'INVESTIGATION', 'ROOT_CAUSE_ANALYSIS', 'CORRECTIVE_ACTION', 'CAPA_CREATED', 'VERIFICATION', 'EFFECTIVENESS_REVIEW', 'CLOSED', 'CANCELLED'];
const ROOT_CAUSE_CATEGORIES = ['HUMAN', 'MACHINE', 'MATERIAL', 'METHOD', 'MEASUREMENT', 'ENVIRONMENT', 'SOFTWARE', 'SUPPLIER', 'TRAINING', 'UNKNOWN'];

function DetailRow({ label, value }) {
  return (
    <Grid item xs={12} sm={6} md={4}>
      <Typography variant="caption" color="text.secondary">{label}</Typography>
      <Typography variant="body2">{value || '—'}</Typography>
    </Grid>
  );
}

export default function DeviationDetail() {
  const { user, logout } = useAuth();
  const { deviationId } = useParams();
  const navigate = useNavigate();
  const [deviation, setDeviation] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [relatedRecords, setRelatedRecords] = useState([]);
  const [tab, setTab] = useState(0);
  const [dialog, setDialog] = useState(null);
  const [dialogData, setDialogData] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    deviationService.getDeviation(deviationId)
      .then((res) => {
        const d = res.data?.data;
        setDeviation(d?.deviation);
        setTimeline(d?.timeline || []);
        setRelatedRecords(d?.relatedRecords || []);
      })
      .catch(() => navigate('/admin/deviation/list'))
      .finally(() => setLoading(false));
  }, [deviationId, navigate]);

  const refresh = () => {
    deviationService.getDeviation(deviationId)
      .then((res) => {
        const d = res.data?.data;
        setDeviation(d?.deviation);
        setTimeline(d?.timeline || []);
        setRelatedRecords(d?.relatedRecords || []);
      });
  };

  const d = deviation || {};

  const handleLifecycleAction = async () => {
    setError('');
    try {
      switch (dialog) {
        case 'report':
          await deviationService.report(deviationId, { signaturePassword: dialogData.signaturePassword, immediateAction: dialogData.immediateAction, reason: dialogData.reason });
          break;
        case 'qaReview':
          await deviationService.qaReview(deviationId, { impactAssessment: dialogData.impactAssessment, assignedInvestigator: dialogData.assignedInvestigator ? parseInt(dialogData.assignedInvestigator) : null, reason: dialogData.reason });
          break;
        case 'startInvestigation':
          await deviationService.startInvestigation(deviationId, { signaturePassword: dialogData.signaturePassword, reason: dialogData.reason });
          break;
        case 'completeRca':
          await deviationService.completeRca(deviationId, { investigationNotes: dialogData.investigationNotes, rootCause: dialogData.rootCause, rootCauseCategory: dialogData.rootCauseCategory, containmentAction: dialogData.containmentAction, reason: dialogData.reason });
          break;
        case 'defineCorrectiveAction':
          await deviationService.defineCorrectiveAction(deviationId, { correctiveAction: dialogData.correctiveAction, preventiveAction: dialogData.preventiveAction, disposition: dialogData.disposition, riskLevel: dialogData.riskLevel, capaRequired: dialogData.capaRequired === 'true', reason: dialogData.reason });
          break;
        case 'markCapaCreated':
          await deviationService.markCapaCreated(deviationId, { capaId: dialogData.capaId ? parseInt(dialogData.capaId) : null, reason: dialogData.reason });
          break;
        case 'submitVerification':
          await deviationService.submitForVerification(deviationId, { reason: dialogData.reason });
          break;
        case 'close':
          await deviationService.close(deviationId, { signaturePassword: dialogData.signaturePassword, effectivenessCheck: dialogData.effectivenessCheck, closureReport: dialogData.closureReport, reason: dialogData.reason });
          break;
        case 'cancel':
          await deviationService.cancel(deviationId, { reason: dialogData.reason });
          break;
      }
      setDialog(null);
      setDialogData({});
      refresh();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Action failed');
    }
  };

  const availableActions = (() => {
    const s = d.Status;
    if (s === 'DRAFT') return [{ label: 'Report (e-sig)', action: 'report', key: 'report' }];
    if (s === 'REPORTED') return [{ label: 'QA Review', action: 'qaReview', key: 'qaReview' }];
    if (s === 'QA_REVIEW') return [{ label: 'Start Investigation (e-sig)', action: 'startInvestigation', key: 'startInvestigation' }];
    if (s === 'INVESTIGATION') return [{ label: 'Complete RCA', action: 'completeRca', key: 'completeRca' }];
    if (s === 'ROOT_CAUSE_ANALYSIS') return [{ label: 'Define Corrective Action', action: 'defineCorrectiveAction', key: 'defineCorrectiveAction' }];
    if (s === 'CORRECTIVE_ACTION') {
      const actions = [{ label: 'Submit for Verification', action: 'submitVerification', key: 'submitVerification' }];
      if (d.CAPA_Required) actions.unshift({ label: 'Mark CAPA Created', action: 'markCapaCreated', key: 'markCapaCreated' });
      return actions;
    }
    if (s === 'CAPA_CREATED') return [{ label: 'Submit for Verification', action: 'submitVerification', key: 'submitVerification' }];
    if (s === 'EFFECTIVENESS_REVIEW') return [{ label: 'Close (e-sig)', action: 'close', key: 'close' }];
    if (!['CLOSED', 'CANCELLED'].includes(s)) return [{ label: 'Cancel', action: 'cancel', key: 'cancel' }];
    return [];
  })();

  const ActionDialog = () => {
    if (!dialog) return null;
    const fields = [];
    if (dialog === 'report') {
      fields.push({ name: 'signaturePassword', label: 'Electronic Signature Password', type: 'password', required: true });
      fields.push({ name: 'immediateAction', label: 'Immediate Action', type: 'textarea', required: false });
      fields.push({ name: 'reason', label: 'Reason', type: 'textarea', required: true });
    }
    if (dialog === 'qaReview') {
      fields.push({ name: 'impactAssessment', label: 'Impact Assessment', type: 'textarea', required: false });
      fields.push({ name: 'assignedInvestigator', label: 'Assigned Investigator (User ID)', type: 'number', required: false });
      fields.push({ name: 'reason', label: 'Reason', type: 'textarea', required: true });
    }
    if (dialog === 'startInvestigation') {
      fields.push({ name: 'signaturePassword', label: 'Electronic Signature Password', type: 'password', required: true });
      fields.push({ name: 'reason', label: 'Reason', type: 'textarea', required: true });
    }
    if (dialog === 'completeRca') {
      fields.push({ name: 'investigationNotes', label: 'Investigation Notes', type: 'textarea', required: false });
      fields.push({ name: 'rootCause', label: 'Root Cause', type: 'textarea', required: false });
      fields.push({ name: 'rootCauseCategory', label: 'Root Cause Category', type: 'select', options: ROOT_CAUSE_CATEGORIES, required: false });
      fields.push({ name: 'containmentAction', label: 'Containment Action', type: 'textarea', required: false });
      fields.push({ name: 'reason', label: 'Reason', type: 'textarea', required: true });
    }
    if (dialog === 'defineCorrectiveAction') {
      fields.push({ name: 'correctiveAction', label: 'Corrective Action', type: 'textarea', required: false });
      fields.push({ name: 'preventiveAction', label: 'Preventive Action', type: 'textarea', required: false });
      fields.push({ name: 'disposition', label: 'Disposition', type: 'textarea', required: false });
      fields.push({ name: 'riskLevel', label: 'Risk Level', type: 'select', options: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'], required: false });
      fields.push({ name: 'capaRequired', label: 'CAPA Required', type: 'select', options: ['true', 'false'], required: false });
      fields.push({ name: 'reason', label: 'Reason', type: 'textarea', required: true });
    }
    if (dialog === 'markCapaCreated') {
      fields.push({ name: 'capaId', label: 'CAPA ID', type: 'number', required: false });
      fields.push({ name: 'reason', label: 'Reason', type: 'textarea', required: true });
    }
    if (dialog === 'submitVerification') {
      fields.push({ name: 'reason', label: 'Reason', type: 'textarea', required: true });
    }
    if (dialog === 'close') {
      fields.push({ name: 'signaturePassword', label: 'Electronic Signature Password', type: 'password', required: true });
      fields.push({ name: 'effectivenessCheck', label: 'Effectiveness Check', type: 'textarea', required: false });
      fields.push({ name: 'closureReport', label: 'Closure Report', type: 'textarea', required: false });
      fields.push({ name: 'reason', label: 'Reason', type: 'textarea', required: true });
    }
    if (dialog === 'cancel') {
      fields.push({ name: 'reason', label: 'Reason', type: 'textarea', required: true });
    }

    return (
      <Dialog open maxWidth="sm" fullWidth onClose={() => { setDialog(null); setError(''); }}>
        <DialogTitle>{dialog.charAt(0).toUpperCase() + dialog.slice(1).replace(/([A-Z])/g, ' $1')}</DialogTitle>
        <DialogContent>
          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
          {fields.map((f) => (
            f.type === 'textarea' ? (
              <TextField key={f.name} label={f.label} fullWidth multiline minRows={2} sx={{ mt: 2 }} required={f.required}
                value={dialogData[f.name] || ''} onChange={(e) => setDialogData((x) => ({ ...x, [f.name]: e.target.value }))} />
            ) : f.type === 'select' ? (
              <TextField key={f.name} select label={f.label} fullWidth sx={{ mt: 2 }} required={f.required}
                value={dialogData[f.name] || ''} onChange={(e) => setDialogData((x) => ({ ...x, [f.name]: e.target.value }))}>
                <MenuItem value="">—</MenuItem>
                {f.options.map((o) => <MenuItem key={o} value={o}>{o}</MenuItem>)}
              </TextField>
            ) : (
              <TextField key={f.name} label={f.label} fullWidth type={f.type} sx={{ mt: 2 }} required={f.required}
                value={dialogData[f.name] || ''} onChange={(e) => setDialogData((x) => ({ ...x, [f.name]: e.target.value }))} />
            )
          ))}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setDialog(null); setError(''); }}>Cancel</Button>
          <Button variant="contained" onClick={handleLifecycleAction}>Confirm</Button>
        </DialogActions>
      </Dialog>
    );
  };

  if (loading) {
    return (
      <Box sx={{ p: 3 }}><Typography>Loading...</Typography></Box>
    );
  }

  return (
      <Box>
        <PageHeader title={d.Deviation_Number || 'Deviation'} subtitle={d.Title} />
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Box>
            <Chip label={d.Status || '—'} color={DEVIATION_STATUS_COLORS[d.Status] || 'default'} />
          </Box>
        </Box>

      {availableActions.length > 0 && (
        <Box sx={{ mb: 2, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          {availableActions.map((a) => (
            <Button key={a.key} variant="contained" size="small" onClick={() => { setDialog(a.action); setDialogData({}); setError(''); }}>
              {a.label}
            </Button>
          ))}
          <Button variant="outlined" size="small" onClick={() => navigate(`/admin/deviation/workspace/${deviationId}`)}>Investigation Workspace</Button>
        </Box>
      )}

      <Paper sx={{ mb: 2 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)}>
          <Tab label="Details" />
          <Tab label="Investigation" />
          <Tab label="CAPA" />
          <Tab label="Timeline" />
          <Tab label="Related Records" />
          <Tab label="Attachments" />
        </Tabs>
      </Paper>

      {tab === 0 && (
        <Paper sx={{ p: 3 }}>
          <Grid container spacing={2}>
            <DetailRow label="Deviation Number" value={d.Deviation_Number} />
            <DetailRow label="Category" value={d.Deviation_Category} />
            <DetailRow label="Severity" value={d.Severity} />
            <DetailRow label="Priority" value={d.Priority} />
            <DetailRow label="Risk Level" value={d.Risk_Level} />
            <DetailRow label="Source Module" value={d.Source_Module} />
            <DetailRow label="Department" value={d.Department} />
            <DetailRow label="Affected Batch" value={d.Affected_Batch} />
            <DetailRow label="Affected Product" value={d.Affected_Product} />
            <DetailRow label="Reported By" value={d.Reported_By_Name} />
            <DetailRow label="Reported At" value={d.Reported_At ? new Date(d.Reported_At).toLocaleString() : '—'} />
            <DetailRow label="Created By" value={d.Created_By_Name} />
            <DetailRow label="Created At" value={d.Created_At ? new Date(d.Created_At).toLocaleString() : '—'} />
            <Grid item xs={12}><Typography variant="body2" sx={{ mt: 1 }}>{d.Description || ''}</Typography></Grid>
          </Grid>
        </Paper>
      )}

      {tab === 1 && (
        <Paper sx={{ p: 3 }}>
          <Grid container spacing={2}>
            <DetailRow label="Assigned Investigator" value={d.Assigned_Investigator_Name} />
            <DetailRow label="Investigation Completed" value={d.Investigation_Completed_At ? new Date(d.Investigation_Completed_At).toLocaleString() : '—'} />
            <Grid item xs={12}><Typography variant="subtitle2" sx={{ mt: 2 }}>Immediate Action</Typography><Typography variant="body2">{d.Immediate_Action || '—'}</Typography></Grid>
            <Grid item xs={12}><Typography variant="subtitle2" sx={{ mt: 2 }}>Impact Assessment</Typography><Typography variant="body2">{d.Impact_Assessment || '—'}</Typography></Grid>
            <Grid item xs={12}><Typography variant="subtitle2" sx={{ mt: 2 }}>Investigation Notes</Typography><Typography variant="body2">{d.Investigation_Notes || '—'}</Typography></Grid>
            <Grid item xs={12}><Typography variant="subtitle2" sx={{ mt: 2 }}>Root Cause</Typography><Typography variant="body2">{d.Root_Cause || '—'}</Typography></Grid>
            <DetailRow label="Root Cause Category" value={d.Root_Cause_Category} />
            <Grid item xs={12}><Typography variant="subtitle2" sx={{ mt: 2 }}>Containment Action</Typography><Typography variant="body2">{d.Containment_Action || '—'}</Typography></Grid>
          </Grid>
        </Paper>
      )}

      {tab === 2 && (
        <Paper sx={{ p: 3 }}>
          <Grid container spacing={2}>
            <Grid item xs={12}><Typography variant="subtitle2">Corrective Action</Typography><Typography variant="body2">{d.Corrective_Action || '—'}</Typography></Grid>
            <Grid item xs={12}><Typography variant="subtitle2">Preventive Action</Typography><Typography variant="body2">{d.Preventive_Action || '—'}</Typography></Grid>
            <Grid item xs={12}><Typography variant="subtitle2">Disposition</Typography><Typography variant="body2">{d.Disposition || '—'}</Typography></Grid>
            <DetailRow label="CAPA Required" value={d.CAPA_Required ? 'Yes' : 'No'} />
            <DetailRow label="CAPA ID" value={d.CAPA_ID} />
            <DetailRow label="Related CC ID" value={d.Related_CC_ID} />
            <Grid item xs={12}><Typography variant="subtitle2" sx={{ mt: 2 }}>Effectiveness Check</Typography><Typography variant="body2">{d.Effectiveness_Check || '—'}</Typography></Grid>
            <Grid item xs={12}><Typography variant="subtitle2" sx={{ mt: 2 }}>Closure Report</Typography><Typography variant="body2">{d.Closure_Report || '—'}</Typography></Grid>
          </Grid>
        </Paper>
      )}

      {tab === 3 && (
        <Paper sx={{ p: 3 }}>
          {timeline.length === 0 ? <Typography color="text.secondary">No timeline entries</Typography> : (
            <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0 }}>
              {timeline.map((t, i) => (
                <Box component="li" key={i} sx={{ mb: 1.5, pb: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
                  <Typography variant="body2" fontWeight={600}>{t.Action}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {t.From_Status || '—'} → {t.To_Status} | {t.Performed_By_Name} | {t.Performed_At ? new Date(t.Performed_At).toLocaleString() : ''}
                  </Typography>
                  {t.Reason && <Typography variant="body2" sx={{ mt: 0.5 }}>{t.Reason}</Typography>}
                </Box>
              ))}
            </Box>
          )}
        </Paper>
      )}

      {tab === 4 && (
        <Paper sx={{ p: 3 }}>
          {relatedRecords.length === 0 ? <Typography color="text.secondary">No related records</Typography> : (
            <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0 }}>
              {relatedRecords.map((rr, i) => (
                <Box component="li" key={i} sx={{ mb: 1, pb: 1, borderBottom: '1px solid', borderColor: 'divider' }}>
                  <Typography variant="body2">{rr.Related_Module_Type} #{rr.Related_Entity_ID} — {rr.Relationship_Type || 'N/A'}</Typography>
                  {rr.Notes && <Typography variant="caption" color="text.secondary">{rr.Notes}</Typography>}
                </Box>
              ))}
            </Box>
          )}
        </Paper>
      )}

      {tab === 5 && (
        <Paper sx={{ p: 3 }}>
          <Typography color="text.secondary">Attachments — coming soon (uses shared attachment module)</Typography>
        </Paper>
      )}

      {dialog && <ActionDialog />}
      </Box>
  );
}
