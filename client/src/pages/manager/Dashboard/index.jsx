import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Box, Grid, Typography, IconButton, Chip, Tooltip, Alert, Button,
} from '@mui/material';
import { Link } from 'react-router-dom';
import { Refresh, Launch, People } from '@mui/icons-material';
import { useAlertContext } from '../../../contexts/AlertContext';
import dashboardService from '../../../services/dashboardService';
import operatorDelegationService from '../../../services/operatorDelegationService';
import { COLORS } from '../../../theme/tokens';
import { KpiStrip, LiveOperationsWidget, OperationalSummary, WorkflowDistribution, RecentActivities, AlertsPanel, Panel, SkeletonRows, TeamOverview } from '../../../components/shared/dashboard';

const ROLE_COLORS = {
  Loader: '#3B82F6',
  Unloader: '#F59E0B',
  Cleaner: '#14B8A6',
  QA_Inspector: '#8B5CF6',
};

function remainingTime(expiresAt) {
  if (!expiresAt) return '\u2014';
  const diff = new Date(expiresAt).getTime() - Date.now();
  if (diff <= 0) return 'Expired';
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m`;
}

function DelegationPanel({ delegations, loading }) {
  const rows = useMemo(() => Array.isArray(delegations) ? delegations : [], [delegations]);

  return (
    <Panel
      title="Active Delegations"
      action={
        <Button component={Link} to="/manager/delegation" endIcon={<Launch sx={{ fontSize: 11 }} />}
          size="small" sx={{ fontSize: '0.68rem', textTransform: 'none', minWidth: 0, py: 0.25 }}>
          Manage
        </Button>
      }
      sx={{ height: '100%' }}
    >
      {loading ? <SkeletonRows n={3} h={36} /> : rows.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 4 }}>
          <People sx={{ fontSize: 24, color: COLORS.textDisabled, mb: 0.5 }} />
          <Typography sx={{ fontSize: '0.75rem', color: COLORS.textSecondary }}>No active delegations</Typography>
        </Box>
      ) : (
        <Box sx={{ maxHeight: 250, overflowY: 'auto' }}>
          {rows.slice(0, 5).map((d, i) => {
            const roleColor = ROLE_COLORS[d.Delegated_Role] || COLORS.primary;
            return (
              <Box key={d.Id} sx={{
                display: 'flex', alignItems: 'center', gap: 1.5,
                px: 2, py: 0.85,
                borderBottom: `1px solid ${COLORS.borderLight}`,
                '&:last-child': { borderBottom: 'none' },
                '&:hover': { bgcolor: COLORS.hover },
              }}>
                <Box sx={{
                  width: 28, height: 28, borderRadius: '50%',
                  bgcolor: roleColor, color: '#fff',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '0.65rem', fontWeight: 700, flexShrink: 0,
                }}>
                  {(d.Operator_Name || 'O').charAt(0).toUpperCase()}
                </Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontSize: '0.72rem', fontWeight: 600, color: COLORS.textPrimary }}>
                    {d.Operator_Name || '\u2014'}
                  </Typography>
                  <Typography sx={{ fontSize: '0.62rem', color: COLORS.textSecondary }}>
                    {d.Actual_Role} \u2192 {d.Delegated_Role}
                  </Typography>
                </Box>
                <Chip label={remainingTime(d.Expires_At)} size="small" sx={{
                  height: 18, fontSize: '0.6rem', fontWeight: 600, borderRadius: '4px',
                  bgcolor: '#F5F5F5', color: COLORS.textSecondary,
                }} />
              </Box>
            );
          })}
          {rows.length > 5 && (
            <Box sx={{ textAlign: 'center', py: 1 }}>
              <Typography sx={{ fontSize: '0.68rem', color: COLORS.textSecondary }}>
                +{rows.length - 5} more
              </Typography>
            </Box>
          )}
        </Box>
      )}
    </Panel>
  );
}

export default function ManagerDashboard() {
  const { alerts: ctxAlerts } = useAlertContext();

  const [data,      setData]      = useState(null);
  const [liveOps,   setLiveOps]   = useState([]);
  const [delegations, setDelegations] = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [lastRefresh, setLastRefresh] = useState(null);
  const [refreshSec,  setRefreshSec]  = useState(0);
  const [fetchError,  setFetchError]  = useState(null);
  const [kpiFilter,   setKpiFilter]   = useState(null);

  const fetchDashboard = useCallback(async () => {
    setFetchError(null);
    try {
      const [res, opsRes, delRes] = await Promise.all([
        dashboardService.getAdminDashboard(),
        dashboardService.getLiveOperations().catch(() => ({ data: { data: [] } })),
        operatorDelegationService.getActiveDelegations().catch(() => ({ data: { data: [] } })),
      ]);
      setData(res.data?.data ?? null);
      setLiveOps(opsRes.data?.data ?? []);
      setDelegations(delRes.data?.data ?? []);
      setLastRefresh(new Date());
      setRefreshSec(0);
    } catch {
      setFetchError('Could not load dashboard data. Check server connection.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
    const id = setInterval(fetchDashboard, 60000);
    return () => clearInterval(id);
  }, [fetchDashboard]);

  useEffect(() => {
    const t = setInterval(() => setRefreshSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const kpis     = data?.kpis              ?? {};
  const activity = data?.recentActivity    ?? [];
  const opPerf   = data?.operatorPerformance ?? [];
  const alerts   = (data?.alerts?.length ?? 0) > 0 ? data.alerts : (ctxAlerts ?? []);

  const refreshLabel = lastRefresh
    ? (refreshSec < 60 ? `${refreshSec}s ago` : `${Math.floor(refreshSec / 60)}m ago`)
    : null;

  return (
    <Box sx={{
      bgcolor: COLORS.background,
      minHeight: '100vh',
      px: { xs: 2, md: 3 },
      py: 2,
      fontFamily: '"Manrope","Roboto","Helvetica",sans-serif',
    }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', mb: 2, flexWrap: 'wrap', gap: 1 }}>
        <Box>
          <Typography sx={{ fontSize: '1.05rem', fontWeight: 700, color: COLORS.textPrimary, letterSpacing: '-0.01em' }}>
            Operations Dashboard
          </Typography>
          <Typography sx={{ fontSize: '0.72rem', color: COLORS.textSecondary, mt: 0.15 }}>
            Real-time overview of bin lifecycle operations
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {refreshLabel && (
            <Typography sx={{ fontSize: '0.65rem', color: COLORS.textDisabled }}>
              Updated {refreshLabel}
            </Typography>
          )}
          <Tooltip title="Refresh">
            <span>
              <IconButton size="small" onClick={fetchDashboard} disabled={loading}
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
        <KpiStrip kpis={kpis} loading={loading} activeFilter={kpiFilter} onFilter={setKpiFilter} />
      </Box>

      <Grid container spacing={1.5} sx={{ mb: 2 }}>
        <Grid item xs={12} md={8} lg={8.5}>
          <LiveOperationsWidget ops={liveOps} loading={loading} statusFilter={kpiFilter} binSummaryPath="/manager/bin-summary" />
        </Grid>
        <Grid item xs={12} md={4} lg={3.5}>
          <OperationalSummary kpis={kpis} opPerf={opPerf} loading={loading} />
        </Grid>
      </Grid>

      <Grid container spacing={1.5} sx={{ mb: 2 }}>
        <Grid item xs={12} md={6}>
          <WorkflowDistribution kpis={kpis} loading={loading} />
        </Grid>
        <Grid item xs={12} md={6}>
          <AlertsPanel alerts={alerts} loading={loading} />
        </Grid>
      </Grid>

      <Grid container spacing={1.5} sx={{ mb: 2 }}>
        <Grid item xs={12} md={8} lg={8.5}>
          <RecentActivities activities={activity} loading={loading} auditLogPath="/admin/audit/log" binSearchPath="/admin/bins" />
        </Grid>
        <Grid item xs={12} md={4} lg={3.5}>
          <TeamOverview opPerf={opPerf} liveOps={liveOps} loading={loading} />
        </Grid>
      </Grid>

      <Grid container spacing={1.5} sx={{ mb: 2 }}>
        <Grid item xs={12} md={6}>
          <DelegationPanel delegations={delegations} loading={loading} />
        </Grid>
      </Grid>
    </Box>
  );
}
