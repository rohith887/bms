import { Box, Skeleton } from '@mui/material';
import { COLORS, BORDER_RADIUS } from '../../../theme/tokens';

export default function TableLoadingSkeleton({ columns = 5, rows = 8 }) {
  return (
    <Box sx={{ flex: 1, minHeight: 0 }}>
      <Box sx={{ borderRadius: `${BORDER_RADIUS.sm}px`, border: `1px solid ${COLORS.borderLight}`, overflow: 'hidden' }}>
        <Box sx={{ bgcolor: '#F5F7FA', px: 2, py: 1, display: 'flex', gap: 3 }}>
          {Array.from({ length: columns }).map((_, i) => (
            <Skeleton key={i} variant="text" width={80 + Math.random() * 40} height={14} />
          ))}
        </Box>

        {Array.from({ length: rows }).map((_, r) => (
          <Box key={r} sx={{ px: 2, py: 1.5, display: 'flex', gap: 3, alignItems: 'center', borderTop: `1px solid ${COLORS.borderLight}` }}>
            {Array.from({ length: columns }).map((_, c) => (
              <Skeleton key={c} variant="text" width={60 + Math.random() * 60} height={16} />
            ))}
          </Box>
        ))}
      </Box>

      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 1.5, px: 0.5 }}>
        <Skeleton variant="text" width={140} height={16} />
        <Skeleton variant="rounded" width={200} height={32} sx={{ borderRadius: `${BORDER_RADIUS.sm}px` }} />
      </Box>
    </Box>
  );
}
