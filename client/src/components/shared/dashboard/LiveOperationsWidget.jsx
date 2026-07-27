import { useMemo } from 'react';
import { Box, Typography, Chip, Button } from '@mui/material';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle, Launch } from '@mui/icons-material';
import DataTable from '../../common/DataTable';
import StatusChip from '../../common/StatusChip';
import Panel from './Panel';
import SkeletonRows from './SkeletonRows';
import { KPI_DEFS, IN_PROGRESS_STATUSES, EMPTY_MESSAGES, normalizeStatus, fmtTime, fmtDur } from '../../../utils/shared/dashboardHelpers';
import { COLORS } from '../../../theme/tokens';

export default function LiveOperationsWidget({ ops, loading, statusFilter, binSummaryPath = '/admin/bin-summary', readOnly = false }) {
  const nav = useNavigate();

  const rows = useMemo(() => {
    if (!Array.isArray(ops)) return [];
    const ns = normalizeStatus(statusFilter);
    const filtered = ns
      ? ops.filter((r) => normalizeStatus(r.Current_Status) === ns)
      : ops;
    return [...filtered].sort((a, b) => new Date(a.Started_At) - new Date(b.Started_At));
  }, [ops, statusFilter]);

  const panelTitle = useMemo(() => {
    if (!statusFilter) return 'Live Bin Operations';
    const def = KPI_DEFS.find((d) => d.filterStatus === statusFilter);
    const count = rows.length;
    const label = def ? def.label : statusFilter.replace(/_/g, ' ');
    return `${label} Bins (${count})`;
  }, [statusFilter, rows.length]);

  const columns = useMemo(() => [
    {
      key: 'Bin_Number',
      label: 'Bin',
      minWidth: 90,
      sortable: true,
      render: (r) => (
        <Typography
          component="span"
          onClick={(e) => { e.stopPropagation(); nav(`${binSummaryPath}?search=${r.Bin_Number}`); }}
          sx={{ fontSize: '0.78rem', fontWeight: 700, color: COLORS.primary, cursor: 'pointer', fontFamily: 'monospace', '&:hover': { textDecoration: 'underline' } }}
        >
          {r.Bin_Number}
        </Typography>
      ),
    },
    {
      key: 'Material_Name',
      label: 'Material',
      minWidth: 130,
      render: (r) => <Typography sx={{ fontSize: '0.78rem', color: COLORS.textPrimary }}>{r.Material_Name || '\u2014'}</Typography>,
    },
    {
      key: 'Current_Operation',
      label: 'Current Stage',
      minWidth: 140,
      sortable: true,
      render: (r) => <StatusChip status={r.Current_Status || r.Current_Operation} />,
    },
    {
      key: 'Operator',
      label: 'Operator',
      minWidth: 120,
      render: (r) => <Typography sx={{ fontSize: '0.78rem', color: COLORS.textSecondary }}>{r.Operator || '\u2014'}</Typography>,
    },
    {
      key: 'Location',
      label: 'Location',
      minWidth: 110,
      render: (r) => {
        const loc = r.Location || [r.Bay_Name, r.Tank_Name].filter(Boolean).join(' / ') || '\u2014';
        return <Typography sx={{ fontSize: '0.75rem', color: COLORS.textSecondary }}>{loc}</Typography>;
      },
    },
    {
      key: 'Started_At',
      label: 'Started',
      minWidth: 120,
      sortable: true,
      render: (r) => <Typography sx={{ fontSize: '0.72rem', fontFamily: 'monospace', color: COLORS.textSecondary }}>{fmtTime(r.Started_At)}</Typography>,
    },
    {
      key: 'Duration_Minutes',
      label: 'Elapsed',
      minWidth: 80,
      sortable: true,
      render: (r) => {
        const status = normalizeStatus(r.Current_Status);
        const isInProgress = IN_PROGRESS_STATUSES.has(status) || /_in_progress$/i.test(status);

        if (isInProgress) {
          const mins = r.Duration_Minutes ?? 0;
          const over = mins > 240;
          return (
            <Chip
              label={fmtDur(mins)}
              size="small"
              sx={{
                height: 20, fontSize: '0.68rem', fontWeight: 600, borderRadius: '4px',
                bgcolor: over ? '#FFEBEE' : '#F5F5F5',
                color: over ? '#C62828' : COLORS.textPrimary,
                border: over ? '1px solid #FFCDD2' : 'none',
              }}
            />
          );
        }

        if (/^Awaiting_/i.test(status) && r.Started_At) {
          const waitMins = Math.floor((Date.now() - new Date(r.Started_At).getTime()) / 60000);
          const over = waitMins > 60;
          return (
            <Chip
              label={`${fmtDur(waitMins)} wait`}
              size="small"
              sx={{
                height: 20, fontSize: '0.68rem', fontWeight: 600, borderRadius: '4px',
                bgcolor: over ? '#FFF3E0' : '#F5F5F5',
                color: over ? '#E65100' : COLORS.textPrimary,
                border: over ? '1px solid #FFE0B2' : 'none',
              }}
            />
          );
        }

        if (/^QA_Failed$/i.test(status) && r.Started_At) {
          return (
            <Typography sx={{ fontSize: '0.72rem', fontFamily: 'monospace', color: '#C62828' }}>
              {fmtTime(r.Started_At)}
            </Typography>
          );
        }

        const mins = r.Duration_Minutes ?? 0;
        return (
          <Chip
            label={fmtDur(mins)}
            size="small"
            sx={{
              height: 20, fontSize: '0.68rem', fontWeight: 600, borderRadius: '4px',
              bgcolor: '#F5F5F5', color: COLORS.textPrimary,
            }}
          />
        );
      },
    },
  ], [nav, binSummaryPath]);

  return (
    <Panel
      title={panelTitle}
      action={
        <Button component={Link} to={binSummaryPath} endIcon={<Launch sx={{ fontSize: 11 }} />}
          size="small" sx={{ fontSize: '0.68rem', textTransform: 'none', minWidth: 0, py: 0.25 }}>
          All
        </Button>
      }
      sx={{ height: '100%' }}
    >
      {loading ? <SkeletonRows n={5} /> : rows.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 5 }}>
          <CheckCircle sx={{ fontSize: 28, color: COLORS.success, mb: 0.5, opacity: 0.7 }} />
          <Typography sx={{ fontSize: '0.8rem', color: COLORS.textSecondary }}>
            {statusFilter ? (EMPTY_MESSAGES[statusFilter] || 'No bins match this filter.') : 'No active operations'}
          </Typography>
        </Box>
      ) : (
        <DataTable
          key={statusFilter || '__all__'}
          columns={columns} rows={rows} keyField="Bin_ID"
          size="small" dense hideToolbar
          sx={{ border: 'none', borderRadius: 0 }}
        />
      )}
    </Panel>
  );
}
