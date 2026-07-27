import { useState, useEffect, useCallback } from 'react';
import {
  Box, Grid, Typography, Button, Chip, Paper,
  IconButton, Tooltip, Avatar, Divider, LinearProgress,
} from '@mui/material';
import {
  Autorenew, CheckCircle, CleaningServices,
  Error as ErrorIcon, HourglassEmpty, MoveToInbox,
  QrCodeScanner, ArrowForward, PlayArrow,
  Timer, Refresh, NotificationsActive, Schedule,
  Warning as WarningIcon, History,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import LoadingSpinner from '../common/LoadingSpinner';
import EmptyState from '../common/EmptyState';
import dashboardService from '../../services/dashboardService';
import { STATUS_LABELS } from '../../constants/statusLabels';
import { COLORS, SHADOWS, BORDER_RADIUS } from '../../theme/tokens';
import { restoreSession, isValidSession } from '../../managers/workflowSessionManager';

// ─── Role Config ────────────────────────────────────────────────────────────
const ROLE_CONFIG = {
  Loader: { label: 'Loading', icon: <Autorenew />, color: '#3B82F6', scanPath: '/loader/scan-load', scanLabel: 'Scan & Load', awaitingStatus: 'Awaiting_Loading', inProgressStatus: 'Loading_In_Progress' },
  Unloader: { label: 'Unloading', icon: <MoveToInbox />, color: '#F59E0B', scanPath: '/unloader/scan-unload', scanLabel: 'Scan & Unload', awaitingStatus: 'Awaiting_Unloading', inProgressStatus: 'Unloading_In_Progress' },
  Cleaner: { label: 'Cleaning', icon: <CleaningServices />, color: '#14B8A6', scanPath: '/cleaner/scan-clean', scanLabel: 'Scan & Clean', awaitingStatus: 'Awaiting_Cleaning', inProgressStatus: 'Cleaning_In_Progress' },
  QA_Inspector: { label: 'QA Inspection', icon: <HourglassEmpty />, color: '#8B5CF6', scanPath: '/qa/scan-inspect', scanLabel: 'Scan & Inspect', awaitingStatus: 'Awaiting_QA', inProgressStatus: 'QA_In_Progress' },
};

// ─── Helpers ────────────────────────────────────────────────────────────────
function fmtTime(ts) {
  if (!ts) return '';
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
function fmtDuration(mins) {
  if (mins == null) return '—';
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60), r = mins % 60;
  return h < 24 ? `${h}h ${r}m` : `${Math.floor(h / 24)}d ${h % 24}h`;
}
function getStatusForRole(role) {
  const cfg = ROLE_CONFIG[role];
  return cfg ? [cfg.awaitingStatus, ...(role === 'QA_Inspector' ? ['Awaiting_Reinspection'] : []), ...(role === 'Cleaner' ? ['Reinspection_Cleaning'] : [])] : [];
}

// ─── Panel wrapper ──────────────────────────────────────────────────────────
function Panel({ title, subtitle, action, noPad, highlight, children, sx }) {
  return (
    <Paper elevation={0} sx={{
      border: highlight ? `2px solid ${highlight}` : `1px solid ${COLORS.border}`,
      borderRadius: `${BORDER_RADIUS.lg}px`, overflow: 'hidden', bgcolor: '#fff',
      height: '100%', display: 'flex', flexDirection: 'column', ...sx,
    }}>
      {(title || action) && (
        <Box sx={{
          px: { xs: 1.5, sm: 2 }, py: 1, display: 'flex', alignItems: 'center',
          justifyContent: 'space-between', borderBottom: `1px solid ${COLORS.border}`,
          bgcolor: highlight ? `${highlight}06` : COLORS.hover, minHeight: 40, gap: 1,
        }}>
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: '0.78rem', fontWeight: 700, color: COLORS.textPrimary }}>{title}</Typography>
            {subtitle && <Typography sx={{ fontSize: '0.62rem', color: COLORS.textSecondary }}>{subtitle}</Typography>}
          </Box>
          {action}
        </Box>
      )}
      <Box sx={{ flex: 1, overflow: 'auto', p: noPad ? 0 : { xs: 1.5, sm: 2 } }}>{children}</Box>
    </Paper>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION 1: Active Work / Resume Card
// ═══════════════════════════════════════════════════════════════════════════════
function ActiveWorkSection({ liveOp, savedSession, config, navigate, user }) {
  // Priority: live operation > saved session > no work
  const hasLive = !!liveOp;
  const hasSaved = !hasLive && savedSession && savedSession.binData;

  if (hasLive) {
    return (
      <Paper elevation={0} sx={{
        border: `2px solid ${config.color}`, borderRadius: `${BORDER_RADIUS.lg}px`,
        p: { xs: 2, sm: 2.5 }, bgcolor: `${config.color}05`, position: 'relative',
      }}>
        <Box sx={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, bgcolor: config.color }} />
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2 }}>
          <Avatar sx={{ bgcolor: config.color, width: 36, height: 36 }}>
            <PlayArrow sx={{ fontSize: 20 }} />
          </Avatar>
          <Box sx={{ flex: 1 }}>
            <Typography sx={{ fontSize: '0.65rem', fontWeight: 700, color: config.color, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              In Progress
            </Typography>
            <Typography sx={{ fontSize: '1.1rem', fontWeight: 700, color: COLORS.textPrimary }}>
              {liveOp.Bin_Number}
            </Typography>
          </Box>
          <Chip label={liveOp.Current_Operation || config.label} size="small"
            sx={{ bgcolor: `${config.color}18`, color: config.color, fontWeight: 700, fontSize: '0.65rem' }} />
        </Box>
        <Grid container spacing={1.5} sx={{ mb: 2 }}>
          <Grid item xs={6} sm={3}>
            <Typography sx={{ fontSize: '0.6rem', color: COLORS.textSecondary, textTransform: 'uppercase' }}>Material</Typography>
            <Typography sx={{ fontSize: '0.78rem', fontWeight: 600 }}>{liveOp.Material_Name || '—'}</Typography>
          </Grid>
          <Grid item xs={6} sm={3}>
            <Typography sx={{ fontSize: '0.6rem', color: COLORS.textSecondary, textTransform: 'uppercase' }}>Location</Typography>
            <Typography sx={{ fontSize: '0.78rem', fontWeight: 600 }}>{liveOp.Location || '—'}</Typography>
          </Grid>
          <Grid item xs={6} sm={3}>
            <Typography sx={{ fontSize: '0.6rem', color: COLORS.textSecondary, textTransform: 'uppercase' }}>Elapsed</Typography>
            <Typography sx={{ fontSize: '0.78rem', fontWeight: 600, color: liveOp.Duration_Minutes > 60 ? '#F59E0B' : COLORS.textPrimary }}>
              {fmtDuration(liveOp.Duration_Minutes)}
            </Typography>
          </Grid>
          <Grid item xs={6} sm={3}>
            <Typography sx={{ fontSize: '0.6rem', color: COLORS.textSecondary, textTransform: 'uppercase' }}>Started</Typography>
            <Typography sx={{ fontSize: '0.78rem', fontWeight: 600 }}>{fmtTime(liveOp.Started_At)}</Typography>
          </Grid>
        </Grid>
        <Button variant="contained" fullWidth onClick={() => navigate(config.scanPath)}
          sx={{ bgcolor: config.color, '&:hover': { bgcolor: config.color, filter: 'brightness(0.9)' }, minHeight: { xs: 48, sm: 44 }, fontWeight: 700, textTransform: 'none', fontSize: '0.875rem' }}>
          Resume {config.label}
        </Button>
      </Paper>
    );
  }

  if (hasSaved) {
    const bd = savedSession.binData;
    return (
      <Paper elevation={0} sx={{
        border: `2px dashed ${config.color}`, borderRadius: `${BORDER_RADIUS.lg}px`,
        p: { xs: 2, sm: 2.5 }, bgcolor: `${config.color}03`,
      }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
          <Avatar sx={{ bgcolor: `${config.color}20`, width: 36, height: 36 }}>
            <Timer sx={{ fontSize: 20, color: config.color }} />
          </Avatar>
          <Box>
            <Typography sx={{ fontSize: '0.65rem', fontWeight: 600, color: COLORS.textSecondary, textTransform: 'uppercase' }}>
              Interrupted Workflow
            </Typography>
            <Typography sx={{ fontSize: '1rem', fontWeight: 700 }}>
              {bd.Bin_Number || 'Unknown Bin'}
            </Typography>
          </Box>
        </Box>
        <Typography sx={{ fontSize: '0.75rem', color: COLORS.textSecondary, mb: 2 }}>
          You have an interrupted {savedSession.operationLabel || config.label} session. Resume to continue where you left off.
        </Typography>
        <Button variant="contained" fullWidth onClick={() => navigate(config.scanPath)}
          sx={{ bgcolor: config.color, '&:hover': { bgcolor: config.color, filter: 'brightness(0.9)' }, minHeight: { xs: 48, sm: 44 }, fontWeight: 700, textTransform: 'none' }}>
          Resume Work
        </Button>
      </Paper>
    );
  }

  // No active work — show primary CTA
  return (
    <Paper elevation={0} sx={{
      border: `1px solid ${COLORS.border}`, borderRadius: `${BORDER_RADIUS.lg}px`,
      p: { xs: 3, sm: 4 }, textAlign: 'center',
    }}>
      <Box sx={{ width: 56, height: 56, borderRadius: '50%', bgcolor: `${config.color}10`, display: 'flex', alignItems: 'center', justifyContent: 'center', mx: 'auto', mb: 2 }}>
        <QrCodeScanner sx={{ fontSize: 28, color: config.color }} />
      </Box>
      <Typography sx={{ fontSize: '1rem', fontWeight: 700, color: COLORS.textPrimary, mb: 0.5 }}>
        Ready to work
      </Typography>
      <Typography sx={{ fontSize: '0.78rem', color: COLORS.textSecondary, mb: 2.5 }}>
        Scan a bin's QR code to begin your next {config.label.toLowerCase()} task.
      </Typography>
      <Button variant="contained" startIcon={<QrCodeScanner />} onClick={() => navigate(config.scanPath)}
        sx={{ bgcolor: config.color, '&:hover': { bgcolor: config.color, filter: 'brightness(0.9)' }, minHeight: { xs: 52, sm: 48 }, fontWeight: 700, textTransform: 'none', fontSize: '0.9rem', px: 4 }}>
        {config.scanLabel}
      </Button>
    </Paper>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION 2: Task Queue (bins I can start right now)
// ═══════════════════════════════════════════════════════════════════════════════
function TaskQueue({ queue, config, navigate }) {
  if (!queue || queue.length === 0) {
    return (
      <Box sx={{ textAlign: 'center', py: 3 }}>
        <CheckCircle sx={{ fontSize: 32, color: '#22C55E', mb: 1 }} />
        <Typography sx={{ fontSize: '0.85rem', fontWeight: 600, color: COLORS.textPrimary }}>Queue empty</Typography>
        <Typography sx={{ fontSize: '0.72rem', color: COLORS.textSecondary }}>All bins in your queue have been processed.</Typography>
      </Box>
    );
  }

  return (
    <Box>
      {queue.slice(0, 10).map((item, i) => {
        const isReinspection = item.Current_Status === 'Awaiting_Reinspection' || item.Current_Status === 'Reinspection_Cleaning';
        return (
          <Box key={item.Bin_ID} sx={{
            display: 'flex', alignItems: 'center', gap: 1.5, py: 1.25, px: { xs: 1.5, sm: 2 },
            borderBottom: i < Math.min(queue.length - 1, 9) ? `1px solid ${COLORS.border}` : 'none',
            '&:hover': { bgcolor: COLORS.hover }, cursor: 'pointer', transition: 'background 0.1s',
          }}
            onClick={() => navigate(config.scanPath)}
          >
            {/* Priority indicator */}
            <Box sx={{ width: 4, height: 32, borderRadius: 2, bgcolor: isReinspection ? '#EF4444' : COLORS.border, flexShrink: 0 }} />
            {/* Main info */}
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                <Typography sx={{ fontSize: '0.82rem', fontWeight: 700, color: COLORS.textPrimary }}>{item.Bin_Number}</Typography>
                {isReinspection && <Chip label="Reinspection" size="small" color="error" sx={{ height: 18, fontSize: '0.55rem', fontWeight: 700 }} />}
              </Box>
              <Typography sx={{ fontSize: '0.68rem', color: COLORS.textSecondary, mt: 0.15 }}>
                {item.Material_Name || 'No material'}{item.Bay_Name ? ` · ${item.Bay_Name}` : ''}
              </Typography>
            </Box>
            {/* Status */}
            <Chip label={STATUS_LABELS[item.Current_Status]?.replace('Awaiting ', '') || item.Current_Status?.replace(/_/g, ' ')}
              size="small" variant="outlined"
              sx={{ height: 22, fontSize: '0.6rem', display: { xs: 'none', sm: 'flex' }, flexShrink: 0 }} />
            {/* Action */}
            <Button size="small" variant="outlined" onClick={(e) => { e.stopPropagation(); navigate(config.scanPath); }}
              sx={{ fontSize: '0.68rem', minWidth: 56, minHeight: 30, borderColor: config.color, color: config.color, fontWeight: 600, '&:hover': { bgcolor: `${config.color}08`, borderColor: config.color } }}>
              Start
            </Button>
          </Box>
        );
      })}
      {queue.length > 10 && (
        <Box sx={{ textAlign: 'center', py: 1, borderTop: `1px solid ${COLORS.border}` }}>
          <Typography sx={{ fontSize: '0.68rem', color: COLORS.textSecondary }}>
            +{queue.length - 10} more in queue
          </Typography>
        </Box>
      )}
    </Box>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION 3: Today's Activity (completed work)
// ═══════════════════════════════════════════════════════════════════════════════
function TodayActivity({ timeline, todayCount }) {
  if (!timeline || timeline.length === 0) {
    return (
      <Box sx={{ textAlign: 'center', py: 2 }}>
        <Typography sx={{ fontSize: '0.75rem', color: COLORS.textSecondary }}>No operations completed yet today.</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ position: 'relative', pl: 2.5 }}>
      <Box sx={{ position: 'absolute', left: 7, top: 6, bottom: 6, width: 2, bgcolor: COLORS.border, borderRadius: 1 }} />
      {timeline.slice(0, 10).map((ev, i) => {
        const isComplete = ev.Action_Type?.includes('COMPLETE') || ev.Action_Type?.includes('PASS');
        const isFail = ev.Action_Type?.includes('FAIL');
        const dotColor = isFail ? '#EF4444' : isComplete ? '#22C55E' : '#3B82F6';
        const label = ev.Action_Type?.replace(/_/g, ' ').replace(/^(COMPLETE|START)\s/i, '') || ev.Action_Type;
        return (
          <Box key={i} sx={{ position: 'relative', pb: 1.25, '&:last-child': { pb: 0 } }}>
            <Box sx={{ position: 'absolute', left: -17, top: 5, width: 10, height: 10, borderRadius: '50%', bgcolor: dotColor, border: '2px solid #fff', boxShadow: `0 0 0 1px ${COLORS.border}`, zIndex: 1 }} />
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Typography sx={{ fontSize: '0.75rem', fontWeight: 500, color: COLORS.textPrimary }}>{label}</Typography>
              <Typography sx={{ fontSize: '0.6rem', color: COLORS.textDisabled, flexShrink: 0 }}>
                {ev.Event_Timestamp ? fmtTime(ev.Event_Timestamp) : ''}
              </Typography>
            </Box>
            {ev.Target_Entity === 'Bin' && ev.Target_ID && (
              <Typography sx={{ fontSize: '0.65rem', color: COLORS.textSecondary }}>Bin #{ev.Target_ID}</Typography>
            )}
          </Box>
        );
      })}
    </Box>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION 4: Alerts (actionable only)
// ═══════════════════════════════════════════════════════════════════════════════
function AlertsSection({ alerts, navigate, config }) {
  if (!alerts || alerts.length === 0) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1 }}>
        <CheckCircle sx={{ color: '#22C55E', fontSize: 22 }} />
        <Typography sx={{ fontSize: '0.78rem', fontWeight: 600, color: '#22C55E' }}>All clear — no issues</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
      {alerts.slice(0, 5).map(alert => {
        const borderColor = alert.Severity === 'Critical' ? '#EF4444' : alert.Severity === 'High' ? '#F59E0B' : '#3B82F6';
        return (
          <Box key={alert.Alert_ID} sx={{
            display: 'flex', alignItems: 'center', gap: 1, py: 0.75, px: 1.25,
            borderLeft: `3px solid ${borderColor}`, borderRadius: 1, bgcolor: `${borderColor}06`,
            cursor: 'pointer', '&:hover': { bgcolor: `${borderColor}12` },
          }} onClick={() => navigate(config.scanPath)}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography sx={{ fontSize: '0.72rem', fontWeight: 600, color: COLORS.textPrimary }} noWrap>
                {alert.Alert_Type?.replace(/_/g, ' ')}
              </Typography>
              <Typography sx={{ fontSize: '0.6rem', color: COLORS.textSecondary }}>
                {alert.Alert_Message ? alert.Alert_Message.substring(0, 60) : ''}
              </Typography>
            </Box>
            <Chip label={alert.Severity} size="small"
              sx={{ height: 18, fontSize: '0.55rem', fontWeight: 700, bgcolor: `${borderColor}15`, color: borderColor }} />
          </Box>
        );
      })}
    </Box>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════
export default function OperatorDashboard({ role }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const config = ROLE_CONFIG[role] || ROLE_CONFIG.Loader;
  const [data, setData] = useState(null);
  const [liveOps, setLiveOps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchDashboard = useCallback(async () => {
    try {
      setError(null);
      const [dashRes, liveRes] = await Promise.all([
        dashboardService.getOperatorDashboard(),
        dashboardService.getLiveOperations().catch(() => ({ data: { data: [] } })),
      ]);
      setData(dashRes.data.data);
      setLiveOps(liveRes.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
    const interval = setInterval(fetchDashboard, 30000); // 30s for operational relevance
    return () => clearInterval(interval);
  }, [fetchDashboard]);

  // Find MY active operation from live ops
  const myLiveOp = liveOps.find(op =>
    op.Operator === user?.Full_Name && op.Current_Status === config.inProgressStatus
  );

  // Check for interrupted session
  const savedSession = !myLiveOp && isValidSession() ? restoreSession() : null;

  // Filter queue to only bins relevant to this role
  const roleStatuses = getStatusForRole(role);
  const myQueue = (data?.queue || []).filter(q => roleStatuses.includes(q.Current_Status));

  const m = data?.metrics || {};
  const todayStats = data?.todayStats || {};
  const ps = data?.performanceSummary || {};

  return (
      <Box sx={{ p: { xs: 1.5, sm: 2, md: 2.5 }, minHeight: '100vh' }}>

        {/* ─── Header ─────────────────────────────────────────────── */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: { xs: 2, sm: 2.5 }, flexWrap: 'wrap', gap: 1 }}>
          <Box>
            <Typography sx={{ fontSize: { xs: '1rem', sm: '1.15rem' }, fontWeight: 700, color: COLORS.textPrimary }}>
              {config.label} Workspace
            </Typography>
            <Typography sx={{ fontSize: '0.7rem', color: COLORS.textSecondary }}>
              {user?.Full_Name || 'Operator'} · {new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
            <Tooltip title="Refresh"><IconButton size="small" onClick={fetchDashboard} sx={{ border: `1px solid ${COLORS.border}` }}><Refresh sx={{ fontSize: 18 }} /></IconButton></Tooltip>
            <Button variant="contained" startIcon={<QrCodeScanner />} onClick={() => navigate(config.scanPath)}
              sx={{ bgcolor: config.color, '&:hover': { bgcolor: config.color, filter: 'brightness(0.9)' }, textTransform: 'none', fontWeight: 600, fontSize: { xs: '0.72rem', sm: '0.8rem' }, minHeight: 36, borderRadius: `${BORDER_RADIUS.sm}px`, boxShadow: 'none' }}>
              {config.scanLabel}
            </Button>
          </Box>
        </Box>

        {loading && !data && <LoadingSpinner />}
        {error && <EmptyState icon={<ErrorIcon />} title="Failed to load" message={error} actionLabel="Retry" onAction={fetchDashboard} />}

        {!loading && !error && data && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 2, sm: 2.5 } }}>

            {/* ─── Quick Stats Bar ──────────────────────────────────── */}
            <Grid container spacing={{ xs: 1, sm: 1.25 }}>
              {[
                { label: 'Pending', value: myQueue.length, color: '#F59E0B', icon: <Schedule sx={{ fontSize: 16 }} /> },
                { label: 'Completed', value: todayStats.today_count || 0, color: '#22C55E', icon: <CheckCircle sx={{ fontSize: 16 }} /> },
                { label: 'Avg Time', value: ps.avg_duration_minutes ? `${ps.avg_duration_minutes}m` : '—', color: '#8B5CF6', icon: <Timer sx={{ fontSize: 16 }} /> },
                { label: 'Alerts', value: (data.alerts || []).length, color: (data.alerts || []).length > 0 ? '#EF4444' : '#22C55E', icon: <NotificationsActive sx={{ fontSize: 16 }} /> },
              ].map(kpi => (
                <Grid item xs={3} sm={3} key={kpi.label}>
                  <Paper elevation={0} sx={{ border: `1px solid ${COLORS.border}`, borderTop: `3px solid ${kpi.color}`, borderRadius: `${BORDER_RADIUS.md}px`, p: { xs: '6px 8px', sm: '10px 14px' }, textAlign: 'center' }}>
                    <Box sx={{ color: kpi.color, display: 'flex', justifyContent: 'center', mb: 0.25 }}>{kpi.icon}</Box>
                    <Typography sx={{ fontSize: { xs: '1rem', sm: '1.2rem' }, fontWeight: 700, color: COLORS.textPrimary, lineHeight: 1 }}>{kpi.value}</Typography>
                    <Typography sx={{ fontSize: { xs: '0.55rem', sm: '0.62rem' }, color: COLORS.textSecondary, mt: 0.25 }}>{kpi.label}</Typography>
                  </Paper>
                </Grid>
              ))}
            </Grid>

            {/* ─── SECTION 1: Active Work ───────────────────────────── */}
            <ActiveWorkSection liveOp={myLiveOp} savedSession={savedSession} config={config} navigate={navigate} user={user} />

            {/* ─── SECTION 2: Task Queue ────────────────────────────── */}
            <Panel
              title={`Waiting for ${config.label}`}
              subtitle={`${myQueue.length} bin${myQueue.length !== 1 ? 's' : ''}`}
              highlight={myQueue.length > 0 ? undefined : undefined}
              action={myQueue.length > 0 && (
                <Button size="small" endIcon={<ArrowForward sx={{ fontSize: 14 }} />} onClick={() => navigate(config.scanPath)}
                  sx={{ fontSize: '0.68rem', textTransform: 'none', color: config.color, fontWeight: 600 }}>
                  Start Next
                </Button>
              )}
              noPad
            >
              <TaskQueue queue={myQueue} config={config} navigate={navigate} />
            </Panel>


            {/* ─── SECTION 3 + 4: Activity + Alerts side by side ────── */}
            <Grid container spacing={{ xs: 1.5, sm: 2 }}>
              <Grid item xs={12} sm={7}>
                <Panel
                  title="Today's Activity"
                  subtitle={`${todayStats.today_count || 0} completed`}
                  action={todayStats.today_count > 0 && (
                    <Chip label={`${todayStats.today_count}`} size="small" sx={{ bgcolor: '#22C55E18', color: '#22C55E', fontWeight: 700, fontSize: '0.65rem', height: 20 }} />
                  )}
                >
                  <TodayActivity timeline={data.activityTimeline} todayCount={todayStats.today_count} />
                </Panel>
              </Grid>
              <Grid item xs={12} sm={5}>
                <Panel
                  title="Alerts"
                  subtitle={(data.alerts || []).length > 0 ? `${data.alerts.length} needs attention` : 'None'}
                  action={(data.alerts || []).length > 0 && (
                    <Chip icon={<WarningIcon sx={{ fontSize: 12 }} />} label={data.alerts.length} size="small" color="warning" sx={{ height: 20, fontSize: '0.6rem' }} />
                  )}
                >
                  <AlertsSection alerts={data.alerts} navigate={navigate} config={config} />
                </Panel>
              </Grid>
            </Grid>

            {/* ─── SECTION 5: Performance (compact — useful but not dominant) ── */}
            <Paper elevation={0} sx={{ border: `1px solid ${COLORS.border}`, borderRadius: `${BORDER_RADIUS.lg}px`, px: { xs: 1.5, sm: 2 }, py: 1.25 }}>
              <Grid container spacing={2} alignItems="center">
                <Grid item xs={12} sm>
                  <Typography sx={{ fontSize: '0.7rem', fontWeight: 700, color: COLORS.textSecondary, textTransform: 'uppercase', letterSpacing: '0.04em', mb: { xs: 0.5, sm: 0 } }}>
                    Today's Performance
                  </Typography>
                </Grid>
                {[
                  { label: 'Fastest', value: `${ps.fastest_op_minutes || 0}m`, color: '#22C55E' },
                  { label: 'Average', value: `${ps.avg_duration_minutes || 0}m` },
                  { label: 'Slowest', value: `${ps.slowest_op_minutes || 0}m`, color: '#EF4444' },
                  { label: 'Total Time', value: ps.total_working_minutes ? `${Math.floor(ps.total_working_minutes / 60)}h ${ps.total_working_minutes % 60}m` : '0h' },
                ].map(s => (
                  <Grid item xs={3} sm="auto" key={s.label} sx={{ textAlign: 'center' }}>
                    <Typography sx={{ fontSize: '0.95rem', fontWeight: 700, color: s.color || COLORS.textPrimary }}>{s.value}</Typography>
                    <Typography sx={{ fontSize: '0.58rem', color: COLORS.textSecondary }}>{s.label}</Typography>
                  </Grid>
                ))}
              </Grid>
            </Paper>

          </Box>
        )}
      </Box>
  );
}
