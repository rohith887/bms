import {
  Public as GlobeIcon, Computer as DesktopIcon, PhoneIphone as MobileIcon,
  TabletMac as TabletIcon,
} from '@mui/icons-material';

// ─── Device Type Config ─────────────────────────────────────────────────────

export const DEVICE_TYPE_CONFIG = {
  Desktop: { icon: DesktopIcon, color: '#0078d4', label: 'Desktop', source: 'DESKTOP' },
  Android: { icon: MobileIcon, color: '#3ddc84', label: 'Android', source: 'MOBILE' },
  iPhone:  { icon: MobileIcon, color: '#999',    label: 'iPhone',  source: 'MOBILE' },
  Tablet:  { icon: TabletIcon, color: '#999',    label: 'Tablet',  source: 'TABLET' },
};

export const SESSION_SOURCE_CONFIG = {
  DESKTOP: { label: 'Desktop', color: '#0078d4' },
  MOBILE:  { label: 'Mobile',  color: '#3ddc84' },
  TABLET:  { label: 'Tablet',  color: '#999' },
  API:     { label: 'API',     color: '#9c27b0' },
  SYSTEM:  { label: 'System',  color: '#607d8b' },
};

// ─── Session Status Config ──────────────────────────────────────────────────

export const SESSION_STATUS_CONFIG = {
  ACTIVE:   { label: 'Active',   color: 'success' },
  REVOKED:  { label: 'Revoked',  color: 'error' },
  EXPIRED:  { label: 'Expired',  color: 'default' },
};

// Legacy status mapping (for backward compatibility with old token-level data)
export const LEGACY_STATUS_CONFIG = {
  active:    { label: 'Active',    color: 'success' },
  idle:      { label: 'Idle',      color: 'warning' },
  timed_out: { label: 'Timed Out', color: 'warning' },
  expired:   { label: 'Expired',   color: 'default' },
  revoked:   { label: 'Revoked',   color: 'error' },
};

// ─── Formatting Helpers ─────────────────────────────────────────────────────

export function normalizeIP(ip) {
  if (!ip) return null;
  const m = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  return m ? m[1] : ip;
}

export function formatShortDate(d) {
  if (!d) return '\u2014';
  const dt = new Date(d + (d.includes('Z') ? '' : 'Z'));
  return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function formatFullTimestamp(d) {
  if (!d) return '\u2014';
  const dt = new Date(d + (d.includes('Z') ? '' : 'Z'));
  return dt.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function formatRelative(d) {
  if (!d) return '\u2014';
  const dt = new Date(d + (d.includes('Z') ? '' : 'Z'));
  const diffSec = Math.floor((Date.now() - dt) / 1000);
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return formatShortDate(d);
}

export function formatDuration(sec) {
  if (!sec && sec !== 0) return '\u2014';
  const s = Number(sec);
  if (s >= 3600) return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
  if (s >= 60) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${s}s`;
}

// ─── Platform Icon ──────────────────────────────────────────────────────────

export function getPlatformIcon(platform, size = 14) {
  if (!platform) return <GlobeIcon sx={{ fontSize: size, opacity: 0.5 }} />;
  const p = platform.toLowerCase();
  if (p.includes('windows')) return <DesktopIcon sx={{ fontSize: size, color: '#0078d4' }} />;
  if (p.includes('mac')) return <DesktopIcon sx={{ fontSize: size, color: '#333' }} />;
  if (p.includes('linux')) return <DesktopIcon sx={{ fontSize: size, color: '#f5a623' }} />;
  if (p.includes('android')) return <MobileIcon sx={{ fontSize: size, color: '#3ddc84' }} />;
  if (p.includes('ios') || p.includes('iphone') || p.includes('ipad')) {
    return platform.toLowerCase().includes('pad')
      ? <TabletIcon sx={{ fontSize: size, color: '#999' }} />
      : <MobileIcon sx={{ fontSize: size, color: '#999' }} />;
  }
  return <GlobeIcon sx={{ fontSize: size, opacity: 0.5 }} />;
}

// ─── Event Type Config ──────────────────────────────────────────────────────

export const EVENT_TYPE_CONFIG = {
  LOGIN:                  { label: 'Login',                  icon: 'login',          color: 'success' },
  SESSION_CONTINUED:      { label: 'Token Refreshed',        icon: 'refresh',        color: 'info' },
  TOKEN_REFRESH:          { label: 'Token Refreshed',        icon: 'refresh',        color: 'info' },
  IP_CHANGED:             { label: 'IP Changed',             icon: 'language',       color: 'warning' },
  DEVICE_CHANGED:         { label: 'Device Changed',         icon: 'devices',        color: 'warning' },
  REVOKE:                 { label: 'Session Revoked',        icon: 'block',          color: 'error' },
  LOGOUT:                 { label: 'Logout',                 icon: 'logout',         color: 'default' },
  LOGOUT_ALL:             { label: 'Logout All',             icon: 'logout',         color: 'default' },
  EXPIRED:                { label: 'Session Expired',        icon: 'schedule',       color: 'default' },
  IDLE_TIMEOUT:           { label: 'Idle Timeout',           icon: 'schedule',       color: 'warning' },
  CONCURRENT_EVICTION:    { label: 'Evicted (Concurrent)',   icon: 'block',          color: 'warning' },
  PASSWORD_CHANGED:       { label: 'Password Changed',       icon: 'key',            color: 'info' },
  ACCOUNT_LOCKED:         { label: 'Account Locked',         icon: 'lock',           color: 'error' },
  QR_SCAN:                { label: 'QR Code Scanned',        icon: 'qr_code',        color: 'info' },
  WORKFLOW_STARTED:       { label: 'Workflow Started',       icon: 'play_arrow',     color: 'info' },
  WORKFLOW_COMPLETED:     { label: 'Workflow Completed',     icon: 'check_circle',   color: 'success' },
  LOADING_STARTED:        { label: 'Loading Started',        icon: 'play_arrow',     color: 'info' },
  LOADING_COMPLETED:      { label: 'Loading Completed',      icon: 'check_circle',   color: 'success' },
  UNLOADING_STARTED:      { label: 'Unloading Started',      icon: 'play_arrow',     color: 'info' },
  UNLOADING_COMPLETED:    { label: 'Unloading Completed',    icon: 'check_circle',   color: 'success' },
  CLEANING_STARTED:       { label: 'Cleaning Started',       icon: 'play_arrow',     color: 'info' },
  CLEANING_COMPLETED:     { label: 'Cleaning Completed',     icon: 'check_circle',   color: 'success' },
  QA_STARTED:             { label: 'QA Inspection Started',  icon: 'play_arrow',     color: 'info' },
  QA_COMPLETED:           { label: 'QA Inspection Completed', icon: 'check_circle',  color: 'success' },
  MANAGER_OVERRIDE_STARTED:   { label: 'Override Initiated',  icon: 'admin_panel_settings', color: 'warning' },
  MANAGER_OVERRIDE_COMPLETED: { label: 'Override Applied',     icon: 'admin_panel_settings', color: 'warning' },
  DELEGATION_CREATED:     { label: 'Delegation Created',     icon: 'person_add',     color: 'info' },
  DELEGATION_REMOVED:     { label: 'Delegation Removed',     icon: 'person_remove',  color: 'default' },
};

// ─── Backward-Compatibility Exports ─────────────────────────────────────────
// These re-export from sessionUtils for gradual migration

export { getSessionStatus, getTokenHistoryLabel, getTokenHistoryColor } from './sessionUtils';
