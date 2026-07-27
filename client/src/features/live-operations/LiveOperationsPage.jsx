import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Box, Typography, IconButton, Tooltip, Alert, Chip,
} from '@mui/material';
import { Refresh } from '@mui/icons-material';
import DataTable from '../../components/common/DataTable';
import StatusChip from '../../components/common/StatusChip';
import PageHeader from '../../components/common/PageHeader';
import dashboardService from '../../services/dashboardService';
import { COLORS } from '../../theme/tokens';
import { IN_PROGRESS_STATUSES, normalizeStatus, fmtTime, fmtDur } from '../../utils/shared/dashboardHelpers';

export default function LiveOperationsPage({ readOnly = false }) {
  const [ops, setOps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);
  const [lastRefresh, setLastRefresh] = useState(null);
  const [refreshSec, setRefreshSec] = useState(0);

  const fetchOps = useCallback(async () => {
    setFetchError(null);
    try {
      const res = await dashboardService.getLiveOperations();
      setOps(res.data?.data ?? []);
      setLastRefresh(new Date());
      setRefreshSec(0);
    } catch {
      setFetchError('Could not load live operations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOps();
    const id = setInterval(fetchOps, 30000);
    return () => clearInterval(id);
  }, [fetchOps]);

  useEffect(() => {
    const t = setInterval(() => setRefreshSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const rows = useMemo(() => {
    return [...(Array.isArray(ops) ? ops : [])].sort(
      (a, b) => new Date(b.Started_At) - new Date(a.Started_At)
    );
  }, [ops]);

  const columns = useMemo(() => [
    {
      key: 'Bin_Number', label: 'Bin', minWidth: 90, sortable: true,
      render: (r) => (
        <Typography sx={{ fontSize: '0.78rem', fontWeight: 700, color: COLORS.primary, fontFamily: 'monospace' }}>
          {r.Bin_Number}
        </Typography>
      ),
    },
    {
      key: 'Material_Name', label: 'Material', minWidth: 130,
      render: (r) => <Typography sx={{ fontSize: '0.78rem', color: COLORS.textPrimary }}>{r.Material_Name || '\u2014'}</Typography>,
    },
    {
      key: 'Current_Operation', label: 'Status', minWidth: 140, sortable: true,
      render: (r) => <StatusChip status={r.Current_Status || r.Current_Operation} />,
    },
    {
      key: 'Operator', label: 'Operator', minWidth: 120,
      render: (r) => <Typography sx={{ fontSize: '0.78rem', color: COLORS.textSecondary }}>{r.Operator || '\u2014'}</Typography>,
    },
    {
      key: 'Location', label: 'Location', minWidth: 110,
      render: (r) => {
        const loc = r.Location || [r.Bay_Name, r.Tank_Name].filter(Boolean).join(' / ') || '\u2014';
        return <Typography sx={{ fontSize: '0.75rem', color: COLORS.textSecondary }}>{loc}</Typography>;
      },
    },
    {
      key: 'Started_At', label: 'Started', minWidth: 120, sortable: true,
      render: (r) => <Typography sx={{ fontSize: '0.72rem', fontFamily: 'monospace', color: COLORS.textSecondary }}>{fmtTime(r.Started_At)}</Typography>,
    },
    {
      key: 'Duration_Minutes', label: 'Elapsed', minWidth: 80, sortable: true,
      render: (r) => {
        const status = normalizeStatus(r.Current_Status);
        const isInProgress = IN_PROGRESS_STATUSES.has(status) || /_in_progress$/i.test(status);
        if (isInProgress) {
          const mins = r.Duration_Minutes ?? 0;
          const over = mins > 240;
          return (
            <Chip label={fmtDur(mins)} size="small" sx={{
              height: 20, fontSize: '0.68rem', fontWeight: 600, borderRadius: '4px',
              bgcolor: over ? '#FFEBEE' : '#F5F5F5',
              color: over ? '#C62828' : COLORS.textPrimary,
              border: over ? '1px solid #FFCDD2' : 'none',
            }} />
          );
        }
        if (/^Awaiting_/i.test(status) && r.Started_At) {
          const waitMins = Math.floor((Date.now() - new Date(r.Started_At).getTime()) / 60000);
          const over = waitMins > 60;
          return (
            <Chip label={`${fmtDur(waitMins)} wait`} size="small" sx={{
              height: 20, fontSize: '0.68rem', fontWeight: 600, borderRadius: '4px',
              bgcolor: over ? '#FFF3E0' : '#F5F5F5',
              color: over ? '#E65100' : COLORS.textPrimary,
              border: over ? '1px solid #FFE0B2' : 'none',
            }} />
          );
        }
        return <Chip label={fmtDur(r.Duration_Minutes ?? 0)} size="small" sx={{ height: 20, fontSize: '0.68rem', fontWeight: 600, borderRadius: '4px', bgcolor: '#F5F5F5', color: COLORS.textPrimary }} />;
      },
    },
  ], []);

  const refreshLabel = lastRefresh
    ? (refreshSec < 60 ? `${refreshSec}s ago` : `${Math.floor(refreshSec / 60)}m ago`)
    : null;

  return (
    <Box sx={{ bgcolor: COLORS.background, minHeight: '100vh', px: { xs: 2, md: 3 }, py: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
        <PageHeader
          title="Live Operations"
          subtitle="Real-time view of all bin operations"
        />
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {refreshLabel && (
            <Typography sx={{ fontSize: '0.65rem', color: COLORS.textDisabled }}>
              Updated {refreshLabel}
            </Typography>
          )}
          <Tooltip title="Refresh">
            <span>
              <IconButton size="small" onClick={fetchOps} disabled={loading}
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

      {loading ? (
        <Box sx={{ py: 6, textAlign: 'center' }}>
          <Typography sx={{ fontSize: '0.8rem', color: COLORS.textSecondary }}>Loading operations...</Typography>
        </Box>
      ) : rows.length === 0 ? (
        <Box sx={{ py: 6, textAlign: 'center' }}>
          <Typography sx={{ fontSize: '0.8rem', color: COLORS.textSecondary }}>No active operations</Typography>
        </Box>
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          keyField="Bin_ID"
          size="small"
          dense
          sx={{ bgcolor: '#fff', borderRadius: '10px', border: `1px solid ${COLORS.border}` }}
        />
      )}
    </Box>
  );
}
