import { Box } from '@mui/material';
import PamsButton from '../PamsButton';
import { COLORS, SPACING } from '../../../theme/tokens';

export default function FormActionBar({
  cancelLabel = 'Cancel',
  onCancel,
  cancelDisabled = false,
  saveDraftLabel = 'Save Draft',
  onSaveDraft,
  saveDraftDisabled = false,
  saveDraftLoading = false,
  primaryLabel = 'Submit',
  onPrimary,
  primaryDisabled = false,
  primaryLoading = false,
  primaryVariant = 'primary',
  secondaryAction,
  sticky = true,
  sx,
  children,
}) {
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: { xs: 'column-reverse', sm: 'row' },
        justifyContent: { xs: 'stretch', sm: 'flex-end' },
        alignItems: { xs: 'stretch', sm: 'center' },
        gap: { xs: 1, sm: 1.5 },
        flexWrap: 'wrap',
        pt: 2,
        pb: 1,
        ...(sticky && {
          position: 'sticky',
          bottom: 0,
          zIndex: 10,
          backgroundColor: COLORS.surface,
          borderTop: `1px solid ${COLORS.border}`,
          mt: 2,
          pt: 2,
          pb: `calc(${SPACING.sm}px + env(safe-area-inset-bottom))`,
          px: { xs: 0, sm: 0 },
        }),
        ...sx,
      }}
    >
      {children}
      {secondaryAction && (
        <Box sx={{ order: { xs: 3, sm: 0 }, width: { xs: '100%', sm: 'auto' }, display: 'flex' }}>
          {secondaryAction}
        </Box>
      )}
      {onCancel && (
        <PamsButton
          variant="outline"
          size="md"
          onClick={onCancel}
          disabled={cancelDisabled}
          fullWidth={false}
          sx={{ order: { xs: 2, sm: 0 }, width: { xs: '100%', sm: 'auto' }, minHeight: 48 }}
        >
          {cancelLabel}
        </PamsButton>
      )}
      {onSaveDraft && (
        <PamsButton
          variant="outline"
          size="md"
          onClick={onSaveDraft}
          disabled={saveDraftDisabled}
          loading={saveDraftLoading}
          sx={{ order: { xs: 2, sm: 0 }, width: { xs: '100%', sm: 'auto' }, minHeight: 48 }}
        >
          {saveDraftLabel}
        </PamsButton>
      )}
      {onPrimary && (
        <PamsButton
          variant={primaryVariant}
          size="md"
          onClick={onPrimary}
          disabled={primaryDisabled}
          loading={primaryLoading}
          sx={{ order: { xs: 1, sm: 0 }, width: { xs: '100%', sm: 'auto' }, minHeight: 48 }}
        >
          {primaryLabel}
        </PamsButton>
      )}
    </Box>
  );
}
