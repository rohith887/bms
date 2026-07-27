import { Box, Paper, Typography, Divider } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import QrCode2Icon from '@mui/icons-material/QrCode2';
import VisibilityIcon from '@mui/icons-material/Visibility';
import { COLORS, SPACING, BORDER_RADIUS, SHADOWS, TYPOGRAPHY } from '../../../theme/tokens';
import StatusChip from '../StatusChip';
import PamsButton from '../PamsButton';

function Detail({ label, value }) {
  if (!value) return null;
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5 }}>
      <Typography sx={{ fontSize: TYPOGRAPHY.body.fontSize, color: COLORS.textSecondary }}>{label}</Typography>
      <Typography sx={{ fontSize: TYPOGRAPHY.body.fontSize, fontWeight: 600, color: COLORS.textPrimary, textAlign: 'right' }}>{value}</Typography>
    </Box>
  );
}

export default function OperatorSuccessScreen({
  title = 'Operation Complete',
  binNumber,
  currentStatus,
  nextStage,
  details = [],
  onScanNext,
  onViewBin,
  sx,
}) {
  return (
    <Paper sx={{
      p: { xs: 3, sm: 4 },
      textAlign: 'center',
      borderRadius: `${BORDER_RADIUS.lg}px`,
      boxShadow: SHADOWS.sm,
      border: `1px solid ${COLORS.border}`,
      ...sx,
    }}>
      <CheckCircleIcon sx={{ fontSize: 64, color: COLORS.success, mb: 1 }} />

      <Typography variant="h3" sx={{ mb: 0.5, color: COLORS.textPrimary }}>
        {title}
      </Typography>

      {binNumber && (
        <Typography sx={{ fontSize: TYPOGRAPHY.bodyLg.fontSize, color: COLORS.textSecondary, mb: 1 }}>
          Bin {binNumber}
        </Typography>
      )}

      {currentStatus && (
        <Box sx={{ mb: 2 }}>
          <StatusChip status={currentStatus} variant="operator" />
        </Box>
      )}

      {nextStage && (
        <Typography sx={{ fontSize: TYPOGRAPHY.bodySm.fontSize, color: COLORS.textSecondary, mb: 2 }}>
          Next stage: {nextStage}
        </Typography>
      )}

      {details.length > 0 && (
        <Box sx={{ width: '100%', maxWidth: { xs: '100%', sm: 320 }, mx: 'auto', mb: 2 }}>
          <Divider sx={{ mb: 1 }} />
          {details.map((d, i) => <Detail key={i} label={d.label} value={d.value} />)}
          <Divider sx={{ mt: 1 }} />
        </Box>
      )}

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mt: 3, width: '100%', maxWidth: { xs: '100%', sm: 320 }, mx: 'auto' }}>
        {onScanNext && (
          <PamsButton
            variant="primary"
            size="lg"
            fullWidth
            startIcon={<QrCode2Icon />}
            onClick={onScanNext}
          >
            Scan Next Bin
          </PamsButton>
        )}
        {onViewBin && (
          <PamsButton
            variant="outline"
            size="md"
            fullWidth
            startIcon={<VisibilityIcon />}
            onClick={onViewBin}
          >
            View Bin Summary
          </PamsButton>
        )}
      </Box>
    </Paper>
  );
}
