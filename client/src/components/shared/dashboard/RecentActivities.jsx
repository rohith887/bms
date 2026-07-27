import { useMemo } from 'react';
import { Box, Typography, Button } from '@mui/material';
import { Link, useNavigate } from 'react-router-dom';
import { AccessTime, Launch, FiberManualRecord } from '@mui/icons-material';
import Panel from './Panel';
import SkeletonRows from './SkeletonRows';
import { ACTION_META, relTime } from '../../../utils/shared/dashboardHelpers';
import { COLORS } from '../../../theme/tokens';

export default function RecentActivities({ activities, loading, auditLogPath = '/admin/audit/log', binSearchPath = '/admin/bins' }) {
  const nav = useNavigate();
  const rows = useMemo(() => (Array.isArray(activities) ? activities.slice(0, 15) : []), [activities]);

  return (
    <Panel
      title="Recent Activities"
      action={
        <Button component={Link} to={auditLogPath} endIcon={<Launch sx={{ fontSize: 11 }} />}
          size="small" sx={{ fontSize: '0.68rem', textTransform: 'none', minWidth: 0, py: 0.25 }}>
          All
        </Button>
      }
    >
      {loading ? <SkeletonRows n={6} h={30} /> : rows.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 4 }}>
          <AccessTime sx={{ fontSize: 24, color: COLORS.textDisabled, mb: 0.5 }} />
          <Typography sx={{ fontSize: '0.75rem', color: COLORS.textSecondary }}>No recent activity</Typography>
        </Box>
      ) : (
        <Box sx={{ maxHeight: 300, overflowY: 'auto' }}>
          {rows.map((a, i) => {
            const meta = ACTION_META[a.Action_Type] || { label: (a.Action_Type || '').replace(/_/g, ' '), color: COLORS.textSecondary };
            const binNum = a.Bin_Number;
            return (
              <Box
                key={a.Audit_ID || i}
                sx={{
                  display: 'flex', alignItems: 'center', gap: 1,
                  px: 2, py: 0.75,
                  borderBottom: `1px solid ${COLORS.borderLight}`,
                  '&:last-child': { borderBottom: 'none' },
                  '&:hover': { bgcolor: COLORS.hover },
                }}
              >
                <FiberManualRecord sx={{ fontSize: 8, color: meta.color, flexShrink: 0 }} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontSize: '0.75rem', color: COLORS.textPrimary, lineHeight: 1.3 }}>
                    {binNum ? (
                      <>
                        <Box
                          component="span"
                          onClick={() => nav(`${binSearchPath}?search=${binNum}`)}
                          sx={{ fontWeight: 700, color: COLORS.primary, cursor: 'pointer', fontFamily: 'monospace', '&:hover': { textDecoration: 'underline' } }}
                        >
                          {binNum}
                        </Box>
                        {' '}{meta.label.toLowerCase()}
                      </>
                    ) : meta.label}
                  </Typography>
                  <Typography sx={{ fontSize: '0.65rem', color: COLORS.textSecondary }}>{a.Actor_Name || 'System'}</Typography>
                </Box>
                <Typography sx={{ fontSize: '0.65rem', color: COLORS.textDisabled, flexShrink: 0 }}>
                  {relTime(a.Event_Timestamp)}
                </Typography>
              </Box>
            );
          })}
        </Box>
      )}
    </Panel>
  );
}
