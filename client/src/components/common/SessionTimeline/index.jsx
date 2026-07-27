import { Box, Typography, Tooltip, Chip } from '@mui/material';
import {
  Login as LoginIcon, Refresh as RefreshIcon, Block as BlockIcon,
  Logout as LogoutIcon, Language as IpIcon, QrCode as QrIcon,
  CheckCircle as CheckIcon, PlayArrow as PlayIcon, Warning as WarnIcon,
  AdminPanelSettings as AdminIcon, PersonAdd as DelegateAddIcon,
  PersonRemove as DelegateRemoveIcon, Key as KeyIcon, Lock as LockIcon,
  Schedule as ScheduleIcon, Devices as DevicesIcon,
} from '@mui/icons-material';
import { formatFullTimestamp, formatRelative, EVENT_TYPE_CONFIG, normalizeIP } from '../../../utils/sessionHelpers';

const EVENT_ICONS = {
  login: LoginIcon, refresh: RefreshIcon, block: BlockIcon, logout: LogoutIcon,
  language: IpIcon, qr_code: QrIcon, check_circle: CheckIcon, play_arrow: PlayIcon,
  warning: WarnIcon, admin_panel_settings: AdminIcon, person_add: DelegateAddIcon,
  person_remove: DelegateRemoveIcon, key: KeyIcon, lock: LockIcon,
  schedule: ScheduleIcon, devices: DevicesIcon,
};

function getEventDescription(event) {
  const type = event.Event_Type;
  const details = typeof event.Details === 'string' ? JSON.parse(event.Details || '{}') : (event.Details || {});

  switch (type) {
    case 'LOGIN':
      return `Logged in from ${details.browser || 'unknown browser'} on ${details.os || 'unknown OS'}`;
    case 'SESSION_CONTINUED':
    case 'TOKEN_REFRESH':
      return 'Token refreshed successfully';
    case 'IP_CHANGED':
      return `IP changed from ${details.previousIp || 'unknown'} to ${event.IP_Address || 'current'}`;
    case 'DEVICE_CHANGED':
      return `Device changed from ${details.previousDevice || 'unknown'} to ${details.newDevice || 'current'}`;
    case 'REVOKE':
      return `Session revoked${details.reason ? `: ${details.reason}` : ''}`;
    case 'LOGOUT':
      return 'User logged out';
    case 'LOGOUT_ALL':
      return `Logged out of all sessions (${details.sessionCount || 0} sessions)`;
    case 'EXPIRED':
      return 'Session expired (absolute lifetime)';
    case 'IDLE_TIMEOUT':
      return `Session timed out due to inactivity${details.reason ? `: ${details.reason}` : ''}`;
    case 'CONCURRENT_EVICTION':
      return 'Evicted by concurrent session limit';
    case 'PASSWORD_CHANGED':
      return 'Password changed';
    case 'ACCOUNT_LOCKED':
      return `Account locked after ${details.attempts || 0} failed attempts`;
    case 'QR_SCAN':
      return `QR code scanned for bin ${details.binCode || details.binId || ''}`;
    case 'LOADING_STARTED':
      return `Loading started for bin ${details.binCode || ''}`;
    case 'LOADING_COMPLETED':
      return `Loading completed for bin ${details.binCode || ''}`;
    case 'UNLOADING_STARTED':
      return `Unloading started for bin ${details.binCode || ''}`;
    case 'UNLOADING_COMPLETED':
      return `Unloading completed for bin ${details.binCode || ''}`;
    case 'CLEANING_STARTED':
      return `Cleaning started for bin ${details.binCode || ''}`;
    case 'CLEANING_COMPLETED':
      return `Cleaning completed for bin ${details.binCode || ''}`;
    case 'QA_STARTED':
      return `QA inspection started for bin ${details.binCode || ''}`;
    case 'QA_COMPLETED':
      return `QA inspection ${details.result || 'completed'} for bin ${details.binCode || ''}`;
    case 'MANAGER_OVERRIDE_STARTED':
      return `Override initiated: ${details.overrideType || ''}`;
    case 'MANAGER_OVERRIDE_COMPLETED':
      return `Override applied: ${details.overrideType || ''}${details.reason ? ` — ${details.reason}` : ''}`;
    case 'DELEGATION_CREATED':
      return `Delegation created for ${details.delegateName || 'user'}`;
    case 'DELEGATION_REMOVED':
      return `Delegation removed for ${details.delegateName || 'user'}`;
    default:
      return type.replace(/_/g, ' ').toLowerCase();
  }
}

export default function SessionTimeline({ events = [] }) {
  if (!events.length) {
    return (
      <Typography variant="body2" color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
        No events recorded
      </Typography>
    );
  }

  return (
    <Box sx={{ position: 'relative', pl: 3 }}>
      {/* Vertical line */}
      <Box sx={{ position: 'absolute', left: 11, top: 0, bottom: 0, width: 2, bgcolor: 'divider' }} />

      {events.map((event, idx) => {
        const config = EVENT_TYPE_CONFIG[event.Event_Type] || { label: event.Event_Type, color: 'default' };
        const iconName = config.icon || 'info';
        const IconComponent = EVENT_ICONS[iconName] || InfoIcon;
        const description = getEventDescription(event);
        const ip = normalizeIP(event.IP_Address);

        return (
          <Box key={event.Event_ID || idx} sx={{ position: 'relative', mb: 2 }}>
            {/* Dot */}
            <Box sx={{
              position: 'absolute', left: -25, top: 4, width: 10, height: 10,
              borderRadius: '50%', bgcolor: `${config.color}.main`, border: '2px solid', borderColor: 'background.paper',
              zIndex: 1,
            }} />

            <Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.25 }}>
                <IconComponent sx={{ fontSize: 14, color: `${config.color}.main` }} />
                <Typography variant="caption" sx={{ fontWeight: 600, color: `${config.color}.main` }}>
                  {config.label}
                </Typography>
                {event.Actor_Full_Name && event.Actor_Full_Name !== event.Full_Name && (
                  <Chip label={`by ${event.Actor_Full_Name}`} size="small" sx={{ height: 16, fontSize: '0.6rem' }} />
                )}
              </Box>

              <Typography variant="body2" sx={{ fontSize: '0.8rem', lineHeight: 1.4 }}>
                {description}
              </Typography>

              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.25 }}>
                <Tooltip title={formatFullTimestamp(event.Event_Time)}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                    {formatRelative(event.Event_Time)}
                  </Typography>
                </Tooltip>
                {ip && (
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', fontFamily: 'monospace' }}>
                    {ip}
                  </Typography>
                )}
              </Box>
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}
