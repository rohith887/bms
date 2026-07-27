import { Box, Typography, Divider, Paper } from '@mui/material';
import { COLORS, SPACING, BORDER_RADIUS, SHADOWS } from '../../../theme/tokens';

export default function FormCard({
  title,
  subtitle,
  action,
  children,
  compact = false,
  sx,
  contentSx,
  ...rest
}) {
  return (
    <Paper
      sx={{
        borderRadius: compact ? `${BORDER_RADIUS.md}px` : `${BORDER_RADIUS.lg}px`,
        boxShadow: SHADOWS.sm,
        border: `1px solid ${COLORS.border}`,
        backgroundColor: COLORS.surface,
        padding: compact
          ? `${1.5 * 8}px`
          : { xs: `${SPACING['2xs']}px`, sm: `${SPACING.sm}px` },
        ...sx,
      }}
      {...rest}
    >
      {title && (
        <>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: compact ? 'center' : 'flex-start', gap: 1, mb: compact ? 1 : 0 }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant={compact ? 'subtitle2' : 'h3'} sx={{ color: COLORS.textPrimary, fontSize: compact ? '0.8125rem' : undefined, fontWeight: 600 }}>
                {title}
              </Typography>
              {subtitle && !compact && (
                <Typography variant="bodySm" sx={{ color: COLORS.textSecondary, mt: 0.5 }}>
                  {subtitle}
                </Typography>
              )}
            </Box>
            {action && <Box sx={{ flexShrink: 0 }}>{action}</Box>}
          </Box>
          {!compact && <Divider sx={{ my: 2, borderColor: COLORS.border }} />}
        </>
      )}
      <Box sx={contentSx}>
        {children}
      </Box>
    </Paper>
  );
}
