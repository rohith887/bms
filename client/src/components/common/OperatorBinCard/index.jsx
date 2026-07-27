import { useState, useEffect } from 'react';
import { Box, Typography, Divider } from '@mui/material';
import { COLORS, SPACING, SHADOWS, BORDER_RADIUS, TYPOGRAPHY } from '../../../theme/tokens';
import { STATUS_LABELS } from '../../../constants/statusLabels';
import { formatRegisteredOn } from '../../../utils/formatters';
import StatusChip from '../StatusChip';

function Field({ label, value, pending = false, placeholder }) {
  const isEmpty = !value || value === '\u2014';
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
      {isEmpty && placeholder ? (
        <Typography variant="body1" sx={{
          fontWeight: 400,
          color: COLORS.textDisabled,
          lineHeight: 1.4,
          fontStyle: 'italic',
          fontSize: '0.8125rem',
        }}>
          {placeholder}
        </Typography>
      ) : (
        <Typography variant="body1" sx={{
          fontWeight: 600,
          color: pending ? COLORS.info : COLORS.textPrimary,
          lineHeight: 1.4,
        }}>
          {value || '\u2014'}
        </Typography>
      )}
    </Box>
  );
}

export default function OperatorBinCard({ bin, sx, pendingMaterial, pendingBatch, pendingBay, pendingTank }) {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (!bin) return null;

  const hasPending = pendingMaterial || pendingBatch || pendingBay || pendingTank;
  const locationParts = [pendingBay || bin.Current_Bay_ID, pendingTank || bin.Current_Tank_ID].filter(Boolean);
  const location = locationParts.length > 0 ? locationParts.join(' / ') : null;

  return (
    <Box
      sx={{
        backgroundColor: COLORS.surface,
        borderRadius: `${BORDER_RADIUS.lg}px`,
        boxShadow: SHADOWS.sm,
        border: `1px solid ${COLORS.border}`,
        padding: { xs: `${SPACING['2xs']}px`, sm: `${SPACING.sm}px` },
        width: '100%',
        ...sx,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', mb: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography variant="h2" sx={{
            fontWeight: 600,
            fontSize: '1.125rem',
            lineHeight: 1.3,
            color: COLORS.textPrimary,
          }}>
            Bin {bin.Bin_Number}
          </Typography>
          {hasPending && (
            <Box sx={{
              px: 1,
              py: 0.25,
              bgcolor: COLORS.infoBg,
              borderRadius: 1,
              border: `1px solid ${COLORS.infoBorder}`,
            }}>
              <Typography sx={{
                fontSize: '0.625rem',
                fontWeight: 600,
                color: COLORS.info,
                textTransform: 'uppercase',
                letterSpacing: 0.5,
              }}>
                Current Selection
              </Typography>
            </Box>
          )}
        </Box>
      </Box>

      <Box sx={{ mb: 2 }}>
        <StatusChip status={bin.Current_Status} variant="operator" sx={{ fontWeight: 600 }} />
      </Box>

      <Box sx={{
        p: 1.5,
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
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: { xs: 1.5, sm: 2 } }}>
          <Field label="Bin Number" value={bin.Bin_Number} />
          <Field label="Bin Type" value={bin.Bin_Type_Name} />
          <Field label="Category" value={bin.Bin_Category_Name} />
          <Field label="Capacity" value={bin.Capacity ? `${bin.Capacity} ${bin.Capacity_Unit || ''}` : null} />
          <Field label="Status" value={STATUS_LABELS[bin.Current_Status] || bin.Current_Status?.replace(/_/g, ' ')} />
          <Field label="Active" value={bin.Is_Active ? 'Yes' : 'No'} />
          <Field label="Registered On" value={formatRegisteredOn(bin.Created_At)} />
        </Box>
      </Box>

      <Box sx={{
        p: 1.5,
        bgcolor: COLORS.surface,
        borderRadius: `${BORDER_RADIUS.sm}px`,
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
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: { xs: 1.5, sm: 2 } }}>
          <Field label="Material" value={pendingMaterial || bin.Loading_Material_Name} pending={!!pendingMaterial && !bin.Loading_Material_Name} placeholder="Selected during loading" />
          <Field label="Batch Number" value={pendingBatch || bin.Batch_Number} pending={!!pendingBatch && !bin.Batch_Number} placeholder="Generated after loading" />
          <Field label="Location" value={location} pending={(!!pendingBay || !!pendingTank) && !bin.Current_Bay_ID} placeholder="Select Bay and Tank below" />
        </Box>
      </Box>
    </Box>
  );
}
