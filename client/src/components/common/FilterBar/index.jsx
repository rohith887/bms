import { Box, Paper, IconButton, Tooltip, Typography } from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import FilterListIcon from '@mui/icons-material/FilterList';
import { COLORS, SHADOWS } from '../../../theme/tokens';

export default function FilterBar({ children, onReset, loading, title, sx }) {
  return (
    <Paper
      sx={{
        p: 1.5,
        mb: 1.5,
        display: 'flex',
        gap: 1.5,
        alignItems: 'flex-end',
        flexWrap: 'wrap',
        border: `1px solid ${COLORS.border}`,
        boxShadow: SHADOWS.sm,
        bgcolor: COLORS.surface,
        ...sx,
      }}
    >
      {title && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mr: 0.5, pb: 0.25 }}>
          <FilterListIcon sx={{ fontSize: 16, color: COLORS.textSecondary }} />
          <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: COLORS.textSecondary, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            {title}
          </Typography>
        </Box>
      )}
      {children}
      {onReset && (
        <Tooltip title="Reset filters">
          <span>
            <IconButton onClick={onReset} disabled={loading} size="small" sx={{ p: 0.5 }}>
              <RefreshIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </span>
        </Tooltip>
      )}
    </Paper>
  );
}
