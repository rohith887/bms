import { useState, useEffect, useCallback } from 'react';
import {
  Box, Typography, Paper, Chip, IconButton, Skeleton,
  Alert, Button,
} from '@mui/material';
import { Add, Cancel, CheckCircle } from '@mui/icons-material';
import operatorDelegationService from '../../services/operatorDelegationService';
import DelegationDialog from '../../components/common/DelegationDialog';
import ConfirmationDialog from '../../components/common/ConfirmationDialog';
import { COLORS, BORDER_RADIUS, SHADOWS, TYPOGRAPHY } from '../../theme/tokens';

const ROLE_COLORS = {
  Loader: '#3B82F6',
  Unloader: '#F59E0B',
  Cleaner: '#14B8A6',
  QA_Inspector: '#8B5CF6',
};

function remainingTime(expiresAt) {
  if (!expiresAt) return '—';
  const diff = new Date(expiresAt).getTime() - Date.now();
  if (diff <= 0) return 'Expired';
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m left`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m left`;
}

function OperatorAvailabilityCard({ operators }) {
  if (!operators || operators.length === 0) return null;

  return (
    <Box sx={{ mb: 2 }}>
      <Typography sx={{
        fontSize: '0.7rem', fontWeight: 700, color: COLORS.textDisabled,
        textTransform: 'uppercase', letterSpacing: '0.06em', mb: 1, px: 0.5,
      }}>
        Operator Availability
      </Typography>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
        {operators.map((op) => {
          const isAvailable = op.status === 'available';
          const isAssigned = op.status === 'assigned';
          const bgColor = isAvailable ? '#E8F5E9' : isAssigned ? '#FFEBEE' : '#F5F5F5';
          const borderColor = isAvailable ? '#4CAF50' : isAssigned ? '#EF5350' : '#E0E0E0';
          const textColor = isAvailable ? '#2E7D32' : isAssigned ? '#C62828' : '#9E9E9E';

          return (
            <Paper key={op.userId || op.name} elevation={0} sx={{
              display: 'flex', alignItems: 'center', gap: 1.5,
              px: 1.5, py: 1, borderRadius: '10px',
              bgcolor: bgColor, border: `1px solid ${borderColor}30`,
            }}>
              <Box sx={{
                width: 32, height: 32, borderRadius: '50%',
                bgcolor: isAvailable ? '#4CAF50' : isAssigned ? '#EF5350' : '#BDBDBD',
                color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '0.7rem', fontWeight: 700, flexShrink: 0,
              }}>
                {(op.name || 'U').charAt(0).toUpperCase()}
              </Box>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontSize: '0.78rem', fontWeight: 600, color: COLORS.textPrimary }}>
                  {op.name || '—'}
                </Typography>
                <Typography sx={{ fontSize: '0.65rem', color: textColor, fontWeight: 500 }}>
                  {isAvailable ? 'Available' : isAssigned ? 'Assigned' : 'Off Shift'}
                </Typography>
              </Box>
            </Paper>
          );
        })}
      </Box>
    </Box>
  );
}

function DelegationCard({ delegation, onCancel }) {
  const roleColor = ROLE_COLORS[delegation.Delegated_Role] || COLORS.primary;
  const isActive = delegation.Status === 'ACTIVE';

  return (
    <Paper elevation={0} sx={{
      border: `1px solid ${COLORS.border}`,
      borderRadius: '12px',
      overflow: 'hidden',
      mb: 1,
    }}>
      <Box sx={{ px: 2, py: 1.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
          <Box sx={{
            width: 36, height: 36, borderRadius: '50%',
            bgcolor: roleColor, color: '#fff',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '0.8rem', fontWeight: 700, flexShrink: 0,
          }}>
            {(delegation.Operator_Name || 'O').charAt(0).toUpperCase()}
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontSize: '0.82rem', fontWeight: 700, color: COLORS.textPrimary }}>
              {delegation.Operator_Name || '—'}
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.25 }}>
              <Chip label={delegation.Actual_Role} size="small" sx={{
                height: 18, fontSize: '0.6rem', fontWeight: 600, borderRadius: '4px',
                bgcolor: '#F5F5F5', color: COLORS.textSecondary,
              }} />
              <Typography sx={{ fontSize: '0.65rem', color: COLORS.textDisabled }}>→</Typography>
              <Chip label={delegation.Delegated_Role} size="small" sx={{
                height: 18, fontSize: '0.6rem', fontWeight: 600, borderRadius: '4px',
                bgcolor: `${roleColor}15`, color: roleColor, border: `1px solid ${roleColor}30`,
              }} />
            </Box>
          </Box>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Typography sx={{ fontSize: '0.68rem', color: COLORS.textSecondary, fontFamily: 'monospace' }}>
            {isActive ? remainingTime(delegation.Expires_At) : delegation.Status}
          </Typography>

          {isActive && (
            <IconButton
              size="small"
              onClick={() => onCancel(delegation.Id)}
              sx={{ p: 0.75, border: `1px solid ${COLORS.borderLight}`, borderRadius: '8px' }}
              aria-label="Cancel delegation"
            >
              <Cancel sx={{ fontSize: 16, color: '#C62828' }} />
            </IconButton>
          )}
        </Box>
      </Box>
    </Paper>
  );
}

export default function MobileDelegationPage() {
  const [activeDelegations, setActiveDelegations] = useState([]);
  const [operators, setOperators] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null); // delegation id to confirm cancel
  const [cancelling, setCancelling] = useState(false);

  const fetchData = useCallback(async () => {
    setFetchError(null);
    try {
      const [delRes, opRes] = await Promise.allSettled([
        operatorDelegationService.getActiveDelegations().catch(() => ({ data: { data: [] } })),
        operatorDelegationService.getDelegationSummary().catch(() => ({ data: { data: null } })),
      ]);

      setActiveDelegations(
        delRes.status === 'fulfilled' ? (delRes.value.data?.data || []) : []
      );

      const summary = opRes.status === 'fulfilled' ? (opRes.value.data?.data || null) : null;
      if (summary?.operators) {
        setOperators(summary.operators);
      }
    } catch {
      setFetchError('Could not load delegation data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const id = setInterval(fetchData, 30000);
    return () => clearInterval(id);
  }, [fetchData]);

  const handleCancel = async (delegationId) => {
    setCancelTarget(delegationId);
  };

  const handleCancelConfirm = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await operatorDelegationService.cancelDelegation(cancelTarget);
      setCancelTarget(null);
      fetchData();
    } catch (err) {
      setFetchError(err.response?.data?.error?.message || 'Failed to cancel delegation');
      setCancelTarget(null);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <Box sx={{ px: 2, py: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
        <Typography sx={{ ...TYPOGRAPHY.bodySm, color: COLORS.textSecondary }}>
          Active role assignments
        </Typography>
        <Button
          variant="contained"
          startIcon={<Add sx={{ fontSize: 14 }} />}
          onClick={() => setDialogOpen(true)}
          size="small"
          sx={{
            fontSize: '0.75rem',
            textTransform: 'none',
            borderRadius: `${BORDER_RADIUS.md}px`,
            boxShadow: SHADOWS.sm,
          }}
        >
          New
        </Button>
      </Box>

      {fetchError && (
        <Alert severity="error" onClose={() => setFetchError(null)}
          sx={{ mb: 2, borderRadius: `${BORDER_RADIUS.md}px`, fontSize: '0.78rem' }}>
          {fetchError}
        </Alert>
      )}

      {loading ? (
        <Box>
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} variant="rectangular" height={80}
              sx={{ borderRadius: `${BORDER_RADIUS.lg}px`, mb: 1 }} />
          ))}
        </Box>
      ) : (
        <>
          <OperatorAvailabilityCard operators={operators} />

          {activeDelegations.length === 0 ? (
            <Paper elevation={0} sx={{
              border: `1px solid ${COLORS.border}`,
              borderRadius: `${BORDER_RADIUS.lg}px`,
              boxShadow: SHADOWS.sm,
              p: 4,
              textAlign: 'center',
            }}>
              <CheckCircle sx={{ fontSize: 28, color: COLORS.success, mb: 0.5, opacity: 0.7 }} />
              <Typography sx={{ ...TYPOGRAPHY.bodySm, color: COLORS.textSecondary }}>
                No active delegations
              </Typography>
            </Paper>
          ) : (
            activeDelegations.map((d) => (
              <DelegationCard key={d.Id} delegation={d} onCancel={handleCancel} />
            ))
          )}
        </>
      )}

      {/* New delegation dialog */}
      <DelegationDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSaved={fetchData}
      />

      {/* Cancel confirmation — replaces window.confirm */}
      <ConfirmationDialog
        open={!!cancelTarget}
        title="Cancel Delegation"
        message="Are you sure you want to cancel this delegation? The operator will immediately lose the delegated role."
        confirmLabel="Cancel Delegation"
        cancelLabel="Keep Active"
        severity="warning"
        loading={cancelling}
        onConfirm={handleCancelConfirm}
        onCancel={() => setCancelTarget(null)}
      />
    </Box>
  );
}
