import { useState, useEffect, useCallback } from 'react';
import { Box, Chip, TextField, MenuItem, Grid } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import PageHeader from '../../../components/common/PageHeader';
import DataTable from '../../../components/common/DataTable';
import LoadingSpinner from '../../../components/common/LoadingSpinner';
import EmptyState from '../../../components/common/EmptyState';
import useAuth from '../../../hooks/useAuth';
import qualificationService from '../../../services/qualificationService';
import { routePaths } from '../../../constants/routePaths';

const STATUS_OPTIONS = ['DRAFT', 'SCHEDULED', 'IN_PROGRESS', 'PENDING_APPROVAL', 'COMPLETED', 'REJECTED', 'EFFECTIVE', 'EXPIRED', 'CANCELLED'];
const EQUIPMENT_TYPES = ['ANALYTICAL_INSTRUMENT', 'MANUFACTURING_EQUIPMENT', 'UTILITY_SYSTEM', 'COMPUTER_SYSTEM', 'PACKAGING_EQUIPMENT', 'LABORATORY_EQUIPMENT', 'OTHER'];
const ACTIVITY_TYPES = ['IQ', 'OQ', 'PQ', 'IQ_OQ', 'OQ_PQ', 'IQ_OQ_PQ', 'REQUALIFICATION', 'PERIODIC'];

const STATUS_COLORS = {
  DRAFT: 'default', SCHEDULED: 'info', IN_PROGRESS: 'warning',
  PENDING_APPROVAL: 'warning', COMPLETED: 'success', REJECTED: 'error',
  EFFECTIVE: 'success', EXPIRED: 'error', CANCELLED: 'default',
};

export default function QualificationList() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({ status: '', equipmentType: '', activityType: '', search: '' });
  const [page, setPage] = useState(0);
  const [pageSize] = useState(20);
  const [total, setTotal] = useState(0);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = { ...filters, page: page + 1, pageSize };
      if (!params.status) delete params.status;
      if (!params.equipmentType) delete params.equipmentType;
      if (!params.activityType) delete params.activityType;
      if (!params.search) delete params.search;
      const res = await qualificationService.getQualifications(params);
      setData(res.data?.data?.items || res.data?.data || []);
      setTotal(res.data?.data?.total || 0);
    } catch (err) {
      console.error('Failed to load qualifications', err);
    } finally {
      setLoading(false);
    }
  }, [filters, page, pageSize]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleFilterChange = (field) => (e) => {
    setFilters((prev) => ({ ...prev, [field]: e.target.value }));
    setPage(0);
  };

  const columns = [
    { key: 'Title', label: 'Title', sortable: true, minWidth: 200 },
    { key: 'Equipment_Type', label: 'Equipment Type', sortable: true, minWidth: 130,
      render: (r) => r.Equipment_Type?.replace(/_/g, ' ') || '-',
    },
    { key: 'Activity_Type', label: 'Activity', minWidth: 80 },
    {
      key: 'Status', label: 'Status', sortable: true, minWidth: 120,
      render: (r) => <Chip label={r.Status} size="small" color={STATUS_COLORS[r.Status] || 'default'} />,
    },
    {
      key: 'Overall_Result', label: 'Result', minWidth: 80,
      render: (r) => r.Overall_Result ? <Chip label={r.Overall_Result} size="small"
        color={r.Overall_Result === 'PASS' ? 'success' : r.Overall_Result === 'FAIL' ? 'error' : 'warning'} /> : '-',
    },
    { key: 'Equipment_Criticality', label: 'Criticality', minWidth: 100 },
    { key: 'Assigned_To_Name', label: 'Assigned To', minWidth: 120 },
    {
      key: 'Created_At', label: 'Created', sortable: true, minWidth: 120,
      render: (r) => new Date(r.Created_At).toLocaleDateString(),
    },
  ];

  return (
      <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <PageHeader
          title="All Qualifications"
          subtitle="View and manage all qualification records"
          onBack={() => navigate(routePaths.ADMIN_QUALIFICATION_DASHBOARD)}
        />

        <Box sx={{ px: 3, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} sm={3}>
              <TextField size="small" fullWidth label="Search" value={filters.search}
                onChange={handleFilterChange('search')} placeholder="Title, template..." />
            </Grid>
            <Grid item xs={6} sm={3}>
              <TextField select size="small" fullWidth label="Status" value={filters.status}
                onChange={handleFilterChange('status')}>
                <MenuItem value="">All</MenuItem>
                {STATUS_OPTIONS.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid item xs={6} sm={3}>
              <TextField select size="small" fullWidth label="Equipment Type" value={filters.equipmentType}
                onChange={handleFilterChange('equipmentType')}>
                <MenuItem value="">All</MenuItem>
                {EQUIPMENT_TYPES.map((t) => <MenuItem key={t} value={t}>{t.replace(/_/g, ' ')}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid item xs={6} sm={3}>
              <TextField select size="small" fullWidth label="Activity Type" value={filters.activityType}
                onChange={handleFilterChange('activityType')}>
                <MenuItem value="">All</MenuItem>
                {ACTIVITY_TYPES.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
              </TextField>
            </Grid>
          </Grid>
        </Box>

        {loading ? <LoadingSpinner fullScreen /> : (
          <Box sx={{ p: 3, overflow: 'auto', flex: 1 }}>
            {data.length === 0 ? (
              <EmptyState message="No qualifications found" />
            ) : (
              <DataTable
                columns={columns}
                rows={data}
                onRowClick={(row) => navigate(`${routePaths.ADMIN_QUALIFICATION_DETAIL}/${row.Qualification_ID}`)}
              />
            )}
          </Box>
        )}
      </Box>
  );
}
