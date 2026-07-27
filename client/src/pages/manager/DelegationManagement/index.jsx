import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Box, Grid, Typography, IconButton, Chip, Skeleton,
  Paper, Tooltip, Alert, Button,
} from '@mui/material';
import { Add, Refresh, Cancel, Edit, AccessTime, People, CheckCircle } from '@mui/icons-material';
import DataTable from '../../../components/common/DataTable';
import StatusChip from '../../../components/common/StatusChip';
import { COLORS } from '../../../theme/tokens';
import operatorDelegationService from '../../../services/operatorDelegationService';
import DelegationDialog from '../../../components/common/DelegationDialog';

const STATUS_STYLE = {
  ACTIVE:    { bg: '#E8F5E9', text: '#2E7D32', dot: '#4CAF50' },
  EXPIRED:   { bg: '#F5F5F5', text: '#9E9E9E', dot: '#BDBDBD' },
  CANCELLED: { bg: '#FFEBEE', text: '#C62828', dot: '#EF5350' },
  COMPLETED: { bg: '#E3F2FD', text: '#1565C0', dot: '#42A5F5' },
};

const ROLE_COLORS = {
  Loader: '#3B82F6',
  Unloader: '#F59E0B',
  Cleaner: '#14B8A6',
  QA_Inspector: '#8B5CF6',
};

function fmtTime(ts) {
  if (!ts) return '—';
  return new Date(ts).toLocaleString('en-GB', {
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
  });
}

function remainingTime(expiresAt) {
  if (!expiresAt) return '—';
  const diff = new Date(expiresAt).getTime() - Date.now();
  if (diff <= 0) return 'Expired';
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m left`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m left`;
}

function Panel({ title, action, children, sx }) {
  return (
    <Paper elevation={0} sx={{
      border: `1px solid ${COLORS.border}`, borderRadius: '10px',
      overflow: 'hidden', bgcolor: '#fff', ...sx,
    }}>
      {(title || action) && (
        <Box sx={{
          px: 2, py: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          borderBottom: `1px solid ${COLORS.border}`, bgcolor: COLORS.hover, minHeight: 38,
        }}>
          {title && (
            <Typography sx={{ fontSize: '0.78rem', fontWeight: 700, color: COLORS.textPrimary, letterSpacing: '0.01em' }}>
              {title}
            </Typography>
          )}
          {action}
        </Box>
      )}
      {children}
    </Paper>
  );
}

function KpiStrip({ summary, loading }) {
  const kpis = [
    { label: 'Active', value: summary.ActiveDelegations || 0, color: '#2E7D32', icon: People },
    { label: 'Total', value: summary.TotalDelegations || 0, color: COLORS.primary, icon: CheckCircle },
    { label: 'Expired', value: summary.ExpiredDelegations || 0, color: '#9E9E9E', icon: AccessTime },
    { label: 'Cancelled', value: summary.CancelledDelegations || 0, color: '#C62828', icon: Cancel },
  ];

  return (
    <Grid container spacing={1.25}>
      {kpis.map((kpi) => {
        const IconCmp = kpi.icon;
        return (
          <Grid item xs={6} sm={3} key={kpi.label}>
            {loading ? (
              <Paper elevation={0} sx={{ border: `1px solid ${COLORS.border}`, borderRadius: '10px', p: '10px 14px' }}>
                <Skeleton width="50%" height={14} />
                <Skeleton width="30%" height={32} sx={{ mt: 0.5 }} />
              </Paper>
            ) : (
              <Paper elevation={0} sx={{
                border: `1.5px solid ${COLORS.border}`,
                borderTop: `3px solid ${kpi.color}`,
                borderRadius: '10px', p: '10px 14px',
              }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.5 }}>
                  <IconCmp sx={{ fontSize: 13, color: kpi.color }} />
                  <Typography sx={{ fontSize: '0.65rem', fontWeight: 700, color: COLORS.textSecondary, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    {kpi.label}
                  </Typography>
                </Box>
                <Typography sx={{ fontSize: '1.75rem', fontWeight: 700, lineHeight: 1, color: kpi.color, fontFeatureSettings: '"tnum"' }}>
                  {kpi.value}
                </Typography>
              </Paper>
            )}
          </Grid>
        );
      })}
    </Grid>
  );
}

function ActiveDelegations({ delegations, loading, onCancel, onEdit }) {
  const rows = useMemo(() => Array.isArray(delegations) ? delegations : [delegations], [delegations]);

  return (
    <Panel title="Active Delegations — Live Manpower Board" sx={{ height: '100%' }}>
      {loading ? (
        <Box sx={{ px: 2, py: 1.5 }}>
          {[1, 2, 3].map((i) => <Skeleton key={i} height={40} sx={{ mb: 0.5, borderRadius: 1 }} />)}
        </Box>
      ) : rows.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 5 }}>
          <CheckCircle sx={{ fontSize: 28, color: COLORS.success, mb: 0.5, opacity: 0.7 }} />
          <Typography sx={{ fontSize: '0.8rem', color: COLORS.textSecondary }}>No active delegations</Typography>
        </Box>
      ) : (
        <Box sx={{ maxHeight: 400, overflowY: 'auto' }}>
          {rows.map((d, i) => {
            const st = STATUS_STYLE[d.Status] || STATUS_STYLE.ACTIVE;
            const roleColor = ROLE_COLORS[d.Delegated_Role] || COLORS.primary;
            return (
              <Box key={d.Id} sx={{
                display: 'flex', alignItems: 'center', gap: 1.5,
                px: 2, py: 1,
                borderBottom: `1px solid ${COLORS.borderLight}`,
                '&:hover': { bgcolor: COLORS.hover },
              }}>
                <Box sx={{
                  width: 32, height: 32, borderRadius: '50%',
                  bgcolor: roleColor, color: '#fff',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '0.75rem', fontWeight: 700, flexShrink: 0,
                }}>
                  {(d.Operator_Name || 'O').charAt(0).toUpperCase()}
                </Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontSize: '0.78rem', fontWeight: 600, color: COLORS.textPrimary }}>
                    {d.Operator_Name || '—'}
                  </Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.25 }}>
                    <Chip label={d.Actual_Role} size="small" sx={{
                      height: 16, fontSize: '0.58rem', fontWeight: 600, borderRadius: '4px',
                      bgcolor: '#F5F5F5', color: COLORS.textSecondary,
                    }} />
                    <Typography sx={{ fontSize: '0.65rem', color: COLORS.textDisabled }}>→</Typography>
                    <Chip label={d.Delegated_Role} size="small" sx={{
                      height: 16, fontSize: '0.58rem', fontWeight: 600, borderRadius: '4px',
                      bgcolor: `${roleColor}15`, color: roleColor, border: `1px solid ${roleColor}30`,
                    }} />
                  </Box>
                </Box>
                <Box sx={{ textAlign: 'right', flexShrink: 0 }}>
                  <Typography sx={{ fontSize: '0.68rem', fontWeight: 600, color: COLORS.textSecondary, fontFamily: 'monospace' }}>
                    {remainingTime(d.Expires_At)}
                  </Typography>
                  <Typography sx={{ fontSize: '0.62rem', color: COLORS.textDisabled }}>
                    by {d.Manager_Name || '—'}
                  </Typography>
                </Box>
                {d.Reason && (
                  <Tooltip title={d.Reason}>
                    <Chip label="Note" size="small" sx={{
                      height: 16, fontSize: '0.55rem', borderRadius: '4px',
                      bgcolor: '#FFF3E0', color: '#E65100', flexShrink: 0,
                    }} />
                  </Tooltip>
                )}
                <Box sx={{ display: 'flex', gap: 0.5, flexShrink: 0 }}>
                  <Tooltip title="Edit">
                    <IconButton size="small" onClick={() => onEdit(d)} sx={{ p: 0.5 }}>
                      <Edit sx={{ fontSize: 14, color: COLORS.textSecondary }} />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Cancel">
                    <IconButton size="small" onClick={() => onCancel(d.Id)} sx={{ p: 0.5 }}>
                      <Cancel sx={{ fontSize: 14, color: '#C62828' }} />
                    </IconButton>
                  </Tooltip>
                </Box>
              </Box>
            );
          })}
        </Box>
      )}
    </Panel>
  );
}

function AllDelegations({ delegations, loading, onCancel, onEdit }) {
  const columns = useMemo(() => [
    {
      key: 'Operator_Name', label: 'Operator', minWidth: 140, sortable: true,
      render: (r) => (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box sx={{
            width: 26, height: 26, borderRadius: '50%',
            bgcolor: ROLE_COLORS[r.Delegated_Role] || COLORS.primary,
            color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '0.65rem', fontWeight: 700,
          }}>
            {(r.Operator_Name || 'O').charAt(0).toUpperCase()}
          </Box>
          <Typography sx={{ fontSize: '0.78rem', fontWeight: 600, color: COLORS.textPrimary }}>
            {r.Operator_Name || '—'}
          </Typography>
        </Box>
      ),
    },
    {
      key: 'Actual_Role', label: 'Actual Role', minWidth: 110, sortable: true,
      render: (r) => <Chip label={r.Actual_Role} size="small" sx={{ height: 18, fontSize: '0.65rem', borderRadius: '4px', bgcolor: '#F5F5F5', color: COLORS.textSecondary }} />,
    },
    {
      key: 'Delegated_Role', label: 'Delegated Role', minWidth: 120, sortable: true,
      render: (r) => {
        const c = ROLE_COLORS[r.Delegated_Role] || COLORS.primary;
        return <Chip label={r.Delegated_Role} size="small" sx={{ height: 18, fontSize: '0.65rem', borderRadius: '4px', bgcolor: `${c}15`, color: c, border: `1px solid ${c}30` }} />;
      },
    },
    {
      key: 'Status', label: 'Status', minWidth: 90, sortable: true,
      render: (r) => {
        const st = STATUS_STYLE[r.Status] || STATUS_STYLE.ACTIVE;
        return (
          <Chip label={r.Status} size="small" sx={{
            height: 18, fontSize: '0.62rem', fontWeight: 700, borderRadius: '4px',
            bgcolor: st.bg, color: st.text,
          }} />
        );
      },
    },
    {
      key: 'Delegation_Source', label: 'Source', minWidth: 90,
      render: (r) => <Typography sx={{ fontSize: '0.72rem', color: COLORS.textSecondary }}>{r.Delegation_Source || '—'}</Typography>,
    },
    {
      key: 'Manager_Name', label: 'Delegated By', minWidth: 120,
      render: (r) => <Typography sx={{ fontSize: '0.72rem', color: COLORS.textSecondary }}>{r.Manager_Name || '—'}</Typography>,
    },
    {
      key: 'Expires_At', label: 'Expires', minWidth: 130, sortable: true,
      render: (r) => <Typography sx={{ fontSize: '0.72rem', fontFamily: 'monospace', color: COLORS.textSecondary }}>{fmtTime(r.Expires_At)}</Typography>,
    },
    {
      key: 'Reason', label: 'Reason', minWidth: 140,
      render: (r) => <Typography sx={{ fontSize: '0.72rem', color: COLORS.textSecondary, maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.Reason || '—'}</Typography>,
    },
    {
      key: '_actions', label: '', minWidth: 60, sortable: false,
      render: (r) => (
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          {r.Status === 'ACTIVE' && (
            <>
              <Tooltip title="Edit">
                <IconButton size="small" onClick={() => onEdit(r)} sx={{ p: 0.5 }}>
                  <Edit sx={{ fontSize: 13, color: COLORS.textSecondary }} />
                </IconButton>
              </Tooltip>
              <Tooltip title="Cancel">
                <IconButton size="small" onClick={() => onCancel(r.Id)} sx={{ p: 0.5 }}>
                  <Cancel sx={{ fontSize: 13, color: '#C62828' }} />
                </IconButton>
              </Tooltip>
            </>
          )}
        </Box>
      ),
    },
  ], [onCancel, onEdit]);

  return (
    <Panel title="All Delegations" sx={{ height: '100%' }}>
      {loading ? (
        <Box sx={{ px: 2, py: 1.5 }}>
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} height={36} sx={{ mb: 0.5, borderRadius: 1 }} />)}
        </Box>
      ) : (
        <DataTable columns={columns} rows={Array.isArray(delegations) ? delegations : []} keyField="Id"
          size="small" dense hideToolbar sx={{ border: 'none', borderRadius: 0 }} />
      )}
    </Panel>
  );
}

export default function DelegationManagement() {
  const [summary, setSummary] = useState({});
  const [activeDelegations, setActiveDelegations] = useState([]);
  const [allDelegations, setAllDelegations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editDelegation, setEditDelegation] = useState(null);

  const fetchData = useCallback(async () => {
    setFetchError(null);
    try {
      const [sumRes, activeRes, allRes] = await Promise.all([
        operatorDelegationService.getDelegationSummary().catch(() => ({ data: { data: {} } })),
        operatorDelegationService.getActiveDelegations().catch(() => ({ data: { data: [] } })),
        operatorDelegationService.listDelegations().catch(() => ({ data: { data: [] } })),
      ]);
      setSummary(sumRes.data?.data || {});
      setActiveDelegations(activeRes.data?.data || []);
      setAllDelegations(allRes.data?.data || []);
    } catch {
      setFetchError('Could not load delegation data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const id = setInterval(fetchData, 30000);
    return () => clearInterval(id);
  }, [fetchData]);

  const handleCancel = async (delegationId) => {
    if (!window.confirm('Cancel this delegation?')) return;
    try {
      await operatorDelegationService.cancelDelegation(delegationId);
      fetchData();
    } catch (err) {
      alert(err.response?.data?.error?.message || 'Failed to cancel delegation');
    }
  };

  const handleEdit = (delegation) => {
    setEditDelegation(delegation);
    setDialogOpen(true);
  };

  const handleCreate = () => {
    setEditDelegation(null);
    setDialogOpen(true);
  };

  return (
    <Box sx={{
      bgcolor: COLORS.background, minHeight: '100vh',
      px: { xs: 2, md: 3 }, py: 2,
      fontFamily: '"Manrope","Roboto","Helvetica",sans-serif',
    }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', mb: 2, flexWrap: 'wrap', gap: 1 }}>
        <Box>
          <Typography sx={{ fontSize: '1.05rem', fontWeight: 700, color: COLORS.textPrimary, letterSpacing: '-0.01em' }}>
            Operator Role Delegation
          </Typography>
          <Typography sx={{ fontSize: '0.72rem', color: COLORS.textSecondary, mt: 0.15 }}>
            Manage operator role assignments and delegation
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Button
            variant="contained" startIcon={<Add sx={{ fontSize: 14 }} />}
            onClick={handleCreate}
            sx={{
              fontSize: '0.78rem', textTransform: 'none', bgcolor: COLORS.primary,
              '&:hover': { bgcolor: COLORS.primaryDark },
            }}
          >
            New Delegation
          </Button>
          <Tooltip title="Refresh">
            <span>
              <IconButton size="small" onClick={fetchData} disabled={loading}
                sx={{ border: `1px solid ${COLORS.border}`, borderRadius: '8px', p: 0.5 }}>
                <Refresh sx={{ fontSize: 16 }} />
              </IconButton>
            </span>
          </Tooltip>
        </Box>
      </Box>

      {fetchError && (
        <Alert severity="error" onClose={() => setFetchError(null)} sx={{ mb: 2, fontSize: '0.75rem', borderRadius: '10px' }}>
          {fetchError}
        </Alert>
      )}

      <Box sx={{ mb: 2 }}>
        <KpiStrip summary={summary} loading={loading} />
      </Box>

      <Grid container spacing={1.5} sx={{ mb: 2 }}>
        <Grid item xs={12} md={7}>
          <ActiveDelegations delegations={activeDelegations} loading={loading} onCancel={handleCancel} onEdit={handleEdit} />
        </Grid>
        <Grid item xs={12} md={5}>
          <Panel title="Quick Stats" sx={{ height: '100%' }}>
            {loading ? <Skeleton height={120} sx={{ mx: 2, my: 1.5, borderRadius: 1 }} /> : (
              <Box sx={{ px: 2, py: 1.5 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.75, borderBottom: `1px solid ${COLORS.borderLight}` }}>
                  <Typography sx={{ fontSize: '0.75rem', color: COLORS.textSecondary }}>Active delegations</Typography>
                  <Typography sx={{ fontSize: '0.85rem', fontWeight: 700, color: '#2E7D32' }}>{summary.ActiveDelegations || 0}</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.75, borderBottom: `1px solid ${COLORS.borderLight}` }}>
                  <Typography sx={{ fontSize: '0.75rem', color: COLORS.textSecondary }}>Total delegations</Typography>
                  <Typography sx={{ fontSize: '0.85rem', fontWeight: 700, color: COLORS.primary }}>{summary.TotalDelegations || 0}</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.75, borderBottom: `1px solid ${COLORS.borderLight}` }}>
                  <Typography sx={{ fontSize: '0.75rem', color: COLORS.textSecondary }}>Expired</Typography>
                  <Typography sx={{ fontSize: '0.85rem', fontWeight: 700, color: '#9E9E9E' }}>{summary.ExpiredDelegations || 0}</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.75 }}>
                  <Typography sx={{ fontSize: '0.75rem', color: COLORS.textSecondary }}>Cancelled</Typography>
                  <Typography sx={{ fontSize: '0.85rem', fontWeight: 700, color: '#C62828' }}>{summary.CancelledDelegations || 0}</Typography>
                </Box>
              </Box>
            )}
          </Panel>
        </Grid>
      </Grid>

      <AllDelegations delegations={allDelegations} loading={loading} onCancel={handleCancel} onEdit={handleEdit} />

      <DelegationDialog
        open={dialogOpen}
        onClose={() => { setDialogOpen(false); setEditDelegation(null); }}
        delegation={editDelegation}
        onSaved={fetchData}
      />
    </Box>
  );
}
