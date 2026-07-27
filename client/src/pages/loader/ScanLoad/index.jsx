import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, TextField, MenuItem, useTheme, useMediaQuery } from '@mui/material';
import OperatorShell from '../../../components/common/OperatorShell';
import ScanConfirm from '../../../components/common/ScanConfirm';
import FormCard from '../../../components/enterprise/FormCard';
import PamsButton from '../../../components/common/PamsButton';
import ImmersiveScanner from '../../../components/common/ImmersiveScanner';
import ScannerHeader from '../../../components/common/ScannerHeader';
import OperatorMobileHeader from '../../../components/operator/OperatorMobileHeader';
import useOperatorWorkflow, { S } from '../../../hooks/useOperatorWorkflow';
import { useNotification } from '../../../contexts/NotificationContext';
import useAuth from '../../../hooks/useAuth';
import axiosInstance from '../../../utils/axiosInstance';
import masterService from '../../../services/masterService';
import binService from '../../../services/binService';
import { REJECT_REASONS } from '../../../constants/rejectReasons';

export default function ScanLoad() {
  const { notifyError } = useNotification();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const workflow = useOperatorWorkflow({ operationLabel: 'Scan & Load', role: 'Loader', expectedStatuses: 'Awaiting_Loading' });
  const [bays, setBays] = useState([]);
  const [tanks, setTanks] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [form, setForm] = useState({ bayId: '', tankId: '', materialId: '', comments: '' });
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectLoading, setRejectLoading] = useState(false);
  const uf = (f) => (e) => setForm((p) => ({ ...p, [f]: e.target.value }));
  const valid = form.bayId && form.tankId && form.materialId;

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

  const handleStart = () => workflow.handleStart(async (bd) => {
    await axiosInstance.post('/v1/workflow/start', {
      binId: bd.Bin_ID, rowVersion: bd.Row_Version,
      fromStatus: 'Awaiting_Loading', toStatus: 'Loading_In_Progress', operationType: 'START_LOADING',
    });
    const r = await axiosInstance.get(`/v1/bins/${bd.Bin_ID}`);
    const f = r.data?.data;
    if (f) bd.Row_Version = f.Row_Version;
  });

  const handleComplete = useCallback(() => workflow.handleComplete(async (bd) => {
    await axiosInstance.post('/v1/loading/complete', {
      binId: bd.Bin_ID, bayId: +form.bayId, tankId: +form.tankId, materialId: +form.materialId,
      rowVersion: bd.Row_Version, comments: form.comments || undefined,
    });
  }), [form, workflow]);

  const handleRejectConfirm = async (reason, remarks) => {
    setRejectLoading(true);
    try {
      await binService.rejectBin(binData.Bin_ID, { rejectReason: reason, remarks });
      setRejectOpen(false);
      doReset();
    } catch (e) {
      notifyError(e.response?.data?.error?.message || 'Failed to reject bin');
    } finally {
      setRejectLoading(false);
    }
  };

  const doReset = () => {
    workflow.doReset();
    setForm({ bayId: '', tankId: '', materialId: '', comments: '' });
  };

  const { step, binData, error, formError, workflowResult, completing, starting, offline, recovering, recoveryBanner, retryError, retryLastOperation, handleScan, handleContinue } = workflow;

  const handleScanRef = useRef(handleScan);
  const doResetRef = useRef(doReset);
  useEffect(() => { handleScanRef.current = handleScan; }, [handleScan]);
  useEffect(() => { doResetRef.current = doReset; }, [doReset]);

  const scannerOnScan = useCallback((val) => handleScanRef.current(val), []);
  const scannerOnBack = useCallback(() => { navigate('/loader/dashboard'); }, [navigate]);

  const pendingMaterial = step === S.STARTED && form.materialId
    ? materials.find(m => m.Material_ID === +form.materialId)?.Material_Name || null
    : null;
  const pendingBay = step === S.STARTED && form.bayId
    ? bays.find(b => b.Bay_ID === +form.bayId)?.Bay_Name || null
    : null;
  const pendingTank = step === S.STARTED && form.tankId
    ? tanks.find(t => t.Tank_ID === +form.tankId)?.Tank_Name || null
    : null;
  const pendingBatch = step === S.STARTED && (pendingMaterial || pendingBay || pendingTank)
    ? 'Auto-generated'
    : null;

  const renderChildren = () => {
    if (step === S.CONFIRMED && binData) {
      return <ScanConfirm bin={binData} onContinue={handleContinue} />;
    }
    if (step === S.STARTED && binData) {
      return (
        <Box component="form" onSubmit={(e) => { e.preventDefault(); handleComplete(); }}>
          <FormCard title="Complete Loading" subtitle="Fill in the details to complete the loading process">
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <TextField label="Bay" select value={form.bayId} onChange={uf('bayId')} required>
                {bays.map(b => <MenuItem key={b.Bay_ID} value={b.Bay_ID}>{b.Bay_Name}</MenuItem>)}
              </TextField>
              <TextField label="Tank" select value={form.tankId} onChange={uf('tankId')} required disabled={!form.bayId}>
                {tanks.map(t => <MenuItem key={t.Tank_ID} value={t.Tank_ID}>{t.Tank_Name}</MenuItem>)}
              </TextField>
              <TextField label="Material" select value={form.materialId} onChange={uf('materialId')} required>
                {materials.map(m => <MenuItem key={m.Material_ID} value={m.Material_ID}>{m.Material_Name}</MenuItem>)}
              </TextField>
              <TextField label="Comments" value={form.comments} onChange={uf('comments')} multiline rows={2} inputProps={{ maxLength: 500 }} />
            </Box>
          </FormCard>
        </Box>
      );
    }
    return null;
  };

  const actionBar = (() => {
    if (step === S.CONTEXT) {
      return {
        cancelLabel: 'Cancel',
        onCancel: doReset,
        cancelDisabled: starting || completing,
        primaryLabel: 'Start Loading',
        onPrimary: handleStart,
        primaryDisabled: starting || completing,
        primaryLoading: starting,
        secondaryAction: (
          <PamsButton variant="ghost" size="md" onClick={() => setRejectOpen(true)} disabled={starting || completing} sx={{ color: 'error.main' }}>
            Reject Bin
          </PamsButton>
        ),
      };
    }
    if (step === S.STARTED) {
      return {
        cancelLabel: 'Cancel',
        onCancel: doReset,
        cancelDisabled: starting || completing,
        primaryLabel: completing ? 'Completing...' : 'Complete Loading',
        onPrimary: handleComplete,
        primaryDisabled: !valid || completing,
        primaryLoading: completing,
      };
    }
    return null;
  })();

  const success = step === S.DONE && binData ? {
    title: 'Loading Complete',
    currentStatus: 'Awaiting_Unloading',
    nextStage: 'Unloading',
    details: [
      { label: 'Material', value: form.materialId ? materials.find(m => m.Material_ID === +form.materialId)?.Material_Name || form.materialId : '—' },
      { label: 'Bay', value: form.bayId ? bays.find(b => b.Bay_ID === +form.bayId)?.Bay_Name || form.bayId : '—' },
      { label: 'Tank', value: form.tankId ? tanks.find(t => t.Tank_ID === +form.tankId)?.Tank_Name || form.tankId : '—' },
      { label: 'Next Stage', value: 'Awaiting Unloading' },
    ],
    onScanNext: doReset,
  } : null;

  return (
    <>
      {(step === S.IDLE || step === S.SCANNING) && (
        <Box sx={{ position: 'fixed', inset: 0, zIndex: (t) => t.zIndex.drawer + 2 }}>
          {isMobile
            ? <OperatorMobileHeader onMenuToggle={() => {}} user={user} onLogout={logout} />
            : <ScannerHeader />}
          <Box sx={{ position: 'absolute', inset: 0 }}>
            <ImmersiveScanner
              onScan={scannerOnScan}
              onBack={scannerOnBack}
              isScanning={step === S.IDLE}
              loading={step === S.SCANNING}
              error={error || formError?.message}
              role="Loader"
              backdropTop={64}
            />
          </Box>
        </Box>
      )}
      <OperatorShell
        title="Scan & Load"
        subtitle="Scan the QR code on the bin"
        role="Loader"
        currentStatus={binData?.Current_Status}
        binData={binData}
        pendingMaterial={pendingMaterial}
        pendingBatch={pendingBatch}
        pendingBay={pendingBay}
        pendingTank={pendingTank}
        error={error || formError}
        onDismissError={doReset}
        loading={step === S.SCANNING || step === S.COMPLETING}
        loadingMessage={step === S.SCANNING ? 'Validating bin...' : 'Completing loading...'}
        workflowIssue={step === S.WORKFLOW_ISSUE ? workflowResult : null}
        onScanAnother={doReset}
        recoveryBanner={recoveryBanner}
        recovering={recovering}
        offline={offline}
        retryError={retryError}
        onRetry={retryLastOperation}
        actionBar={actionBar}
        success={success}
        rejectDialog={{
          open: rejectOpen,
          title: 'Reject Bin — Loading',
          reasons: REJECT_REASONS.Loader,
          onConfirm: handleRejectConfirm,
          onCancel: () => setRejectOpen(false),
          loading: rejectLoading,
        }}
      >
        {renderChildren()}
      </OperatorShell>
    </>
  );
}
