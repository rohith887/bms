import { useState, useEffect, useCallback } from 'react';
import {
  Box, Typography, Paper, Skeleton, Alert, Chip, Button,
} from '@mui/material';
import {
  People, AccessTime,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import operatorDelegationService from '../../services/operatorDelegationService';
import { COLORS, BORDER_RADIUS, SHADOWS, TYPOGRAPHY } from '../../theme/tokens';

function formatTimeAgo(timestamp) {
  if (!timestamp) return '';
  const diff = Date.now() - new Date(timestamp).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function remainingTime(expiresAt) {
  if (!expiresAt) return null;
  const diff = new Date(expiresAt).getTime() - Date.now();
  if (diff <= 0) return 'Expired';
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m left`;
  return `${Math.floor(mins / 60)}h ${mins % 60}m left`;
}

const STATUS_EVENT_COLOR = {
  ACTIVE:    '#4CAF50',
  EXPIRED:   '#9E9E9E',
  CANCELLED: '#EF5350',
  COMPLETED: '#3B82F6',
};

const ROLE_COLOR = {
  Loader:       '#3B82F6',
  Unloader:     '#F59E0B',
  Cleaner:      '#14B8A6',
  QA_Inspector: '#8B5CF6',
};

function DelegationItem({ delegation }) {
  const roleColor  = ROLE_COLOR[delegation.Delegated_Role] || COLORS.primary;
  const statusColor= STATUS_EVENT_COLOR[delegation.Status] || COLORS.textSecondary;
  const isActive   = delegation.Status === 'ACTIVE';
  const timeLabel  = isActive
    ? remainingTime(delegation.Expires_At)
    : formatTimeAgo(delegation.Created_At || delegation.Starts_At);

  return (
    <Paper
      elevation={0}
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 1.5,
        px: 1.5,
        py: 1.25,
        mb: 0.75,
        borderRadius: `${BORDER_RADIUS.lg}px`,
        border: `1px solid ${COLORS.border}`,
        boxShadow: SHADOWS.sm,
        transition: 'background 150ms',
        '&:active': { bgcolor: COLORS.hover },
      }}
    >
      {/* Icon */}
      <Box
        sx={{
          width: 36,
          height: 36,
          borderRadius: `${BORDER_RADIUS.md}px`,
          bgcolor: `${roleColor}18`,
          color: roleColor,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <People sx={{ fontSize: 18 }} />
      </Box>

      {/* Content */}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: '0.82rem', fontWeight: 600, color: COLORS.textPrimary, lineHeight: 1.3 }}>
          {delegation.Operator_Name || '—'}
        </Typography>

        {/* Role transition */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.25, flexWrap: 'wrap' }}>
          <Chip
            label={delegation.Actual_Role?.replace('_', ' ')}
            size="small"
            sx={{
              height: 18, fontSize: '0.6rem', fontWeight: 600, borderRadius: '4px',
              bgcolor: '#F5F5F5', color: COLORS.textSecondary,
            }}
          />
          <Typography sx={{ fontSize: '0.6rem', color: COLORS.textDisabled }}>→</Typography>
          <Chip
            label={delegation.Delegated_Role?.replace('_', ' ')}
            size="small"
            sx={{
              height: 18, fontSize: '0.6rem', fontWeight: 600, borderRadius: '4px',
              bgcolor: `${roleColor}18`, color: roleColor,
            }}
          />
        </Box>

        {/* Status + time */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
          <Box
            sx={{
              width: 6, height: 6, borderRadius: '50%',
              bgcolor: statusColor, flexShrink: 0,
            }}
          />
          <Typography sx={{ fontSize: '0.65rem', color: COLORS.textSecondary, fontWeight: 500 }}>
            {delegation.Status}
          </Typography>
          {timeLabel && (
            <Typography sx={{ fontSize: '0.6rem', color: COLORS.textDisabled, fontFamily: 'monospace' }}>
              • {timeLabel}
            </Typography>
          )}
        </Box>
      </Box>
    </Paper>
  );
}

export default function MobileRecentActivityPage() {
  const navigate = useNavigate();
  const [activeDelegations,  setActiveDelegations]  = useState([]);
  const [historyDelegations, setHistoryDelegations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState(null);

  const fetchData = useCallback(async () => {
    setError(null);
    try {
      // Run both requests concurrently; each failing gracefully
      const [activeRes, historyRes] = await Promise.allSettled([
        operatorDelegationService.getActiveDelegations(),
        operatorDelegationService.listDelegations({ }),
      ]);

      setActiveDelegations(
        activeRes.status === 'fulfilled'
          ? (activeRes.value.data?.data || [])
          : []
      );
      setHistoryDelegations(
        historyRes.status === 'fulfilled'
          ? (historyRes.value.data?.data || [])
          : []
      );

      // If both failed, surface the error
      if (activeRes.status === 'rejected' && historyRes.status === 'rejected') {
        setError('Could not load activity. ' + (activeRes.reason?.response?.data?.error?.message || activeRes.reason?.message || ''));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const id = setInterval(fetchData, 30000);
    return () => clearInterval(id);
  }, [fetchData]);

  // Merge: active first, then non-active history (de-duplicated by Id)
  const activeIds = new Set(activeDelegations.map(d => d.Id));
  const recentHistory = historyDelegations
    .filter(d => !activeIds.has(d.Id))
    .sort((a, b) => new Date(b.Created_At) - new Date(a.Created_At))
    .slice(0, 20);

  const isEmpty = activeDelegations.length === 0 && recentHistory.length === 0;

  return (
    <Box sx={{ px: 2, pt: 2, pb: 4 }}>

      {error && (
        <Alert
          severity="error"
          onClose={() => setError(null)}
          sx={{ mb: 2, borderRadius: `${BORDER_RADIUS.md}px`, fontSize: '0.78rem' }}
        >
          {error}
        </Alert>
      )}

      {loading ? (
        <Box>
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} variant="rectangular" height={80}
              sx={{ borderRadius: `${BORDER_RADIUS.lg}px`, mb: 0.75 }} />
          ))}
        </Box>
      ) : isEmpty ? (
        <Paper
          elevation={0}
          sx={{
            border: `1px solid ${COLORS.border}`,
            borderRadius: `${BORDER_RADIUS.lg}px`,
            boxShadow: SHADOWS.sm,
            p: 4,
            textAlign: 'center',
          }}
        >
          <AccessTime sx={{ fontSize: 32, color: COLORS.textDisabled, mb: 1, opacity: 0.5 }} />
          <Typography sx={{ fontSize: '0.85rem', color: COLORS.textSecondary, mb: 0.5 }}>
            No recent activity
          </Typography>
          <Typography sx={{ fontSize: '0.75rem', color: COLORS.textDisabled }}>
            Delegations and overrides will appear here
          </Typography>
        </Paper>
      ) : (
        <>
          {/* Active delegations */}
          {activeDelegations.length > 0 && (
            <Box sx={{ mb: 2 }}>
              <Typography sx={{ ...TYPOGRAPHY.overline, color: COLORS.textSecondary, mb: 1, px: 0.5 }}>
                Active Delegations
              </Typography>
              {activeDelegations.map(d => (
                <DelegationItem key={d.Id} delegation={d} />
              ))}
            </Box>
          )}

          {/* Recent history */}
          {recentHistory.length > 0 && (
            <Box>
              <Typography sx={{ ...TYPOGRAPHY.overline, color: COLORS.textSecondary, mb: 1, px: 0.5 }}>
                History
              </Typography>
              {recentHistory.map(d => (
                <DelegationItem key={d.Id} delegation={d} />
              ))}
            </Box>
          )}
        </>
      )}

      {/* Quick-action: go to full delegation management */}
      <Box sx={{ mt: 3 }}>
        <Button
          fullWidth
          variant="outlined"
          startIcon={<People sx={{ fontSize: 18 }} />}
          onClick={() => navigate('/mobile/delegation')}
          sx={{
            minHeight: 48,
            borderRadius: `${BORDER_RADIUS.lg}px`,
            borderColor: COLORS.border,
            color: COLORS.textSecondary,
            fontSize: '0.875rem',
            fontWeight: 600,
            textTransform: 'none',
            '&:hover': { borderColor: COLORS.primary, color: COLORS.primary },
          }}
        >
          Manage Delegations
        </Button>
      </Box>
    </Box>
  );
}
