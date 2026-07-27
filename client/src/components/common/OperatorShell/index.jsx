import { Box, Typography } from '@mui/material';
import { COLORS, TYPOGRAPHY, BORDER_RADIUS, SPACING } from '../../../theme/tokens';

import OperationHeader from '../OperationHeader';
import LifecycleProgress from '../LifecycleProgress';
import OperatorBinCard from '../OperatorBinCard';
import OperationHistoryCard from '../OperationHistoryCard';
import FormActionBar from '../FormActionBar';
import WorkflowStatusCard from '../WorkflowStatusCard';
import OperatorSuccessScreen from '../OperatorSuccessScreen';
import ScanError from '../ScanError';
import LoadingSpinner from '../LoadingSpinner';
import RejectDialog from '../RejectDialog';
import PamsButton from '../PamsButton';

export default function OperatorShell({
  title,
  subtitle,
  role,

  currentStatus,

  binData,

  timelineExpanded = false,

  pendingMaterial,
  pendingBatch,
  pendingBay,
  pendingTank,

  children,

  actionBar,

  success,

  error,
  onDismissError,

  loading = false,
  loadingMessage = 'Loading...',

  workflowIssue,
  onScanAnother,

  recoveryBanner,
  recovering = false,

  offline = false,
  retryError,
  onRetry,

  rejectDialog,

  sx,
}) {
  const showProgressBar = binData && currentStatus && !success && !workflowIssue;
  const showBinSummary = binData && !success && !workflowIssue;
  const showTimeline = binData && !success && !workflowIssue;

  return (
      <Box sx={{
        width: '100%',
        maxWidth: 720,
        mx: 'auto',
        px: { xs: 1.5, sm: 2 },
        ...sx,
      }}>
        <OperationHeader
          title={success ? title : (binData ? `Bin ${binData.Bin_Number}` : title)}
          subtitle={subtitle}
          role={role}
        />

        {recovering && <LoadingSpinner message="Restoring previous workflow..." />}

        {!recovering && (
          <>
            {offline && (
              <Box sx={{ mb: 2, px: 0.5 }}>
                <ScanError
                  error={{ message: 'No network connection. Waiting to reconnect...' }}
                  onDismiss={() => {}}
                />
              </Box>
            )}

            {recoveryBanner && (
              <Box sx={{
                mb: 2, p: 2,
                bgcolor: COLORS.infoBg,
                border: `1px solid ${COLORS.infoBorder}`,
                borderRadius: `${BORDER_RADIUS.sm}px`,
              }}>
                <Typography sx={{ fontSize: TYPOGRAPHY.body.fontSize, fontWeight: 600, color: COLORS.info }}>
                  {recoveryBanner.title}
                </Typography>
                <Typography sx={{ fontSize: TYPOGRAPHY.caption.fontSize, color: COLORS.textSecondary, mt: 0.5 }}>
                  {recoveryBanner.message}
                </Typography>
              </Box>
            )}

            {error && (
              <Box sx={{ mb: 2 }}>
                <ScanError error={error} onDismiss={onDismissError} />
              </Box>
            )}

            {retryError && (
              <Box sx={{
                mb: 2, p: 2,
                bgcolor: COLORS.warningBg,
                border: `1px solid ${COLORS.warningBorder}`,
                borderRadius: `${BORDER_RADIUS.sm}px`,
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              }}>
                <Typography sx={{ fontSize: TYPOGRAPHY.bodySm.fontSize, color: COLORS.warning }}>
                  {retryError.message}
                </Typography>
                {onRetry && (
                  <PamsButton variant="outline" size="sm" onClick={onRetry}>
                    Retry
                  </PamsButton>
                )}
              </Box>
            )}

            {loading && <LoadingSpinner message={loadingMessage} />}

            {workflowIssue && (
              <WorkflowStatusCard
                workflow={workflowIssue}
                role={role}
                binLabel={binData?.Bin_Number}
                onScanAnother={onScanAnother}
              />
            )}

            {showProgressBar && (
              <Box sx={{ mb: 2 }}>
                <LifecycleProgress currentStatus={currentStatus} />
              </Box>
            )}

            {showBinSummary && (
              <Box sx={{ mb: 2 }}>
                <OperatorBinCard
                  bin={binData}
                  pendingMaterial={pendingMaterial}
                  pendingBatch={pendingBatch}
                  pendingBay={pendingBay}
                  pendingTank={pendingTank}
                />
              </Box>
            )}

            {showTimeline && (
              <Box sx={{ mb: 2 }}>
                <OperationHistoryCard
                  bin={binData}
                  currentStatus={currentStatus}
                  expanded={timelineExpanded}
                />
              </Box>
            )}

            {!loading && !workflowIssue && !success && (
              <Box>
                {children}
              </Box>
            )}

            {actionBar && !success && !workflowIssue && !loading && (
              <FormActionBar
                cancelLabel={actionBar.cancelLabel || 'Cancel'}
                onCancel={actionBar.onCancel}
                cancelDisabled={actionBar.cancelDisabled}
                primaryLabel={actionBar.primaryLabel}
                onPrimary={actionBar.onPrimary}
                primaryDisabled={actionBar.primaryDisabled}
                primaryLoading={actionBar.primaryLoading}
                primaryVariant={actionBar.primaryVariant || 'primary'}
                secondaryAction={actionBar.secondaryAction}
                sticky={actionBar.sticky !== false}
              />
            )}

            {success && (
              <OperatorSuccessScreen
                title={success.title}
                binNumber={success.binNumber || binData?.Bin_Number}
                currentStatus={success.currentStatus}
                nextStage={success.nextStage}
                details={success.details}
                onScanNext={success.onScanNext}
                onViewBin={success.onViewBin}
              />
            )}

            {rejectDialog && (
              <RejectDialog
                open={rejectDialog.open}
                title={rejectDialog.title}
                reasons={rejectDialog.reasons}
                onConfirm={rejectDialog.onConfirm}
                onCancel={rejectDialog.onCancel}
                loading={rejectDialog.loading}
              />
            )}
          </>
        )}
      </Box>
  );
}
