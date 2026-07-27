import { useState, useEffect } from 'react';
import {
  Drawer, Box, Typography, IconButton, Tooltip, Chip, Divider,
  Skeleton, Alert, Collapse, Button,
} from '@mui/material';
import {
  Close as CloseIcon, ContentCopy as CopyIcon, Block as BlockIcon,
  ExpandMore as ExpandMoreIcon, ExpandLess as ExpandLessIcon,
  Info as InfoIcon, Security as SecurityIcon,
} from '@mui/icons-material';
import authSessionService from '../../../services/authSessionService';
import DeviceCell from '../DeviceCell';
import SessionTimeline from '../SessionTimeline';
import {
  formatFullTimestamp, formatRelative, formatDuration, normalizeIP,
  SESSION_STATUS_CONFIG,
} from '../../../utils/sessionHelpers';

export default function SessionAuditDrawer({ open, sessionId, onClose, onRevoke }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState(null);
  const [tokenHistoryExpanded, setTokenHistoryExpanded] = useState(false);
  const [copied, setCopied] = useState('');

  useEffect(() => {
    if (!open || !sessionId) return;
    setLoading(true);
    setError('');
    setData(null);
    authSessionService.getSession(sessionId)
      .then(res => setData(res.data?.data || res.data))
      .catch(e => setError(e.response?.data?.error?.message || 'Failed to load session'))
      .finally(() => setLoading(false));
  }, [open, sessionId]);

  const handleCopy = (text, label) => {
    navigator.clipboard.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(''), 2000);
  };

  const session = data?.session;
  const tokenHistory = data?.tokenHistory || [];
  const timeline = data?.timeline || [];
  const status = session?.Current_Status || 'ACTIVE';
  const statusConfig = SESSION_STATUS_CONFIG[status] || { label: status, color: 'default' };
  const isActive = status === 'ACTIVE';
  const loginIp = normalizeIP(session?.Login_IP);
  const currentIp = normalizeIP(session?.Current_IP);

  return (
    <Drawer anchor="right" open={open} onClose={onClose} PaperProps={{ sx: { width: { xs: '100%', sm: 480 }, maxWidth: '100%' } }}>
      {/* Toolbar — operational actions outside audit content */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 2, py: 1, borderBottom: '1px solid', borderColor: 'divider' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <SecurityIcon sx={{ fontSize: 18, color: 'primary.main' }} />
          <Typography variant="subtitle1" fontWeight={600}>Session Audit Report</Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          {isActive && onRevoke && (
            <Tooltip title="Revoke this session">
              <IconButton size="small" color="error" onClick={() => onRevoke(sessionId)}>
                <BlockIcon sx={{ fontSize: 16 }} />
              </IconButton>
            </Tooltip>
          )}
          <IconButton size="small" onClick={onClose}><CloseIcon sx={{ fontSize: 18 }} /></IconButton>
        </Box>
      </Box>

      <Box sx={{ px: 2, py: 2, overflowY: 'auto', flex: 1 }}>
        {loading && <Skeleton variant="rounded" height={400} />}
        {error && <Alert severity="error">{error}</Alert>}

        {session && (
          <>
            {/* Session Overview */}
            <Section title="Session Overview">
              <InfoRow label="User" value={session.Full_Name || session.Username} />
              <InfoRow label="Role" value={session.Role?.replace(/_/g, ' ')} />
              <InfoRow label="Status" value={
                <Chip label={statusConfig.label} color={statusConfig.color} size="small" sx={{ height: 20, fontSize: '0.7rem' }} />
              } />
              <InfoRow label="Device Type" value={session.Device_Type || '\u2014'} />
              <InfoRow label="Session Source" value={session.Session_Source || '\u2014'} />
              <InfoRow label="Login Time" value={formatFullTimestamp(session.Login_Time)} />
              <InfoRow label="Last Activity" value={formatFullTimestamp(session.Last_Activity)} />
              {session.Expires_At && (
                <InfoRow label="Expires At" value={formatFullTimestamp(session.Expires_At)} />
              )}
              {/* Internal IDs — available but not prominent */}
              <Box sx={{ mt: 1, display: 'flex', gap: 1 }}>
                <Tooltip title="Copy Session ID">
                  <Button size="small" variant="outlined" startIcon={<CopyIcon sx={{ fontSize: 12 }} />}
                    onClick={() => handleCopy(session.Session_ID, 'Session ID')}
                    sx={{ fontSize: '0.65rem', textTransform: 'none', minWidth: 0, px: 1 }}>
                    {copied === 'Session ID' ? 'Copied!' : 'Session ID'}
                  </Button>
                </Tooltip>
              </Box>
            </Section>

            <Divider sx={{ my: 1.5 }} />

            {/* Device Information */}
            <Section title="Device Information">
              <Box sx={{ mb: 1 }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.65rem' }}>Login Device</Typography>
                <DeviceCell
                  deviceType={session.Device_Type}
                  browser={session.Current_Browser}
                  os={session.Current_OS}
                  platform={session.Current_Platform}
                  deviceLabel={session.Current_Device_Label}
                />
              </Box>
            </Section>

            <Divider sx={{ my: 1.5 }} />

            {/* IP History */}
            <Section title="IP History">
              <InfoRow label="Login IP" value={loginIp || '\u2014'} mono />
              <InfoRow label="Current IP" value={currentIp || '\u2014'} mono />
              {/* IP changes from timeline */}
              {timeline.filter(e => e.Event_Type === 'IP_CHANGED').map((event, idx) => {
                const details = typeof event.Details === 'string' ? JSON.parse(event.Details || '{}') : (event.Details || {});
                return (
                  <InfoRow key={idx} label={`Changed at ${formatRelative(event.Event_Time)}`}
                    value={`${normalizeIP(details.previousIp) || '?'} → ${normalizeIP(event.IP_Address) || '?'}`} mono />
                );
              })}
            </Section>

            <Divider sx={{ my: 1.5 }} />

            {/* Token Rotation History */}
            <Section title="Token History" extra={
              <IconButton size="small" onClick={() => setTokenHistoryExpanded(!tokenHistoryExpanded)}>
                {tokenHistoryExpanded ? <ExpandLessIcon sx={{ fontSize: 16 }} /> : <ExpandMoreIcon sx={{ fontSize: 16 }} />}
              </IconButton>
            }>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                {tokenHistory.length} token(s) issued
              </Typography>
              <Collapse in={tokenHistoryExpanded}>
                <Box sx={{ mt: 1 }}>
                  {tokenHistory.map((token, idx) => (
                    <Box key={idx} sx={{ py: 0.5, borderBottom: '1px solid', borderColor: 'divider' }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Typography variant="caption" sx={{ fontSize: '0.7rem', fontWeight: idx === 0 ? 600 : 400 }}>
                          {idx === 0 ? 'Current Token' : `Refresh #${tokenHistory.length - idx}`}
                        </Typography>
                        <Chip
                          label={token.Is_Revoked ? 'Revoked' : 'Active'}
                          size="small"
                          color={token.Is_Revoked ? 'default' : 'success'}
                          sx={{ height: 16, fontSize: '0.6rem' }}
                        />
                      </Box>
                      <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.65rem', display: 'block' }}>
                        Issued: {formatFullTimestamp(token.Issued_At)}
                        {token.Session_Duration_Sec ? ` · Duration: ${formatDuration(token.Session_Duration_Sec)}` : ''}
                      </Typography>
                      {token.IP_Address && (
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.65rem', fontFamily: 'monospace' }}>
                          IP: {normalizeIP(token.IP_Address)}
                        </Typography>
                      )}
                    </Box>
                  ))}
                </Box>
              </Collapse>
            </Section>

            <Divider sx={{ my: 1.5 }} />

            {/* Session Timeline */}
            <Section title="Session Timeline">
              <SessionTimeline events={timeline} />
            </Section>

            {/* Revocation Info */}
            {session.Revoked_At && (
              <>
                <Divider sx={{ my: 1.5 }} />
                <Section title="Revocation">
                  <InfoRow label="Revoked At" value={formatFullTimestamp(session.Revoked_At)} />
                  <InfoRow label="Revoked By" value={session.Revoked_By || '\u2014'} />
                  {session.Revoke_Reason && <InfoRow label="Reason" value={session.Revoke_Reason} />}
                </Section>
              </>
            )}
          </>
        )}
      </Box>
    </Drawer>
  );
}

function Section({ title, extra, children }) {
  return (
    <Box sx={{ mb: 0.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.75 }}>
        <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
          {title}
        </Typography>
        {extra}
      </Box>
      {children}
    </Box>
  );
}

function InfoRow({ label, value, mono }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 0.25 }}>
      <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>{label}</Typography>
      {typeof value === 'string' || typeof value === 'number' ? (
        <Typography variant="caption" sx={{ fontSize: '0.72rem', fontFamily: mono ? 'monospace' : 'inherit', textAlign: 'right', maxWidth: '60%' }}>
          {value || '\u2014'}
        </Typography>
      ) : value}
    </Box>
  );
}
