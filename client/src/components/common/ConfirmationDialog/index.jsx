import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Button,
  TextField,
} from '@mui/material';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import PropTypes from 'prop-types';

export default function ConfirmationDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
  severity = 'info',
  loading = false,
  requireSignature = false,
  signatureMeaning = '',
  requireReason = false,
  reasonLabel = 'Reason for change',
}) {
  const [reason, setReason] = useState('');
  const [signaturePassword, setSignaturePassword] = useState('');

  useEffect(() => {
    if (open) {
      setReason('');
      setSignaturePassword('');
    }
  }, [open]);

  const severityConfig = {
    info: {
      Icon: InfoOutlinedIcon,
      color: 'primary',
      iconColor: 'info.main',
    },
    warning: {
      Icon: WarningAmberIcon,
      color: 'warning',
      iconColor: 'warning.main',
    },
    danger: {
      Icon: ErrorOutlineIcon,
      color: 'error',
      iconColor: 'error.main',
    },
  };

  const { Icon, color, iconColor } = severityConfig[severity] || severityConfig.info;

  const handleConfirm = () => {
    if (requireSignature || requireReason) {
      onConfirm({ reason: reason || null, signaturePassword: signaturePassword || null });
    } else {
      onConfirm();
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') handleConfirm();
  };

  return (
    <Dialog
      open={open}
      onClose={loading ? undefined : onCancel}
      aria-labelledby="confirmation-dialog-title"
      maxWidth="xs"
      fullWidth
      PaperProps={{
        sx: {
          mx: { xs: 2, sm: 3 },
          width: { xs: 'calc(100% - 32px)', sm: undefined },
          borderRadius: { xs: 2, sm: 3 },
        },
      }}
    >
      <DialogTitle id="confirmation-dialog-title" sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Icon sx={{ color: iconColor, fontSize: 28 }} />
        {title}
      </DialogTitle>
      <DialogContent>
        <DialogContentText>{message}</DialogContentText>
        {requireReason && (
          <TextField
            label={reasonLabel}
            value={reason}
            onChange={e => setReason(e.target.value)}
            fullWidth
            size="small"
            multiline
            rows={2}
            sx={{ mt: 1.5 }}
            disabled={loading}
            onKeyDown={handleKeyDown}
            inputProps={{ maxLength: 500 }}
          />
        )}
        {requireSignature && (
          <TextField
            type="password"
            label={signatureMeaning ? `Enter password to ${signatureMeaning.toLowerCase()}` : 'Enter your password to sign'}
            value={signaturePassword}
            onChange={e => setSignaturePassword(e.target.value)}
            fullWidth
            size="small"
            sx={{ mt: 1.5 }}
            disabled={loading}
            onKeyDown={handleKeyDown}
            autoFocus
          />
        )}
      </DialogContent>
      <DialogActions sx={{ px: 2, pb: { xs: 2, sm: 1.5 }, gap: 1, flexDirection: { xs: 'column-reverse', sm: 'row' } }}>
        <Button
          onClick={onCancel}
          disabled={loading}
          color="inherit"
          fullWidth
          sx={{ minHeight: { xs: 44, sm: 36 } }}
        >
          {cancelLabel}
        </Button>
        <Button
          onClick={handleConfirm}
          disabled={loading || (requireSignature && !signaturePassword)}
          variant="contained"
          color={color}
          fullWidth
          autoFocus={!requireSignature}
          sx={{ minHeight: { xs: 48, sm: 36 } }}
        >
          {loading ? 'Processing...' : confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

ConfirmationDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  title: PropTypes.string.isRequired,
  message: PropTypes.string.isRequired,
  confirmLabel: PropTypes.string,
  cancelLabel: PropTypes.string,
  onConfirm: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
  severity: PropTypes.oneOf(['info', 'warning', 'danger']),
  loading: PropTypes.bool,
  requireSignature: PropTypes.bool,
  signatureMeaning: PropTypes.string,
  requireReason: PropTypes.bool,
  reasonLabel: PropTypes.string,
};