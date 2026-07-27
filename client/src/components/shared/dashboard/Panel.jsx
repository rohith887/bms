import { Box, Typography, Paper } from '@mui/material';
import { COLORS } from '../../../theme/tokens';

export default function Panel({ title, action, children, sx }) {
  return (
    <Paper
      elevation={0}
      sx={{
        border: `1px solid ${COLORS.border}`,
        borderRadius: '10px',
        overflow: 'hidden',
        bgcolor: '#fff',
        ...sx,
      }}
    >
      {(title || action) && (
        <Box sx={{
          px: 2, py: 1,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          borderBottom: `1px solid ${COLORS.border}`,
          bgcolor: COLORS.hover,
          minHeight: 38,
        }}>
          {title && (
            <Typography sx={{ fontSize: '0.78rem', fontWeight: 700, color: COLORS.textPrimary, letterSpacing: '0.01em' }}>
              {title}
            </Typography>
          )}
          {action}
        </Box>
      )}
      {children}
    </Paper>
  );
}
