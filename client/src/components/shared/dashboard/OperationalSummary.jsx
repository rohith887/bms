import { Box, Typography } from '@mui/material';
import Panel from './Panel';
import SkeletonRows from './SkeletonRows';
import { fmtDur } from '../../../utils/shared/dashboardHelpers';
import { COLORS } from '../../../theme/tokens';

export default function OperationalSummary({ kpis, opPerf, loading }) {
  const todayLoads   = opPerf.reduce((s, o) => s + (o.loading_count   || 0), 0);
  const todayUnloads = opPerf.reduce((s, o) => s + (o.unloading_count || 0), 0);
  const todayCleans  = opPerf.reduce((s, o) => s + (o.cleaning_count  || 0), 0);
  const todayQA      = opPerf.reduce((s, o) => s + (o.qa_count        || 0), 0);
  const totalMins    = opPerf.reduce((s, o) => s + (o.total_minutes   || 0), 0);
  const totalOps     = opPerf.reduce((s, o) => s + (o.total_ops       || 0), 0);
  const avgCycle     = totalOps > 0 ? Math.round(totalMins / totalOps) : 0;

  const rows = [
    { label: "Today's Loading",  value: todayLoads,              color: '#6366F1' },
    { label: "Today's Unloading",value: todayUnloads,            color: '#E76500' },
    { label: "Today's Cleaning", value: todayCleans,             color: '#14B8A6' },
    { label: "Today's QA",       value: todayQA,                 color: '#8B5CF6' },
    { label: 'QA Failed',        value: kpis.qa_failed  || 0,   color: '#EF4444' },
    { label: 'Avg Cycle Time',   value: fmtDur(avgCycle),        color: COLORS.textPrimary, isText: true },
  ];

  return (
    <Panel title="Operational Summary" sx={{ height: '100%' }}>
      {loading ? <SkeletonRows n={6} h={30} /> : (
        <Box sx={{ px: 2, py: 1.25 }}>
          {rows.map((row, i) => (
            <Box key={row.label} sx={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              py: 0.75,
              borderBottom: i < rows.length - 1 ? `1px solid ${COLORS.borderLight}` : 'none',
            }}>
              <Typography sx={{ fontSize: '0.75rem', color: COLORS.textSecondary }}>{row.label}</Typography>
              <Typography sx={{
                fontSize: '0.85rem', fontWeight: 700,
                color: row.isText ? COLORS.textPrimary : row.color,
                fontFeatureSettings: '"tnum"',
              }}>
                {row.value}
              </Typography>
            </Box>
          ))}
        </Box>
      )}
    </Panel>
  );
}
