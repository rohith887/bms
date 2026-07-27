import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Paper, Typography, Chip, Grid, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Button, Dialog, DialogTitle,
  DialogContent, DialogActions, TextField, MenuItem, Select, IconButton,
  Divider, LinearProgress,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import UploadIcon from '@mui/icons-material/Upload';
import EditIcon from '@mui/icons-material/Edit';
import PageHeader from '../../../components/common/PageHeader';
import LoadingSpinner from '../../../components/common/LoadingSpinner';
import EmptyState from '../../../components/common/EmptyState';
import ConfirmationDialog from '../../../components/common/ConfirmationDialog';
import StatusChip from '../../../components/common/StatusChip';
import useAuth from '../../../hooks/useAuth';
import { useNotification } from '../../../contexts/NotificationContext';
import qualificationService from '../../../services/qualificationService';
import { routePaths } from '../../../constants/routePaths';

const STATUS_COLORS = {
  DRAFT: 'default', SCHEDULED: 'info', IN_PROGRESS: 'warning',
  PENDING_APPROVAL: 'warning', COMPLETED: 'success', REJECTED: 'error',
  EFFECTIVE: 'success', EXPIRED: 'error', CANCELLED: 'default',
};

export default function QualificationDetail() {
  const { qualificationId } = useParams();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { notifySuccess, notifyFromApiError } = useNotification();

  const [qual, setQual] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [reasonDialog, setReasonDialog] = useState({ open: false, action: '', title: '' });
  const [reason, setReason] = useState('');

  const [signDialog, setSignDialog] = useState({ open: false });
  const [signPassword, setSignPassword] = useState('');

  const [editMode, setEditMode] = useState(false);
  const [criteriaEdits, setCriteriaEdits] = useState({});
  const [criteriaSaving, setCriteriaSaving] = useState(false);

  const [requalDialog, setRequalDialog] = useState({ open: false });
  const [requalDate, setRequalDate] = useState('');

  const [attachments, setAttachments] = useState([]);
  const [attachDialog, setAttachDialog] = useState({ open: false });
  const [attachFile, setAttachFile] = useState(null);
  const [attachUploading, setAttachUploading] = useState(false);

  const fetchQual = useCallback(async () => {
    setLoading(true);
    try {
      const res = await qualificationService.getQualification(qualificationId);
      setQual(res.data?.data || null);
    } catch (err) {
      notifyFromApiError(err);
    } finally {
      setLoading(false);
    }
  }, [qualificationId, notifyFromApiError]);

  useEffect(() => { fetchQual(); }, [fetchQual]);

  const fetchAttachments = useCallback(async () => {
    try {
      const res = await qualificationService.getAttachments('qualification', qualificationId);
      setAttachments(res.data?.data || []);
    } catch (err) {
      // silent
    }
  }, [qualificationId]);

  useEffect(() => { if (qual) fetchAttachments(); }, [qual, fetchAttachments]);

  const openReasonDialog = (action, title) => {
    setReason('');
    setReasonDialog({ open: true, action, title });
  };

  const handleAction = async () => {
    const id = parseInt(qualificationId);
    const data = { reasonForChange: reason || undefined };
    setActionLoading(true);
    try {
      switch (reasonDialog.action) {
        case 'submit': await qualificationService.submitQualification(id, data); break;
        case 'start': await qualificationService.startQualification(id, data); break;
        case 'cancel': await qualificationService.cancelQualification(id, data); break;
        case 'reopen': await qualificationService.reopenQualification(id, data); break;
        case 'effective': await qualificationService.makeEffective(id, data); break;
        default: return;
      }
      notifySuccess('Qualification updated');
      setReasonDialog({ open: false, action: '', title: '' });
      fetchQual();
    } catch (err) {
      notifyFromApiError(err);
    } finally {
      setActionLoading(false);
    }
  };

  const handleSubmitForApproval = async () => {
    setActionLoading(true);
    try {
      await qualificationService.submitForApproval(parseInt(qualificationId), {
        reasonForChange: reason || 'Submitted for approval',
        signaturePassword: signPassword,
      });
      notifySuccess('Submitted for approval');
      setSignDialog({ open: false });
      setReasonDialog({ open: false, action: '', title: '' });
      setSignPassword('');
      fetchQual();
    } catch (err) {
      notifyFromApiError(err);
    } finally {
      setActionLoading(false);
    }
  };

  const toggleEditMode = () => {
    if (!editMode) {
      const edits = {};
      (qual?.criteria || []).forEach((c) => {
        edits[c.Result_ID] = {
          resultPassFail: c.Result_Pass_Fail || '',
          resultValue: c.Result_Value || '',
          resultBoolean: c.Result_Boolean !== null ? (c.Result_Boolean ? 'true' : 'false') : '',
          comments: c.Comments || '',
        };
      });
      setCriteriaEdits(edits);
    }
    setEditMode(!editMode);
  };

  const handleEditChange = (resultId, field) => (e) => {
    setCriteriaEdits((prev) => ({ ...prev, [resultId]: { ...prev[resultId], [field]: e.target.value } }));
  };

  const saveCriteriaResults = async () => {
    setCriteriaSaving(true);
    try {
      const results = Object.entries(criteriaEdits).map(([resultId, vals]) => ({
        resultId: parseInt(resultId),
        resultValue: vals.resultValue || null,
        resultBoolean: vals.resultBoolean === 'true' ? 1 : vals.resultBoolean === 'false' ? 0 : null,
        resultPassFail: vals.resultPassFail || null,
        comments: vals.comments || null,
      }));
      await qualificationService.bulkUpdateCriteriaResults(parseInt(qualificationId), { results });
      notifySuccess('Criteria results saved');
      setEditMode(false);
      fetchQual();
    } catch (err) {
      notifyFromApiError(err);
    } finally {
      setCriteriaSaving(false);
    }
  };

  const handleRequalSchedule = async () => {
    setActionLoading(true);
    try {
      await qualificationService.scheduleRequal(parseInt(qualificationId), {
        scheduledDate: requalDate,
        reasonForChange: reason || 'Scheduled requalification',
      });
      notifySuccess('Requalification scheduled');
      setRequalDialog({ open: false });
      setReasonDialog({ open: false, action: '', title: '' });
      fetchQual();
    } catch (err) {
      notifyFromApiError(err);
    } finally {
      setActionLoading(false);
    }
  };

  const handleAttachUpload = async () => {
    if (!attachFile) return;
    setAttachUploading(true);
    try {
      await qualificationService.createAttachment({
        moduleType: 'QUALIFICATION',
        entityType: 'qualification',
        entityId: parseInt(qualificationId),
        fileName: attachFile.name,
        filePath: '/uploads/' + attachFile.name,
        mimeType: attachFile.type,
        fileSize: attachFile.size,
      });
      notifySuccess('Attachment uploaded');
      setAttachDialog({ open: false });
      setAttachFile(null);
      fetchAttachments();
    } catch (err) {
      notifyFromApiError(err);
    } finally {
      setAttachUploading(false);
    }
  };

  const handleAttachDelete = async (attachmentId) => {
    try {
      await qualificationService.deleteAttachment(attachmentId);
      notifySuccess('Attachment deleted');
      fetchAttachments();
    } catch (err) {
      notifyFromApiError(err);
    }
  };

  const resultColor = (r) => {
    if (r === 'PASS') return 'success';
    if (r === 'FAIL') return 'error';
    return 'warning';
  };

  if (loading) return <LoadingSpinner fullScreen />;

  const canEdit = qual?.Status === 'IN_PROGRESS';

  return (
    <>
    <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <PageHeader
          title={qual?.Title || 'Qualification Detail'}
          subtitle={`${qual?.Activity_Type || ''} — ${qual?.Equipment_Type || ''} #${qual?.Equipment_ID || ''}`}
          onBack={() => navigate(routePaths.ADMIN_QUALIFICATION_DASHBOARD)}
        />
        {qual && (
          <Box sx={{ px: 1.5, py: 0.5, borderBottom: '1px solid', borderColor: 'divider', display: 'flex', gap: 1 }}>
            <Button size="small" onClick={() => navigate(routePaths.ADMIN_QUALIFICATION_LIST)}>All Qualifications</Button>
            {qual.Approval_Request_ID && (
              <Button size="small" color="warning"
                onClick={() => navigate(`/admin/approval-requests?requestId=${qual.Approval_Request_ID}`)}>
                View Approval Request #{qual.Approval_Request_ID}
              </Button>
            )}
          </Box>
        )}

        <Box sx={{ p: 3, overflow: 'auto', flex: 1 }}>
          {qual && (
            <>
              <Paper sx={{ p: 2, mb: 3 }}>
                <Grid container spacing={2}>
                  <Grid item xs={6} md={3}>
                    <Typography variant="caption" color="text.secondary">Status</Typography>
                    <Typography><StatusChip status={qual.Status} colorMap={STATUS_COLORS} /></Typography>
                  </Grid>
                  <Grid item xs={6} md={3}>
                    <Typography variant="caption" color="text.secondary">Overall Result</Typography>
                    <Typography>{qual.Overall_Result ? <Chip label={qual.Overall_Result} size="small" color={resultColor(qual.Overall_Result)} /> : '-'}</Typography>
                  </Grid>
                  <Grid item xs={6} md={3}>
                    <Typography variant="caption" color="text.secondary">Template</Typography>
                    <Typography>{qual.Template_Name} v{qual.Template_Version}</Typography>
                  </Grid>
                  <Grid item xs={6} md={3}>
                    <Typography variant="caption" color="text.secondary">Criticality</Typography>
                    <Typography><Chip label={qual.Equipment_Criticality} size="small" /></Typography>
                  </Grid>
                  <Grid item xs={6} md={3}>
                    <Typography variant="caption" color="text.secondary">Assigned To</Typography>
                    <Typography>{qual.Assigned_To_Name || '-'}</Typography>
                  </Grid>
                  <Grid item xs={6} md={3}>
                    <Typography variant="caption" color="text.secondary">Scheduled Date</Typography>
                    <Typography>{qual.Scheduled_Date ? new Date(qual.Scheduled_Date).toLocaleDateString() : '-'}</Typography>
                  </Grid>
                  <Grid item xs={6} md={3}>
                    <Typography variant="caption" color="text.secondary">Effective Date</Typography>
                    <Typography>{qual.Effective_Date ? new Date(qual.Effective_Date).toLocaleDateString() : '-'}</Typography>
                  </Grid>
                  <Grid item xs={6} md={3}>
                    <Typography variant="caption" color="text.secondary">Expiry Date</Typography>
                    <Typography>{qual.Expiry_Date ? new Date(qual.Expiry_Date).toLocaleDateString() : '-'}</Typography>
                  </Grid>
                  <Grid item xs={6} md={3}>
                    <Typography variant="caption" color="text.secondary">Next Review</Typography>
                    <Typography>{qual.Next_Review_At ? new Date(qual.Next_Review_At).toLocaleDateString() : '-'}</Typography>
                  </Grid>
                  <Grid item xs={6} md={3}>
                    <Typography variant="caption" color="text.secondary">Approval Request</Typography>
                    <Typography>
                      {qual.Approval_Request_ID ? (
                        <Chip label={`#${qual.Approval_Request_ID}`} size="small" color="warning"
                          onClick={() => navigate(`/admin/approval-requests?requestId=${qual.Approval_Request_ID}`)}
                          sx={{ cursor: 'pointer' }} />
                      ) : '-'}
                    </Typography>
                  </Grid>
                </Grid>

                <Box sx={{ mt: 2, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  {qual.Status === 'DRAFT' && (
                    <Button variant="contained" size="small" onClick={() => openReasonDialog('submit', 'Submit Qualification')}>
                      Submit
                    </Button>
                  )}
                  {qual.Status === 'SCHEDULED' && (
                    <Button variant="contained" size="small" onClick={() => openReasonDialog('start', 'Start Qualification')}>
                      Start
                    </Button>
                  )}
                  {qual.Status === 'IN_PROGRESS' && (
                    <Button variant="contained" size="small" color="secondary"
                      onClick={() => { setReason(''); setSignPassword(''); setSignDialog({ open: true }); }}>
                      Submit for Approval
                    </Button>
                  )}
                  {qual.Status === 'COMPLETED' && (
                    <Button variant="contained" size="small" onClick={() => openReasonDialog('effective', 'Make Effective')}>
                      Make Effective
                    </Button>
                  )}
                  {qual.Status === 'EFFECTIVE' && (
                    <Button variant="contained" size="small" onClick={() => { setReason(''); setRequalDate(''); setRequalDialog({ open: true }); }}>
                      Schedule Requal
                    </Button>
                  )}
                  {['DRAFT', 'SCHEDULED', 'IN_PROGRESS', 'PENDING_APPROVAL'].includes(qual.Status) && (
                    <Button variant="outlined" color="error" size="small" onClick={() => openReasonDialog('cancel', 'Cancel Qualification')}>
                      Cancel
                    </Button>
                  )}
                  {['REJECTED', 'EXPIRED'].includes(qual.Status) && (
                    <Button variant="contained" size="small" onClick={() => openReasonDialog('reopen', 'Reopen Qualification')}>
                      Reopen
                    </Button>
                  )}
                </Box>
              </Paper>

              <Paper sx={{ p: 2, mb: 3 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                  <Typography variant="h6">Criteria Results</Typography>
                  {canEdit && (
                    <Box sx={{ display: 'flex', gap: 1 }}>
                      {editMode ? (
                        <>
                          <Button size="small" onClick={toggleEditMode} disabled={criteriaSaving}>Cancel</Button>
                          <Button size="small" variant="contained" onClick={saveCriteriaResults}
                            disabled={criteriaSaving}>
                            {criteriaSaving ? 'Saving...' : 'Save Results'}
                          </Button>
                        </>
                      ) : (
                        <Button size="small" startIcon={<EditIcon />} onClick={toggleEditMode}>
                          Edit Results
                        </Button>
                      )}
                    </Box>
                  )}
                </Box>
                {qual.criteria && qual.criteria.length > 0 ? (
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Section</TableCell>
                          <TableCell>Description</TableCell>
                          <TableCell>Expected</TableCell>
                          <TableCell>Value</TableCell>
                          <TableCell>Pass/Fail</TableCell>
                          <TableCell>Comments</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {qual.criteria.map((c) => (
                          <TableRow key={c.Result_ID}>
                            <TableCell>{c.Section_Name}</TableCell>
                            <TableCell>{c.Description}</TableCell>
                            <TableCell>{c.Expected_Result || '-'}</TableCell>
                            <TableCell>
                              {editMode ? (
                                c.Criterion_Type === 'BOOLEAN' ? (
                                  <Select size="small" value={criteriaEdits[c.Result_ID]?.resultBoolean || ''}
                                    onChange={handleEditChange(c.Result_ID, 'resultBoolean')}
                                    sx={{ minWidth: 80 }}>
                                    <MenuItem value=""><em>--</em></MenuItem>
                                    <MenuItem value="true">Yes</MenuItem>
                                    <MenuItem value="false">No</MenuItem>
                                  </Select>
                                ) : (
                                  <TextField size="small" value={criteriaEdits[c.Result_ID]?.resultValue || ''}
                                    onChange={handleEditChange(c.Result_ID, 'resultValue')}
                                    sx={{ minWidth: 100 }} />
                                )
                              ) : (
                                c.Result_Value || (c.Result_Boolean !== null ? (c.Result_Boolean ? 'Yes' : 'No') : '-')
                              )}
                            </TableCell>
                            <TableCell>
                              {editMode ? (
                                <Select size="small" value={criteriaEdits[c.Result_ID]?.resultPassFail || ''}
                                  onChange={handleEditChange(c.Result_ID, 'resultPassFail')}
                                  sx={{ minWidth: 110 }}>
                                  <MenuItem value=""><em>--</em></MenuItem>
                                  <MenuItem value="PASS">PASS</MenuItem>
                                  <MenuItem value="FAIL">FAIL</MenuItem>
                                  <MenuItem value="NOT_APPLICABLE">N/A</MenuItem>
                                </Select>
                              ) : (
                                c.Result_Pass_Fail ? <Chip label={c.Result_Pass_Fail} size="small" color={resultColor(c.Result_Pass_Fail)} /> : '-'
                              )}
                            </TableCell>
                            <TableCell>
                              {editMode ? (
                                <TextField size="small" value={criteriaEdits[c.Result_ID]?.comments || ''}
                                  onChange={handleEditChange(c.Result_ID, 'comments')}
                                  sx={{ minWidth: 120 }} />
                              ) : (
                                c.Comments || '-'
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                ) : <EmptyState message="No criteria results" />}
              </Paper>

              <Paper sx={{ p: 2, mb: 3 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                  <Typography variant="h6">Attachments ({attachments.length})</Typography>
                  {qual.Status !== 'CANCELLED' && qual.Status !== 'EXPIRED' && (
                    <Button size="small" variant="outlined" startIcon={<UploadIcon />}
                      onClick={() => setAttachDialog({ open: true })}>
                      Upload
                    </Button>
                  )}
                </Box>
                {attachments.length === 0 ? (
                  <Typography color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>No attachments</Typography>
                ) : (
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>File Name</TableCell>
                          <TableCell>Type</TableCell>
                          <TableCell>Size</TableCell>
                          <TableCell>Uploaded</TableCell>
                          <TableCell align="right">Actions</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {attachments.map((a) => (
                          <TableRow key={a.Attachment_ID}>
                            <TableCell>{a.File_Name}</TableCell>
                            <TableCell>{a.MIME_Type || '-'}</TableCell>
                            <TableCell>{a.File_Size_Bytes ? `${(a.File_Size_Bytes / 1024).toFixed(1)} KB` : '-'}</TableCell>
                            <TableCell>{a.Uploaded_At ? new Date(a.Uploaded_At).toLocaleDateString() : '-'}</TableCell>
                            <TableCell align="right">
                              <IconButton size="small" onClick={() => handleAttachDelete(a.Attachment_ID)}>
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

              {qual.Comments && qual.Comments.length > 0 && (
                <Paper sx={{ p: 2, mb: 3 }}>
                  <Typography variant="h6" sx={{ mb: 1 }}>Comments</Typography>
                  {qual.Comments.map((c, i) => (
                    <Typography key={i} variant="body2" sx={{ mb: 0.5 }}>{c.commentText || c}</Typography>
                  ))}
                </Paper>
              )}
            </>
          )}
        </Box>
      </Box>

      <ConfirmationDialog
        open={reasonDialog.open}
        onClose={() => setReasonDialog({ open: false, action: '', title: '' })}
        onConfirm={handleAction}
        title={reasonDialog.title}
        loading={actionLoading}
      >
        <TextField fullWidth multiline rows={3} label="Reason for Change"
          value={reason} onChange={(e) => setReason(e.target.value)} sx={{ mt: 1 }} />
      </ConfirmationDialog>

      <Dialog open={signDialog.open} onClose={() => setSignDialog({ open: false })} maxWidth="sm" fullWidth>
        <DialogTitle>Submit for Approval</DialogTitle>
        <Divider />
        <DialogContent sx={{ pt: 2.5 }}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            This action requires your electronic signature. Enter your password to confirm.
          </Typography>
          <TextField label="Reason for Change" fullWidth size="small" multiline rows={2}
            value={reason} onChange={(e) => setReason(e.target.value)} sx={{ mb: 2 }} />
          <TextField label="Password (Electronic Signature)" fullWidth size="small" type="password" required
            value={signPassword} onChange={(e) => setSignPassword(e.target.value)} />
        </DialogContent>
        <Divider />
        <DialogActions sx={{ px: 3, py: 1.5, gap: 1 }}>
          <Button onClick={() => setSignDialog({ open: false })} color="inherit" disabled={actionLoading}>Cancel</Button>
          <Button variant="contained" onClick={handleSubmitForApproval} disabled={actionLoading || !signPassword}>
            {actionLoading ? 'Submitting...' : 'Confirm & Submit'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={requalDialog.open} onClose={() => setRequalDialog({ open: false })} maxWidth="sm" fullWidth>
        <DialogTitle>Schedule Requalification</DialogTitle>
        <Divider />
        <DialogContent sx={{ pt: 2.5 }}>
          <TextField label="Reason for Change" fullWidth size="small" multiline rows={2}
            value={reason} onChange={(e) => setReason(e.target.value)} sx={{ mb: 2 }} />
          <TextField label="Scheduled Date" fullWidth size="small" type="date" required
            value={requalDate} onChange={(e) => setRequalDate(e.target.value)}
            InputLabelProps={{ shrink: true }} />
        </DialogContent>
        <Divider />
        <DialogActions sx={{ px: 3, py: 1.5, gap: 1 }}>
          <Button onClick={() => setRequalDialog({ open: false })} color="inherit" disabled={actionLoading}>Cancel</Button>
          <Button variant="contained" onClick={handleRequalSchedule} disabled={actionLoading || !requalDate}>
            {actionLoading ? 'Scheduling...' : 'Schedule Requal'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={attachDialog.open} onClose={() => setAttachDialog({ open: false })} maxWidth="sm" fullWidth>
        <DialogTitle>Upload Attachment</DialogTitle>
        <Divider />
        <DialogContent sx={{ pt: 2.5 }}>
          <Button variant="outlined" component="label">
            {attachFile ? attachFile.name : 'Choose File'}
            <input type="file" hidden onChange={(e) => setAttachFile(e.target.files?.[0] || null)} />
          </Button>
        </DialogContent>
        <Divider />
        <DialogActions sx={{ px: 3, py: 1.5, gap: 1 }}>
          <Button onClick={() => setAttachDialog({ open: false })} color="inherit" disabled={attachUploading}>Cancel</Button>
          <Button variant="contained" onClick={handleAttachUpload} disabled={attachUploading || !attachFile}>
            {attachUploading ? 'Uploading...' : 'Upload'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
