import { Box, Paper, Typography, Button } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import LockIcon from '@mui/icons-material/Lock';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import { COLORS, BORDER_RADIUS, SHADOWS, TYPOGRAPHY, SPACING } from '../../../theme/tokens';
import PamsButton from '../PamsButton';

const STATE_CONFIG = {
  WRONG_STAGE: {
    icon: <WarningAmberIcon sx={{ fontSize: 48, color: COLORS.warning, mb: 1 }} />,
    bgColor: COLORS.warningBg,
    borderColor: COLORS.warningBorder,
    iconColor: COLORS.warning,
  },
  WRONG_OPERATOR: {
    icon: <LockIcon sx={{ fontSize: 48, color: COLORS.error, mb: 1 }} />,
    bgColor: COLORS.errorBg,
    borderColor: COLORS.errorBorder,
    iconColor: COLORS.error,
  },
  ALREADY_COMPLETED: {
    icon: <CheckCircleIcon sx={{ fontSize: 48, color: COLORS.success, mb: 1 }} />,
    bgColor: COLORS.successBg,
    borderColor: COLORS.successBorder,
    iconColor: COLORS.success,
  },
  BLOCKED: {
    icon: <LockIcon sx={{ fontSize: 48, color: COLORS.warning, mb: 1 }} />,
    bgColor: COLORS.warningBg,
    borderColor: COLORS.warningBorder,
    iconColor: COLORS.warning,
  },
  SESSION_RESUME: {
    icon: <PlayArrowIcon sx={{ fontSize: 48, color: COLORS.info, mb: 1 }} />,
    bgColor: COLORS.infoBg,
    borderColor: COLORS.infoBorder,
    iconColor: COLORS.info,
  },
};

const DASHBOARD_PATH = {
  Loader: '/loader/dashboard',
  Unloader: '/unloader/dashboard',
  Cleaner: '/cleaner/dashboard',
  QA_Inspector: '/qa/dashboard',
};

export default function WorkflowStatusCard({ workflow, role, binLabel, onScanAnother }) {
  const navigate = useNavigate();
  const state = workflow?.workflowState;
  const cfg = STATE_CONFIG[state];
  const friendly = workflow?.friendly || {};

  if (!state || !cfg) return null;

  const dashboardPath = DASHBOARD_PATH[role] || '/';

  return (
    <Paper
      sx={{
        p: SPACING.cardPadding,
        textAlign: 'center',
        bgcolor: cfg.bgColor,
        border: `2px solid ${cfg.borderColor}`,
        borderRadius: `${BORDER_RADIUS.lg}px`,
        boxShadow: SHADOWS.sm,
      }}
    >
      {cfg.icon}

      <Typography sx={{ ...TYPOGRAPHY.h2, color: cfg.iconColor, mb: 1 }}>
        {friendly.title || state}
      </Typography>

      {binLabel && (
        <Typography sx={{ ...TYPOGRAPHY.bodySm, color: COLORS.textSecondary, mb: 1 }}>
          Bin: {binLabel}
        </Typography>
      )}

      <Typography sx={{ ...TYPOGRAPHY.bodyLg, color: COLORS.textPrimary, mb: 0.5 }}>
        {friendly.message}
      </Typography>

      <Typography sx={{ ...TYPOGRAPHY.bodySm, color: COLORS.textSecondary, fontStyle: 'italic', mb: SPACING.cardPadding }}>
        {friendly.instruction}
      </Typography>

      <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center' }}>
        {onScanAnother && (
          <PamsButton variant="primary" size="md" onClick={onScanAnother} sx={{ minWidth: 160 }}>
            Scan Another Bin
          </PamsButton>
        )}
        <PamsButton variant="outline" size="md" onClick={() => navigate(dashboardPath)} sx={{ minWidth: 160 }}>
          Return to Dashboard
        </PamsButton>
      </Box>
    </Paper>
  );
}
