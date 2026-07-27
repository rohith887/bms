import { Box, Paper, Typography, Button } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import { STATUS_LABELS } from '../../../constants/statusLabels';
import { COLORS, BORDER_RADIUS, SPACING, SHADOWS, TYPOGRAPHY } from '../../../theme/tokens';
import StatusChip from '../StatusChip';

function Field({ label, value }) {
  return (
    <Box>
      <Typography variant="caption" sx={{
        fontSize: '0.625rem',
        textTransform: 'uppercase',
        letterSpacing: 0.8,
        fontWeight: 500,
        color: COLORS.textSecondary,
        mb: 0.25,
        display: 'block',
      }}>
        {label}
      </Typography>
      <Typography variant="body1" sx={{
        fontWeight: 600,
        color: COLORS.textPrimary,
        lineHeight: 1.4,
        fontSize: '0.9375rem',
      }}>
        {value || '\u2014'}
      </Typography>
    </Box>
  );
}

export default function ScanConfirm({ bin, onContinue, loading }) {
  const friendlyStatus = STATUS_LABELS[bin.Current_Status] || bin.Current_Status?.replace(/_/g, ' ') || 'Unknown';

  return (
    <Paper sx={{
      p: { xs: 2, sm: 2.5 },
      borderRadius: `${BORDER_RADIUS.lg}px`,
      boxShadow: SHADOWS.sm,
      border: `1px solid ${COLORS.border}`,
    }}>
      <Box sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1.5,
        mb: 1,
      }}>
        <CheckCircleIcon sx={{ fontSize: 28, color: COLORS.success }} />
        <Typography variant="h6" sx={{
          fontWeight: 600,
          fontSize: '1.125rem',
          color: COLORS.textPrimary,
        }}>
          Bin Identified
        </Typography>
      </Box>

      <Box sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        mb: 3,
        ml: 0.25,
      }}>
        <Typography sx={{
          fontSize: '0.75rem',
          color: COLORS.textSecondary,
          fontWeight: 500,
        }}>
          Current Workflow
        </Typography>
        <StatusChip
          status={bin.Current_Status}
          variant="operator"
          size="medium"
          sx={{ fontWeight: 700, fontSize: '0.8rem', height: 30 }}
        />
      </Box>

      <Box sx={{
        p: 2,
        bgcolor: COLORS.background,
        borderRadius: `${BORDER_RADIUS.sm}px`,
        mb: 2,
        border: `1px solid ${COLORS.borderLight}`,
      }}>
        <Typography sx={{
          ...TYPOGRAPHY.overline,
          color: COLORS.textSecondary,
          mb: 1.5,
          display: 'block',
        }}>
          Bin Information
        </Typography>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Field label="Bin Number" value={bin.Bin_Number} />
          <Field label="Container Type" value={bin.Bin_Type_Name} />
          <Field label="Category" value={bin.Bin_Category_Name} />
          <Field label="Capacity" value={bin.Capacity ? `${bin.Capacity} ${bin.Capacity_Unit || ''}`.trim() : null} />
          {bin.Current_Bay_ID && (
            <Field label="Bay" value={bin.Current_Bay_ID} />
          )}
          {bin.Current_Tank_ID && (
            <Field label="Tank" value={bin.Current_Tank_ID} />
          )}
        </Box>
      </Box>

      {(bin.Loading_Material_Name || bin.Batch_Number) && (
        <Box sx={{
          p: 2,
          bgcolor: COLORS.surface,
          borderRadius: `${BORDER_RADIUS.sm}px`,
          mb: 3,
          border: `1px solid ${COLORS.borderLight}`,
        }}>
          <Typography sx={{
            ...TYPOGRAPHY.overline,
            color: COLORS.textSecondary,
            mb: 1.5,
            display: 'block',
          }}>
            Material Information
          </Typography>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {bin.Loading_Material_Name && (
              <Box>
                <Typography variant="caption" sx={{
                  fontSize: '0.625rem',
                  textTransform: 'uppercase',
                  letterSpacing: 0.8,
                  fontWeight: 500,
                  color: COLORS.textSecondary,
                  display: 'block',
                  mb: 0.25,
                }}>
                  Material
                </Typography>
                <Typography sx={{
                  fontSize: '1rem',
                  fontWeight: 700,
                  color: COLORS.textPrimary,
                }}>
                  {bin.Loading_Material_Name}
                </Typography>
              </Box>
            )}
            {bin.Batch_Number && (
              <Box>
                <Typography variant="caption" sx={{
                  fontSize: '0.625rem',
                  textTransform: 'uppercase',
                  letterSpacing: 0.8,
                  fontWeight: 500,
                  color: COLORS.textSecondary,
                  display: 'block',
                  mb: 0.25,
                }}>
                  Batch Number
                </Typography>
                <Typography sx={{
                  fontSize: '0.9375rem',
                  fontWeight: 600,
                  color: COLORS.textPrimary,
                }}>
                  {bin.Batch_Number}
                </Typography>
              </Box>
            )}
          </Box>
        </Box>
      )}

      <Button
        variant="contained"
        fullWidth
        size="large"
        onClick={onContinue}
        disabled={loading}
        endIcon={<ArrowForwardIcon />}
        sx={{
          minHeight: 56,
          fontSize: '0.9375rem',
          fontWeight: 600,
        }}
      >
        Continue
      </Button>
    </Paper>
  );
}
