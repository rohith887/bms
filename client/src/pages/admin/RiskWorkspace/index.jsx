import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Box, Typography, Paper, Button, Grid, Chip, Alert } from '@mui/material';

import PageHeader from '../../../components/common/PageHeader';
import useAuth from '../../../hooks/useAuth';
import riskService from '../../../services/riskService';

export default function RiskWorkspace() {
  const { user, logout } = useAuth();
  const { riskId } = useParams();
  const navigate = useNavigate();
  const [risk, setRisk] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    riskService.getRisk(riskId).then((res) => {
      setRisk(res.data?.data?.risk);
    }).catch(() => navigate('/admin/risk/list'));
  }, [riskId]);

  if (!risk) {
    return (
        <Box sx={{ p: 3 }}><Typography>Loading...</Typography></Box>
    );
  }

  return (
      <Box>
        <PageHeader title={'Workspace: ' + risk.Risk_Number} subtitle={risk.Title}>
          <Chip label={risk.Status} color="primary" />
        </PageHeader>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2 }}>Actions</Typography>
            <Button variant="contained" sx={{ mr: 1 }} onClick={() => navigate('/admin/risk/' + riskId)}>
              Full Detail View
            </Button>
            <Button variant="outlined" onClick={() => navigate('/admin/risk/list')}>
              Back to List
            </Button>
          </Paper>
        </Grid>
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2 }}>Current Scores</Typography>
            <Typography variant="body2">Initial RPN: <strong>{risk.Initial_RPN}</strong></Typography>
            <Typography variant="body2">S: {risk.Initial_Severity} | O: {risk.Initial_Occurrence} | D: {risk.Initial_Detectability}</Typography>
            {risk.Residual_RPN && (
              <Box sx={{ mt: 1 }}>
                <Typography variant="body2">Residual RPN: <strong>{risk.Residual_RPN}</strong> ({risk.Residual_Risk_Level})</Typography>
              </Box>
            )}
            {risk.Next_Review_Date && (
              <Typography variant="body2" sx={{ mt: 1 }}>
                Next Review: {new Date(risk.Next_Review_Date).toLocaleDateString()}
              </Typography>
            )}
          </Paper>
        </Grid>
      </Grid>
      </Box>
  );
}
