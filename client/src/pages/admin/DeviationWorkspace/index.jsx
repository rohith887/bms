import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Typography, Paper, Chip, Button, TextField, MenuItem, Grid, Alert, Divider,
} from '@mui/material';
import PageHeader from '../../../components/common/PageHeader';
import useAuth from '../../../hooks/useAuth';
import deviationService from '../../../services/deviationService';
import { DEVIATION_STATUS_COLORS } from '../../../constants/statusColors';

const ROOT_CAUSE_CATEGORIES = ['HUMAN', 'MACHINE', 'MATERIAL', 'METHOD', 'MEASUREMENT', 'ENVIRONMENT', 'SOFTWARE', 'SUPPLIER', 'TRAINING', 'UNKNOWN'];
const RISK_LEVELS = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

export default function DeviationWorkspace() {
  const { user, logout } = useAuth();
  const { deviationId } = useParams();
  const navigate = useNavigate();
  const [deviation, setDeviation] = useState(null);
  const [investigationNotes, setInvestigationNotes] = useState('');
  const [rootCause, setRootCause] = useState('');
  const [rootCauseCategory, setRootCauseCategory] = useState('');
  const [containmentAction, setContainmentAction] = useState('');
  const [correctiveAction, setCorrectiveAction] = useState('');
  const [preventiveAction, setPreventiveAction] = useState('');
  const [disposition, setDisposition] = useState('');
  const [riskLevel, setRiskLevel] = useState('');
  const [capaRequired, setCapaRequired] = useState('false');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    deviationService.getDeviation(deviationId)
      .then((res) => {
        const d = res.data?.data?.deviation;
        setDeviation(d);
        setInvestigationNotes(d.Investigation_Notes || '');
        setRootCause(d.Root_Cause || '');
        setRootCauseCategory(d.Root_Cause_Category || '');
        setContainmentAction(d.Containment_Action || '');
        setCorrectiveAction(d.Corrective_Action || '');
        setPreventiveAction(d.Preventive_Action || '');
        setDisposition(d.Disposition || '');
        setRiskLevel(d.Risk_Level || '');
        setCapaRequired(d.CAPA_Required ? 'true' : 'false');
      })
      .catch(() => navigate('/admin/deviation/list'));
  }, [deviationId, navigate]);

  const d = deviation || {};

  const handleSaveRca = async () => {
    setError('');
    setSaving(true);
    try {
      await deviationService.completeRca(deviationId, {
        investigationNotes: investigationNotes || null,
        rootCause: rootCause || null,
        rootCauseCategory: rootCauseCategory || null,
        containmentAction: containmentAction || null,
        reason: 'Updated from investigation workspace',
      });
      await deviationService.getDeviation(deviationId).then((res) => setDeviation(res.data?.data?.deviation));
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to save RCA');
    } finally { setSaving(false); }
  };

  const handleSaveCorrectiveAction = async () => {
    setError('');
    setSaving(true);
    try {
      await deviationService.defineCorrectiveAction(deviationId, {
        correctiveAction: correctiveAction || null,
        preventiveAction: preventiveAction || null,
        disposition: disposition || null,
        riskLevel: riskLevel || null,
        capaRequired: capaRequired === 'true',
        reason: 'Updated from investigation workspace',
      });
      await deviationService.getDeviation(deviationId).then((res) => setDeviation(res.data?.data?.deviation));
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to save corrective action');
    } finally { setSaving(false); }
  };

  if (!deviation) {
    return (
      <Box sx={{ p: 3 }}><Typography>Loading workspace...</Typography></Box>
    );
  }

  return (
      <Box>
        <PageHeader title={d.Deviation_Number + ' — Investigation Workspace'} subtitle={d.Title}>
          <Chip label={d.Status || '—'} color={DEVIATION_STATUS_COLORS[d.Status] || 'default'} sx={{ mr: 1 }} />
          <Button variant="outlined" size="small" onClick={() => navigate(`/admin/deviation/${deviationId}`)}>Back to Detail</Button>
        </PageHeader>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ mb: 2 }}>Root Cause Analysis</Typography>
            <TextField label="Investigation Notes" fullWidth multiline minRows={4} sx={{ mb: 2 }}
              value={investigationNotes} onChange={(e) => setInvestigationNotes(e.target.value)} />
            <TextField label="Root Cause" fullWidth multiline minRows={3} sx={{ mb: 2 }}
              value={rootCause} onChange={(e) => setRootCause(e.target.value)} />
            <TextField select label="Root Cause Category" fullWidth sx={{ mb: 2 }}
              value={rootCauseCategory} onChange={(e) => setRootCauseCategory(e.target.value)}>
              <MenuItem value="">—</MenuItem>
              {ROOT_CAUSE_CATEGORIES.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
            </TextField>
            <TextField label="Containment Action" fullWidth multiline minRows={3} sx={{ mb: 2 }}
              value={containmentAction} onChange={(e) => setContainmentAction(e.target.value)} />
            <Button variant="contained" onClick={handleSaveRca} disabled={saving}>{saving ? 'Saving...' : 'Save RCA'}</Button>
          </Paper>
        </Grid>

        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ mb: 2 }}>Corrective & Preventive Actions</Typography>
            <TextField label="Corrective Action" fullWidth multiline minRows={4} sx={{ mb: 2 }}
              value={correctiveAction} onChange={(e) => setCorrectiveAction(e.target.value)} />
            <TextField label="Preventive Action" fullWidth multiline minRows={3} sx={{ mb: 2 }}
              value={preventiveAction} onChange={(e) => setPreventiveAction(e.target.value)} />
            <TextField label="Disposition" fullWidth multiline minRows={2} sx={{ mb: 2 }}
              value={disposition} onChange={(e) => setDisposition(e.target.value)} />
            <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
              <TextField select label="Risk Level" sx={{ minWidth: 150 }}
                value={riskLevel} onChange={(e) => setRiskLevel(e.target.value)}>
                <MenuItem value="">—</MenuItem>
                {RISK_LEVELS.map((l) => <MenuItem key={l} value={l}>{l}</MenuItem>)}
              </TextField>
              <TextField select label="CAPA Required" sx={{ minWidth: 150 }}
                value={capaRequired} onChange={(e) => setCapaRequired(e.target.value)}>
                <MenuItem value="false">No</MenuItem>
                <MenuItem value="true">Yes</MenuItem>
              </TextField>
            </Box>
            <Button variant="contained" onClick={handleSaveCorrectiveAction} disabled={saving}>{saving ? 'Saving...' : 'Save CAPA'}</Button>
          </Paper>
        </Grid>
      </Grid>
      </Box>
  );
}
