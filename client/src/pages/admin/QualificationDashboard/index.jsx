import { useState, useEffect, useCallback } from 'react';
import { Box, Grid, Paper, Typography, Chip, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Button } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import PageHeader from '../../../components/common/PageHeader';
import MetricCard from '../../../components/common/MetricCard';
import LoadingSpinner from '../../../components/common/LoadingSpinner';
import EmptyState from '../../../components/common/EmptyState';
import useAuth from '../../../hooks/useAuth';
import qualificationService from '../../../services/qualificationService';
import { routePaths } from '../../../constants/routePaths';

export default function QualificationDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [kpis, setKpis] = useState(null);
  const [expiring, setExpiring] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [kpiRes, expRes] = await Promise.all([
        qualificationService.getDashboardKpis(),
        qualificationService.getQualificationsDueForExpiry(30),
      ]);
      setKpis(kpiRes.data?.data || {});
      setExpiring(expRes.data?.data || []);
    } catch (err) {
      console.error('Failed to load qualification dashboard', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const statusColor = (status) => {
    const map = {
      QUALIFIED: 'success',
      EXPIRED: 'error',
      PARTIALLY_QUALIFIED: 'warning',
      NOT_QUALIFIED: 'default',
    };
    return map[status] || 'default';
  };

  return (
      <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <PageHeader
          title="Equipment Qualification"
          subtitle="GMP-compliant IQ/OQ/PQ qualification management"
          actionLabel="New Qualification"
          onAction={() => navigate(routePaths.ADMIN_QUALIFICATION_CREATE)}
        />

        {loading ? <LoadingSpinner fullScreen /> : (
          <Box sx={{ p: 3, overflow: 'auto', flex: 1 }}>
            {kpis && (
              <Grid container spacing={2} sx={{ mb: 3 }}>
                <Grid item xs={6} sm={4} md={3}>
                  <MetricCard title="Qualified Equipment" value={kpis.qualified_equipment || 0} color="success" />
                </Grid>
                <Grid item xs={6} sm={4} md={3}>
                  <MetricCard title="Pending Qualifications" value={kpis.pending_qualifications || 0} color="warning" />
                </Grid>
                <Grid item xs={6} sm={4} md={3}>
                  <MetricCard title="Expired" value={kpis.expired_qualifications || 0} color="error" />
                </Grid>
                <Grid item xs={6} sm={4} md={3}>
                  <MetricCard title="Due This Month" value={kpis.due_this_month || 0} color="info" />
                </Grid>
                <Grid item xs={6} sm={4} md={3}>
                  <MetricCard title="Effective" value={kpis.effective_qualifications || 0} color="success" />
                </Grid>
                <Grid item xs={6} sm={4} md={3}>
                  <MetricCard title="Upcoming Requal" value={kpis.upcoming_requal || 0} color="info" />
                </Grid>
                <Grid item xs={6} sm={4} md={3}>
                  <MetricCard title="Failed" value={kpis.failed_qualifications || 0} color="error" />
                </Grid>
                <Grid item xs={6} sm={4} md={3}>
                  <MetricCard title="Active Templates" value={kpis.active_templates || 0} color="primary" />
                </Grid>
              </Grid>
            )}

            <Typography variant="h6" sx={{ mb: 2 }}>Qualifications Due for Expiry (Next 30 Days)</Typography>
            {expiring.length === 0 ? (
              <EmptyState message="No qualifications due for expiry" />
            ) : (
              <TableContainer component={Paper}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Title</TableCell>
                      <TableCell>Type</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell>Expiry Date</TableCell>
                      <TableCell>Template</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {expiring.map((q) => (
                      <TableRow
                        key={q.Qualification_ID}
                        hover
                        sx={{ cursor: 'pointer' }}
                        onClick={() => navigate(`${routePaths.ADMIN_QUALIFICATION_DETAIL}/${q.Qualification_ID}`)}
                      >
                        <TableCell>{q.Title}</TableCell>
                        <TableCell>{q.Activity_Type}</TableCell>
                        <TableCell><Chip label={q.Status} size="small" color={statusColor(q.Status)} /></TableCell>
                        <TableCell>{q.Expiry_Date ? new Date(q.Expiry_Date).toLocaleDateString() : '-'}</TableCell>
                        <TableCell>{q.Template_Name}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Box>
        )}
      </Box>
  );
}
