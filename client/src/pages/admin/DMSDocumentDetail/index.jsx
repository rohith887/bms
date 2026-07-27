import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Typography, Paper, Tabs, Tab, Chip, Button, Grid, Alert,
  Dialog, DialogTitle, DialogContent, DialogActions, TextField,
  Radio, RadioGroup, FormControlLabel, FormControl, FormLabel,
  Drawer, IconButton, Divider, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TablePagination, Skeleton,
  Tooltip, List, ListItem, ListItemText, ListItemIcon,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import CompareArrowsIcon from '@mui/icons-material/CompareArrows';
import RestoreIcon from '@mui/icons-material/Restore';
import AddIcon from '@mui/icons-material/Add';
import HistoryIcon from '@mui/icons-material/History';
import EventNoteIcon from '@mui/icons-material/EventNote';
import RateReviewIcon from '@mui/icons-material/RateReview';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import DeleteIcon from '@mui/icons-material/Delete';
import PageHeader from '../../../components/common/PageHeader';
import EmptyState from '../../../components/common/EmptyState';
import useAuth from '../../../hooks/useAuth';
import documentService from '../../../services/documentService';
import userService from '../../../services/userService';

const STATUS_COLORS = { DRAFT:'default', UNDER_REVIEW:'info', PENDING_APPROVAL:'warning', EFFECTIVE:'success', SUPERSEDED:'secondary', ARCHIVED:'default', APPROVED:'success' };
const REVIEWER_STATUS_COLORS = { PENDING:'default', IN_PROGRESS:'info', APPROVED:'success', REJECTED:'error', SKIPPED:'secondary', RETURNED_FOR_REVISION:'warning' };
const VERSION_STATUS_COLORS = { DRAFT:'default', UNDER_REVIEW:'info', APPROVED:'success', EFFECTIVE:'success', SUPERSEDED:'secondary', ARCHIVED:'default' };
const VERSION_BADGE_COLORS = { current: 'primary', effective: 'success', superseded: 'secondary', draft: 'default' };

function DetailRow({ label, value }) {
  return (
    <Grid item xs={12} sm={6} md={4}>
      <Typography variant="caption" color="text.secondary">{label}</Typography>
      <Typography variant="body2">{value || '\u2014'}</Typography>
    </Grid>
  );
}

function VersionSkeleton() {
  return (
    <Box sx={{ p: 3 }}>
      <Skeleton variant="rounded" width={300} height={24} sx={{ mb: 2 }} />
      <Skeleton variant="rounded" width="100%" height={48} sx={{ mb: 1 }} />
      <Skeleton variant="rounded" width="100%" height={48} sx={{ mb: 1 }} />
      <Skeleton variant="rounded" width="100%" height={48} sx={{ mb: 1 }} />
      <Skeleton variant="rounded" width="100%" height={48} />
    </Box>
  );
}

export default function DMSDocumentDetail() {
  const { user, logout } = useAuth();
  const { documentId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState(0);
  const [dialog, setDialog] = useState(null);
  const [dialogData, setDialogData] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [versionDrawer, setVersionDrawer] = useState(null);
  const [versionPage, setVersionPage] = useState(0);
  const [versionRowsPerPage, setVersionRowsPerPage] = useState(25);
  const [versionsData, setVersionsData] = useState(null);
  const [versionsLoading, setVersionsLoading] = useState(false);
  const [historyData, setHistoryData] = useState(null);
  const [reviewers, setReviewers] = useState([]);
  const [reviewersLoading, setReviewersLoading] = useState(false);
  const [allUsers, setAllUsers] = useState([]);

  const fetchDoc = useCallback(() => {
    documentService.getDocument(documentId)
      .then(res => setData(res.data?.data))
      .catch(() => navigate('/admin/documents/repository'))
      .finally(() => setLoading(false));
  }, [documentId, navigate]);

  useEffect(() => { fetchDoc(); }, [fetchDoc]);

  const fetchVersions = useCallback((page, pageSize) => {
    setVersionsLoading(true);
    documentService.listVersions(documentId, { page: page + 1, pageSize })
      .then(res => setVersionsData(res.data?.data))
      .catch(() => {})
      .finally(() => setVersionsLoading(false));
  }, [documentId]);

  useEffect(() => {
    userService.listUsers({ pageSize: 500 })
      .then(res => setAllUsers(res.data?.data?.rows || res.data?.data || []))
      .catch(() => {});
  }, []);

  const fetchReviewers = useCallback(() => {
    setReviewersLoading(true);
    documentService.listReviewers(documentId)
      .then(res => setReviewers(res.data?.data || []))
      .catch(() => {})
      .finally(() => setReviewersLoading(false));
  }, [documentId]);

  useEffect(() => {
    if (tab === 1) {
      fetchVersions(versionPage, versionRowsPerPage);
      documentService.getVersionHistory(documentId)
        .then(res => setHistoryData(res.data?.data))
        .catch(() => {});
    }
    if (tab === 3) {
      fetchReviewers();
    }
  }, [tab, documentId, versionPage, versionRowsPerPage, fetchVersions, fetchReviewers]);

  const handleAction = async () => {
    setError('');
    try {
      switch (dialog) {
        case 'review': await documentService.submitForReview(documentId, dialogData); break;
        case 'approval': await documentService.submitForApproval(documentId, dialogData); break;
        case 'effective': await documentService.makeEffective(documentId, dialogData); break;
        case 'archive': await documentService.archive(documentId, dialogData); break;
        case 'createVersion':
          await documentService.createVersion(documentId, dialogData);
          break;
        case 'restoreVersion':
          await documentService.restoreVersion(documentId, { restoreVersionId: dialogData.restoreVersionId, reason: dialogData.reason });
          break;
        case 'compareVersions':
          await documentService.compareVersions(documentId, { versionIdA: dialogData.versionIdA, versionIdB: dialogData.versionIdB });
          break;
      }
      setDialog(null); setDialogData({}); fetchDoc();
      if (tab === 1) fetchVersions(versionPage, versionRowsPerPage);
    } catch (e) { setError(e.response?.data?.error?.message || 'Action failed'); }
  };

  const handleOpenVersionDrawer = async (version) => {
    try {
      const res = await documentService.getVersion(version.Version_ID || version.versionId);
      setVersionDrawer(res.data?.data);
    } catch {
      setVersionDrawer(version);
    }
  };

  if (loading || !data) {
    return <Box sx={{ p: 3 }}><Typography>Loading...</Typography></Box>;
  }

  const d = data.document;
  const actions = [];
  if (d.Status === 'DRAFT' || d.Status === 'REVISION') actions.push({ key: 'review', label: 'Submit for Review' });
  if (d.Status === 'UNDER_REVIEW') actions.push({ key: 'approval', label: 'Submit for Approval' });
  if (d.Status === 'PENDING_APPROVAL') actions.push({ key: 'effective', label: 'Make Effective' });
  if (d.Status === 'EFFECTIVE' || d.Status === 'SUPERSEDED') actions.push({ key: 'archive', label: 'Archive' });

  const canCreateVersion = ['DRAFT', 'REVISION', 'EFFECTIVE', 'UNDER_REVIEW'].includes(d.Status);

  const versionColumns = [
    { key: 'Version_Label', label: 'Version', minWidth: 80, render: (r) => (
      <Chip label={r.Version_Label} size="small" color={r.Is_Current ? 'primary' : VERSION_STATUS_COLORS[r.Status] || 'default'} variant={r.Is_Current ? 'filled' : 'outlined'} />
    )},
    { key: 'Status', label: 'Status', minWidth: 100, render: (r) => (
      <Chip label={r.Status} size="small" color={VERSION_STATUS_COLORS[r.Status] || 'default'} variant="outlined" />
    )},
    { key: 'Change_Description', label: 'Change', minWidth: 200, render: (r) => (
      <Typography variant="body2" sx={{ maxWidth: 250, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {r.Change_Description || '\u2014'}
      </Typography>
    )},
    { key: 'Created_By_Name', label: 'Created By', minWidth: 120 },
    { key: 'Created_At', label: 'Date', minWidth: 150, render: (r) => r.Created_At ? new Date(r.Created_At).toLocaleString() : '\u2014' },
    { key: 'actions', label: 'Actions', minWidth: 160, align: 'right', render: (r) => (
      <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'flex-end' }}>
        <Tooltip title="View Details"><IconButton size="small" onClick={(e) => { e.stopPropagation(); handleOpenVersionDrawer(r); }}><HistoryIcon fontSize="small" /></IconButton></Tooltip>
        {r.Status !== 'SUPERSEDED' && r.Status !== 'ARCHIVED' && (
          <Tooltip title="Restore"><IconButton size="small" onClick={(e) => { e.stopPropagation(); setDialog('restoreVersion'); setDialogData({ restoreVersionId: r.Version_ID }); setError(''); }}><RestoreIcon fontSize="small" /></IconButton></Tooltip>
        )}
      </Box>
    )},
  ];

  return (
    <Box>
      <PageHeader title={d.Document_Number} subtitle={d.Title} />
        <Box sx={{ display: 'flex', gap: 1, mb: 2, alignItems: 'center', flexWrap: 'wrap' }}>
          <Chip label={d.Status} color={STATUS_COLORS[d.Status] || 'default'} />
          <Chip label={`v${d.Major_Version}.${d.Minor_Version}`} variant="outlined" size="small" color="primary" />
          <Chip label={(d.Document_Type || '').replace(/_/g, ' ')} variant="outlined" size="small" />
          {canCreateVersion && !['SUPERSEDED', 'ARCHIVED'].includes(d.Status) && (
            <Button variant="outlined" size="small" startIcon={<AddIcon />} onClick={() => { setDialog('createVersion'); setDialogData({}); setError(''); }}>
              New Version
            </Button>
          )}
          {actions.map(a => (
            <Button key={a.key} variant="contained" size="small" onClick={() => { setDialog(a.key); setDialogData({}); setError(''); }}>{a.label}</Button>
          ))}
        </Box>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Paper sx={{ mb: 2 }}>
          <Tabs value={tab} onChange={(_, v) => setTab(v)}>
            <Tab label="Details" />
            <Tab label={`Versions (${data.versions?.length || 0})`} />
            <Tab label="Timeline" />
            <Tab label="Reviewers" />
          </Tabs>
        </Paper>

        {tab === 0 && (
          <Paper sx={{ p: 3 }}>
            <Grid container spacing={2}>
              <DetailRow label="Document Number" value={d.Document_Number} />
              <DetailRow label="Type" value={(d.Document_Type || '').replace(/_/g, ' ')} />
              <DetailRow label="Category" value={d.Category_Name} />
              <DetailRow label="Department" value={d.Department} />
              <DetailRow label="Confidentiality" value={d.Confidentiality} />
              <DetailRow label="Owner" value={d.Owner_Name} />
              <DetailRow label="Author" value={d.Author_Name} />
              <DetailRow label="Effective Date" value={d.Effective_Date ? new Date(d.Effective_Date).toLocaleDateString() : '\u2014'} />
              <DetailRow label="Expiry / Review Due" value={d.Next_Review_Date ? new Date(d.Next_Review_Date).toLocaleDateString() : '\u2014'} />
              <DetailRow label="Review Period" value={d.Review_Period_Days ? `${d.Review_Period_Days} days` : '\u2014'} />
              <DetailRow label="Created" value={d.Created_At ? new Date(d.Created_At).toLocaleString() : '\u2014'} />
              <DetailRow label="Created By" value={d.Created_By_Name} />
              {d.Description && <Grid item xs={12}><Typography variant="caption" color="text.secondary">Description</Typography><Typography variant="body2">{d.Description}</Typography></Grid>}
              {d.Purpose && <Grid item xs={12}><Typography variant="caption" color="text.secondary">Purpose</Typography><Typography variant="body2">{d.Purpose}</Typography></Grid>}
              {d.Scope && <Grid item xs={12}><Typography variant="caption" color="text.secondary">Scope</Typography><Typography variant="body2">{d.Scope}</Typography></Grid>}
              {data.tags?.length > 0 && <Grid item xs={12}><Typography variant="caption" color="text.secondary">Tags</Typography><Box sx={{ display: 'flex', gap: 0.5, mt: 0.5, flexWrap: 'wrap' }}>{data.tags.map(t => <Chip key={t} label={t} size="small" />)}</Box></Grid>}
            </Grid>
          </Paper>
        )}

        {tab === 1 && (
          <Box>
            {/* Current Version Card */}
            {d.Current_Version_ID && (
              <Paper sx={{ p: 2, mb: 2, display: 'flex', alignItems: 'center', gap: 2, bgcolor: 'primary.main', color: 'primary.contrastText' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Chip label={`v${d.Major_Version}.${d.Minor_Version}`} size="small" sx={{ color: 'primary.contrastText', borderColor: 'primary.contrastText', fontWeight: 700 }} variant="outlined" />
                  <Typography variant="body2" fontWeight={600}>Current Version</Typography>
                </Box>
                <Typography variant="caption" sx={{ opacity: 0.8 }}>Effective: {d.Effective_Date ? new Date(d.Effective_Date).toLocaleDateString() : 'Not set'}</Typography>
                <Box sx={{ flex: 1 }} />
                <Button size="small" variant="contained" color="secondary" startIcon={<CompareArrowsIcon />}
                  onClick={() => {
                    const currentVer = data.versions?.find(v => v.Is_Current);
                    const prevVer = data.versions?.filter(v => !v.Is_Current)?.[0];
                    if (currentVer && prevVer) {
                      setDialog('compareVersions');
                      setDialogData({ versionIdA: prevVer.Version_ID, versionIdB: currentVer.Version_ID });
                      setError('');
                    }
                  }}>
                  Compare
                </Button>
              </Paper>
            )}

            {/* Version History Table */}
            {versionsLoading ? <VersionSkeleton /> : (
              versionsData?.rows?.length > 0 ? (
                <Paper>
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          {versionColumns.map(col => (
                            <TableCell key={col.key} align={col.align || 'left'} sx={{ minWidth: col.minWidth, fontWeight: 600, fontSize: '0.75rem', whiteSpace: 'nowrap' }}>
                              {col.label}
                            </TableCell>
                          ))}
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {versionsData.rows.map(v => (
                          <TableRow key={v.Version_ID} hover sx={{ cursor: 'pointer' }} onClick={() => handleOpenVersionDrawer(v)}>
                            {versionColumns.map(col => (
                              <TableCell key={col.key} align={col.align || 'left'} sx={{ py: 0.75, fontSize: '0.8125rem' }}>
                                {col.render ? col.render(v) : (v[col.key] != null ? String(v[col.key]) : '\u2014')}
                              </TableCell>
                            ))}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                  <TablePagination
                    component="div"
                    count={versionsData?.totalCount || 0}
                    page={versionPage}
                    onPageChange={(_, p) => setVersionPage(p)}
                    rowsPerPage={versionRowsPerPage}
                    onRowsPerPageChange={(e) => { setVersionRowsPerPage(parseInt(e.target.value, 10)); setVersionPage(0); }}
                    rowsPerPageOptions={[10, 25, 50, 100]}
                  />
                </Paper>
              ) : (
                <EmptyState title="No Versions" message="This document has no version history yet." />
              )
            )}

            {/* Version Timeline */}
            {historyData?.timeline?.length > 0 && (
              <Paper sx={{ mt: 2, p: 2 }}>
                <Typography variant="subtitle2" sx={{ mb: 1, display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <EventNoteIcon fontSize="small" /> Version Timeline
                </Typography>
                <List dense>
                  {historyData.timeline.slice(0, 10).map(t => (
                    <ListItem key={t.Timeline_ID} sx={{ px: 0 }}>
                      <ListItemIcon sx={{ minWidth: 28 }}>
                        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: t.Action.includes('VERSION') ? 'primary.main' : 'grey.400' }} />
                      </ListItemIcon>
                      <ListItemText
                        primary={t.Action.replace(/_/g, ' ')}
                        secondary={`${t.Performed_By_Name || ''} ${t.Performed_At ? new Date(t.Performed_At).toLocaleString() : ''}`}
                        primaryTypographyProps={{ variant: 'body2', fontWeight: 500 }}
                        secondaryTypographyProps={{ variant: 'caption' }}
                      />
                    </ListItem>
                  ))}
                </List>
              </Paper>
            )}
          </Box>
        )}

        {tab === 2 && (
          <Paper sx={{ p: 3 }}>
            {(data.timeline || []).length === 0 ? <Typography color="text.secondary">No timeline entries</Typography> : (
              <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0 }}>
                {data.timeline.map(t => (
                  <Box component="li" key={t.Timeline_ID} sx={{ mb: 1.5, pb: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography variant="body2" fontWeight={600}>{t.Action.replace(/_/g, ' ')}</Typography>
                      {t.Version_ID && <Chip label={`v${(data.versions || []).find(v => v.Version_ID === t.Version_ID)?.Version_Label || ''}`} size="small" variant="outlined" />}
                    </Box>
                    <Typography variant="caption" color="text.secondary">
                      {t.From_Status || '\u2014'} \u2192 {t.To_Status} | {t.Performed_By_Name} | {t.Performed_At ? new Date(t.Performed_At).toLocaleString() : ''}
                    </Typography>
                    {t.Reason && <Typography variant="body2" sx={{ mt: 0.5 }}>{t.Reason}</Typography>}
                  </Box>
                ))}
              </Box>
            )}
          </Paper>
        )}

        {tab === 3 && (
          <Box>
            {['DRAFT', 'REVISION', 'UNDER_REVIEW'].includes(d.Status) && (
              <Button variant="contained" size="small" startIcon={<PersonAddIcon />} sx={{ mb: 2 }}
                onClick={() => { setDialog('assignReviewer'); setDialogData({}); setError(''); }}>
                Assign Reviewer
              </Button>
            )}
            {reviewersLoading ? (
              <Typography color="text.secondary">Loading reviewers...</Typography>
            ) : reviewers.length === 0 ? (
              <EmptyState title="No Reviewers Assigned" message="Assign reviewers to begin the document review process." />
            ) : (
              <Paper>
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem' }}>Reviewer</TableCell>
                        <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem' }}>Role</TableCell>
                        <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem' }}>Review Type</TableCell>
                        <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem' }}>Order</TableCell>
                        <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem' }}>Status</TableCell>
                        <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem' }}>Comments</TableCell>
                        <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem' }}>Due Date</TableCell>
                        <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem' }}>Reviewed At</TableCell>
                        <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem' }} align="right">Actions</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {reviewers.map(r => (
                        <TableRow key={r.Reviewer_ID} hover>
                          <TableCell sx={{ py: 0.75, fontSize: '0.8125rem' }}>{r.Reviewer_Name}</TableCell>
                          <TableCell sx={{ py: 0.75, fontSize: '0.8125rem' }}>{r.Reviewer_Role || '\u2014'}</TableCell>
                          <TableCell sx={{ py: 0.75, fontSize: '0.8125rem' }}>
                            <Chip label={r.Review_Type.replace(/_/g, ' ')} size="small" variant="outlined" />
                          </TableCell>
                          <TableCell sx={{ py: 0.75, fontSize: '0.8125rem' }}>{r.Review_Order}</TableCell>
                          <TableCell sx={{ py: 0.75, fontSize: '0.8125rem' }}>
                            <Chip label={r.Status} size="small" color={REVIEWER_STATUS_COLORS[r.Status] || 'default'} />
                          </TableCell>
                          <TableCell sx={{ py: 0.75, fontSize: '0.8125rem', maxWidth: 200 }}>
                            <Typography variant="body2" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {r.Comments || '\u2014'}
                            </Typography>
                          </TableCell>
                          <TableCell sx={{ py: 0.75, fontSize: '0.8125rem' }}>
                            {r.Due_Date ? new Date(r.Due_Date).toLocaleDateString() : '\u2014'}
                          </TableCell>
                          <TableCell sx={{ py: 0.75, fontSize: '0.8125rem' }}>
                            {r.Reviewed_At ? new Date(r.Reviewed_At).toLocaleString() : '\u2014'}
                          </TableCell>
                          <TableCell sx={{ py: 0.75, fontSize: '0.8125rem' }} align="right">
                            {['PENDING', 'IN_PROGRESS'].includes(r.Status) && (
                              <Tooltip title="Remove Reviewer">
                                <IconButton size="small" color="error"
                                  onClick={() => { setDialog('removeReviewer'); setDialogData({ reviewerId: r.Reviewer_ID }); setError(''); }}>
                                  <DeleteIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Paper>
            )}
          </Box>
        )}

        {/* Lifecycle Dialogs */}
        <Dialog open={dialog === 'review' || dialog === 'approval' || dialog === 'effective' || dialog === 'archive'} onClose={() => setDialog(null)} maxWidth="sm" fullWidth>
          <DialogTitle>
            {dialog === 'review' && 'Submit for Review'}
            {dialog === 'approval' && 'Submit for Approval'}
            {dialog === 'effective' && 'Make Effective'}
            {dialog === 'archive' && 'Archive Document'}
          </DialogTitle>
          <DialogContent>
            {dialog === 'approval' && (
              <TextField fullWidth label="Electronic Signature Password" type="password" sx={{ mt: 2 }}
                value={dialogData.signaturePassword || ''} onChange={(e) => setDialogData(d => ({ ...d, signaturePassword: e.target.value }))} />
            )}
            <TextField fullWidth label="Reason" multiline minRows={2} sx={{ mt: 2 }}
              value={dialogData.reason || ''} onChange={(e) => setDialogData(d => ({ ...d, reason: e.target.value }))} />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDialog(null)}>Cancel</Button>
            <Button variant="contained" onClick={handleAction}>Confirm</Button>
          </DialogActions>
        </Dialog>

        {/* Create Version Dialog */}
        <Dialog open={dialog === 'createVersion'} onClose={() => setDialog(null)} maxWidth="sm" fullWidth>
          <DialogTitle>Create New Version</DialogTitle>
          <DialogContent>
            <FormControl sx={{ mt: 2, mb: 2 }}>
              <FormLabel>Version Type</FormLabel>
              <RadioGroup row value={dialogData.isMajor ? 'major' : 'minor'} onChange={(e) => setDialogData(d => ({ ...d, isMajor: e.target.value === 'major' }))}>
                <FormControlLabel value="minor" control={<Radio />} label={`Minor (v${d.Major_Version}.${(d.Minor_Version || 0) + 1})`} />
                <FormControlLabel value="major" control={<Radio />} label={`Major (v${(d.Major_Version || 1) + 1}.0)`} />
              </RadioGroup>
            </FormControl>
            <TextField fullWidth label="Change Description" multiline minRows={2} sx={{ mb: 2 }}
              value={dialogData.changeDescription || ''} onChange={(e) => setDialogData(d => ({ ...d, changeDescription: e.target.value }))} />
            <TextField fullWidth label="Revision Reason (GMP)" multiline minRows={2}
              value={dialogData.revisionReason || ''} onChange={(e) => setDialogData(d => ({ ...d, revisionReason: e.target.value }))}
              placeholder="Why is this revision needed?" />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDialog(null)}>Cancel</Button>
            <Button variant="contained" onClick={handleAction}>Create Version</Button>
          </DialogActions>
        </Dialog>

        {/* Restore Version Dialog */}
        <Dialog open={dialog === 'restoreVersion'} onClose={() => setDialog(null)} maxWidth="sm" fullWidth>
          <DialogTitle>Restore Previous Version</DialogTitle>
          <DialogContent>
            <Alert severity="info" sx={{ mb: 2 }}>
              Restoring will create a new draft version based on the selected version. The current version history will be preserved.
            </Alert>
            <TextField fullWidth label="Reason for Restore" multiline minRows={2}
              value={dialogData.reason || ''} onChange={(e) => setDialogData(d => ({ ...d, reason: e.target.value }))} />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDialog(null)}>Cancel</Button>
            <Button variant="contained" color="warning" onClick={handleAction}>Restore Version</Button>
          </DialogActions>
        </Dialog>

        {/* Compare Versions Dialog */}
        <Dialog open={dialog === 'compareVersions'} onClose={() => setDialog(null)} maxWidth="md" fullWidth>
          <DialogTitle>Compare Versions</DialogTitle>
          <DialogContent>
            <Box sx={{ display: 'flex', gap: 2, mt: 2, mb: 2 }}>
              <TextField select label="Version A" fullWidth value={dialogData.versionIdA || ''}
                onChange={(e) => setDialogData(d => ({ ...d, versionIdA: parseInt(e.target.value) }))}
                SelectProps={{ native: true }}>
                <option value="">Select...</option>
                {(data.versions || []).map(v => (
                  <option key={v.Version_ID} value={v.Version_ID}>{v.Version_Label} - {v.Status}</option>
                ))}
              </TextField>
              <TextField select label="Version B" fullWidth value={dialogData.versionIdB || ''}
                onChange={(e) => setDialogData(d => ({ ...d, versionIdB: parseInt(e.target.value) }))}
                SelectProps={{ native: true }}>
                <option value="">Select...</option>
                {(data.versions || []).map(v => (
                  <option key={v.Version_ID} value={v.Version_ID}>{v.Version_Label} - {v.Status}</option>
                ))}
              </TextField>
            </Box>
            <Box sx={{ display: 'flex', gap: 2 }}>
              <Button variant="contained" onClick={handleAction} disabled={!dialogData.versionIdA || !dialogData.versionIdB}>
                <CompareArrowsIcon sx={{ mr: 0.5 }} /> Compare
              </Button>
            </Box>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDialog(null)}>Close</Button>
          </DialogActions>
        </Dialog>

        {/* Assign Reviewer Dialog */}
        <Dialog open={dialog === 'assignReviewer'} onClose={() => setDialog(null)} maxWidth="sm" fullWidth>
          <DialogTitle>Assign Reviewer</DialogTitle>
          <DialogContent>
            <TextField select label="Reviewer" fullWidth sx={{ mt: 2, mb: 2 }}
              value={dialogData.reviewerUserId || ''} onChange={(e) => setDialogData(d => ({ ...d, reviewerUserId: parseInt(e.target.value) }))}
              SelectProps={{ native: true }}>
              <option value="">Select user...</option>
              {(allUsers || []).map(u => (
                <option key={u.User_ID} value={u.User_ID}>{u.Full_Name} ({u.Role || ''})</option>
              ))}
            </TextField>
            <TextField select label="Review Type" fullWidth sx={{ mb: 2 }}
              value={dialogData.reviewType || 'TECHNICAL'} onChange={(e) => setDialogData(d => ({ ...d, reviewType: e.target.value }))}
              SelectProps={{ native: true }}>
              <option value="TECHNICAL">Technical</option>
              <option value="QA">QA</option>
              <option value="REGULATORY">Regulatory</option>
              <option value="DEPARTMENT_HEAD">Department Head</option>
              <option value="SME">Subject Matter Expert</option>
            </TextField>
            <TextField label="Review Order" type="number" fullWidth sx={{ mb: 2 }}
              value={dialogData.reviewOrder || 1} onChange={(e) => setDialogData(d => ({ ...d, reviewOrder: parseInt(e.target.value) || 1 }))} />
            <TextField label="Due Date" type="date" fullWidth InputLabelProps={{ shrink: true }}
              value={dialogData.dueDate || ''} onChange={(e) => setDialogData(d => ({ ...d, dueDate: e.target.value }))} />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDialog(null)}>Cancel</Button>
            <Button variant="contained" onClick={handleAction} disabled={!dialogData.reviewerUserId}>Assign</Button>
          </DialogActions>
        </Dialog>

        {/* Remove Reviewer Dialog */}
        <Dialog open={dialog === 'removeReviewer'} onClose={() => setDialog(null)} maxWidth="sm" fullWidth>
          <DialogTitle>Remove Reviewer</DialogTitle>
          <DialogContent>
            <Alert severity="warning">Are you sure you want to remove this reviewer? This action cannot be undone.</Alert>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDialog(null)}>Cancel</Button>
            <Button variant="contained" color="error" onClick={handleAction}>Remove</Button>
          </DialogActions>
        </Dialog>

        {/* Version Details Drawer */}
        <Drawer anchor="right" open={!!versionDrawer} onClose={() => setVersionDrawer(null)}
          PaperProps={{ sx: { width: { xs: '100%', sm: 450 } } }}>
          {versionDrawer && (
            <Box sx={{ p: 2 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography variant="h6">Version {versionDrawer.Version_Label}</Typography>
                <IconButton onClick={() => setVersionDrawer(null)}><CloseIcon /></IconButton>
              </Box>
              <Divider sx={{ mb: 2 }} />
              <Grid container spacing={2}>
                <Grid item xs={6}>
                  <Typography variant="caption" color="text.secondary">Status</Typography>
                  <Chip label={versionDrawer.Status} size="small" color={VERSION_STATUS_COLORS[versionDrawer.Status] || 'default'} variant="outlined" />
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="caption" color="text.secondary">Current</Typography>
                  <Typography variant="body2">{versionDrawer.Is_Current ? 'Yes' : 'No'}</Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="caption" color="text.secondary">Created By</Typography>
                  <Typography variant="body2">{versionDrawer.Created_By_Name}</Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="caption" color="text.secondary">Created At</Typography>
                  <Typography variant="body2">{versionDrawer.Created_At ? new Date(versionDrawer.Created_At).toLocaleString() : '\u2014'}</Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="caption" color="text.secondary">Effective Date</Typography>
                  <Typography variant="body2">{versionDrawer.Effective_Date ? new Date(versionDrawer.Effective_Date).toLocaleDateString() : '\u2014'}</Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="caption" color="text.secondary">Approved By</Typography>
                  <Typography variant="body2">{versionDrawer.Approved_By_Name || '\u2014'}</Typography>
                </Grid>
                {versionDrawer.Restored_From_Label && (
                  <Grid item xs={12}>
                    <Typography variant="caption" color="text.secondary">Restored From</Typography>
                    <Typography variant="body2">Version {versionDrawer.Restored_From_Label}</Typography>
                  </Grid>
                )}
                {versionDrawer.Superseded_By_Label && (
                  <Grid item xs={12}>
                    <Typography variant="caption" color="text.secondary">Superseded By</Typography>
                    <Typography variant="body2">Version {versionDrawer.Superseded_By_Label}</Typography>
                  </Grid>
                )}
              </Grid>
              {versionDrawer.Change_Description && (
                <Box sx={{ mt: 2 }}>
                  <Typography variant="caption" color="text.secondary">Change Description</Typography>
                  <Typography variant="body2">{versionDrawer.Change_Description}</Typography>
                </Box>
              )}
              {versionDrawer.Revision_Reason && (
                <Box sx={{ mt: 2 }}>
                  <Typography variant="caption" color="text.secondary">Revision Reason</Typography>
                  <Typography variant="body2">{versionDrawer.Revision_Reason}</Typography>
                </Box>
              )}
              {versionDrawer.Version_Notes && (
                <Box sx={{ mt: 2 }}>
                  <Typography variant="caption" color="text.secondary">Notes</Typography>
                  <Typography variant="body2">{versionDrawer.Version_Notes}</Typography>
                </Box>
              )}
            </Box>
          )}
        </Drawer>
    </Box>
  );
}
