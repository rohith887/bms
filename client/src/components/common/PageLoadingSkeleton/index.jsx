import { Box, Skeleton } from '@mui/material';
import { COLORS, BORDER_RADIUS } from '../../../theme/tokens';

export default function PageLoadingSkeleton({ rows = 6 }) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, p: 0 }}>
      <Box sx={{ mb: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Skeleton variant="text" width={220} height={32} sx={{ borderRadius: `${BORDER_RADIUS.sm}px` }} />
          <Skeleton variant="text" width={320} height={16} sx={{ mt: 0.25 }} />
        </Box>
        <Skeleton variant="rounded" width={130} height={36} sx={{ borderRadius: `${BORDER_RADIUS.md}px` }} />
      </Box>

      <Skeleton variant="rounded" width="100%" height={40} sx={{ mb: 1.5, borderRadius: `${BORDER_RADIUS.sm}px` }} />

      <Box sx={{ borderRadius: `${BORDER_RADIUS.sm}px`, border: `1px solid ${COLORS.borderLight}`, overflow: 'hidden' }}>
        <Box sx={{ bgcolor: '#F5F7FA', px: 2, py: 1, display: 'flex', gap: 2 }}>
          {[0.2, 0.15, 0.25, 0.12, 0.1].map((w, i) => (
            <Skeleton key={i} variant="text" width={`${w * 100}%`} height={14} />
          ))}
        </Box>

        {Array.from({ length: rows }).map((_, r) => (
          <Box key={r} sx={{ px: 2, py: 1.25, display: 'flex', gap: 2, borderTop: `1px solid ${COLORS.borderLight}` }}>
            {[0.18, 0.22, 0.3, 0.12, 0.1].map((w, c) => (
              <Skeleton key={c} variant="text" width={`${w * 100}%`} height={16} />
            ))}
          </Box>
        ))}
      </Box>
    </Box>
  );
}
