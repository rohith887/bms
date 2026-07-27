import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Grid, Chip, Paper, Typography, Skeleton, CircularProgress,
  Tooltip, IconButton, Button, Alert, Collapse, TextField, MenuItem,
  InputAdornment, FormControl, InputLabel, Select,
} from '@mui/material';
import {
  Lock as LockIcon, Devices as DevicesIcon, ErrorOutline as ErrorIcon,
  Key as KeyIcon, CheckCircle as CheckCircleIcon, WarningAmber as WarningIcon,
  GppMaybe as RiskIcon, VerifiedUser as ShieldIcon, GppGood as ComplianceIcon,
  Refresh as RefreshIcon, Search as SearchIcon,
  OpenInNew as OpenIcon,
  FilterList as FilterListIcon, ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon, Clear as ClearIcon,
} from '@mui/icons-material';

import DataTable from '../../../components/common/DataTable';
import PageHeader from '../../../components/common/PageHeader';
import ConfirmationDialog from '../../../components/common/ConfirmationDialog';
import DeviceCell from '../../../components/common/DeviceCell';
import SessionAuditDrawer from '../../../components/common/SessionAuditDrawer';
import securityService from '../../../services/securityService';
import authSessionService from '../../../services/authSessionService';
import useAuth from '../../../hooks/useAuth';
import { COLORS, SEMANTIC_STATES } from '../../../theme/tokens';
import {
  SESSION_STATUS_CONFIG, formatShortDate, formatFullTimestamp, formatRelative,
  normalizeIP, formatDuration,
} from '../../../utils/sessionHelpers';

// ─── Helpers ─────────────────────────────────────────────────────────────────

const isPasswordExpiring = (p) => {
  if (p.Must_Change_Password) return true;
  if (!p.Password_Changed_At) return true;
  const days = Math.floor((Date.now() - new Date(p.Password_Changed_At).getTime()) / 86400000);
  return days >= 80;
};

const isPasswordExpired = (p) => {
  if (p.Must_Change_Password) return true;
  if (!p.Password_Changed_At) return true;
  const days = Math.floor((Date.now() - new Date(p.Password_Changed_At).getTime()) / 86400000);
  return days >= 90;
};

function getKpiSeverity(type, value) {
  switch (type) {
    case 'locked': return value === 0 ? 'success' : 'error';
    case 'sessions': return value > 0 ? 'success' : 'info';
    case 'failed': return value === 0 ? 'success' : value < 5 ? 'warning' : 'error';
    case 'score': return value >= 80 ? 'success' : value >= 50 ? 'warning' : 'error';
    default: return 'info';
  }
}

function SessionStatusChip({ status }) {
  const cfg = SESSION_STATUS_CONFIG[status] || SESSION_STATUS_CONFIG.ACTIVE;
  return (
    <Chip
      label={cfg.label}
      size="small"
      sx={{
        height: 20, fontSize: '0.68rem', fontWeight: 600,
        bgcolor: cfg.bgcolor || '#f5f5f5', color: cfg.textColor || '#666',
        borderRadius: '4px', '& .MuiChip-label': { px: 0.75 },
      }}
    />
  );
}

// ─── Password status chip ────────────────────────────────────────────────────

function PasswordStatusChip({ changedAt, mustChange }) {
  if (mustChange) return <Chip label="Change Required" size="small" sx={{ bgcolor: SEMANTIC_STATES.error.bg, color: SEMANTIC_STATES.error.text, fontWeight: 600, fontSize: '0.7rem', borderRadius: '4px', height: 22 }} />;
  if (!changedAt) return <Chip label="Never Changed" size="small" sx={{ bgcolor: SEMANTIC_STATES.warning.bg, color: SEMANTIC_STATES.warning.text, fontWeight: 600, fontSize: '0.7rem', borderRadius: '4px', height: 22 }} />;
  const days = Math.floor((Date.now() - new Date(changedAt).getTime()) / 86400000);
  if (days >= 90) return <Chip label="Expired" size="small" sx={{ bgcolor: SEMANTIC_STATES.error.bg, color: SEMANTIC_STATES.error.text, fontWeight: 600, fontSize: '0.7rem', borderRadius: '4px', height: 22 }} />;
  if (days >= 80) return <Chip label="Expiring Soon" size="small" sx={{ bgcolor: SEMANTIC_STATES.warning.bg, color: SEMANTIC_STATES.warning.text, fontWeight: 600, fontSize: '0.7rem', borderRadius: '4px', height: 22 }} />;
  return <Chip label="Compliant" size="small" sx={{ bgcolor: SEMANTIC_STATES.success.bg, color: SEMANTIC_STATES.success.text, fontWeight: 600, fontSize: '0.7rem', borderRadius: '4px', height: 22 }} />;
}

// ─── Compact KPI tile ────────────────────────────────────────────────────────

function KpiTile({ icon: Icon, label, value, severity, onClick, active }) {
  const palette = {
    success: { text: SEMANTIC_STATES.success.text },
    warning: { text: SEMANTIC_STATES.warning.text },
    error:   { text: SEMANTIC_STATES.error.text },
    info:    { text: COLORS.primary },
  };
  const c = palette[severity] || palette.info;

  return (
    <Paper
      elevation={0}
      onClick={onClick}
      sx={{
        p: 1.5, borderRadius: 1.5, cursor: onClick ? 'pointer' : 'default',
        border: '1px solid', borderColor: active ? COLORS.primary : COLORS.borderLight,
        bgcolor: active ? `${COLORS.primary}08` : 'transparent',
        display: 'flex', alignItems: 'center', gap: 1, height: '100%',
        transition: 'all 0.15s ease',
        '&:hover': onClick ? { borderColor: COLORS.primary, bgcolor: `${COLORS.primary}04` } : {},
      }}
    >
      <Icon sx={{ fontSize: 18, color: c.text, flexShrink: 0 }} />
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="caption" sx={{ color: COLORS.textSecondary, fontSize: '0.63rem', fontWeight: 500, display: 'block', lineHeight: 1.2 }}>
          {label}
        </Typography>
        <Typography sx={{ fontWeight: 700, fontSize: '1.1rem', lineHeight: 1.2, color: c.text }}>
          {value ?? <Skeleton width={32} />}
        </Typography>
      </Box>
    </Paper>
  );
}

// ─── Security score badge ────────────────────────────────────────────────────

function SecurityScoreBadge({ score, onClick, active }) {
  const color = score >= 80 ? COLORS.success : score >= 50 ? COLORS.warning : COLORS.error;
  return (
    <Paper
      elevation={0}
      onClick={onClick}
      sx={{
        p: 1.5, borderRadius: 1.5, cursor: onClick ? 'pointer' : 'default',
        border: '1px solid', borderColor: active ? COLORS.primary : COLORS.borderLight,
        bgcolor: active ? `${COLORS.primary}08` : 'transparent',
        display: 'flex', alignItems: 'center', gap: 1, height: '100%',
        transition: 'all 0.15s ease',
        '&:hover': onClick ? { borderColor: COLORS.primary, bgcolor: `${COLORS.primary}04` } : {},
      }}
    >
      <Box sx={{ position: 'relative', display: 'inline-flex', flexShrink: 0 }}>
        <CircularProgress variant="determinate" value={100} size={40} thickness={4} sx={{ color: COLORS.borderLight }} />
        <CircularProgress variant="determinate" value={score} size={40} thickness={4} sx={{ color, position: 'absolute', left: 0 }} />
        <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Typography sx={{ fontWeight: 700, fontSize: '0.65rem', color }}>{score}%</Typography>
        </Box>
      </Box>
      <Box>
        <Typography variant="caption" sx={{ color: COLORS.textSecondary, fontSize: '0.63rem', fontWeight: 500, display: 'block', lineHeight: 1.2 }}>
          Security Score
        </Typography>
        <Typography sx={{ fontWeight: 700, fontSize: '1.1rem', lineHeight: 1.2, color }}>
          {score >= 80 ? 'Good' : score >= 50 ? 'Fair' : 'Poor'}
        </Typography>
      </Box>
    </Paper>
  );
}

// ─── Section header ───────────────────────────────────────────────────────────

function SectionHeader({ icon: Icon, title, subtitle, action }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
        <Icon sx={{ fontSize: 15, color: COLORS.primary }} />
        <Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: '0.8rem', color: COLORS.textPrimary }}>{title}</Typography>
          {subtitle && <Typography variant="caption" sx={{ color: COLORS.textSecondary, fontSize: '0.65rem' }}>{subtitle}</Typography>}
        </Box>
      </Box>
      {action}
    </Box>
  );
}

// ─── Compact empty state ──────────────────────────────────────────────────────

function CompactEmpty({ icon: Icon, message, detail }) {
  return (
    <Paper elevation={0} sx={{ p: 1.5, borderRadius: 1.5, border: '1px solid', borderColor: COLORS.borderLight, bgcolor: '#FAFBFC', display: 'flex', alignItems: 'center', gap: 1 }}>
      <Icon sx={{ fontSize: 16, color: COLORS.success, flexShrink: 0 }} />
      <Box>
        <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.75rem', color: COLORS.successDark }}>{message}</Typography>
        {detail && <Typography variant="caption" sx={{ color: COLORS.textSecondary, fontSize: '0.68rem' }}>{detail}</Typography>}
      </Box>
    </Paper>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function SecurityDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const [sessionFilter, setSessionFilter] = useState({ status: '', role: '', search: '' });
  const [activeKpiFilter, setActiveKpiFilter] = useState(null);

  const [drawerSession, setDrawerSession] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [revokeDialogOpen, setRevokeDialogOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [selectedSessionId, setSelectedSessionId] = useState(null);

  const [showFilters, setShowFilters] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await securityService.getDashboard();
      setData(res.data.data);
    } catch (e) {
      console.error('Failed to load security dashboard', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  // ─── Derived data ─────────────────────────────────────────────────────────

  const lockedCount = data?.lockedAccounts?.count ?? 0;
  const failedCount = data?.failedLogins?.count24h ?? 0;
  const lockedData = data?.lockedAccounts?.users ?? [];
  const sessionData = data?.activeSessions?.recent ?? [];
  const failData = data?.failedLogins?.recent ?? [];
  const expiryData = data?.passwordExpiry?.users ?? [];

  const logicalSessionCount = sessionData.length;
  const logicalSessionUniqueUsers = useMemo(() => new Set(sessionData.map(s => s.Full_Name || s.Username)).size, [sessionData]);

  const usernameCounts = useMemo(() => {
    const counts = {};
    failData.forEach(f => {
      const name = f.Username || 'unknown';
      counts[name] = (counts[name] || 0) + 1;
    });
    return counts;
  }, [failData]);

  const expiringCount = useMemo(() => expiryData.filter(isPasswordExpiring).length, [expiryData]);

  const score = useMemo(() => {
    if (!data) return 0;
    const locked = data.lockedAccounts?.count ?? 0;
    const failed = data.failedLogins?.count24h ?? 0;
    const lockScore = locked === 0 ? 25 : Math.max(0, 25 - locked * 8);
    const failScore = failed === 0 ? 25 : Math.max(0, 25 - failed * 3);
    const expiryScore = expiringCount === 0 ? 25 : Math.max(0, 25 - expiringCount * 8);
    const sessionScore = (data.activeSessions?.count ?? 0) > 0 ? 25 : 15;
    return Math.round(lockScore + failScore + expiryScore + sessionScore);
  }, [data, expiringCount]);

  // ─── Filtered sessions ────────────────────────────────────────────────────

  const filteredSessions = useMemo(() => {
    let result = sessionData;
    if (sessionFilter.status) {
      result = result.filter(r => r.Current_Status === sessionFilter.status);
    }
    if (sessionFilter.role) {
      result = result.filter(r => (r.Role || '').toLowerCase().includes(sessionFilter.role.toLowerCase()));
    }
    if (sessionFilter.search) {
      const q = sessionFilter.search.toLowerCase();
      result = result.filter(r => {
        const fields = [r.Full_Name, r.Username, r.Current_IP, r.Current_Browser, r.Current_OS, r.Current_Platform, r.Current_Device_Label, r.Role].filter(Boolean).map(f => f.toLowerCase());
        return fields.some(f => f.includes(q));
      });
    }
    return result;
  }, [sessionData, sessionFilter]);

  const sessionRoles = useMemo(() => {
    const set = new Set(sessionData.map(r => r.Role).filter(Boolean));
    return [...set];
  }, [sessionData]);

  const hasActiveFilters = !!(sessionFilter.status || sessionFilter.role || sessionFilter.search);

  const activeFilterChips = useMemo(() => {
    const chips = [];
    if (sessionFilter.status) chips.push({ key: 'status', label: `Status: ${SESSION_STATUS_CONFIG[sessionFilter.status]?.label || sessionFilter.status}` });
    if (sessionFilter.role) chips.push({ key: 'role', label: `Role: ${sessionFilter.role.replace(/_/g, ' ')}` });
    if (sessionFilter.search) chips.push({ key: 'search', label: `Search: ${sessionFilter.search}` });
    return chips;
  }, [sessionFilter]);

  const removeFilter = (key) => setSessionFilter(prev => ({ ...prev, [key]: '' }));
  const clearAllFilters = () => setSessionFilter({ status: '', role: '', search: '' });

  // ─── KPI click handlers ───────────────────────────────────────────────────

  const handleKpiClick = (type) => {
    setActiveKpiFilter(prev => prev === type ? null : type);
    if (type === 'locked') {
      document.getElementById('section-locked')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (type === 'sessions') {
      setSessionFilter(f => ({ ...f, status: '' }));
      document.getElementById('section-sessions')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (type === 'failed') {
      document.getElementById('section-failed')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // ─── Alert ────────────────────────────────────────────────────────────────

  const expired = expiryData.filter(isPasswordExpired).length;
  const alertSeverity = lockedCount > 0 || expired > 0 ? 'error' : failedCount > 0 ? 'warning' : 'success';
  const alertMsg = lockedCount > 0 || expired > 0
    ? `${[lockedCount > 0 && `${lockedCount} locked account(s)`, expired > 0 && `${expired} expired password(s)`].filter(Boolean).join(' · ')} detected — immediate review recommended.`
    : failedCount > 0 ? `${failedCount} failed login attempt(s) in the last 24 hours.`
    : 'No security issues detected. All systems operating normally.';

  // ─── Drawer ────────────────────────────────────────────────────────────────

  const [drawerSessionId, setDrawerSessionId] = useState(null);

  const handleOpenDrawer = (session) => { setDrawerSessionId(session.Session_ID); setDrawerOpen(true); };
  const handleCloseDrawer = () => { setDrawerOpen(false); setDrawerSessionId(null); };

  const handleRevokeFromDrawer = (sessionId) => { setDrawerOpen(false); setSelectedSessionId(sessionId); setRevokeDialogOpen(true); };

  // ─── Session columns (simplified) ────────────────────────────────────────

  const sessionColumns = [
    {
      key: 'user', label: 'User', sortable: true, minWidth: 150,
      render: (r) => {
        const isCurrent = r.Full_Name === user?.fullName;
        return (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 0 }}>
            <Typography variant="body2" fontWeight={500} sx={{ fontSize: '0.8rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {r.Full_Name || r.Username || '\u2014'}
            </Typography>
            {isCurrent && (
              <Chip label="Current Session" size="small" sx={{
                height: 16, fontSize: '0.58rem', fontWeight: 600,
                bgcolor: SEMANTIC_STATES.success.bg, color: SEMANTIC_STATES.success.text,
                borderRadius: '3px', flexShrink: 0,
              }} />
            )}
          </Box>
        );
      },
    },
    {
      key: 'role', label: 'Role', sortable: true, minWidth: 90,
      render: (r) => (
        <Typography variant="body2" sx={{ fontSize: '0.75rem', color: COLORS.textSecondary }}>
          {r.Role ? r.Role.replace(/_/g, ' ') : '\u2014'}
        </Typography>
      ),
    },
    {
      key: 'device', label: 'Current Device', sortable: true, minWidth: 160,
      render: (r) => <DeviceCell deviceType={r.Device_Type} browser={r.Current_Browser} os={r.Current_OS} platform={r.Current_Platform} deviceLabel={r.Current_Device_Label} source={r.Session_Source} />,
    },
    {
      key: 'ip', label: 'IP', sortable: true, minWidth: 110,
      render: (r) => {
        const ip = normalizeIP(r.Current_IP);
        return ip
          ? <Tooltip title={ip}><Typography variant="body2" sx={{ fontFamily: 'monospace', fontSize: '0.72rem' }}>{ip}</Typography></Tooltip>
          : <Typography variant="body2" sx={{ fontSize: '0.75rem', color: COLORS.textSecondary }}>{'\u2014'}</Typography>;
      },
    },
    {
      key: 'lastActivity', label: 'Last Activity', sortable: true, minWidth: 90,
      render: (r) => (
        <Tooltip title={formatFullTimestamp(r.Last_Activity)} enterDelay={400}>
          <Typography variant="body2" sx={{ fontSize: '0.78rem', color: COLORS.textSecondary }}>{formatRelative(r.Last_Activity)}</Typography>
        </Tooltip>
      ),
    },
    {
      key: 'status', label: 'Status', sortable: true, sortKey: 'Current_Status', minWidth: 85,
      render: (r) => <SessionStatusChip status={r.Current_Status} />,
    },
    {
      key: 'actions', label: '', minWidth: 70, sortable: false, align: 'right',
      render: (r) => {
        const isActive = r.Current_Status === 'ACTIVE';
        return (
          <Box sx={{ display: 'flex', gap: 0.25, justifyContent: 'flex-end' }} onClick={(e) => e.stopPropagation()}>
            {isActive && (
              <Tooltip title="View Details">
                <IconButton size="small" onClick={(e) => { e.stopPropagation(); handleOpenDrawer(r); }} sx={{ p: 0.4 }}>
                  <OpenIcon sx={{ fontSize: 14 }} />
                </IconButton>
              </Tooltip>
            )}
            <Tooltip title="Go to Sessions">
              <IconButton size="small" onClick={(e) => { e.stopPropagation(); navigate('/admin/sessions'); }} sx={{ p: 0.4 }}>
                <DevicesIcon sx={{ fontSize: 14 }} />
              </IconButton>
            </Tooltip>
          </Box>
        );
      },
    },
  ];

  // ─── Locked columns ───────────────────────────────────────────────────────

  const lockedColumns = [
    { key: 'user', label: 'User', sortable: true, minWidth: 150, render: (r) => <Typography variant="body2" fontWeight={500} sx={{ fontSize: '0.8rem' }}>{r.Full_Name || r.Username || '\u2014'}</Typography> },
    { key: 'role', label: 'Role', sortable: true, minWidth: 100, render: (r) => <Typography variant="body2" sx={{ fontSize: '0.75rem', color: COLORS.textSecondary }}>{r.Role ? r.Role.replace(/_/g, ' ') : '\u2014'}</Typography> },
    { key: 'lockedUntil', label: 'Locked Until', sortable: true, minWidth: 150, render: (r) => <Typography variant="body2" sx={{ fontSize: '0.78rem' }}>{formatFullTimestamp(r.Lockout_Until)}</Typography> },
    { key: 'status', label: 'Status', minWidth: 80, render: () => (
      <Chip label="Locked" size="small" sx={{ bgcolor: SEMANTIC_STATES.error.bg, color: SEMANTIC_STATES.error.text, fontWeight: 600, fontSize: '0.68rem', borderRadius: '4px', height: 20 }} />
    )},
  ];

  // ─── Failed login columns ─────────────────────────────────────────────────

  const failColumns = [
    { key: 'time', label: 'Time', sortable: true, minWidth: 140, render: (r) => <Typography variant="body2" sx={{ fontSize: '0.78rem', whiteSpace: 'nowrap' }}>{formatFullTimestamp(r.Timestamp)}</Typography> },
    { key: 'username', label: 'Username', sortable: true, minWidth: 130, render: (r) => {
      const count = (r.Username && usernameCounts[r.Username]) || 0;
      return (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Typography variant="body2" sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>{r.Username || '\u2014'}</Typography>
          {count >= 3 && <Chip label={`${count}\u00D7`} size="small" sx={{ height: 16, fontSize: '0.58rem', fontWeight: 700, bgcolor: SEMANTIC_STATES.error.bg, color: SEMANTIC_STATES.error.text }} />}
        </Box>
      );
    }},
    { key: 'ipAddress', label: 'IP', sortable: true, minWidth: 110, render: (r) => {
      const ip = normalizeIP(r.IP_Address);
      return <Typography variant="body2" sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>{ip || '\u2014'}</Typography>;
    }},
    { key: 'reason', label: 'Reason', minWidth: 120, render: (r) => <Typography variant="body2" sx={{ fontSize: '0.75rem', color: COLORS.textSecondary }}>{r.Failure_Reason || r.Reason || 'Invalid credentials'}</Typography> },
  ];

  // ─── Expiry columns ───────────────────────────────────────────────────────

  const expiryColumns = [
    { key: 'user', label: 'User', sortable: true, minWidth: 150, render: (r) => <Typography variant="body2" fontWeight={500} sx={{ fontSize: '0.8rem' }}>{r.Full_Name || r.Username || '\u2014'}</Typography> },
    { key: 'passwordChanged', label: 'Password Changed', sortable: true, minWidth: 150, render: (r) => <Typography variant="body2" sx={{ fontSize: '0.78rem' }}>{formatFullTimestamp(r.Password_Changed_At)}</Typography> },
    { key: 'status', label: 'Status', minWidth: 120, render: (r) => <PasswordStatusChip changedAt={r.Password_Changed_At} mustChange={r.Must_Change_Password} /> },
  ];

  // ─── Revoke handler ───────────────────────────────────────────────────────

  const handleRevokeConfirm = async ({ reason, signaturePassword }) => {
    setActionLoading(true);
    try {
      await authSessionService.revokeSession(selectedSessionId, { reason, signaturePassword });
      setRevokeDialogOpen(false);
      setSelectedSessionId(null);
      handleCloseDrawer();
      fetchData();
    } catch (e) {
      console.error('Failed to revoke session', e);
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>

      {/* ─── Header ──────────────────────────────────────────────────── */}
      <PageHeader
        title="Security Operations"
        subtitle="Monitor authentication events and respond to security incidents"
      >
        <Button size="small" variant="outlined" startIcon={<RefreshIcon sx={{ fontSize: 14 }} />} onClick={fetchData} disabled={loading}
          sx={{ fontSize: '0.72rem', borderRadius: 1.5 }}>
          Refresh
        </Button>
      </PageHeader>

      {/* ─── Alert ───────────────────────────────────────────────────── */}
      <Alert
        severity={alertSeverity}
        icon={alertSeverity === 'success' ? <CheckCircleIcon fontSize="small" /> : alertSeverity === 'error' ? <RiskIcon fontSize="small" /> : <WarningIcon fontSize="small" />}
        action={
          failedCount > 0 ? (
            <Button color="inherit" size="small" sx={{ fontSize: '0.7rem' }} onClick={() => document.getElementById('section-failed')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
              View Events
            </Button>
          ) : lockedCount > 0 ? (
            <Button color="inherit" size="small" sx={{ fontSize: '0.7rem' }} onClick={() => document.getElementById('section-locked')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
              View Accounts
            </Button>
          ) : null
        }
        sx={{ borderRadius: 1.5, py: 0.5, fontSize: '0.78rem', '& .MuiAlert-message': { py: 0.25 } }}
      >
        {alertMsg}
      </Alert>

      {/* ─── KPIs ────────────────────────────────────────────────────── */}
      <Grid container spacing={1}>
        <Grid item xs={6} sm={4} md={2.4}>
          <KpiTile icon={LockIcon} label="Locked Accounts" value={lockedCount}
            severity={getKpiSeverity('locked', lockedCount)}
            onClick={() => handleKpiClick('locked')} active={activeKpiFilter === 'locked'} />
        </Grid>
        <Grid item xs={6} sm={4} md={2.4}>
          <KpiTile icon={DevicesIcon} label="Active Sessions" value={logicalSessionCount}
            severity={getKpiSeverity('sessions', logicalSessionCount)}
            onClick={() => handleKpiClick('sessions')} active={activeKpiFilter === 'sessions'} />
        </Grid>
        <Grid item xs={6} sm={4} md={2.4}>
          <KpiTile icon={ErrorIcon} label="Failed Logins" value={failedCount}
            severity={getKpiSeverity('failed', failedCount)}
            onClick={() => handleKpiClick('failed')} active={activeKpiFilter === 'failed'} />
        </Grid>
        <Grid item xs={6} sm={4} md={2.4}>
          <KpiTile icon={KeyIcon} label="Passwords Expiring" value={expiringCount}
            severity={expiringCount > 0 ? 'warning' : 'success'} />
        </Grid>
        <Grid item xs={6} sm={4} md={2.4}>
          <SecurityScoreBadge score={score} />
        </Grid>
      </Grid>

      {/* ═══ AUTHENTICATION ACTIVITY ═══════════════════════════════════════ */}
      <Box sx={{ mt: 0.5 }}>
        <SectionHeader
          icon={DevicesIcon}
          title="Authentication Activity"
          subtitle={`${logicalSessionCount} session(s) \u00B7 ${logicalSessionUniqueUsers} unique user(s) online`}
          action={
            <Button size="small" variant="text" onClick={() => navigate('/admin/sessions')} sx={{ fontSize: '0.7rem', color: COLORS.textSecondary }}>
              View All Sessions
            </Button>
          }
        />
      </Box>

      {/* ─── Active Sessions ─────────────────────────────────────────── */}
      <Box id="section-sessions">
        <SectionHeader icon={DevicesIcon} title="Active Sessions" subtitle={`${logicalSessionCount} session(s)`} />

        {/* Filter toolbar — matches Reports/BinMaster pattern */}
        {!loading && sessionData.length > 0 && (
          <Box sx={{ flexShrink: 0, mb: 0.75 }}>
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: showFilters ? 0.75 : 0 }}>
              <TextField
                size="small"
                placeholder="Search user, IP, browser..."
                value={sessionFilter.search}
                onChange={(e) => setSessionFilter(f => ({ ...f, search: e.target.value }))}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon sx={{ fontSize: 15, color: COLORS.textDisabled }} />
                    </InputAdornment>
                  ),
                  endAdornment: sessionFilter.search ? (
                    <InputAdornment position="end">
                      <IconButton size="small" onClick={() => setSessionFilter(f => ({ ...f, search: '' }))} sx={{ p: 0.25 }}>
                        <ClearIcon sx={{ fontSize: 14 }} />
                      </IconButton>
                    </InputAdornment>
                  ) : null,
                }}
                sx={{ flex: 1, maxWidth: 380, '& .MuiInputBase-root': { fontSize: '0.75rem', height: 32 } }}
              />
              <Button
                size="small"
                variant={showFilters ? 'contained' : 'outlined'}
                startIcon={<FilterListIcon sx={{ fontSize: 15 }} />}
                onClick={() => setShowFilters(p => !p)}
                endIcon={showFilters ? <ExpandLessIcon sx={{ fontSize: 14 }} /> : <ExpandMoreIcon sx={{ fontSize: 14 }} />}
                sx={{ fontSize: '0.72rem', borderRadius: 1.5, whiteSpace: 'nowrap' }}
              >
                Filters {hasActiveFilters ? `(${activeFilterChips.length})` : ''}
              </Button>
              {hasActiveFilters && (
                <Button size="small" variant="text" startIcon={<ClearIcon sx={{ fontSize: 14 }} />}
                  onClick={clearAllFilters}
                  sx={{ fontSize: '0.7rem', color: COLORS.textSecondary, borderRadius: 1.5, whiteSpace: 'nowrap' }}>
                  Clear All
                </Button>
              )}
            </Box>

            <Collapse in={showFilters}>
              <Paper elevation={0} sx={{ p: 1.25, borderRadius: 1.5, border: '1px solid', borderColor: COLORS.borderLight, bgcolor: '#FAFBFC', display: 'flex', gap: 1.25, flexWrap: 'wrap', alignItems: 'center' }}>
                <FormControl size="small" sx={{ minWidth: 130 }}>
                  <InputLabel sx={{ fontSize: '0.78rem' }}>Status</InputLabel>
                  <Select value={sessionFilter.status} label="Status"
                    onChange={(e) => setSessionFilter(f => ({ ...f, status: e.target.value }))}
                    sx={{ fontSize: '0.78rem' }}>
                    <MenuItem value=""><em>All</em></MenuItem>
                    <MenuItem value="active">Active</MenuItem>
                    <MenuItem value="idle">Idle</MenuItem>
                    <MenuItem value="timed_out">Timed Out</MenuItem>
                    <MenuItem value="expired">Expired</MenuItem>
                  </Select>
                </FormControl>
                <FormControl size="small" sx={{ minWidth: 130 }}>
                  <InputLabel sx={{ fontSize: '0.78rem' }}>Role</InputLabel>
                  <Select value={sessionFilter.role} label="Role"
                    onChange={(e) => setSessionFilter(f => ({ ...f, role: e.target.value }))}
                    sx={{ fontSize: '0.78rem' }}>
                    <MenuItem value=""><em>All</em></MenuItem>
                    {sessionRoles.map(r => <MenuItem key={r} value={r}>{r.replace(/_/g, ' ')}</MenuItem>)}
                  </Select>
                </FormControl>
              </Paper>
            </Collapse>

            {hasActiveFilters && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.5, flexWrap: 'wrap' }}>
                {activeFilterChips.map(chip => (
                  <Chip key={chip.key} label={chip.label} size="small"
                    onDelete={() => removeFilter(chip.key)}
                    sx={{ height: 22, fontSize: '0.68rem', fontWeight: 500 }} />
                ))}
                <Typography variant="caption" sx={{ color: COLORS.textSecondary, fontSize: '0.68rem', ml: 'auto' }}>
                  {filteredSessions.length} of {sessionData.length} session{sessionData.length !== 1 ? 's' : ''}
                </Typography>
              </Box>
            )}
          </Box>
        )}

        {!loading && sessionData.length === 0 ? (
          <CompactEmpty icon={CheckCircleIcon} message="No active sessions." detail="No users are currently authenticated." />
        ) : (
          <DataTable
            columns={sessionColumns}
            rows={filteredSessions}
            keyField="Session_ID"
            loading={loading}
            onRefresh={fetchData}
            onRowClick={(r) => handleOpenDrawer(r)}
            size="small"
            dense
          />
        )}
      </Box>

      {/* ─── Failed Logins ───────────────────────────────────────────── */}
      <Box id="section-failed">
        <SectionHeader icon={ErrorIcon} title="Failed Login Attempts" subtitle="Authentication failures in the last 24 hours." />
        {!loading && failData.length === 0 ? (
          <CompactEmpty icon={CheckCircleIcon} message="No failed logins." detail="No suspicious authentication activity detected." />
        ) : (
          <DataTable columns={failColumns} rows={failData} keyField={(r, i) => i} loading={loading} onRefresh={fetchData} size="small" />
        )}
      </Box>

      {/* ─── Locked Accounts ─────────────────────────────────────────── */}
      <Box id="section-locked">
        <SectionHeader icon={LockIcon} title="Locked Accounts" subtitle="Accounts locked due to failed authentication attempts." />
        {!loading && lockedData.length === 0 ? (
          <CompactEmpty icon={CheckCircleIcon} message="No locked accounts." detail="All users are able to authenticate successfully." />
        ) : (
          <DataTable columns={lockedColumns} rows={lockedData} keyField={(r, i) => r.User_ID || i} loading={loading} onRefresh={fetchData} size="small" />
        )}
      </Box>

      {/* ─── Password Compliance ─────────────────────────────────────── */}
      <Box>
        <SectionHeader icon={KeyIcon} title="Password Compliance" subtitle="Users approaching or past the 90-day expiry requirement." />
        {!loading && expiryData.length === 0 ? (
          <CompactEmpty icon={CheckCircleIcon} message="All passwords compliant." detail="No users are approaching or past the expiry threshold." />
        ) : (
          <DataTable columns={expiryColumns} rows={expiryData} keyField={(r, i) => r.User_ID || i} loading={loading} onRefresh={fetchData} size="small" />
        )}
      </Box>

      {/* ─── Compliance footer ───────────────────────────────────────── */}
      <Paper elevation={0} sx={{ p: 1.25, borderRadius: 1.5, border: '1px solid', borderColor: COLORS.borderLight, bgcolor: '#FAFBFC' }}>
        <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.6rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: COLORS.textDisabled, mb: 0.5, display: 'block' }}>
          Compliance Standards
        </Typography>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
          {[
            { icon: ShieldIcon, label: '21 CFR Part 11', desc: 'Electronic Records & Signatures' },
            { icon: ComplianceIcon, label: 'EU GMP Annex 11', desc: 'Computerised Systems' },
            { icon: ShieldIcon, label: 'DPDP Act 2023', desc: 'Data Protection & Privacy' },
            { icon: KeyIcon, label: 'Password Policy', desc: '90-day rotation' },
            { icon: DevicesIcon, label: 'Sessions', desc: 'Timeout & concurrency control' },
          ].map((item) => (
            <Box key={item.label} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <item.icon sx={{ fontSize: 12, color: COLORS.primary }} />
              <Box>
                <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.63rem', display: 'block' }}>{item.label}</Typography>
                <Typography variant="caption" sx={{ fontSize: '0.58rem', color: COLORS.textDisabled, display: 'block' }}>{item.desc}</Typography>
              </Box>
            </Box>
          ))}
        </Box>
      </Paper>

      {/* ─── Session Detail Drawer ────────────────────────────────────── */}
      <SessionAuditDrawer
        open={drawerOpen}
        sessionId={drawerSessionId}
        onClose={handleCloseDrawer}
        onRevoke={handleRevokeFromDrawer}
      />

      {/* ─── Revoke Dialog ───────────────────────────────────────────── */}
      <ConfirmationDialog
        open={revokeDialogOpen}
        title="Terminate Session"
        message="This will immediately log out the user. They will lose all unsaved work. Enter your password to authorize."
        severity="danger"
        confirmLabel="Terminate Session"
        onConfirm={handleRevokeConfirm}
        onCancel={() => { setRevokeDialogOpen(false); setSelectedSessionId(null); }}
        loading={actionLoading}
        requireSignature
        requireReason
        signatureMeaning="SessionRevoke"
        reasonLabel="Reason for termination"
      />
    </Box>
  );
}
