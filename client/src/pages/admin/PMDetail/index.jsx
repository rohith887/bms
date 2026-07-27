import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Typography, Paper, Tabs, Tab, Chip, Button, TextField, MenuItem,
  Dialog, DialogTitle, DialogContent, DialogActions, Alert, Grid,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
} from '@mui/material';
import PageHeader from '../../../components/common/PageHeader';
import useAuth from '../../../hooks/useAuth';
import pmService from '../../../services/pmService';
import { STATUS_COLORS } from '../../../constants/statusColors';

function DetailRow({ label, value }) {
  return (
    <Grid item xs={12} sm={6} md={4}>
      <Typography variant="caption" color="text.secondary">{label}</Typography>
      <Typography variant="body2">{value || '—'}</Typography>
    </Grid>
  );
}

export default function PMDetail() {
  const { user, logout } = useAuth();
  const { pmId } = useParams();
  const navigate = useNavigate();
  const [pm, setPm] = useState(null);
  const [criteriaResults, setCriteriaResults] = useState([]);
  const [timeline, setTimeline] = useState([]);
  const [relatedRecords, setRelatedRecords] = useState([]);
  const [attachments, setAttachments] = useState([]);
  const [tab, setTab] = useState(0);
  const [dialog, setDialog] = useState(null);
  const [dialogData, setDialogData] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchData = () => {
    pmService.getPm(pmId)
      .then((res) => {
        const d = res.data?.data;
        setPm(d?.pm);
        setCriteriaResults(d?.criteriaResults || []);
        setTimeline(d?.timeline || []);
        setRelatedRecords(d?.relatedRecords || []);
      })
      .catch(() => navigate('/admin/pm/schedule'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchData(); }, [pmId]);

  const p = pm || {};

  const handleLifecycleAction = async () => {
    setError('');
    try {
      const payload = { ...dialogData };
      switch (dialog) {
        case 'submit': await pmService.submitPm(pmId, payload); break;
        case 'start': await pmService.startPm(pmId, payload); break;
        case 'submitForApproval': await pmService.submitForApproval(pmId, payload); break;
        case 'complete': await pmService.completePm(pmId, payload); break;
        case 'reject': await pmService.rejectPm(pmId, payload); break;
        case 'cancel': await pmService.cancelPm(pmId, payload); break;
      }
      setDialog(null);
      setDialogData({});
      fetchData();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Action failed');
    }
  };

  const availableActions = [];
  const s = p.Status;
  if (s === 'DRAFT') availableActions.push({ label: 'Submit', key: 'submit', needsReason: true });
  if (s === 'SUBMITTED') availableActions.push({ label: 'Start (e-sig)', key: 'start', needsSig: true, needsReason: true });
  if (s === 'IN_PROGRESS') availableActions.push({ label: 'Submit for Approval (e-sig)', key: 'submitForApproval', needsSig: true, needsReason: true });
  if (s === 'PENDING_APPROVAL') availableActions.push({ label: 'Complete', key: 'complete', needsReason: true });
  if (s === 'PENDING_APPROVAL') availableActions.push({ label: 'Reject', key: 'reject', needsReason: true });
  if (s === 'COMPLETED') availableActions.push({ label: 'Schedule Next PM', key: 'scheduleNext', needsReason: false });
  if (!['COMPLETED', 'CANCELLED'].includes(s)) availableActions.push({ label: 'Cancel', key: 'cancel', needsReason: true });

  if (loading) {
    return (
      <Box sx={{ p: 3 }}><Typography>Loading...</Typography></Box>
    );
  }

  return (
    <Box>
      <PageHeader title={p.PM_Number || 'PM'} subtitle={p.Title} />
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Box>
            <Chip label={p.Status || '—'} color={STATUS_COLORS[p.Status] || 'default'} />
            {p.Criticality && <Chip label={p.Criticality} variant="outlined" size="small" sx={{ ml: 1 }} />}
          </Box>
        </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {availableActions.length > 0 && (
        <Box sx={{ mb: 2, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          {availableActions.map((a) => (
            <Button key={a.key} variant="contained" size="small" onClick={() => { setDialog(a.key); setDialogData({}); setError(''); }}>
              {a.label}
            </Button>
          ))}
          {p.Status === 'IN_PROGRESS' && (
            <Button variant="outlined" size="small" onClick={() => navigate(`/admin/pm/execution/${pmId}`)}>
              Execution Workspace
            </Button>
          )}
        </Box>
      )}

      <Paper sx={{ mb: 2 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)}>
          <Tab label="Details" />
          <Tab label="Checklist / Results" />
          <Tab label="Timeline" />
          <Tab label="Related Records" />
          <Tab label="Attachments" />
        </Tabs>
      </Paper>

      {tab === 0 && (
        <Paper sx={{ p: 3 }}>
          <Grid container spacing={2}>
            <DetailRow label="PM Number" value={p.PM_Number} />
            <DetailRow label="Equipment Type" value={p.Equipment_Type} />
            <DetailRow label="Equipment ID" value={p.Equipment_ID} />
            <DetailRow label="Frequency" value={p.Frequency} />
            <DetailRow label="Criticality" value={p.Criticality} />
            <DetailRow label="Status" value={p.Status} />
            <DetailRow label="Assigned To" value={p.Assigned_To_Name} />
            <DetailRow label="Due Date" value={p.Due_Date ? new Date(p.Due_Date).toLocaleDateString() : '—'} />
            <DetailRow label="Last Performed" value={p.Last_Performed ? new Date(p.Last_Performed).toLocaleDateString() : '—'} />
            <DetailRow label="Performed By" value={p.Performed_By_Name} />
            <DetailRow label="Created By" value={p.Created_By_Name} />
            <DetailRow label="Created At" value={p.Created_At ? new Date(p.Created_At).toLocaleString() : '—'} />
            <Grid item xs={12}><Typography variant="body2" sx={{ mt: 1 }}>{p.Description || ''}</Typography></Grid>
          </Grid>
        </Paper>
      )}

      {tab === 1 && (
        <Paper sx={{ p: 3 }}>
          {criteriaResults.length === 0 ? (
            <Typography color="text.secondary">No checklist results available</Typography>
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Checklist Item</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Expected Value</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Actual Value</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Result</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Comments</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {criteriaResults.map((r) => (
                    <TableRow key={r.Criterion_Result_ID}>
                      <TableCell>{r.Criterion_Title || '—'}</TableCell>
                      <TableCell>{r.Expected_Value || '—'}</TableCell>
                      <TableCell>{r.Actual_Value || '—'}</TableCell>
                      <TableCell>
                        <Chip label={r.Result || '—'} size="small"
                          color={r.Result === 'PASS' ? 'success' : r.Result === 'FAIL' ? 'error' : 'default'} />
                      </TableCell>
                      <TableCell>{r.Comments || '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Paper>
      )}

      {tab === 2 && (
        <Paper sx={{ p: 3 }}>
          {timeline.length === 0 ? (
            <Typography color="text.secondary">No timeline entries</Typography>
          ) : (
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

      {tab === 3 && (
        <Paper sx={{ p: 3 }}>
          {relatedRecords.length === 0 ? (
            <Typography color="text.secondary">No related records</Typography>
          ) : (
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

      {tab === 4 && (
        <Paper sx={{ p: 3 }}>
          {attachments.length === 0 ? (
            <Typography color="text.secondary">No attachments</Typography>
          ) : (
            <Box>
              {attachments.map((a) => (
                <Typography key={a.Attachment_ID} variant="body2">{a.File_Name || a.Attachment_ID}</Typography>
              ))}
            </Box>
          )}
        </Paper>
      )}

      <Dialog open={!!dialog} onClose={() => setDialog(null)} maxWidth="sm" fullWidth>
        <DialogTitle>
          {dialog === 'submit' && 'Submit PM'}
          {dialog === 'start' && 'Start PM (e-Signature Required)'}
          {dialog === 'submitForApproval' && 'Submit for Approval (e-Signature Required)'}
          {dialog === 'complete' && 'Complete PM'}
          {dialog === 'reject' && 'Reject PM'}
          {dialog === 'cancel' && 'Cancel PM'}
        </DialogTitle>
        <DialogContent>
          {['start', 'submitForApproval'].includes(dialog) && (
            <TextField fullWidth label="Electronic Signature Password" type="password" sx={{ mt: 2 }}
              value={dialogData.signaturePassword || ''}
              onChange={(e) => setDialogData((d) => ({ ...d, signaturePassword: e.target.value }))} />
          )}
          <TextField fullWidth label="Reason" multiline minRows={2} sx={{ mt: 2 }}
            value={dialogData.reason || ''}
            onChange={(e) => setDialogData((d) => ({ ...d, reason: e.target.value }))} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setDialog(null); setError(''); }}>Cancel</Button>
          <Button variant="contained" onClick={handleLifecycleAction}>Confirm</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
