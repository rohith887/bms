import { useMemo } from 'react';
import { Box, Typography, Chip, Button } from '@mui/material';
import { Link } from 'react-router-dom';
import { CheckCircleOutline, FiberManualRecord } from '@mui/icons-material';
import Panel from './Panel';
import SkeletonRows from './SkeletonRows';
import { SEVERITY_COLOR } from '../../../utils/shared/dashboardHelpers';
import { COLORS } from '../../../theme/tokens';

export default function AlertsPanel({ alerts, loading, alertsPath = '/admin/alerts' }) {
  const rows = useMemo(() => (Array.isArray(alerts) ? alerts : []), [alerts]);

  return (
    <Panel
      title="Active Alerts"
      action={
        rows.length > 0
          ? <Button component={Link} to={alertsPath} size="small" sx={{ fontSize: '0.68rem', textTransform: 'none', minWidth: 0, py: 0.25 }}>View All</Button>
          : null
      }
      sx={{ height: '100%' }}
    >
      {loading ? <SkeletonRows n={3} h={34} /> : rows.length === 0 ? (
        <Box sx={{ px: 2, py: 3, display: 'flex', alignItems: 'center', gap: 1 }}>
          <CheckCircleOutline sx={{ fontSize: 20, color: COLORS.success }} />
          <Typography sx={{ fontSize: '0.78rem', fontWeight: 600, color: COLORS.success }}>No Active Alerts</Typography>
        </Box>
      ) : (
        <Box sx={{ maxHeight: 300, overflowY: 'auto' }}>
          {rows.map((a, i) => {
            const sev = SEVERITY_COLOR[a.Severity] || SEVERITY_COLOR.Info;
            return (
              <Box
                key={i}
                component={Link}
                to={alertsPath}
                sx={{
                  display: 'flex', alignItems: 'center', gap: 1.5,
                  px: 2, py: 0.9,
                  textDecoration: 'none',
                  borderBottom: `1px solid ${COLORS.borderLight}`,
                  '&:last-child': { borderBottom: 'none' },
                  '&:hover': { bgcolor: COLORS.hover },
                }}
              >
                <FiberManualRecord sx={{ fontSize: 8, color: sev.dot, flexShrink: 0 }} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: COLORS.textPrimary }}>
                    {(a.Alert_Type || '').replace(/_/g, ' ')}
                  </Typography>
                  <Typography sx={{ fontSize: '0.65rem', color: COLORS.textSecondary }}>
                    {a.count > 1 ? `${a.count} occurrences` : '1 occurrence'}
                  </Typography>
                </Box>
                <Chip label={a.Severity} size="small" sx={{
                  height: 18, fontSize: '0.6rem', fontWeight: 700, borderRadius: '4px',
                  bgcolor: sev.bg, color: sev.text,
                }} />
              </Box>
            );
          })}
        </Box>
      )}
    </Panel>
  );
}
