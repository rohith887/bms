import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Grid, Paper, Typography, Chip } from '@mui/material';
import PageHeader from '../../../components/common/PageHeader';
import MetricCard from '../../../components/common/MetricCard';
import LoadingSpinner from '../../../components/common/LoadingSpinner';
import useAuth from '../../../hooks/useAuth';
import documentService from '../../../services/documentService';
import { routePaths } from '../../../constants/routePaths';

export default function DMSDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [kpis, setKpis] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    documentService.getDashboardKpis()
      .then((res) => setKpis(res.data?.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <LoadingSpinner fullScreen />
    );
  }

  return (
      <Box>
        <PageHeader
          title="Document Management"
          subtitle="Pharmaceutical document lifecycle management — 21 CFR Part 11 compliant"
          actionLabel="New Document"
          onAction={() => navigate(routePaths.ADMIN_DMS_REPOSITORY + '/create')}
        />
        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid item xs={6} sm={4} md={3}>
            <MetricCard title="Total Documents" value={kpis?.Total_Documents ?? 0} color="primary" />
          </Grid>
          <Grid item xs={6} sm={4} md={3}>
            <MetricCard title="Effective" value={kpis?.Effective ?? 0} color="success" />
          </Grid>
          <Grid item xs={6} sm={4} md={3}>
            <MetricCard title="Under Review" value={kpis?.Under_Review ?? 0} color="info" />
          </Grid>
          <Grid item xs={6} sm={4} md={3}>
            <MetricCard title="Pending Approval" value={kpis?.Pending_Approval ?? 0} color="warning" />
          </Grid>
          <Grid item xs={6} sm={4} md={3}>
            <MetricCard title="Draft" value={kpis?.Draft ?? 0} color="default" />
          </Grid>
          <Grid item xs={6} sm={4} md={3}>
            <MetricCard title="Expiring Soon" value={kpis?.Expiring_Soon ?? 0} color="warning" />
          </Grid>
          <Grid item xs={6} sm={4} md={3}>
            <MetricCard title="Overdue Review" value={kpis?.Overdue_Review ?? 0} color="error" />
          </Grid>
          <Grid item xs={6} sm={4} md={3}>
            <MetricCard title="Archived" value={kpis?.Archived ?? 0} color="default" />
          </Grid>
        </Grid>
      </Box>
  );
}
