import { useMemo } from 'react';
import { Box, Typography, Chip } from '@mui/material';
import Panel from './Panel';
import SkeletonRows from './SkeletonRows';
import StatusChip from '../../common/StatusChip';
import { COLORS } from '../../../theme/tokens';

export default function TeamOverview({ opPerf, liveOps, loading }) {
  const operatorMap = useMemo(() => {
    if (!Array.isArray(liveOps)) return {};
    const map = {};
    liveOps.forEach((op) => {
      const name = op.Operator || 'Unknown';
      if (!map[name]) {
        map[name] = { name, activeBins: 0, statuses: [] };
      }
      map[name].activeBins++;
      map[name].statuses.push(op.Current_Status);
    });
    return map;
  }, [liveOps]);

  const operators = Object.values(operatorMap);

  return (
    <Panel title="Team Overview" sx={{ height: '100%' }}>
      {loading ? <SkeletonRows n={4} h={36} /> : operators.length === 0 ? (
        <Box sx={{ px: 2, py: 3, textAlign: 'center' }}>
          <Typography sx={{ fontSize: '0.75rem', color: COLORS.textSecondary }}>No active operators</Typography>
        </Box>
      ) : (
        <Box sx={{ px: 2, py: 1 }}>
          {operators.map((op, i) => (
            <Box
              key={op.name}
              sx={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                py: 1,
                borderBottom: i < operators.length - 1 ? `1px solid ${COLORS.borderLight}` : 'none',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Box sx={{
                  width: 32, height: 32, borderRadius: '50%',
                  bgcolor: '#212529', color: '#fff',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '0.75rem', fontWeight: 700,
                }}>
                  {op.name.charAt(0).toUpperCase()}
                </Box>
                <Box>
                  <Typography sx={{ fontSize: '0.78rem', fontWeight: 600, color: COLORS.textPrimary }}>{op.name}</Typography>
                  <Typography sx={{ fontSize: '0.65rem', color: COLORS.textSecondary }}>
                    {op.activeBins} active bin{op.activeBins !== 1 ? 's' : ''}
                  </Typography>
                </Box>
              </Box>
              <Box sx={{ display: 'flex', gap: 0.5 }}>
                {op.statuses.slice(0, 3).map((s, j) => (
                  <StatusChip key={j} status={s} />
                ))}
                {op.statuses.length > 3 && (
                  <Chip label={`+${op.statuses.length - 3}`} size="small" sx={{ height: 18, fontSize: '0.6rem' }} />
                )}
              </Box>
            </Box>
          ))}
        </Box>
      )}
    </Panel>
  );
}
