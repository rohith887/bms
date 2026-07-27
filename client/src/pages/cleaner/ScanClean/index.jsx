import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, TextField, MenuItem, Alert, useTheme, useMediaQuery } from '@mui/material';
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
import cleaningService from '../../../services/cleaningService';
import masterService from '../../../services/masterService';
import binService from '../../../services/binService';
import { STATUS_LABELS } from '../../../constants/statusLabels';
import { REJECT_REASONS } from '../../../constants/rejectReasons';

export default function ScanClean() {
  const { notifyError } = useNotification();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const workflow = useOperatorWorkflow({ operationLabel: 'Scan & Clean', role: 'Cleaner', expectedStatuses: ['Awaiting_Cleaning', 'Reinspection_Cleaning'] });
  const [nextStatus, setNextStatus] = useState(null);
  const [bays, setBays] = useState([]);
  const [tanks, setTanks] = useState([]);
  const [form, setForm] = useState({ bayId: '', tankId: '', comments: '' });
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectLoading, setRejectLoading] = useState(false);
  const uf = (f) => (e) => setForm((p) => ({ ...p, [f]: e.target.value }));

  useEffect(() => {
    masterService.getBays().then(r => setBays(r.data.data || [])).catch(() => {});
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
    const originalStatus = bd.Current_Status;
    await cleaningService.startCleaning({ binId: bd.Bin_ID, rowVersion: bd.Row_Version, currentStatus: originalStatus });
    const r = await axiosInstance.get(`/v1/bins/${bd.Bin_ID}`);
    const f = r.data?.data; if (f) { Object.assign(bd, f); }
    bd._originalStatus = originalStatus;
  });

  const handleComplete = useCallback(() => workflow.handleComplete(async (bd) => {
    const res = await cleaningService.completeCleaning({
      binId: bd.Bin_ID, rowVersion: bd.Row_Version,
      comments: form.comments || undefined,
      currentStatus: bd._originalStatus,
    });
    setNextStatus(res.data?.data?.nextStatus || 'Awaiting_QA');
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
    setNextStatus(null);
    setForm({ bayId: '', tankId: '', comments: '' });
  };

  const { step, binData, error, formError, workflowResult, completing, starting, offline, recovering, recoveryBanner, retryError, retryLastOperation, handleScan, handleContinue } = workflow;

  const handleScanRef = useRef(handleScan);
  const doResetRef = useRef(doReset);
  useEffect(() => { handleScanRef.current = handleScan; }, [handleScan]);
  useEffect(() => { doResetRef.current = doReset; }, [doReset]);

  const scannerOnScan = useCallback((val) => handleScanRef.current(val), []);
  const scannerOnBack = useCallback(() => { navigate('/cleaner/dashboard'); }, [navigate]);

  const renderChildren = () => {
    if (step === S.CONFIRMED && binData) {
      return <ScanConfirm bin={binData} onContinue={handleContinue} />;
    }
    if (step === S.CONTEXT && binData) {
      return (
        <Box>
          {binData.Current_Status === 'Reinspection_Cleaning' && (
            <Alert severity="warning" sx={{ mb: 2, fontSize: '0.8125rem' }}>
              Reinspection Cleaning — Prior QA failure
            </Alert>
          )}
        </Box>
      );
    }
    if (step === S.STARTED && binData) {
      return (
        <Box component="form" onSubmit={(e) => { e.preventDefault(); handleComplete(); }}>
          <FormCard title="Complete Cleaning" subtitle="Fill in the details to complete the cleaning process">
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <TextField label="Bay" select value={form.bayId} onChange={uf('bayId')}>
                <MenuItem value=""><em>None</em></MenuItem>
                {bays.map(b => <MenuItem key={b.Bay_ID} value={b.Bay_ID}>{b.Bay_Name}</MenuItem>)}
              </TextField>
              <TextField label="Tank" select value={form.tankId} onChange={uf('tankId')} disabled={!form.bayId}>
                <MenuItem value=""><em>None</em></MenuItem>
                {tanks.map(t => <MenuItem key={t.Tank_ID} value={t.Tank_ID}>{t.Tank_Name}</MenuItem>)}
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
        primaryLabel: 'Start Cleaning',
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
        primaryLabel: completing ? 'Completing...' : 'Complete Cleaning',
        onPrimary: handleComplete,
        primaryDisabled: completing,
        primaryLoading: completing,
      };
    }
    return null;
  })();

  const success = step === S.DONE && binData ? {
    title: 'Cleaning Complete',
    currentStatus: nextStatus || 'Awaiting_QA',
    nextStage: nextStatus === 'Reinspection_Cleaning' ? 'Reinspection Cleaning' : 'QA',
    details: [
      { label: 'Material', value: binData.Loading_Material_Name || '—' },
      { label: 'Batch', value: binData.Batch_Number || '—' },
      { label: 'Next Stage', value: STATUS_LABELS[nextStatus] || 'Awaiting QA' },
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
              role="Cleaner"
              backdropTop={64}
            />
          </Box>
        </Box>
      )}
      <OperatorShell
        title="Scan & Clean"
        subtitle="Scan the QR code on the bin"
        role="Cleaner"
        currentStatus={binData?.Current_Status}
        binData={binData}
        error={error || formError}
        onDismissError={doReset}
        loading={step === S.SCANNING || step === S.COMPLETING}
        loadingMessage={step === S.SCANNING ? 'Validating bin...' : 'Completing cleaning...'}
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
          title: 'Reject Bin — Cleaning',
          reasons: REJECT_REASONS.Cleaner,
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
