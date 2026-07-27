import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Box, Typography, Paper, Button, Grid, Chip, Alert, TextField } from '@mui/material';
import PageHeader from '../../../components/common/PageHeader';
import useAuth from '../../../hooks/useAuth';
import riskService from '../../../services/riskService';

export default function RiskApproval() {
  const { user, logout } = useAuth();
  const { riskId } = useParams();
  const navigate = useNavigate();
  const [risk, setRisk] = useState(null);
  const [signaturePassword, setSignaturePassword] = useState('');
  const [reason, setReason] = useState('');
  const [reviewFrequency, setReviewFrequency] = useState(365);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    riskService.getRisk(riskId).then((res) => {
      const r = res.data?.data?.risk;
      setRisk(r);
      setReviewFrequency(r?.Review_Frequency_Days || 365);
    }).catch(() => navigate('/admin/risk/list'));
  }, [riskId]);

  const handleApprove = async () => {
    if (!signaturePassword) { setError('Signature password is required'); return; }
    setSubmitting(true);
    setError('');
    try {
      await riskService.acceptRisk(riskId, { signaturePassword, acceptanceJustification: reason, reviewFrequency });
      navigate('/admin/risk/' + riskId);
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Approval failed');
    } finally { setSubmitting(false); }
  };

  const handleReject = async () => {
    if (!reason) { setError('Rejection reason is required'); return; }
    setSubmitting(true);
    setError('');
    try {
      await riskService.rejectRisk(riskId, { reason });
      navigate('/admin/risk/' + riskId);
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Rejection failed');
    } finally { setSubmitting(false); }
  };

  if (!risk) {
    return (
      <Box sx={{ p: 3 }}><Typography>Loading...</Typography></Box>
    );
  }

  return (
    <Box>
      <PageHeader title={'Risk Approval: ' + risk.Risk_Number} subtitle={risk.Title}>
          <Chip label={risk.Status} color="warning" />
        </PageHeader>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2 }}>Initial Risk Assessment</Typography>
            <Typography>RPN: <strong>{risk.Initial_RPN}</strong></Typography>
            <Typography>S: {risk.Initial_Severity} | O: {risk.Initial_Occurrence} | D: {risk.Initial_Detectability}</Typography>
          </Paper>
        </Grid>
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2 }}>Residual Risk (after mitigation)</Typography>
            <Typography>RPN: <strong>{risk.Residual_RPN}</strong></Typography>
            <Typography>S: {risk.Residual_Severity} | O: {risk.Residual_Occurrence} | D: {risk.Residual_Detectability}</Typography>
            <Chip label={risk.Residual_Risk_Level} color={risk.Residual_Risk_Level === 'HIGH' ? 'error' : risk.Residual_Risk_Level === 'MEDIUM' ? 'warning' : 'success'} sx={{ mt: 1 }} />
          </Paper>
        </Grid>
        <Grid item xs={12}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="subtitle2" color="text.secondary">Mitigation Strategy</Typography>
            <Typography sx={{ mt: 1 }}>{risk.Mitigation_Strategy || '—'}</Typography>
          </Paper>
        </Grid>
        <Grid item xs={12}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="subtitle2" color="text.secondary">Mitigation Plan</Typography>
            <Typography sx={{ mt: 1 }}>{risk.Mitigation_Plan || '—'}</Typography>
          </Paper>
        </Grid>
        <Grid item xs={12}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="subtitle2" color="text.secondary">Acceptance Justification</Typography>
            <Typography sx={{ mt: 1 }}>{risk.Acceptance_Justification || '—'}</Typography>
          </Paper>
        </Grid>
        <Grid item xs={12}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2 }}>Approval Decision</Typography>
            <TextField label="Acceptance Justification / Notes" fullWidth multiline minRows={2} sx={{ mb: 2 }}
              value={reason} onChange={(e) => setReason(e.target.value)} />
            <TextField label="Review Frequency (days)" type="number" fullWidth sx={{ mb: 2 }}
              value={reviewFrequency} onChange={(e) => setReviewFrequency(parseInt(e.target.value) || 365)} />
            <TextField label="Electronic Signature Password" required type="password" fullWidth sx={{ mb: 2 }}
              value={signaturePassword} onChange={(e) => setSignaturePassword(e.target.value)} />
            <Box sx={{ display: 'flex', gap: 2 }}>
              <Button variant="contained" color="success" disabled={submitting || !signaturePassword} onClick={handleApprove}>
                {submitting ? 'Processing...' : 'Approve Risk'}
              </Button>
              <Button variant="outlined" color="error" disabled={submitting} onClick={handleReject}>
                Reject
              </Button>
              <Button variant="outlined" onClick={() => navigate('/admin/risk/' + riskId)}>Cancel</Button>
            </Box>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}
