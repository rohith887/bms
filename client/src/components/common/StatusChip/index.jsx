import { Chip, Box } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import FiberManualRecordIcon from '@mui/icons-material/FiberManualRecord';
import { STATUS_LABELS } from '../../../constants/statusLabels';

const statusDefaults = { bg: '#F5F5F5', text: '#757575' };

function getLabel(status) {
  if (!status) return '';
  if (STATUS_LABELS[status]) return STATUS_LABELS[status];
  return status.replace(/_/g, ' ');
}

export default function StatusChip({ status, type = 'workflow', size = 'small', variant = 'default', onClick, sx }) {
  const theme = useTheme();
  const palette = theme.custom;

  if (!status) return null;

  let config;
  if (type === 'user') {
    config = palette.userStatus[status];
  } else if (type === 'action') {
    config = palette.actionType[status];
  } else if (variant === 'operator') {
    config = palette.operatorStatus[status];
  } else {
    config = palette.status[status];
  }

  const { bg, text } = config || statusDefaults;
  const label = type === 'user' || type === 'action' ? status : getLabel(status);

  return (
    <Chip
      icon={<Box component={FiberManualRecordIcon} sx={{ fontSize: size === 'small' ? 8 : 10, color: text, marginLeft: '6px !important' }} />}
      label={label}
      size={size}
      onClick={onClick}
      disableRipple={!onClick}
      sx={{
        backgroundColor: bg,
        color: text,
        fontWeight: 600,
        fontSize: size === 'small' ? '0.7rem' : '0.75rem',
        borderRadius: '4px',
        height: size === 'small' ? 22 : 28,
        cursor: onClick ? 'pointer' : 'default',
        '&:hover': onClick ? { opacity: 0.85 } : {},
        '& .MuiChip-icon': { marginLeft: '6px' },
        ...sx,
      }}
    />
  );
}
