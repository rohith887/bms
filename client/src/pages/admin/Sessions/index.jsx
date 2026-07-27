import { useState, useCallback, useEffect, useMemo } from 'react';
import {
  Box, TextField, MenuItem, Button, Alert, Tooltip, Typography,
  Chip, Grid, Paper,
} from '@mui/material';
import {
  Search as SearchIcon, Devices as DevicesIcon, Block as BlockIcon,
  Logout as LogoutIcon,
} from '@mui/icons-material';

import PageHeader from '../../../components/common/PageHeader';
import DataTable from '../../../components/common/DataTable';
import ConfirmationDialog from '../../../components/common/ConfirmationDialog';
import DeviceCell from '../../../components/common/DeviceCell';
import SessionAuditDrawer from '../../../components/common/SessionAuditDrawer';
import useAuth from '../../../hooks/useAuth';
import authSessionService from '../../../services/authSessionService';
import {
  SESSION_STATUS_CONFIG, formatShortDate, formatFullTimestamp, formatRelative,
} from '../../../utils/sessionHelpers';

const EMPTY_FILTERS = { status: '', search: '' };

const FILTER_STATUSES = [
  { value: '', label: 'All Statuses' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'REVOKED', label: 'Revoked' },
  { value: 'EXPIRED', label: 'Expired' },
];

export default function Sessions() {
  const { user } = useAuth();

  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [sessions, setSessions] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [drawerSessionId, setDrawerSessionId] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [revokeDialogOpen, setRevokeDialogOpen] = useState(false);
  const [revokeOtherDialogOpen, setRevokeOtherDialogOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [selectedSessionId, setSelectedSessionId] = useState(null);

  const fetchSessions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await authSessionService.listSessions({
        scope: 'admin',
        status: filters.status || undefined,
        search: filters.search || undefined,
        page: page + 1,
        pageSize,
      });
      const result = res.data?.data || {};
      setSessions(result.rows || []);
      setTotalCount(result.totalCount || 0);
    } catch (e) {
      setError(e.response?.data?.error?.message || 'Failed to load sessions');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, filters.status, filters.search]);

  useEffect(() => { fetchSessions(); }, [fetchSessions]);

  const handleApplyFilters = () => { setPage(0); fetchSessions(); };
  const handleResetFilters = () => { setFilters(EMPTY_FILTERS); setPage(0); };
  const handlePageChange = (e, newPage) => setPage(newPage);
  const handlePageSizeChange = (e) => { setPageSize(parseInt(e.target.value, 10)); setPage(0); };

  const handleViewDetail = (row) => { setDrawerSessionId(row.Session_ID); setDrawerOpen(true); };
  const handleCloseDrawer = () => { setDrawerOpen(false); setDrawerSessionId(null); };

  const handleRevokeClick = (sessionId) => { setSelectedSessionId(sessionId); setRevokeDialogOpen(true); };

  const handleRevokeConfirm = async ({ reason, signaturePassword }) => {
    setActionLoading(true); setError('');
    try {
      await authSessionService.revokeSession(selectedSessionId, { reason, signaturePassword });
      setSuccessMsg('Session revoked successfully');
      setRevokeDialogOpen(false); setSelectedSessionId(null); handleCloseDrawer();
      fetchSessions();
    } catch (e) {
      setError(e.response?.data?.error?.message || 'Failed to revoke session');
    } finally { setActionLoading(false); }
  };

  const handleRevokeOtherConfirm = async ({ reason, signaturePassword }) => {
    setActionLoading(true); setError('');
    try {
      await authSessionService.revokeOtherSessions({ reason, signaturePassword });
      setSuccessMsg('Other sessions revoked successfully');
      setRevokeOtherDialogOpen(false); fetchSessions();
    } catch (e) {
      setError(e.response?.data?.error?.message || 'Failed to revoke other sessions');
    } finally { setActionLoading(false); }
  };

  const handleRevokeFromDrawer = (sessionId) => { setDrawerOpen(false); handleRevokeClick(sessionId); };

  const columns = [
    {
      key: 'status', label: 'Status', minWidth: 90, sortable: false,
      render: (r) => {
        const cfg = SESSION_STATUS_CONFIG[r.Current_Status] || { label: r.Current_Status, color: 'default' };
        return <Chip label={cfg.label} color={cfg.color} size="small" variant="outlined" sx={{ height: 20, fontSize: '0.7rem' }} />;
      },
    },
    {
      key: 'Full_Name', label: 'User', minWidth: 140, maxWidth: 180, sortable: false,
      render: (r) => (
        <Tooltip title={`${r.Username || ''} · ${r.Role || ''}`} enterDelay={400}>
          <Box>
            <Typography variant="body2" fontWeight={500} sx={{ fontSize: '0.8125rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {r.Full_Name || r.Username || `User #${r.User_ID}`}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.65rem' }}>
              {r.Role?.replace(/_/g, ' ')}
            </Typography>
          </Box>
        </Tooltip>
      ),
    },
    {
      key: 'device', label: 'Device', minWidth: 180, maxWidth: 240, sortable: false,
      render: (r) => (
        <DeviceCell
          deviceType={r.Device_Type}
          browser={r.Current_Browser}
          os={r.Current_OS}
          platform={r.Current_Platform}
          deviceLabel={r.Current_Device_Label}
          source={r.Session_Source}
        />
      ),
    },
    {
      key: 'loginTime', label: 'Login Time', minWidth: 130, maxWidth: 160, sortable: false,
      render: (r) => (
        <Tooltip title={formatFullTimestamp(r.Login_Time)} enterDelay={400}>
          <Typography variant="body2" sx={{ fontSize: '0.8rem' }}>{formatShortDate(r.Login_Time)}</Typography>
        </Tooltip>
      ),
    },
    {
      key: 'lastActivity', label: 'Last Activity', minWidth: 100, maxWidth: 130, sortable: false,
      render: (r) => (
        <Tooltip title={formatFullTimestamp(r.Last_Activity)} enterDelay={400}>
          <Typography variant="body2" sx={{ fontSize: '0.8rem', color: 'text.secondary' }}>
            {formatRelative(r.Last_Activity)}
          </Typography>
        </Tooltip>
      ),
    },
    {
      key: 'current', label: 'Current', minWidth: 70, maxWidth: 80, sortable: false,
      render: (r) => {
        const isCurrent = r.Session_ID === drawerSessionId;
        if (!isCurrent) return null;
        return <Chip label="Current" color="success" size="small" sx={{ height: 18, fontSize: '0.65rem' }} />;
      },
    },
    {
      key: 'actions', label: '', minWidth: 50, maxWidth: 50, sortable: false, align: 'right',
      render: (r) => {
        const isActive = r.Current_Status === 'ACTIVE';
        if (!isActive) return null;
        return (
          <Tooltip title="Revoke Session">
            <Box component="span" onClick={(e) => { e.stopPropagation(); handleRevokeClick(r.Session_ID); }}
              sx={{ cursor: 'pointer', color: 'error.main', display: 'inline-flex', p: 0.5, '&:hover': { bgcolor: 'error.bg', borderRadius: 1 } }}>
              <BlockIcon sx={{ fontSize: 16 }} />
            </Box>
          </Tooltip>
        );
      },
    },
  ];

  return (
    <>
      <PageHeader
        title="Sessions"
        subtitle="Monitor and manage active user authentication sessions across the organization"
        icon={<DevicesIcon />}
      />

      {error && (
        <Alert severity="error" onClose={() => setError('')} sx={{ mb: 1.5 }}>{error}</Alert>
      )}
      {successMsg && (
        <Alert severity="success" onClose={() => setSuccessMsg('')} sx={{ mb: 1.5 }}>{successMsg}</Alert>
      )}

      <Box sx={{ display: 'flex', gap: 1, mb: 1.5, justifyContent: 'flex-end' }}>
        <Button variant="outlined" color="warning" size="small" startIcon={<LogoutIcon />} onClick={() => setRevokeOtherDialogOpen(true)}>
          Revoke My Other Sessions
        </Button>
      </Box>

      <Paper variant="outlined" sx={{ p: 1.5, mb: 1.5 }}>
        <Grid container spacing={1.5} alignItems="flex-end">
          <Grid item xs={12} sm={2.5}>
            <TextField select label="Status" value={filters.status} onChange={(e) => setFilters(p => ({ ...p, status: e.target.value }))} size="small" fullWidth>
              {FILTER_STATUSES.map(o => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid item xs={12} sm={5.5}>
            <TextField label="Search" placeholder="User, device..." value={filters.search} onChange={(e) => setFilters(p => ({ ...p, search: e.target.value }))} size="small" fullWidth
              InputProps={{ startAdornment: <SearchIcon sx={{ fontSize: 16, mr: 0.5, color: 'text.secondary' }} /> }}
            />
          </Grid>
          <Grid item xs={6} sm={2}>
            <Button variant="outlined" size="small" fullWidth onClick={handleApplyFilters}>Apply</Button>
          </Grid>
          <Grid item xs={6} sm={2}>
            <Button variant="outlined" size="small" fullWidth onClick={handleResetFilters}>Clear</Button>
          </Grid>
        </Grid>
      </Paper>

      <DataTable
        columns={columns}
        rows={sessions}
        keyField="Session_ID"
        loading={loading}
        totalCount={totalCount}
        page={page}
        pageSize={pageSize}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
        onRefresh={fetchSessions}
        onRowClick={handleViewDetail}
        emptyMessage="No sessions found"
        emptyIcon={<DevicesIcon />}
        size="small"
        sx={{ '& .MuiTableContainer-root': { overflowX: 'auto' } }}
      />

      <SessionAuditDrawer
        open={drawerOpen}
        sessionId={drawerSessionId}
        onClose={handleCloseDrawer}
        onRevoke={handleRevokeFromDrawer}
      />

      <ConfirmationDialog
        open={revokeDialogOpen}
        title="Revoke Session"
        message="You are about to forcefully terminate this user's session. The user will be logged out immediately. Enter your password to authorize."
        severity="danger"
        confirmLabel="Revoke Session"
        onConfirm={handleRevokeConfirm}
        onCancel={() => { setRevokeDialogOpen(false); setSelectedSessionId(null); }}
        loading={actionLoading}
        requireSignature
        requireReason
        signatureMeaning="SessionRevoke"
        reasonLabel="Reason for revocation"
      />

      <ConfirmationDialog
        open={revokeOtherDialogOpen}
        title="Revoke My Other Sessions"
        message="This will log out all your other active sessions. You will stay logged in on this device. Enter your password to authorize."
        severity="warning"
        confirmLabel="Revoke Others"
        onConfirm={handleRevokeOtherConfirm}
        onCancel={() => setRevokeOtherDialogOpen(false)}
        loading={actionLoading}
        requireSignature
        requireReason
        signatureMeaning="SessionRevoke"
        reasonLabel="Reason for revocation"
      />
    </>
  );
}
