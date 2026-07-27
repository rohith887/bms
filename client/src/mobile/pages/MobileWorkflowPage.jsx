/**
 * MobileWorkflowPage
 *
 * Workflow execution page for the Manager Mobile Companion.
 *
 * Wraps OperatorShell so the mobile workflow pages look and feel identical
 * to the Loader / Unloader / Cleaner / QA operator pages.
 *
 * Form components (LoaderForm, UnloaderForm, CleanerForm, QAForm) are
 * imported from components/common/OperatorForms — the single source of
 * truth shared with the operator portal scan pages.
 *
 * OperatorSuccessScreen is rendered via OperatorShell.
 */

import { useState, useEffect, useCallback } from 'react';
import {
  Box, CircularProgress, Alert, Button,
} from '@mui/material';
import { useLocation, useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import axiosInstance from '../../utils/axiosInstance';
import masterService from '../../services/masterService';
import loadingService from '../../services/loadingService';
import unloadingService from '../../services/unloadingService';
import cleaningService from '../../services/cleaningService';
import qaService from '../../services/qaService';
import managerOverrideService from '../../services/managerOverrideService';

// Canonical shared components — same as the operator portal pages use
import OperatorShell from '../../components/common/OperatorShell';
import FormCard from '../../components/enterprise/FormCard';

// Shared operator form components (single source of truth, also used by operator portal pages)
import { LoaderForm, UnloaderForm, CleanerForm, QAForm } from '../../components/common/OperatorForms';

const ROLE_CONFIG = {
  Loader:       { label: 'Loading',      fromStatus: 'Awaiting_Loading',  toStatus: 'Loading_In_Progress',  startAction: 'START_LOADING'  },
  Unloader:     { label: 'Unloading',    fromStatus: 'Awaiting_Unloading',toStatus: 'Unloading_In_Progress',startAction: 'START_UNLOADING' },
  Cleaner:      { label: 'Cleaning',     fromStatus: 'Awaiting_Cleaning', toStatus: 'Cleaning_In_Progress', startAction: 'START_CLEANING' },
  QA_Inspector: { label: 'QA Inspection',fromStatus: 'Awaiting_QA',       toStatus: 'QA_In_Progress',       startAction: 'START_QA'       },
};

function getDefaultForm(role) {
  switch (role) {
    case 'Loader':       return { bayId: '', tankId: '', materialId: '', comments: '' };
    case 'Unloader':     return { loadingId: '', bayId: '', tankId: '', unloadingCondition: 'Normal', comments: '' };
    case 'Cleaner':      return { bayId: '', tankId: '', comments: '' };
    case 'QA_Inspector': return { inspectionType: '', remarks: '', overallResult: 'PASS' };
    default:             return {};
  }
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function MobileWorkflowPage() {
  const location = useLocation();
  const navigate  = useNavigate();
  const { user }  = useAuth();

  // ── Refresh recovery: persist/restore critical state via sessionStorage ──
  const STORAGE_KEY = 'pblms_mobile_workflow_state';

  const navState = location.state || {};
  const persisted = (() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch { return {}; }
  })();

  // Use navigation state if available, fall back to persisted state
  const binId         = navState.binId         || persisted.binId         || null;
  const navBinData    = navState.binData       || null;
  const validation    = navState.validation    || null;
  const navOverrideId = navState.overrideId    || persisted.overrideId    || null;
  const navRole       = navState.role          || persisted.role          || null;

  const role   = navRole || validation?.requiredRole || user?.role;
  const config = ROLE_CONFIG[role] || ROLE_CONFIG.Loader;

  const [binData,   setBinData]   = useState(navBinData);
  const [form,      setForm]      = useState(getDefaultForm(role));
  const [bays,      setBays]      = useState([]);
  const [tanks,     setTanks]     = useState([]);
  const [materials, setMaterials] = useState([]);
  const [started,   setStarted]   = useState(false);
  const [completing,setCompleting]= useState(false);
  const [done,      setDone]      = useState(false);
  const [error,     setError]     = useState(null);
  const [loading,   setLoading]   = useState(!navBinData);
  const [overrideId,setOverrideId]= useState(navOverrideId);

  // Persist critical state for refresh recovery
  useEffect(() => {
    if (binId && role) {
      try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
          binId,
          overrideId: overrideId || navOverrideId || null,
          role,
        }));
      } catch {}
    }
  }, [binId, overrideId, navOverrideId, role]);

  // Clear persisted state when workflow completes or user navigates away
  useEffect(() => {
    return () => {
      // Only clear if we're done — otherwise keep for refresh recovery
      // The clearing on completion is handled in handleScanNext
    };
  }, []);

  // ── Fetch bin data if not passed via navigation state ──────────────────
  useEffect(() => {
    if (!navBinData && binId) {
      import('../../services/binService').then(({ default: svc }) => {
        svc.getBin(binId).then(r => {
          setBinData(r.data?.data || r.data);
          setLoading(false);
        }).catch(() => {
          setError('Failed to load bin data');
          setLoading(false);
        });
      });
    }
  }, [binId, navBinData]);

  // ── Master data ─────────────────────────────────────────────────────────
  useEffect(() => {
    masterService.getBays().then(r => setBays(r.data.data || [])).catch(() => {});
    masterService.getMaterials().then(r => setMaterials(r.data.data || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (form.bayId) {
      masterService.getTanks(form.bayId).then(r => setTanks(r.data.data || [])).catch(() => {});
      setForm(p => ({ ...p, tankId: '' }));
    } else {
      setTanks([]);
    }
  }, [form.bayId]);

  // ── Auto-start workflow ─────────────────────────────────────────────────
  useEffect(() => {
    if (!binData || started) return;

    const startWorkflow = async () => {
      try {
        const bd = binData;
        switch (role) {
          case 'Loader':
          case 'Unloader':
            await axiosInstance.post('/v1/workflow/start', {
              binId: bd.Bin_ID, rowVersion: bd.Row_Version,
              fromStatus: config.fromStatus, toStatus: config.toStatus,
              operationType: config.startAction,
              ...(user?.role === 'Manager' ? { tempRole: role } : {}),
            });
            break;
          case 'Cleaner':
            await cleaningService.startCleaning({
              binId: bd.Bin_ID, rowVersion: bd.Row_Version, currentStatus: bd.Current_Status,
              ...(user?.role === 'Manager' ? { tempRole: role } : {}),
            });
            break;
          case 'QA_Inspector':
            await qaService.startQA({
              binId: bd.Bin_ID, rowVersion: bd.Row_Version, currentStatus: bd.Current_Status,
              ...(user?.role === 'Manager' ? { tempRole: role } : {}),
            });
            break;
          default:
            break;
        }
        const r = await axiosInstance.get(`/v1/bins/${bd.Bin_ID}`);
        const updated = r.data?.data;
        if (updated) setBinData(prev => ({ ...prev, ...updated }));
        setStarted(true);
      } catch (err) {
        setError(err.response?.data?.error?.message || 'Failed to start workflow');
      }
    };

    startWorkflow();
  }, [binData, started, role, config]);

  // ── Complete handler ────────────────────────────────────────────────────
  const handleComplete = useCallback(async () => {
    if (completing) return;
    setCompleting(true);
    setError(null);

    try {
      const bd = binData;
      const isManager = user?.role === 'Manager';
      switch (role) {
        case 'Loader':
          await loadingService.completeLoading({
            binId: bd.Bin_ID, bayId: +form.bayId, tankId: +form.tankId,
            materialId: +form.materialId, rowVersion: bd.Row_Version,
            comments: form.comments || undefined,
            ...(isManager ? { tempRole: role } : {}),
          });
          break;
        case 'Unloader':
          await unloadingService.completeUnloading({
            binId: bd.Bin_ID, loadingId: +form.loadingId || +bd.Loading_ID,
            unloadingCondition: form.unloadingCondition,
            rowVersion: bd.Row_Version, comments: form.comments || undefined,
            ...(isManager ? { tempRole: role } : {}),
          });
          break;
        case 'Cleaner':
          await cleaningService.completeCleaning({
            binId: bd.Bin_ID, rowVersion: bd.Row_Version,
            comments: form.comments || undefined,
            currentStatus: bd.Current_Status,
            ...(isManager ? { tempRole: role } : {}),
          });
          break;
        case 'QA_Inspector': {
          if (form.overallResult === 'FAIL' && (!form.remarks || form.remarks.length < 10)) {
            setError('Remarks must be at least 10 characters when failing a bin');
            setCompleting(false);
            return;
          }
          if (!form.inspectionType) {
            setError('Please select an inspection type');
            setCompleting(false);
            return;
          }
          const failureReason = form.overallResult === 'FAIL'
            ? `[${form.inspectionType}] ${form.remarks}`
            : null;
          await qaService.completeQA({
            binId: bd.Bin_ID, rowVersion: bd.Row_Version,
            overallResult: form.overallResult, failureReason,
            comments: form.overallResult === 'PASS' ? (form.remarks || undefined) : undefined,
            ...(isManager ? { tempRole: role } : {}),
          });
          break;
        }
        default:
          break;
      }

      if (overrideId) {
        try { await managerOverrideService.endOverride({ overrideId }); } catch {}
      }

      if (navigator.vibrate) navigator.vibrate(50);
      setDone(true);
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to complete operation');
      setCompleting(false);
    }
  }, [completing, binData, role, form, overrideId]);

  const handleScanNext   = () => {
    try { sessionStorage.removeItem(STORAGE_KEY); } catch {}
    navigate('/mobile/scan', { replace: true });
  };
  const handleViewBin    = () => navigate(`/mobile/bin/${binId}`);

  // ── Derive form validity ────────────────────────────────────────────────
  const isFormValid = (() => {
    switch (role) {
      case 'Loader':       return !!(form.bayId && form.tankId && form.materialId);
      case 'Unloader':     return true;
      case 'Cleaner':      return true;
      case 'QA_Inspector': return !!(form.inspectionType && (form.overallResult === 'PASS' || (form.remarks && form.remarks.length >= 10)));
      default:             return true;
    }
  })();

  // ── OperatorShell props ─────────────────────────────────────────────────
  const overrideBanner = overrideId
    ? { title: 'Manager Override Active', message: `Acting as ${role} on behalf of manager` }
    : null;

  const actionBar = started ? {
    cancelLabel:    'Cancel',
    onCancel:       handleScanNext,
    cancelDisabled: completing,
    primaryLabel:   completing ? 'Completing…' : `Complete ${config.label}`,
    onPrimary:      handleComplete,
    primaryDisabled:!isFormValid || completing,
    primaryLoading: completing,
    sticky:         true,
  } : null;

  const success = done && binData ? {
    title:         `${config.label} Completed`,
    binNumber:     binData.Bin_Code || binData.Bin_Number,
    currentStatus: binData.Current_Status,
    onScanNext:    handleScanNext,
    onViewBin:     handleViewBin,
  } : null;

  // ── No state ───────────────────────────────────────────────────────────
  if (!binData && !loading && !error) {
    return (
      <Box sx={{ px: { xs: 1.5, sm: 2 }, pt: 2 }}>
        <Alert severity="error" sx={{ borderRadius: '10px' }}>No bin data available.</Alert>
        <Button onClick={handleScanNext} variant="text" sx={{ mt: 2, textTransform: 'none' }}>
          Scan a Bin
        </Button>
      </Box>
    );
  }

  return (
    <OperatorShell
      title={`${config.label} — Mobile`}
      subtitle={binData ? `Bin ${binData.Bin_Code || binData.Bin_Number}` : 'Loading…'}
      role={role}
      currentStatus={binData?.Current_Status}
      binData={binData}
      error={error ? { message: error } : null}
      onDismissError={() => setError(null)}
      loading={loading}
      loadingMessage={loading ? 'Loading bin data…' : undefined}
      recoveryBanner={overrideBanner}
      actionBar={actionBar}
      success={success}
    >
      {/* Form content — rendered when workflow has started */}
      {started && !done && (
        <FormCard
          title={`Complete ${config.label}`}
          subtitle="Fill in the details to complete this operation"
        >
          {role === 'Loader'       && <LoaderForm  form={form} setForm={setForm} bays={bays} tanks={tanks} materials={materials} />}
          {role === 'Unloader'     && <UnloaderForm form={form} setForm={setForm} bays={bays} tanks={tanks} />}
          {role === 'Cleaner'      && <CleanerForm  form={form} setForm={setForm} bays={bays} tanks={tanks} />}
          {role === 'QA_Inspector' && <QAForm form={form} setForm={setForm} />}
        </FormCard>
      )}

      {/* Starting indicator */}
      {!started && !error && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4, gap: 1.5 }}>
          <CircularProgress size={24} />
          <span style={{ fontSize: '0.875rem', color: '#6B7280' }}>
            Starting {config.label.toLowerCase()}…
          </span>
        </Box>
      )}
    </OperatorShell>
  );
}
