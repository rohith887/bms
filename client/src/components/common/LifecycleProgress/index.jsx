import { Box, Typography, Tooltip } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked';
import { COLORS, BORDER_RADIUS, SHADOWS } from '../../../theme/tokens';

const STAGES = [
  { key: 'loading', label: 'Loading', shortLabel: 'Load' },
  { key: 'unloading', label: 'Unloading', shortLabel: 'Unload' },
  { key: 'cleaning', label: 'Cleaning', shortLabel: 'Clean' },
  { key: 'qa', label: 'QA', shortLabel: 'QA' },
  { key: 'released', label: 'Released', shortLabel: 'Done' },
];

const STATUS_TO_STAGE = {
  Awaiting_Loading: 'loading',
  Loading_In_Progress: 'loading',
  Awaiting_Unloading: 'unloading',
  Unloading_In_Progress: 'unloading',
  Awaiting_Cleaning: 'cleaning',
  Cleaning_In_Progress: 'cleaning',
  Reinspection_Cleaning: 'cleaning',
  Awaiting_QA: 'qa',
  QA_In_Progress: 'qa',
  Awaiting_Reinspection: 'qa',
  QA_Passed: 'released',
  Retired: 'released',
};

function getStageIndex(currentStatus) {
  const stage = STATUS_TO_STAGE[currentStatus];
  if (!stage) return -1;
  return STAGES.findIndex(s => s.key === stage);
}

function StageDot({ stage, index, stageIndex, isCompleted, isCurrent }) {
  const color = isCompleted || isCurrent ? COLORS.primary : COLORS.border;
  const bgColor = isCurrent ? COLORS.primaryBg : 'transparent';

  return (
    <Tooltip title={stage.label} arrow placement="top">
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: 'center', gap: { xs: 0.25, sm: 0.5 } }}>
        <Box sx={{
          width: { xs: 20, sm: 24 }, height: { xs: 20, sm: 24 }, borderRadius: '50%',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          bgcolor: bgColor,
          transition: 'all 200ms ease',
        }}>
          {isCompleted ? (
            <CheckCircleIcon sx={{ fontSize: { xs: 18, sm: 20 }, color: COLORS.success }} />
          ) : (
            <RadioButtonUncheckedIcon sx={{ fontSize: { xs: 18, sm: 20 }, color }} />
          )}
        </Box>
        {/* Short label visible only on xs */}
        <Typography sx={{
          fontSize: '0.55rem',
          fontWeight: isCurrent ? 700 : 400,
          color: isCurrent ? COLORS.primary : isCompleted ? COLORS.success : COLORS.textSecondary,
          display: { xs: 'block', sm: 'none' },
          whiteSpace: 'nowrap',
          lineHeight: 1,
          textAlign: 'center',
        }}>
          {stage.shortLabel}
        </Typography>
        {/* Full label for sm+ */}
        <Typography sx={{
          fontSize: '0.7rem',
          fontWeight: isCurrent ? 600 : 400,
          color: isCurrent ? COLORS.primary : isCompleted ? COLORS.success : COLORS.textSecondary,
          display: { xs: 'none', sm: 'block' },
          whiteSpace: 'nowrap',
        }}>
          {stage.label}
        </Typography>
      </Box>
    </Tooltip>
  );
}

function Connector({ isCompleted }) {
  return (
    <Box sx={{
      flex: 1,
      height: 2,
      bgcolor: isCompleted ? COLORS.success : COLORS.border,
      minWidth: { xs: 8, sm: 16 },
      transition: 'background-color 200ms ease',
    }} />
  );
}

export default function LifecycleProgress({ currentStatus, sx }) {
  const currentStageIndex = getStageIndex(currentStatus);

  if (currentStageIndex === -1) return null;

  return (
    <Box sx={{
      display: 'flex',
      alignItems: { xs: 'flex-start', sm: 'center' },
      gap: 0,
      py: { xs: 1, sm: 1.5 },
      px: { xs: 1, sm: 2 },
      bgcolor: COLORS.surface,
      borderRadius: `${BORDER_RADIUS.lg}px`,
      boxShadow: SHADOWS.sm,
      border: `1px solid ${COLORS.border}`,
      overflow: 'hidden',
      width: '100%',
      ...sx,
    }}>
      {STAGES.map((stage, index) => {
        const isCompleted = index < currentStageIndex;
        const isCurrent = index === currentStageIndex;

        return (
          <Box key={stage.key} sx={{ display: 'flex', alignItems: 'center', flex: 1 }}>
            <StageDot
              stage={stage}
              index={index}
              stageIndex={currentStageIndex}
              isCompleted={isCompleted}
              isCurrent={isCurrent}
            />
            {index < STAGES.length - 1 && (
              <Connector isCompleted={isCompleted} />
            )}
          </Box>
        );
      })}
    </Box>
  );
}

export { STATUS_TO_STAGE, STAGES };
