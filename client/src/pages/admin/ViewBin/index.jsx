import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Typography, Paper, Grid, Chip, Button, Divider,
  Skeleton, Alert, Tooltip, IconButton,
} from '@mui/material';
import {
  ArrowBack as ArrowBackIcon,
  Download as DownloadIcon,
  Print as PrintIcon,
  QrCode as QrCodeIcon,
  Schedule as TimelineIcon,
  NotificationsActive as AlertIcon,
  Inventory2 as BinIcon,
  FiberManualRecord as DotIcon,
  LocalShipping as LoadingIcon,
  Unarchive as UnloadingIcon,
  CleaningServices as CleaningIcon,
  VerifiedUser as QAIcon,
  HourglassEmpty as PendingIcon,
} from '@mui/icons-material';

import FormCard from '../../../components/enterprise/FormCard';
import StatusChip from '../../../components/common/StatusChip';
import useAuth from '../../../hooks/useAuth';
import binService from '../../../services/binService';
import { STATUS_LABELS, STATUS } from '../../../constants/statusLabels';
import { useBreadcrumbLabel } from '../../../contexts/BreadcrumbContext';

// ─── Helpers ────────────────────────────────────────────────────────────────

function fmtDateTime(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  return `${d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })} ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
}

function relativeTime(ts) {
  if (!ts) return '';
  const s = Math.round((Date.now() - new Date(ts).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

/**
 * Maps a bin's Current_Status to a numeric lifecycle stage.
 *
 * 1 = Awaiting Loading  (no loading has happened)
 * 2 = Loading active or completed  (loaded, awaiting / in-progress unloading)
 * 3 = Unloading completed  (awaiting / in-progress cleaning)
 * 4 = Cleaning completed   (awaiting / in-progress QA)
 * 5 = QA completed         (QA_Passed, QA_Failed, Retired, or post-QA states)
 */
function getLifecycleStage(status) {
  switch (status) {
    case STATUS.AWAITING_LOADING:
      return 1;

    case STATUS.LOADING_IN_PROGRESS:
    case STATUS.AWAITING_UNLOADING:
    case STATUS.UNLOADING_IN_PROGRESS:
      return 2;

    case STATUS.AWAITING_CLEANING:
    case STATUS.CLEANING_IN_PROGRESS:
    case STATUS.REINSPECTION_CLEANING:
      return 3;

    case STATUS.AWAITING_QA:
    case STATUS.QA_IN_PROGRESS:
    case STATUS.AWAITING_REINSPECTION:
      return 4;

    case STATUS.QA_PASSED:
    case STATUS.QA_FAILED:
    case STATUS.RETIRED:
      return 5;

    default:
      return 1;
  }
}

/**
 * Returns a human-readable label for the next operation given the current stage.
 */
function getNextOperation(stage) {
  switch (stage) {
    case 1: return 'Loading';
    case 2: return 'Unloading';
    case 3: return 'Cleaning';
    case 4: return 'QA Inspection';
    case 5: return null; // Cycle complete
    default: return null;
  }
}

// ─── Sub-components ─────────────────────────────────────────────────────────

function InfoRow({ label, value, mono }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.75, borderBottom: '1px solid', borderColor: 'divider' }}>
      <Typography sx={{ fontSize: '0.72rem', color: 'text.secondary', fontWeight: 500 }}>{label}</Typography>
      <Typography sx={{ fontSize: '0.72rem', fontWeight: 600, fontFamily: mono ? 'monospace' : undefined, textAlign: 'right' }}>
        {value || '—'}
      </Typography>
    </Box>
  );
}

function InfoSection({ title, icon, children }) {
  return (
    <FormCard title={title} subtitle={null} action={icon} sx={{ mb: 2 }}>
      {children}
    </FormCard>
  );
}

/** Shown when a lifecycle section has no data yet. */
function EmptyStageMessage({ message }) {
  return (
    <Box sx={{ py: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
      <PendingIcon sx={{ fontSize: 16, color: 'text.disabled' }} />
      <Typography sx={{ fontSize: '0.72rem', color: 'text.secondary', fontStyle: 'italic' }}>
        {message}
      </Typography>
    </Box>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────

export default function ViewBin() {
  const { user, logout } = useAuth();
  const { id } = useParams();
  const navigate = useNavigate();
  const [bin, setBin] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const res = await binService.getBin(id);
        setBin(res.data?.data || null);
      } catch (e) {
        setError(e.response?.data?.error?.message || 'Failed to load bin details');
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const getQrUrl = (path) => {
    if (!path) return null;
    return path.startsWith('http') ? path : `${window.location.origin}${path}`;
  };

  const handleDownloadQr = () => {
    if (!bin?.QR_Image) return;
    const a = document.createElement('a');
    a.href = getQrUrl(bin.QR_Image);
    a.download = `${bin.Bin_Code || bin.Bin_Number}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handlePrintQr = () => {
    if (!bin?.QR_Image) return;
    const qrSrc = getQrUrl(bin.QR_Image);
    const binCode = bin.Bin_Code || bin.Bin_Number;
    const win = window.open('', '_blank');
    win.document.write(
      `<html><head><title>QR — ${binCode}</title><style>body{display:flex;justify-content:center;align-items:center;min-height:100vh;font-family:sans-serif}img{width:200px;height:200px}.code{font-size:24px;font-weight:700;letter-spacing:2px;text-align:center;margin-top:12px;font-family:monospace}@media print{body{-webkit-print-color-adjust:exact}}</style></head><body><div><img src="${qrSrc}" /><div class="code">${binCode}</div></div><script>window.onload=function(){window.print();window.close();}<\/script></body></html>`
    );
    win.document.close();
  };

  // ── Loading / Error states ────────────────────────────────────────────────

  if (loading) {
    return (
        <Box sx={{ p: 2 }}>
          <Skeleton width={200} height={24} sx={{ mb: 2 }} />
          <Grid container spacing={2}>
            {[1, 2, 3, 4].map(i => (
              <Grid item xs={12} md={6} key={i}>
                <Skeleton variant="rounded" height={200} />
              </Grid>
            ))}
          </Grid>
        </Box>
    );
  }

  if (error || !bin) {
    return (
        <Box sx={{ p: 2 }}>
          <Alert severity="error" sx={{ mb: 2 }}>{error || 'Bin not found'}</Alert>
          <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/admin/bins')}>Back to Bin Master</Button>
        </Box>
    );
  }

  useBreadcrumbLabel(bin?.Bin_Code || bin?.Bin_Number);

  // ── Derive lifecycle context ──────────────────────────────────────────────

  const stage = getLifecycleStage(bin.Current_Status);
  const nextOp = getNextOperation(stage);
  const qrSrc = getQrUrl(bin.QR_Image);
  const statusLabel = STATUS_LABELS[bin.Current_Status] || bin.Current_Status?.replace(/_/g, ' ');

  // Presence checks — only render a section if at least one field has data
  const hasLoadingData = !!(
    bin.Loading_Material_Name || bin.Batch_Number || bin.Quantity_Loaded ||
    bin.Loaded_By_Name || bin.Loading_Start_At || bin.bay || bin.tank
  );

  const hasUnloadingData = !!(
    bin.Unloaded_By_Name || bin.Unloading_Start_At ||
    bin.Unloading_Completed_At || bin.Unloading_Condition
  );

  const hasCleaningData = !!(
    bin.Cleaned_By_Name || bin.Cleaning_Start_At || bin.Cleaning_Completed_At
  );

  // QA fields are not returned by sp_get_bin directly;
  // they would live in a separate qa property if the service is extended.
  // For now we detect them defensively.
  const hasQAData = !!(
    bin.qa?.inspectorName || bin.qa?.overallResult ||
    bin.qa?.qaCompletedAt || bin.qa?.failureReason
  );

  // ── Render ────────────────────────────────────────────────────────────────

  return (
      <Box>
        {/* Header */}
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2, flexWrap: 'wrap', gap: 1 }}>
          <Box>
            <Typography sx={{ fontWeight: 700, fontSize: '1.1rem' }}>{bin.Bin_Code || bin.Bin_Number}</Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
              <StatusChip status={bin.Current_Status} />
              <Chip
                label={bin.Is_Active ? 'Active' : 'Inactive'}
                size="small"
                color={bin.Is_Active ? 'success' : 'default'}
                variant="outlined"
                sx={{ height: 20, fontSize: '0.62rem' }}
              />
            </Box>
          </Box>
          <Button variant="outlined" size="small" startIcon={<ArrowBackIcon />} onClick={() => navigate('/admin/bins')}>
            Back
          </Button>
        </Box>

        <Grid container spacing={2}>

          {/* ── Basic Information ─────────────────────────────────────────── */}
          <Grid item xs={12} md={6}>
            <InfoSection title="Basic Information" icon={<BinIcon sx={{ fontSize: 16, color: 'primary.main' }} />}>
              <InfoRow label="Bin Code"   value={bin.Bin_Code}  mono />
              <InfoRow label="Bin Number" value={bin.Bin_Number} mono />
              <InfoRow label="Type"       value={bin.Bin_Type_Name} />
              <InfoRow label="Category"   value={bin.Bin_Category_Name} />
              <InfoRow label="Capacity"   value={bin.Capacity ? `${bin.Capacity} ${bin.Capacity_Unit || ''}` : null} />
              <InfoRow label="Status"     value={statusLabel} />
              <InfoRow label="Created By" value={bin.createdByName} />
              <InfoRow label="Created"    value={fmtDateTime(bin.Created_At)} />
              <InfoRow label="Updated"    value={fmtDateTime(bin.Updated_At)} />
            </InfoSection>
          </Grid>

          {/* ── QR Code ───────────────────────────────────────────────────── */}
          <Grid item xs={12} md={6}>
            <InfoSection title="QR Code" icon={<QrCodeIcon sx={{ fontSize: 16, color: 'primary.main' }} />}>
              <Box sx={{ textAlign: 'center', py: 1 }}>
                {qrSrc ? (
                  <Box
                    component="img"
                    src={qrSrc}
                    alt={bin.Bin_Code}
                    sx={{ width: 160, height: 160, display: 'block', mx: 'auto', borderRadius: 1, border: '1px solid', borderColor: 'divider' }}
                  />
                ) : (
                  <Box sx={{ width: 160, height: 160, mx: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px dashed', borderColor: 'warning.main', borderRadius: 2, bgcolor: '#FFF8E1' }}>
                    <Typography variant="caption" color="warning.dark">No QR Generated</Typography>
                  </Box>
                )}
                <Typography sx={{ mt: 1, fontFamily: 'monospace', fontWeight: 700, fontSize: '0.9rem', letterSpacing: 1 }}>
                  {bin.Bin_Code || bin.Bin_Number}
                </Typography>
                <Box sx={{ mt: 1.5, display: 'flex', justifyContent: 'center', gap: 1 }}>
                  <Button size="small" variant="outlined" startIcon={<DownloadIcon />} disabled={!qrSrc} onClick={handleDownloadQr}>Download</Button>
                  <Button size="small" variant="outlined" startIcon={<PrintIcon />}    disabled={!qrSrc} onClick={handlePrintQr}>Print</Button>
                </Box>
              </Box>
            </InfoSection>
          </Grid>

          {/* ── Workflow Summary ─────────────────────────────────────────── */}
          <Grid item xs={12} md={6}>
            <InfoSection title="Workflow Status" icon={<TimelineIcon sx={{ fontSize: 16, color: 'primary.main' }} />}>
              <InfoRow label="Current Stage" value={statusLabel} />
              {nextOp && (
                <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.75 }}>
                  <Typography sx={{ fontSize: '0.72rem', color: 'text.secondary', fontWeight: 500 }}>Next Operation</Typography>
                  <Chip label={nextOp} size="small" variant="outlined" color="primary" sx={{ height: 20, fontSize: '0.62rem' }} />
                </Box>
              )}
              {!nextOp && stage === 5 && (
                <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.75 }}>
                  <Typography sx={{ fontSize: '0.72rem', color: 'text.secondary', fontWeight: 500 }}>Cycle</Typography>
                  <Chip label="Complete" size="small" variant="outlined" color="success" sx={{ height: 20, fontSize: '0.62rem' }} />
                </Box>
              )}
            </InfoSection>
          </Grid>

          {/* ── Current Assignment (Loading) ─────────────────────────────── */}
          <Grid item xs={12} md={6}>
            <InfoSection title="Current Assignment" icon={<LoadingIcon sx={{ fontSize: 16, color: 'primary.main' }} />}>
              {stage === 1 ? (
                <EmptyStageMessage message="Loading information will appear after the first loading cycle." />
              ) : hasLoadingData ? (
                <>
                  <InfoRow label="Bay"             value={bin.bay  ? `${bin.bay.Bay_Code} — ${bin.bay.Bay_Name}`   : null} />
                  <InfoRow label="Tank"            value={bin.tank ? `${bin.tank.Tank_Code} — ${bin.tank.Tank_Name}` : null} />
                  <InfoRow label="Material"        value={bin.Loading_Material_Name} />
                  <InfoRow label="Batch Number"    value={bin.Batch_Number} mono />
                  <InfoRow label="Quantity Loaded" value={bin.Quantity_Loaded ? `${bin.Quantity_Loaded} ${bin.Unit_Of_Measure || ''}` : null} />
                  <InfoRow label="Loaded By"       value={bin.Loaded_By_Name} />
                  <InfoRow label="Loading Started" value={fmtDateTime(bin.Loading_Start_At)} />
                </>
              ) : (
                <EmptyStageMessage message="No loading data available for this bin." />
              )}
            </InfoSection>
          </Grid>

          {/* ── Unloading Information (stage ≥ 3) ───────────────────────── */}
          {stage >= 3 && (
            <Grid item xs={12} md={6}>
              <InfoSection title="Unloading Information" icon={<UnloadingIcon sx={{ fontSize: 16, color: 'primary.main' }} />}>
                {hasUnloadingData ? (
                  <>
                    <InfoRow label="Unloaded By"         value={bin.Unloaded_By_Name} />
                    <InfoRow label="Unloading Condition" value={bin.Unloading_Condition} />
                    <InfoRow label="Unloading Start"     value={fmtDateTime(bin.Unloading_Start_At)} />
                    <InfoRow label="Unloading End"       value={fmtDateTime(bin.Unloading_Completed_At)} />
                  </>
                ) : (
                  <EmptyStageMessage message="Unloading details are not available." />
                )}
              </InfoSection>
            </Grid>
          )}

          {/* ── Cleaning Information (stage ≥ 4) ────────────────────────── */}
          {stage >= 4 && (
            <Grid item xs={12} md={6}>
              <InfoSection title="Cleaning Information" icon={<CleaningIcon sx={{ fontSize: 16, color: 'primary.main' }} />}>
                {hasCleaningData ? (
                  <>
                    <InfoRow label="Cleaned By"       value={bin.Cleaned_By_Name} />
                    <InfoRow label="Cleaning Start"   value={fmtDateTime(bin.Cleaning_Start_At)} />
                    <InfoRow label="Cleaning End"     value={fmtDateTime(bin.Cleaning_Completed_At)} />
                  </>
                ) : (
                  <EmptyStageMessage message="Cleaning details are not available." />
                )}
              </InfoSection>
            </Grid>
          )}

          {/* ── QA Information (stage ≥ 5) ──────────────────────────────── */}
          {stage >= 5 && (
            <Grid item xs={12} md={6}>
              <InfoSection title="QA Inspection" icon={<QAIcon sx={{ fontSize: 16, color: 'primary.main' }} />}>
                {hasQAData ? (
                  <>
                    <InfoRow label="Inspector"    value={bin.qa?.inspectorName} />
                    <InfoRow label="QA Result"    value={bin.qa?.overallResult} />
                    <InfoRow label="QA Completed" value={fmtDateTime(bin.qa?.qaCompletedAt)} />
                    {bin.qa?.failureReason && (
                      <InfoRow label="Remarks" value={bin.qa.failureReason} />
                    )}
                  </>
                ) : (
                  <EmptyStageMessage message="QA inspection details are not available." />
                )}
              </InfoSection>
            </Grid>
          )}

          {/* ── Recent Timeline ──────────────────────────────────────────── */}
          <Grid item xs={12} md={6}>
            <InfoSection title="Recent Timeline" icon={<TimelineIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}>
              {(!bin.timeline || bin.timeline.length === 0) ? (
                <EmptyStageMessage message="No lifecycle activity yet." />
              ) : (
                <Box sx={{ maxHeight: 240, overflowY: 'auto' }}>
                  {bin.timeline.map((t, i) => (
                    <Box
                      key={i}
                      sx={{
                        display: 'flex', alignItems: 'center', gap: 1, py: 0.5,
                        borderBottom: i < bin.timeline.length - 1 ? '1px solid' : 'none',
                        borderColor: 'divider',
                      }}
                    >
                      <DotIcon sx={{ fontSize: 8, color: 'primary.main' }} />
                      <Box sx={{ flex: 1 }}>
                        <Typography sx={{ fontSize: '0.68rem', fontWeight: 500 }}>
                          {(t.Action_Type || '').replace(/_/g, ' ')}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.6rem' }}>
                          {t.Actor_Name || 'System'}
                        </Typography>
                      </Box>
                      <Tooltip title={fmtDateTime(t.Event_Timestamp)}>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.58rem', flexShrink: 0 }}>
                          {relativeTime(t.Event_Timestamp)}
                        </Typography>
                      </Tooltip>
                    </Box>
                  ))}
                </Box>
              )}
            </InfoSection>
          </Grid>

          {/* ── Active Alerts ─────────────────────────────────────────────── */}
          <Grid item xs={12} md={6}>
            <InfoSection title="Active Alerts" icon={<AlertIcon sx={{ fontSize: 16, color: 'warning.main' }} />}>
              {(!bin.alerts || bin.alerts.length === 0) ? (
                <Typography variant="caption" color="text.secondary">No active alerts for this bin</Typography>
              ) : (
                <Box sx={{ maxHeight: 200, overflowY: 'auto' }}>
                  {bin.alerts.map((a) => (
                    <Box key={a.Alert_ID} sx={{ py: 0.5, borderBottom: '1px solid', borderColor: 'divider' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <Chip
                          label={a.Severity}
                          size="small"
                          color={a.Severity === 'Critical' ? 'error' : 'warning'}
                          sx={{ height: 18, fontSize: '0.55rem' }}
                        />
                        <Typography sx={{ fontSize: '0.68rem', fontWeight: 500 }}>
                          {(a.Alert_Type || '').replace(/_/g, ' ')}
                        </Typography>
                      </Box>
                      <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.6rem', display: 'block', mt: 0.25 }}>
                        {a.Alert_Message}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              )}
            </InfoSection>
          </Grid>

        </Grid>
      </Box>
  );
}
