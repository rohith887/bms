import { useState, useEffect } from 'react';
import { Box, Typography, Grid, Paper, Chip } from '@mui/material';
import PageHeader from '../../../components/common/PageHeader';
import useAuth from '../../../hooks/useAuth';
import riskService from '../../../services/riskService';

export default function RiskDashboard() {
  const { user, logout } = useAuth();
  const [kpis, setKpis] = useState(null);

  useEffect(() => {
    riskService.getDashboardKpis()
      .then((res) => setKpis(res.data?.data))
      .catch(() => {});
  }, []);

  const cards = [
    { label: 'Total Risks', value: kpis?.Total_Risks, color: 'primary' },
    { label: 'High Initial Risk', value: kpis?.High_Initial_Risk, color: 'error.main' },
    { label: 'High Residual Risk', value: kpis?.High_Residual_Risk, color: 'warning.main' },
    { label: 'Overdue Reviews', value: kpis?.Overdue_Reviews, color: 'error.main' },
  ];

  return (
      <Box>
        <PageHeader title="Risk Management Dashboard" />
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
            { label: 'Assessment', value: kpis?.Assessment, color: 'info' },
            { label: 'Mitigation Planned', value: kpis?.Mitigation_Planned, color: 'secondary' },
            { label: 'Mitigation Implemented', value: kpis?.Mitigation_Implemented, color: 'primary' },
            { label: 'Residual Review', value: kpis?.Residual_Review, color: 'warning' },
            { label: 'Approved', value: kpis?.Approved, color: 'success' },
            { label: 'Monitoring', value: kpis?.Monitoring, color: 'info' },
            { label: 'Closed', value: kpis?.Closed, color: 'success' },
            { label: 'Cancelled', value: kpis?.Cancelled, color: 'error' },
          ].map((s) => (
            <Grid item key={s.label}>
              <Chip label={`${s.label}: ${s.value ?? 0}`} color={s.color === 'default' ? undefined : s.color} variant="outlined" />
            </Grid>
          ))}
        </Grid>
      </Box>
      <Box sx={{ mt: 3 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>Residual Risk Level</Typography>
        <Grid container spacing={1}>
          {[
            { label: 'High', value: kpis?.High_Residual_Risk, color: 'error' },
            { label: 'Medium', value: kpis?.Medium_Residual_Risk, color: 'warning' },
            { label: 'Low', value: kpis?.Low_Residual_Risk, color: 'success' },
          ].map((s) => (
            <Grid item key={s.label}>
              <Chip label={`${s.label}: ${s.value ?? 0}`} color={s.color} variant="outlined" />
            </Grid>
          ))}
        </Grid>
      </Box>
      </Box>
  );
}
