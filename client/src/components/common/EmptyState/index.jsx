import { Box, Typography, Button, Paper } from '@mui/material';
import InboxIcon from '@mui/icons-material/Inbox';
import { COLORS, BORDER_RADIUS } from '../../../theme/tokens';

export default function EmptyState({ icon, title, message, actionLabel, onAction, actionIcon, compact }) {
  return (
    <Paper
      sx={{
        p: compact ? 2 : 4,
        textAlign: 'center',
        border: `1px dashed ${COLORS.border}`,
        bgcolor: COLORS.surface,
      }}
    >
      <Box sx={{ mb: 1, color: COLORS.textDisabled }}>
        {icon || <InboxIcon sx={{ fontSize: compact ? 28 : 40, opacity: 0.5 }} />}
      </Box>
      <Typography
        sx={{
          fontSize: compact ? '0.8125rem' : '0.9375rem',
          fontWeight: 500,
          color: COLORS.textSecondary,
          mb: message ? 0.5 : 0,
        }}
      >
        {title || 'No data found'}
      </Typography>
      {message && (
        <Typography
          sx={{
            fontSize: '0.75rem',
            color: COLORS.textDisabled,
            maxWidth: 360,
            mx: 'auto',
            lineHeight: 1.5,
          }}
        >
          {message}
        </Typography>
      )}
      {actionLabel && onAction && (
        <Button
          variant="outlined"
          startIcon={actionIcon}
          onClick={onAction}
          sx={{ mt: 2, fontSize: '0.8125rem' }}
        >
          {actionLabel}
        </Button>
      )}
    </Paper>
  );
}
