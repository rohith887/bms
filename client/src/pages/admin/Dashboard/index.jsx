import { useState, useEffect, useCallback } from 'react';
import {
  Box, Grid, Typography, Button, IconButton,
  Tooltip, Alert,
} from '@mui/material';
import { Link } from 'react-router-dom';
import { Refresh, Add as AddIcon, Inventory as InventoryIcon, Assessment as AssessmentIcon, Description as ReportIcon, FactCheckOutlined } from '@mui/icons-material';
import useAuth from '../../../hooks/useAuth';
import { useAlertContext } from '../../../contexts/AlertContext';
import dashboardService from '../../../services/dashboardService';
import { COLORS } from '../../../theme/tokens';
import { KpiStrip, LiveOperationsWidget, OperationalSummary, WorkflowDistribution, RecentActivities, AlertsPanel, Panel } from '../../../components/shared/dashboard';

const QUICK_ACTIONS = [
  { label: 'Register Bin', icon: AddIcon,          path: '/admin/bins/create' },
  { label: 'Bin Master',   icon: InventoryIcon,     path: '/admin/bins'        },
  { label: 'Bin Summary',  icon: AssessmentIcon,    path: '/admin/bin-summary' },
  { label: 'Reports',      icon: ReportIcon,        path: '/admin/reports'     },
  { label: 'Audit Trail',  icon: FactCheckOutlined, path: '/admin/audit/log'   },
];

function QuickActions() {
  return (
    <Panel title="Quick Actions" sx={{ height: '100%' }}>
      <Box sx={{ p: 1.5 }}>
        <Grid container spacing={1}>
          {QUICK_ACTIONS.map((a) => {
            const IconCmp = a.icon;
            return (
              <Grid item xs={6} key={a.label}>
                <Button
                  component={Link}
                  to={a.path}
                  variant="outlined"
                  sx={{
                    width: '100%',
                    height: 60,
                    flexDirection: 'column',
                    gap: 0.5,
                    borderColor: COLORS.border,
                    borderRadius: '8px',
                    color: COLORS.textSecondary,
                    textTransform: 'none',
                    fontSize: '0.7rem',
                    fontWeight: 600,
                    lineHeight: 1.2,
                    bgcolor: '#fff',
                    transition: 'all 0.15s ease',
                    '&:hover': {
                      borderColor: COLORS.primary,
                      color: COLORS.primary,
                      bgcolor: COLORS.primaryBg,
                      boxShadow: `0 2px 8px ${COLORS.primary}18`,
                    },
                  }}
                >
                  <IconCmp sx={{ fontSize: 18 }} />
                  {a.label}
                </Button>
              </Grid>
            );
          })}
        </Grid>
      </Box>
    </Panel>
  );
}

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const { alerts: ctxAlerts } = useAlertContext();

  const [data,      setData]      = useState(null);
  const [liveOps,   setLiveOps]   = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [lastRefresh, setLastRefresh] = useState(null);
  const [refreshSec,  setRefreshSec]  = useState(0);
  const [fetchError,  setFetchError]  = useState(null);
  const [kpiFilter,   setKpiFilter]   = useState(null);

  const fetchDashboard = useCallback(async () => {
    setFetchError(null);
    try {
      const [res, opsRes] = await Promise.all([
        dashboardService.getAdminDashboard(),
        dashboardService.getLiveOperations().catch(() => ({ data: { data: [] } })),
      ]);
      setData(res.data?.data ?? null);
      setLiveOps(opsRes.data?.data ?? []);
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
            Bin Lifecycle Dashboard
          </Typography>
          <Typography sx={{ fontSize: '0.72rem', color: COLORS.textSecondary, mt: 0.15 }}>
            Current operational status of pharmaceutical bins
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
          <LiveOperationsWidget ops={liveOps} loading={loading} statusFilter={kpiFilter} binSummaryPath="/admin/bin-summary" />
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
          <RecentActivities activities={activity} loading={loading} />
        </Grid>
        <Grid item xs={12} md={4} lg={3.5}>
          <QuickActions />
        </Grid>
      </Grid>
    </Box>
  );
}
