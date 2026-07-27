import { useState, useEffect } from 'react';
import { Box, Typography, Grid, Paper, Chip } from '@mui/material';
import PageHeader from '../../../components/common/PageHeader';
import useAuth from '../../../hooks/useAuth';
import calibrationService from '../../../services/calibrationService';

export default function CalibrationDashboard() {
  const { user, logout } = useAuth();
  const [kpis, setKpis] = useState(null);

  useEffect(() => {
    calibrationService.getDashboardKpis()
      .then((res) => setKpis(res.data?.data))
      .catch(() => {});
  }, []);

  const cards = [
    { label: 'Total Calibrations', value: kpis?.Total_Calibrations, color: 'primary' },
    { label: 'Due Within 30 Days', value: kpis?.Due_Within_30_Days, color: 'warning.main' },
    { label: 'Overdue', value: kpis?.Overdue, color: 'error.main' },
    { label: 'Completed This Month', value: kpis?.Completed_This_Month, color: 'success.main' },
  ];

  return (
      <Box>
        <PageHeader title="Calibration Dashboard" />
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
            { label: 'Submitted', value: kpis?.Submitted, color: 'info' },
            { label: 'In Progress', value: kpis?.In_Progress, color: 'secondary' },
            { label: 'Pending Approval', value: kpis?.Pending_Approval, color: 'warning' },
            { label: 'Completed', value: kpis?.Completed, color: 'success' },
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
