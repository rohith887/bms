import { Box, Skeleton } from '@mui/material';
import { COLORS, BORDER_RADIUS } from '../../../theme/tokens';

export default function DashboardLoadingSkeleton({ metricCount = 4, chartRows = 3 }) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minHeight: 0 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Skeleton variant="text" width={260} height={28} />
          <Skeleton variant="text" width={340} height={14} sx={{ mt: 0.25 }} />
        </Box>
        <Skeleton variant="rounded" width={36} height={36} sx={{ borderRadius: `${BORDER_RADIUS.sm}px` }} />
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(4, 1fr)' }, gap: 1.5 }}>
        {Array.from({ length: metricCount }).map((_, i) => (
          <Box key={i} sx={{ p: 2, borderRadius: `${BORDER_RADIUS.md}px`, border: `1px solid ${COLORS.borderLight}`, bgcolor: COLORS.surface }}>
            <Skeleton variant="text" width="50%" height={28} />
            <Skeleton variant="text" width="70%" height={14} sx={{ mt: 0.5 }} />
          </Box>
        ))}
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 1.5 }}>
        {[1, 2].map((i) => (
          <Box key={i} sx={{ p: 2, borderRadius: `${BORDER_RADIUS.md}px`, border: `1px solid ${COLORS.borderLight}`, bgcolor: COLORS.surface, minHeight: 180 }}>
            <Skeleton variant="text" width="40%" height={20} sx={{ mb: 1.5 }} />
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {Array.from({ length: chartRows }).map((_, r) => (
                <Box key={r} sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <Skeleton variant="circular" width={8} height={8} />
                  <Skeleton variant="rounded" sx={{ flex: 1, height: 24, borderRadius: `${BORDER_RADIUS.sm}px` }} />
                  <Skeleton variant="text" width={40} height={16} />
                </Box>
              ))}
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
