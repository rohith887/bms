import { useState, useEffect } from 'react';
import { Box, Typography, Grid, Paper, Chip } from '@mui/material';
import PageHeader from '../../../components/common/PageHeader';
import useAuth from '../../../hooks/useAuth';
import changeControlService from '../../../services/changeControlService';

export default function ChangeControlDashboard() {
  const { user, logout } = useAuth();
  const [kpis, setKpis] = useState(null);

  useEffect(() => {
    changeControlService.getDashboardKpis()
      .then((res) => setKpis(res.data?.data))
      .catch(() => {});
  }, []);

  const cards = [
    { label: 'Total Changes', value: kpis?.Total_Changes, color: 'primary' },
    { label: 'Active', value: kpis?.Active, color: 'info' },
    { label: 'Pending Approval', value: kpis?.Pending_Approval, color: 'warning.main' },
    { label: 'Closed', value: kpis?.Closed, color: 'success.main' },
  ];

  return (
      <Box>
        <PageHeader title="Change Control Dashboard" />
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
            { label: 'Impact Assessment', value: kpis?.Impact_Assessment, color: 'secondary' },
            { label: 'Risk Assessment', value: kpis?.Risk_Assessment, color: 'warning' },
            { label: 'Pending Approval', value: kpis?.Pending_Approval, color: 'warning' },
            { label: 'Approved', value: kpis?.Approved, color: 'success' },
            { label: 'Implementation', value: kpis?.Implementation, color: 'primary' },
            { label: 'Verification', value: kpis?.Verification, color: 'info' },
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
