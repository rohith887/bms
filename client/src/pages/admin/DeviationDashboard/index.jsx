import { useState, useEffect } from 'react';
import { Box, Typography, Grid, Paper, Chip } from '@mui/material';
import PageHeader from '../../../components/common/PageHeader';
import useAuth from '../../../hooks/useAuth';
import deviationService from '../../../services/deviationService';

export default function DeviationDashboard() {
  const { user, logout } = useAuth();
  const [kpis, setKpis] = useState(null);

  useEffect(() => {
    deviationService.getDashboardKpis()
      .then((res) => setKpis(res.data?.data))
      .catch(() => {});
  }, []);

  const cards = [
    { label: 'Total Deviations', value: kpis?.Total_Deviations, color: 'primary' },
    { label: 'Active', value: kpis?.Active, color: 'info' },
    { label: 'Under Investigation', value: (kpis?.Investigation || 0) + (kpis?.QA_Review || 0), color: 'warning.main' },
    { label: 'Closed', value: kpis?.Closed, color: 'success.main' },
  ];

  return (
      <Box>
        <PageHeader title="Deviation Dashboard" />
      <Grid container spacing={3}>
        {cards.map((card) => (
          <Grid item xs={12} sm={6} md={3} key={card.label}>
            <Paper sx={{ p: 2, textAlign: 'center' }}>
              <Typography variant="h5" sx={{ color: card.color }}>{card.value ?? '—'}</Typography>
              <Typography variant="body2" color="text.secondary">{card.label}</Typography>
            </Paper>
          </Grid>
        ))}
      </Grid>
      <Box sx={{ mt: 3 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>Status Breakdown</Typography>
        <Grid container spacing={1}>
          {[
            { label: 'Draft', value: kpis?.Draft, color: 'default' },
            { label: 'Reported', value: kpis?.Reported, color: 'info' },
            { label: 'QA Review', value: kpis?.QA_Review, color: 'secondary' },
            { label: 'Investigation', value: kpis?.Investigation, color: 'warning' },
            { label: 'Root Cause Analysis', value: kpis?.Root_Cause_Analysis, color: 'warning' },
            { label: 'Corrective Action', value: kpis?.Corrective_Action, color: 'primary' },
            { label: 'CAPA Created', value: kpis?.CAPA_Created, color: 'info' },
            { label: 'Verification', value: kpis?.Verification, color: 'secondary' },
            { label: 'Effectiveness Review', value: kpis?.Effectiveness_Review, color: 'secondary' },
            { label: 'Closed', value: kpis?.Closed, color: 'success' },
            { label: 'Cancelled', value: kpis?.Cancelled, color: 'error' },
          ].map((s) => (
            <Grid item key={s.label}>
              <Chip label={`${s.label}: ${s.value ?? 0}`} color={s.color === 'default' ? undefined : s.color} variant="outlined" />
            </Grid>
          ))}
        </Grid>
      </Box>
      </Box>
  );
}
