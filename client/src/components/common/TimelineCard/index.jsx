import { Box, Typography } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import RadioButtonCheckedIcon from '@mui/icons-material/RadioButtonChecked';
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked';
import { COLORS, BORDER_RADIUS, SHADOWS, SPACING } from '../../../theme/tokens';

function StatusIndicator({ state, color }) {
  if (state === 'completed') {
    return (
      <Box sx={{
        width: 22, height: 22, borderRadius: '50%',
        bgcolor: COLORS.success,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexShrink: 0,
      }}>
        <CheckCircleIcon sx={{ fontSize: 16, color: COLORS.textInverse }} />
      </Box>
    );
  }
  if (state === 'current') {
    return (
      <Box sx={{
        width: 22, height: 22, borderRadius: '50%',
        bgcolor: COLORS.primary,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexShrink: 0,
        boxShadow: `0 0 0 4px ${COLORS.primaryBg}`,
      }}>
        <RadioButtonCheckedIcon sx={{ fontSize: 14, color: COLORS.textInverse }} />
      </Box>
    );
  }
  return (
    <Box sx={{
      width: 22, height: 22, borderRadius: '50%',
      border: `2px solid ${COLORS.border}`,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      flexShrink: 0,
    }}>
      <RadioButtonUncheckedIcon sx={{ fontSize: 14, color: COLORS.textDisabled }} />
    </Box>
  );
}

export default function TimelineCard({
  icon: Icon,
  color = '#1976d2',
  type,
  operator,
  date,
  fields = [],
  last = false,
  state = 'completed',
}) {
  const isCompleted = state === 'completed';
  const isCurrent = state === 'current';
  const isPending = state === 'pending';

  return (
    <Box sx={{ display: 'flex', gap: 1.5, mb: last ? 0 : 1.5 }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 22, flexShrink: 0, pt: 0.5 }}>
        <StatusIndicator state={state} color={color} />
        {!last && (
          <Box sx={{
            width: 2, flex: 1,
            bgcolor: isCompleted ? COLORS.success : COLORS.border,
            mt: 0.5,
            transition: 'background-color 200ms ease',
          }} />
        )}
      </Box>
      <Box sx={{
        flex: 1,
        py: 1.5, px: 2,
        border: `1px solid ${isCurrent ? COLORS.primary : isPending ? COLORS.borderLight : COLORS.border}`,
        borderRadius: `${BORDER_RADIUS.md}px`,
        backgroundColor: isCurrent ? COLORS.primaryBg : isPending ? COLORS.background : COLORS.surface,
        opacity: isPending ? 0.6 : 1,
        transition: 'all 200ms ease',
        mb: last ? 0 : 0,
      }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.75 }}>
          {Icon && (
            <Icon sx={{
              fontSize: 18,
              color: isCompleted ? COLORS.success : isCurrent ? COLORS.primary : COLORS.textDisabled,
            }} />
          )}
          <Typography variant="subtitle2" sx={{
            fontWeight: 600,
            fontSize: '0.875rem',
            color: isCompleted ? COLORS.textPrimary : isCurrent ? COLORS.primary : COLORS.textSecondary,
          }}>
            {type}
          </Typography>
          {operator && (
            <Typography variant="caption" color="text.secondary" sx={{ ml: 'auto', fontSize: '0.75rem' }}>
              {operator}
            </Typography>
          )}
        </Box>
        {!isPending && (
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
            {fields.map(([label, value]) => (
              <Box key={label}>
                <Typography variant="caption" sx={{
                  fontSize: '0.625rem',
                  lineHeight: 1.2,
                  display: 'block',
                  color: COLORS.textSecondary,
                  textTransform: 'uppercase',
                  letterSpacing: 0.5,
                  fontWeight: 500,
                }}>
                  {label}
                </Typography>
                <Typography variant="body2" sx={{
                  fontSize: '0.8125rem',
                  fontWeight: 600,
                  color: COLORS.textPrimary,
                }}>
                  {value || '\u2014'}
                </Typography>
              </Box>
            ))}
            {date && (
              <Box>
                <Typography variant="caption" sx={{
                  fontSize: '0.625rem',
                  lineHeight: 1.2,
                  display: 'block',
                  color: COLORS.textSecondary,
                  textTransform: 'uppercase',
                  letterSpacing: 0.5,
                  fontWeight: 500,
                }}>
                  Date
                </Typography>
                <Typography variant="body2" sx={{
                  fontSize: '0.8125rem',
                  fontWeight: 600,
                  color: COLORS.textPrimary,
                }}>
                  {date}
                </Typography>
              </Box>
            )}
          </Box>
        )}
        {isPending && (
          <Typography variant="body2" sx={{
            fontSize: '0.8125rem',
            color: COLORS.textSecondary,
            fontStyle: 'italic',
          }}>
            Pending
          </Typography>
        )}
      </Box>
    </Box>
  );
}
