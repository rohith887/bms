import { useState } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Button, TextField, MenuItem, Box, Typography,
} from '@mui/material';
import BlockIcon from '@mui/icons-material/Block';

const MIN_REMARKS = 20;

export default function RejectDialog({
  open,
  title = 'Reject Bin',
  reasons = [],
  onConfirm,
  onCancel,
  loading = false,
}) {
  const [reason, setReason] = useState('');
  const [remarks, setRemarks] = useState('');
  const isOther = reason === 'Other';
  const remarksRequired = isOther && remarks.length < MIN_REMARKS;
  const valid = reason && (!isOther || remarks.length >= MIN_REMARKS);

  const handleConfirm = () => {
    if (!valid) return;
    onConfirm(reason, remarks);
  };

  const handleClose = () => {
    if (!loading) {
      setReason('');
      setRemarks('');
      onCancel();
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <BlockIcon sx={{ color: 'error.main', fontSize: 28 }} />
        {title}
      </DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Select a reason for rejecting this bin.
        </Typography>
        <TextField
          select label="Rejection Reason" value={reason}
          onChange={e => { setReason(e.target.value); if (e.target.value !== 'Other') setRemarks(''); }}
          fullWidth size="small" required
        >
          {reasons.map(r => <MenuItem key={r} value={r}>{r}</MenuItem>)}
        </TextField>
        {(reason && isOther) && (
          <Box sx={{ mt: 2 }}>
            <TextField
              label="Remarks" multiline rows={3} value={remarks}
              onChange={e => setRemarks(e.target.value)} fullWidth size="small"
              error={remarks.length > 0 && remarks.length < MIN_REMARKS}
              helperText={remarks.length >= MIN_REMARKS
                ? `${remarks.length} characters`
                : `${remarks.length}/${MIN_REMARKS} minimum — ${MIN_REMARKS - remarks.length} more needed`}
              inputProps={{ maxLength: 1000 }}
              autoFocus
            />
          </Box>
        )}
        {reason && !isOther && (
          <Box sx={{ mt: 2 }}>
            <TextField
              label="Remarks (optional)" multiline rows={2} value={remarks}
              onChange={e => setRemarks(e.target.value)} fullWidth size="small"
              inputProps={{ maxLength: 1000 }}
            />
          </Box>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 2, pb: 1, gap: 1 }}>
        <Button onClick={handleClose} disabled={loading} color="inherit" sx={{ minHeight: 36 }}>
          Cancel
        </Button>
        <Button onClick={handleConfirm} disabled={!valid || loading} variant="contained" color="error" autoFocus sx={{ minHeight: 36 }}>
          {loading ? 'Rejecting...' : 'Reject Bin'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
