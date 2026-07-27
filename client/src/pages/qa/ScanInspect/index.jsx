import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, TextField, MenuItem, Radio, RadioGroup, FormControlLabel, FormControl, FormLabel, useTheme, useMediaQuery } from '@mui/material';
import OperatorShell from '../../../components/common/OperatorShell';
import ScanConfirm from '../../../components/common/ScanConfirm';
import FormCard from '../../../components/enterprise/FormCard';
import ConfirmationDialog from '../../../components/common/ConfirmationDialog';
import PamsButton from '../../../components/common/PamsButton';
import ImmersiveScanner from '../../../components/common/ImmersiveScanner';
import ScannerHeader from '../../../components/common/ScannerHeader';
import OperatorMobileHeader from '../../../components/operator/OperatorMobileHeader';
import useOperatorWorkflow, { S } from '../../../hooks/useOperatorWorkflow';
import { useNotification } from '../../../contexts/NotificationContext';
import useAuth from '../../../hooks/useAuth';
import qaService from '../../../services/qaService';
import binService from '../../../services/binService';
import axiosInstance from '../../../utils/axiosInstance';
import { STATUS_LABELS } from '../../../constants/statusLabels';
import { REJECT_REASONS } from '../../../constants/rejectReasons';
import { MIN_REMARKS_LENGTH } from '../../../constants/validation';

const INSPECTION_TYPES = [
  'Cleaning Quality', 'Physical Condition', 'Structural Damage', 'Label Condition',
  'QR Code Condition', 'Container Integrity', 'Lid Condition', 'Seal Condition',
  'Wheel Condition', 'Contamination', 'Odour', 'Moisture', 'Cracks',
  'Broken Handle', 'Broken Lock', 'Bent Frame', 'Foreign Material', 'General Appearance',
];

const QA_STATE_KEY = 'pblms_qa_form_state';

function saveQaFormState(inspectionType, remarks, overallResult) {
  try {
    sessionStorage.setItem(QA_STATE_KEY, JSON.stringify({ inspectionType, remarks, overallResult, _timestamp: Date.now() }));
  } catch {}
}

function restoreQaFormState() {
  try {
    const raw = sessionStorage.getItem(QA_STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || Date.now() - parsed._timestamp > 60000) {
      sessionStorage.removeItem(QA_STATE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function clearQaFormState() {
  try { sessionStorage.removeItem(QA_STATE_KEY); } catch {}
}

export default function ScanInspect() {
  const { notifyError } = useNotification();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const workflow = useOperatorWorkflow({ operationLabel: 'Scan & Inspect', role: 'QA Inspector', expectedStatuses: ['Awaiting_QA', 'Awaiting_Reinspection'] });
  const saved = restoreQaFormState();
  const [inspectionType, setInspectionType] = useState(saved?.inspectionType || '');
  const [remarks, setRemarks] = useState(saved?.remarks || '');
  const [overallResult, setOverallResult] = useState(saved?.overallResult || 'PASS');
  const [finalStatus, setFinalStatus] = useState(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectLoading, setRejectLoading] = useState(false);
  const [confirmComplete, setConfirmComplete] = useState(false);

  useEffect(() => {
    if (workflow.step === S.STARTED) {
      saveQaFormState(inspectionType, remarks, overallResult);
    } else {
      clearQaFormState();
    }
  }, [workflow.step, inspectionType, remarks, overallResult]);

  const handleStart = () => workflow.handleStart(async (bd) => {
    const capturedStatus = bd.Current_Status;
    await qaService.startQA({ binId: bd.Bin_ID, rowVersion: bd.Row_Version, currentStatus: capturedStatus });
    const r = await axiosInstance.get(`/v1/bins/${bd.Bin_ID}`);
    if (r.data?.data) Object.assign(bd, r.data.data);
  });

  const handleComplete = useCallback((signaturePassword) => {
    setConfirmComplete(false);
    if (overallResult === 'FAIL' && (!remarks || remarks.length < MIN_REMARKS_LENGTH)) {
      workflow.setFormError({ code: 'VALIDATION', message: `Remarks must be at least ${MIN_REMARKS_LENGTH} characters when failing a bin` });
      return;
    }
    if (!inspectionType) {
      workflow.setFormError({ code: 'VALIDATION', message: 'Please select an inspection type' });
      return;
    }

    const failureReason = overallResult === 'FAIL'
      ? `[${inspectionType}] ${remarks}`
      : null;

    workflow.handleComplete(async (bd) => {
      const res = await qaService.completeQA({
        binId: bd.Bin_ID,
        rowVersion: bd.Row_Version,
        overallResult,
        failureReason,
        comments: overallResult === 'PASS' ? (remarks || undefined) : undefined,
        signaturePassword,
      });
      setFinalStatus(res.data?.data?.finalStatus || (overallResult === 'PASS' ? 'Retired' : 'Reinspection_Cleaning'));
    });
  }, [overallResult, inspectionType, remarks, workflow]);

  const handleRejectConfirm = async (reason, rej_remarks) => {
    setRejectLoading(true);
    try {
      await binService.rejectBin(workflow.binData.Bin_ID, { rejectReason: reason, remarks: rej_remarks });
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
    setInspectionType('');
    setRemarks('');
    setOverallResult('PASS');
    setFinalStatus(null);
    clearQaFormState();
  };

  const submitDisabled = !inspectionType || (overallResult === 'FAIL' && remarks.length < MIN_REMARKS_LENGTH) || workflow.completing;

  const { step, binData, error, formError, scanError, workflowResult, completing, starting, offline, recovering, recoveryBanner, retryError, retryLastOperation, handleScan, handleContinue } = workflow;

  const handleScanRef = useRef(handleScan);
  const doResetRef = useRef(doReset);
  useEffect(() => { handleScanRef.current = handleScan; }, [handleScan]);
  useEffect(() => { doResetRef.current = doReset; }, [doReset]);

  const scannerOnScan = useCallback((val) => handleScanRef.current(val), []);
  const scannerOnBack = useCallback(() => { navigate('/qa/dashboard'); }, [navigate]);

  const renderChildren = () => {
    if (step === S.CONFIRMED && binData) {
      return <ScanConfirm bin={binData} onContinue={handleContinue} />;
    }
    if (step === S.CONTEXT && binData) {
      return (
        <Box>
          {binData.Current_Status === 'Awaiting_Reinspection' && (
            <Box sx={{ mb: 2, p: 1.5, bgcolor: '#FFF3E0', border: '1px solid #FFB74D', borderRadius: 1, fontSize: '0.8125rem', color: '#E65100' }}>
              Reinspection — Prior QA failure
            </Box>
          )}
        </Box>
      );
    }
    if (step === S.STARTED && binData) {
      return (
        <Box component="form" onSubmit={(e) => { e.preventDefault(); if (!submitDisabled) setConfirmComplete(true); }}>
          <FormCard title="Complete QA Inspection" subtitle="Fill in the inspection details">
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <TextField
                select label="Inspection Type" value={inspectionType}
                onChange={(e) => setInspectionType(e.target.value)}
                fullWidth required
              >
                <MenuItem value=""><em>Select inspection type</em></MenuItem>
                {INSPECTION_TYPES.map(t => <MenuItem key={t} value={t}>{t}</MenuItem>)}
              </TextField>

              <TextField
                label="Remarks" value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                multiline rows={3} fullWidth
                placeholder="Describe your observation..."
                helperText={overallResult === 'FAIL' && remarks.length < MIN_REMARKS_LENGTH ? `${remarks.length}/${MIN_REMARKS_LENGTH} minimum characters` : ''}
                inputProps={{ maxLength: 1000 }}
              />

              <FormControl component="fieldset">
                <FormLabel component="legend" sx={{ fontWeight: 600, fontSize: '0.875rem', mb: 0.5 }}>Overall Result</FormLabel>
                <RadioGroup row value={overallResult} onChange={(e) => setOverallResult(e.target.value)}>
                  <FormControlLabel value="PASS" control={<Radio color="success" />} label="PASS" />
                  <FormControlLabel value="FAIL" control={<Radio color="error" />} label="FAIL" />
                </RadioGroup>
              </FormControl>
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
        primaryLabel: 'Start Inspection',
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
        cancelDisabled: completing,
        primaryLabel: completing ? 'Completing...' : overallResult === 'PASS' ? 'Complete — PASS' : 'Complete — FAIL',
        onPrimary: () => setConfirmComplete(true),
        primaryDisabled: submitDisabled,
        primaryLoading: completing,
        primaryVariant: overallResult === 'PASS' ? 'success' : 'danger',
      };
    }
    return null;
  })();

  const success = step === S.DONE && binData ? {
    title: 'QA Complete',
    currentStatus: finalStatus || (overallResult === 'PASS' ? 'Retired' : 'Reinspection_Cleaning'),
    nextStage: finalStatus === 'Reinspection_Cleaning' ? 'Reinspection Cleaning' : overallResult === 'PASS' ? 'Retired' : 'Reinspection Cleaning',
    details: [
      { label: 'Result', value: overallResult === 'PASS' ? 'PASSED' : 'FAILED' },
      { label: 'Inspection', value: inspectionType || '—' },
      { label: 'Next Stage', value: STATUS_LABELS[finalStatus] || (overallResult === 'PASS' ? 'Retired' : 'Reinspection Cleaning') },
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
              error={scanError ? 'Unable to scan QR code. Please scan again.' : (error || formError?.message)}
              role="QA Inspector"
              backdropTop={64}
            />
          </Box>
        </Box>
      )}
      <OperatorShell
        title="Scan & Inspect"
        subtitle="Scan the QR code on the bin"
        role="QA Inspector"
        currentStatus={binData?.Current_Status}
        binData={binData}
        error={scanError ? { message: 'Unable to scan QR code. Please scan again.' } : (error || formError)}
        onDismissError={doReset}
        loading={step === S.SCANNING || step === S.COMPLETING}
        loadingMessage={step === S.SCANNING ? 'Validating bin...' : 'Completing QA...'}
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
          title: 'Reject Bin — QA',
          reasons: REJECT_REASONS.QA,
          onConfirm: handleRejectConfirm,
          onCancel: () => setRejectOpen(false),
          loading: rejectLoading,
        }}
      >
        {renderChildren()}
      </OperatorShell>
      <ConfirmationDialog
        open={confirmComplete}
        title="Complete QA"
        message={`Submit QA result: ${overallResult}?`}
        severity={overallResult === 'FAIL' ? 'warning' : 'info'}
        confirmLabel="Submit"
        onConfirm={({ signaturePassword }) => handleComplete(signaturePassword)}
        onCancel={() => setConfirmComplete(false)}
        loading={workflow.completing}
        requireSignature
        signatureMeaning={overallResult === 'PASS' ? 'Approve' : 'Reject'}
      />
    </>
  );
}
