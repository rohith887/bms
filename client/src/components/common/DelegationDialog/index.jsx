/**
 * DelegationDialog
 *
 * Shared dialog for creating and editing operator role delegations.
 * Used by both:
 *  - Manager Portal: pages/manager/DelegationManagement
 *  - Manager Mobile Companion: mobile/pages/MobileDelegationPage
 *
 * No layout imports. No mobile or portal-specific imports.
 * Only depends on: MUI, theme tokens, and operatorDelegationService.
 */

import { useState, useEffect } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, MenuItem, Button, Alert,
} from '@mui/material';
import { COLORS } from '../../../theme/tokens';
import operatorDelegationService from '../../../services/operatorDelegationService';

const DELEGATED_ROLES = [
  { value: 'Loader',       label: 'Loader'       },
  { value: 'Unloader',     label: 'Unloader'     },
  { value: 'Cleaner',      label: 'Cleaner'      },
  { value: 'QA_Inspector', label: 'QA Inspector' },
];

const SOURCE_OPTIONS = [
  { value: 'MANUAL',    label: 'Manual'    },
  { value: 'SHIFT',     label: 'Shift'     },
  { value: 'EMERGENCY', label: 'Emergency' },
];

export default function DelegationDialog({ open, onClose, delegation, onSaved }) {
  const [operators, setOperators] = useState([]);
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState(null);
  const [form,      setForm]      = useState({
    operatorId:    '',
    actualRole:    '',
    delegatedRole: '',
    source:        'MANUAL',
    reason:        '',
    expiresAt:     '',
  });

  const isEdit = !!delegation;

  useEffect(() => {
    if (open) {
      setError(null);
      if (delegation) {
        setForm({
          operatorId:    delegation.Operator_User_Id || '',
          actualRole:    delegation.Actual_Role      || '',
          delegatedRole: delegation.Delegated_Role   || '',
          source:        delegation.Delegation_Source || 'MANUAL',
          reason:        delegation.Reason            || '',
          expiresAt:     delegation.Expires_At
            ? new Date(delegation.Expires_At).toISOString().slice(0, 16)
            : '',
        });
      } else {
        setForm({
          operatorId:    '',
          actualRole:    '',
          delegatedRole: '',
          source:        'MANUAL',
          reason:        '',
          expiresAt:     '',
        });
      }
    }
  }, [open, delegation]);

  useEffect(() => {
    if (open && form.actualRole) {
      operatorDelegationService.getOperatorsByRole(form.actualRole)
        .then((res) => setOperators(res.data?.data || []))
        .catch(() => setOperators([]));
    }
  }, [open, form.actualRole]);

  const uf = (field) => (e) => setForm((p) => ({ ...p, [field]: e.target.value }));

  const handleSubmit = async () => {
    setLoading(true);
    setError(null);
    try {
      if (isEdit) {
        await operatorDelegationService.updateDelegation(delegation.Id, {
          delegatedRole: form.delegatedRole,
          reason:        form.reason,
          expiresAt:     new Date(form.expiresAt).toISOString(),
        });
      } else {
        await operatorDelegationService.createDelegation({
          operatorId:    form.operatorId,
          actualRole:    form.actualRole,
          delegatedRole: form.delegatedRole,
          source:        form.source,
          reason:        form.reason,
          expiresAt:     new Date(form.expiresAt).toISOString(),
        });
      }
      onSaved?.();
      onClose();
    } catch (err) {
      setError(err.response?.data?.error?.message || err.message || 'Operation failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: '12px',
          border: `1px solid ${COLORS.border}`,
          boxShadow: '0 8px 32px rgba(0,0,0,0.08)',
        },
      }}
    >
      <DialogTitle
        sx={{
          fontSize: '0.95rem', fontWeight: 700, color: COLORS.textPrimary,
          borderBottom: `1px solid ${COLORS.borderLight}`, pb: 1.5,
        }}
      >
        {isEdit ? 'Edit Delegation' : 'Create Delegation'}
      </DialogTitle>

      <DialogContent sx={{ pt: '16px !important' }}>
        {error && (
          <Alert severity="error" sx={{ mb: 2, fontSize: '0.78rem', borderRadius: '8px' }}>
            {error}
          </Alert>
        )}

        {!isEdit && (
          <>
            <TextField
              select fullWidth size="small" label="Operator's Actual Role"
              value={form.actualRole} onChange={uf('actualRole')}
              sx={{ mb: 2, '& .MuiInputBase-root': { fontSize: '0.85rem' } }}
            >
              {DELEGATED_ROLES.map((r) => (
                <MenuItem key={r.value} value={r.value}>{r.label}</MenuItem>
              ))}
            </TextField>

            <TextField
              select fullWidth size="small" label="Select Operator"
              value={form.operatorId} onChange={uf('operatorId')}
              disabled={!form.actualRole}
              sx={{ mb: 2, '& .MuiInputBase-root': { fontSize: '0.85rem' } }}
            >
              {operators.map((op) => (
                <MenuItem key={op.User_ID} value={op.User_ID}>{op.Full_Name}</MenuItem>
              ))}
            </TextField>
          </>
        )}

        <TextField
          select fullWidth size="small" label="Delegated Role"
          value={form.delegatedRole} onChange={uf('delegatedRole')}
          sx={{ mb: 2, '& .MuiInputBase-root': { fontSize: '0.85rem' } }}
        >
          {DELEGATED_ROLES.map((r) => (
            <MenuItem key={r.value} value={r.value}>{r.label}</MenuItem>
          ))}
        </TextField>

        {!isEdit && (
          <TextField
            select fullWidth size="small" label="Source"
            value={form.source} onChange={uf('source')}
            sx={{ mb: 2, '& .MuiInputBase-root': { fontSize: '0.85rem' } }}
          >
            {SOURCE_OPTIONS.map((s) => (
              <MenuItem key={s.value} value={s.value}>{s.label}</MenuItem>
            ))}
          </TextField>
        )}

        <TextField
          fullWidth size="small" label="Expires At" type="datetime-local"
          value={form.expiresAt} onChange={uf('expiresAt')}
          InputLabelProps={{ shrink: true }}
          sx={{ mb: 2, '& .MuiInputBase-root': { fontSize: '0.85rem' } }}
        />

        <TextField
          fullWidth size="small" label="Reason (optional)" multiline rows={2}
          value={form.reason} onChange={uf('reason')}
          sx={{ '& .MuiInputBase-root': { fontSize: '0.85rem' } }}
        />
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2, borderTop: `1px solid ${COLORS.borderLight}` }}>
        <Button
          onClick={onClose}
          sx={{ fontSize: '0.8rem', textTransform: 'none', color: COLORS.textSecondary }}
        >
          Cancel
        </Button>
        <Button
          variant="contained" onClick={handleSubmit} disabled={loading}
          sx={{
            fontSize: '0.8rem', textTransform: 'none', bgcolor: COLORS.primary,
            '&:hover': { bgcolor: COLORS.primaryDark },
          }}
        >
          {loading ? 'Saving...' : (isEdit ? 'Update' : 'Create')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
