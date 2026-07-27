/**
 * MobileActionPage
 *
 * Post-scan action screen for the Manager Mobile Companion.
 *
 * Layout priority (top-to-bottom):
 *   1. OperationHeader — bin number + role chip + back to scanner
 *   2. Manager Override Active banner (when override is active)
 *   3. Lifecycle progress bar
 *   4. Required action card — OPERATOR ROLE + REQUIRED ACTION (primary focus)
 *   5. Waiting time warning
 *   6. Error
 *   7. Primary CTA — "Delegate to Me" (when override required) or "Start [Action]"
 *   8. Scan Next Bin
 *   9. Bin metadata card (secondary info)
 */

import { useState, useEffect, useCallback } from 'react';
import {
  Box, Typography, Paper, Button, Skeleton, Alert, Divider,
} from '@mui/material';
import {
  PlayArrow, QrCodeScanner, Bolt, AccessTime, People,
} from '@mui/icons-material';
import { useParams, useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import binService from '../../services/binService';
import workflowService from '../../services/workflowService';
import managerOverrideService from '../../services/managerOverrideService';
import { COLORS, BORDER_RADIUS, SHADOWS, TYPOGRAPHY } from '../../theme/tokens';

// Canonical shared components
import LifecycleProgress from '../../components/common/LifecycleProgress';
import OperatorBinCard from '../../components/common/OperatorBinCard';
import OperatorSuccessScreen from '../../components/common/OperatorSuccessScreen';
import OperationHeader from '../../components/common/OperationHeader';

const ACTION_LABELS = {
  START_LOADING:      'Start Loading',
  COMPLETE_LOADING:   'Complete Loading',
  START_UNLOADING:    'Start Unloading',
  COMPLETE_UNLOADING: 'Complete Unloading',
  START_CLEANING:     'Start Cleaning',
  COMPLETE_CLEANING:  'Complete Cleaning',
  START_QA:           'Start QA Inspection',
  COMPLETE_QA:        'Complete QA Inspection',
};

function waitingTime(startedAt) {
  if (!startedAt) return null;
  const diff = Date.now() - new Date(startedAt).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return null;
  return mins < 60 ? `${mins}m waiting` : `${Math.floor(mins / 60)}h ${mins % 60}m waiting`;
}

/* ── Override active banner ────────────────────────────────────────────────── */
function OverrideBanner({ role }) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1.25,
        px: 2,
        py: 1.25,
        mb: 2,
        borderRadius: `${BORDER_RADIUS.md}px`,
        bgcolor: 'rgba(255,193,7,0.12)',
        border: '1px solid rgba(255,193,7,0.4)',
      }}
    >
      <Bolt sx={{ fontSize: 18, color: '#B45309', flexShrink: 0 }} />
      <Box>
        <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, color: '#92400E' }}>
          Manager Override Active
        </Typography>
        <Typography sx={{ fontSize: '0.72rem', color: '#B45309' }}>
          Acting as {role} on behalf of manager
        </Typography>
      </Box>
    </Box>
  );
}

/* ── Required action card ──────────────────────────────────────────────────── */
function ActionCard({ requiredRole, nextActionLabel }) {
  return (
    <Paper
      elevation={0}
      sx={{
        border: `1px solid ${COLORS.border}`,
        borderRadius: `${BORDER_RADIUS.lg}px`,
        overflow: 'hidden',
        mb: 2,
        boxShadow: SHADOWS.sm,
      }}
    >
      <Box
        sx={{
          px: 2,
          py: 1,
          bgcolor: COLORS.hover,
          borderBottom: `1px solid ${COLORS.borderLight}`,
        }}
      >
        <Typography sx={{ ...TYPOGRAPHY.overline, color: COLORS.textSecondary }}>
          Required Action
        </Typography>
      </Box>

      <Box sx={{ px: 2, py: 1.75, display: 'flex', gap: 2 }}>
        {/* Operator role */}
        <Box sx={{ flex: 1 }}>
          <Typography sx={{ ...TYPOGRAPHY.overline, color: COLORS.textSecondary, mb: 0.5 }}>
            Operator Role
          </Typography>
          <Typography sx={{ fontSize: '1.05rem', fontWeight: 700, color: COLORS.textPrimary }}>
            {requiredRole || '—'}
          </Typography>
        </Box>

        <Divider orientation="vertical" flexItem sx={{ my: 0.5 }} />

        {/* Next step */}
        <Box sx={{ flex: 1 }}>
          <Typography sx={{ ...TYPOGRAPHY.overline, color: COLORS.textSecondary, mb: 0.5 }}>
            Next Step
          </Typography>
          <Typography sx={{ fontSize: '1.05rem', fontWeight: 700, color: COLORS.primary }}>
            {nextActionLabel || '—'}
          </Typography>
        </Box>
      </Box>
    </Paper>
  );
}

/* ── Loading skeleton ──────────────────────────────────────────────────────── */
function LoadingSkeleton() {
  return (
    <Box sx={{ px: { xs: 1.5, sm: 2 }, pt: 2 }}>
      <Skeleton variant="rounded" height={48} sx={{ borderRadius: `${BORDER_RADIUS.lg}px`, mb: 2 }} />
      <Skeleton variant="rounded" height={56} sx={{ borderRadius: `${BORDER_RADIUS.lg}px`, mb: 2 }} />
      <Skeleton variant="rounded" height={96} sx={{ borderRadius: `${BORDER_RADIUS.lg}px`, mb: 2 }} />
      <Skeleton variant="rounded" height={54} sx={{ borderRadius: `${BORDER_RADIUS.lg}px`, mb: 1.5 }} />
      <Skeleton variant="rounded" height={48} sx={{ borderRadius: `${BORDER_RADIUS.lg}px` }} />
    </Box>
  );
}

/* ── Main page ─────────────────────────────────────────────────────────────── */
export default function MobileActionPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [bin, setBin] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [validation, setValidation] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const [successData, setSuccessData] = useState(null);

  const fetchBin = useCallback(async () => {
    try {
      setError(null);
      const res = await binService.getBin(id);
      const binData = res.data?.data || res.data;
      setBin(binData);

      const valRes = await workflowService.validateScan(binData);
      const valData = valRes.data?.data || valRes.data;

      // Map the validateWorkflow response to the fields this page expects.
      // validateWorkflow returns: workflowState, nextOperator, currentStatusRaw, friendly
      // This page needs: overrideRequired, requiredRole, nextAction, workflowStage
      const STATUS_TO_ACTION = {
        'Awaiting_Loading':       'START_LOADING',
        'Awaiting_Unloading':     'START_UNLOADING',
        'Awaiting_Cleaning':      'START_CLEANING',
        'Reinspection_Cleaning':  'START_CLEANING',
        'Awaiting_QA':            'START_QA',
        'Awaiting_Reinspection':  'START_QA',
      };

      const isManager = user?.role === 'Manager';
      const isReadyOrResume = valData?.workflowState === 'READY' || valData?.workflowState === 'RESUME';
      const requiredRole = valData?.nextOperator || null;

      const mapped = {
        ...valData,
        requiredRole,
        overrideRequired: isManager && isReadyOrResume && !!requiredRole,
        nextAction: valData?.currentStatusRaw ? (STATUS_TO_ACTION[valData.currentStatusRaw] || null) : null,
        workflowStage: valData?.workflowState === 'ALREADY_COMPLETED' ? 'COMPLETED' : valData?.workflowState,
      };

      setValidation(mapped);

      if (mapped.workflowStage === 'COMPLETED') {
        setSuccessData({ title: 'Operation Complete', binCode: binData.Bin_Code || binData.Bin_Number });
        setShowSuccess(true);
        return;
      }
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to load bin');
    } finally {
      setLoading(false);
    }
  }, [id, user?.role]);

  useEffect(() => { fetchBin(); }, [fetchBin]);

  const handleStartAction = () => {
    if (!validation?.nextAction) return;
    navigate('/mobile/workflow', {
      state: {
        binId: Number(id),
        binData: bin,
        validation,
        role: validation.requiredRole || user?.role,
      },
      replace: true,
    });
  };

  const handleDelegateToMe = async () => {
    if (!validation?.requiredRole) return;
    setActionLoading(true);
    setActionError(null);
    try {
      const overrideRes = await managerOverrideService.startOverride({
        binId: Number(id),
        targetRole: validation.requiredRole,
      });
      const overrideData = overrideRes.data?.data || overrideRes.data;
      navigate('/mobile/workflow', {
        state: {
          binId: Number(id),
          binData: bin,
          validation,
          overrideId: overrideData?.overrideId || overrideData?.Override_ID,
          role: validation.requiredRole,
        },
        replace: true,
      });
    } catch (err) {
      setActionError(err.response?.data?.error?.message || 'Failed to start override');
      setActionLoading(false);
    }
  };

  const handleScanNext = () => navigate('/mobile/scan', { replace: true });

  /* ── States ── */
  if (loading) return <LoadingSkeleton />;

  if (error) {
    return (
      <Box sx={{ px: { xs: 1.5, sm: 2 }, pt: 2 }}>
        <Alert severity="error" sx={{ borderRadius: `${BORDER_RADIUS.md}px`, mb: 2 }}>{error}</Alert>
        <Button onClick={fetchBin} variant="outlined" fullWidth sx={{ mb: 1, borderRadius: `${BORDER_RADIUS.md}px`, textTransform: 'none' }}>
          Retry
        </Button>
        <Button onClick={handleScanNext} variant="text" fullWidth sx={{ borderRadius: `${BORDER_RADIUS.md}px`, textTransform: 'none', color: COLORS.textSecondary }}>
          Scan Another Bin
        </Button>
      </Box>
    );
  }

  if (!bin) return null;

  if (showSuccess) {
    return (
      <Box sx={{ px: { xs: 1.5, sm: 2 }, pt: 2 }}>
        <OperatorSuccessScreen
          title={successData?.title || 'Operation Complete'}
          binNumber={bin?.Bin_Number}
          currentStatus={bin?.Current_Status}
          onScanNext={handleScanNext}
        />
      </Box>
    );
  }

  // When override is required and already being processed, show loading
  if (actionLoading) return <LoadingSkeleton />;

  const status         = bin.Current_Status || bin.status || 'Unknown';
  const nextActionLabel= validation?.nextAction ? ACTION_LABELS[validation.nextAction] : null;
  const overrideActive = !!validation?.overrideRequired;
  const waitWarning    = waitingTime(bin.Operation_Started_At || bin.Created_At);

  return (
    <Box
      sx={{
        width: '100%',
        maxWidth: 720,
        mx: 'auto',
        px: { xs: 1.5, sm: 2 },
        pt: 2,
        pb: 4,
      }}
    >
      {/* 1. Header */}
      <OperationHeader
        title={`Bin ${bin.Bin_Code || bin.Bin_Number || id}`}
        subtitle="Manager — Scan Result"
        role="Manager"
        onBack={handleScanNext}
      />

      {/* 2. Override banner — shown when manager must act as operator */}
      {overrideActive && <OverrideBanner role={validation?.requiredRole} />}

      {/* 3. Lifecycle progress */}
      <Box sx={{ mb: 2 }}>
        <LifecycleProgress currentStatus={status} />
      </Box>

      {/* 4. Required action card */}
      {nextActionLabel && (
        <ActionCard
          requiredRole={validation?.nextOperatorFriendly || validation?.requiredRole}
          nextActionLabel={nextActionLabel}
        />
      )}

      {/* 5. Waiting time */}
      {waitWarning && (
        <Box
          sx={{
            display: 'flex', alignItems: 'center', gap: 1,
            px: 1.5, py: 1, mb: 2,
            borderRadius: `${BORDER_RADIUS.md}px`,
            bgcolor: 'rgba(239,108,0,0.08)',
            border: '1px solid rgba(239,108,0,0.2)',
          }}
        >
          <AccessTime sx={{ fontSize: 16, color: COLORS.warning }} />
          <Typography sx={{ fontSize: '0.78rem', fontWeight: 600, color: COLORS.warning }}>
            {waitWarning}
          </Typography>
        </Box>
      )}

      {/* 6. Action error */}
      {actionError && (
        <Alert severity="error" sx={{ mb: 2, borderRadius: `${BORDER_RADIUS.md}px` }}>
          {actionError}
        </Alert>
      )}

      {/* 7. Primary CTA — "Delegate to Me" when override required, otherwise "Start [Action]" */}
      {validation?.overrideRequired ? (
        <Button
          fullWidth
          variant="contained"
          size="large"
          startIcon={<People />}
          onClick={handleDelegateToMe}
          disabled={actionLoading}
          sx={{
            minHeight: 56,
            fontSize: '1.05rem',
            fontWeight: 700,
            textTransform: 'none',
            borderRadius: `${BORDER_RADIUS.lg}px`,
            boxShadow: SHADOWS.md,
            mb: 1.5,
            bgcolor: '#1565C0',
            '&:hover': { bgcolor: '#0D47A1' },
          }}
        >
          {actionLoading ? 'Starting…' : 'Delegate to Me'}
        </Button>
      ) : nextActionLabel ? (
        <Button
          fullWidth
          variant="contained"
          size="large"
          startIcon={<PlayArrow />}
          onClick={handleStartAction}
          sx={{
            minHeight: 54,
            fontSize: '1rem',
            fontWeight: 700,
            textTransform: 'none',
            borderRadius: `${BORDER_RADIUS.lg}px`,
            boxShadow: SHADOWS.md,
            mb: 1.5,
          }}
        >
          {nextActionLabel}
        </Button>
      ) : null}

      {/* 8. Scan next */}
      <Button
        fullWidth
        variant="text"
        startIcon={<QrCodeScanner sx={{ fontSize: 18 }} />}
        onClick={handleScanNext}
        sx={{
          minHeight: 44,
          fontSize: '0.82rem',
          fontWeight: 500,
          textTransform: 'none',
          color: COLORS.textSecondary,
          mb: 3,
          '&:hover': { color: COLORS.primary },
        }}
      >
        Scan Next Bin
      </Button>

      {/* 9. Bin metadata */}
      <OperatorBinCard bin={bin} />
    </Box>
  );
}
