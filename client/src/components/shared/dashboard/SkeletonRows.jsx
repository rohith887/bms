import { Box, Skeleton } from '@mui/material';

export default function SkeletonRows({ n = 4, h = 36 }) {
  return (
    <Box sx={{ px: 2, py: 1.5 }}>
      {Array.from({ length: n }).map((_, i) => (
        <Skeleton key={i} height={h} sx={{ mb: 0.5, borderRadius: 1 }} />
      ))}
    </Box>
  );
}
