import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Typography, Button, TextField, MenuItem, Paper } from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import PageHeader from '../../../components/common/PageHeader';
import useAuth from '../../../hooks/useAuth';
import deviationService from '../../../services/deviationService';

const STATUSES = ['DRAFT', 'REPORTED', 'QA_REVIEW', 'INVESTIGATION', 'ROOT_CAUSE_ANALYSIS', 'CORRECTIVE_ACTION', 'CAPA_CREATED', 'VERIFICATION', 'EFFECTIVENESS_REVIEW', 'CLOSED', 'CANCELLED'];
const CATEGORIES = ['EQUIPMENT', 'CALIBRATION', 'QUALIFICATION', 'PREVENTIVE_MAINTENANCE', 'WAREHOUSE', 'BIN_MANAGEMENT', 'MATERIAL', 'CLEANING', 'QA_INSPECTION', 'MANUFACTURING', 'SOFTWARE', 'DOCUMENTATION', 'TRAINING', 'SECURITY', 'GENERAL', 'OTHER'];

export default function DeviationList() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 25, totalCount: 0 });
  const [filters, setFilters] = useState({ status: '', category: '', search: '' });

  const fetchData = useCallback(async (page = 1, pageSize = 25) => {
    setLoading(true);
    try {
      const res = await deviationService.getDeviations({ ...filters, page, pageSize });
      const d = res.data?.data;
      setRows(d?.rows || []);
      setPagination({ page: d?.page || 1, pageSize: d?.pageSize || 25, totalCount: d?.totalCount || 0 });
    } catch (err) {
      setRows([]);
    } finally { setLoading(false); }
  }, [filters]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const columns = [
    { field: 'Deviation_Number', headerName: 'Number', width: 150 },
    { field: 'Title', headerName: 'Title', flex: 1, minWidth: 200 },
    { field: 'Deviation_Category', headerName: 'Category', width: 160 },
    { field: 'Severity', headerName: 'Severity', width: 100 },
    { field: 'Priority', headerName: 'Priority', width: 100 },
    { field: 'Risk_Level', headerName: 'Risk', width: 100 },
    { field: 'Status', headerName: 'Status', width: 160,
      renderCell: ({ value }) => <span style={{ fontWeight: 600 }}>{value}</span>,
    },
    { field: 'Source_Module', headerName: 'Source', width: 120 },
    { field: 'Created_At', headerName: 'Created', width: 180,
      valueFormatter: (v) => v ? new Date(v).toLocaleString() : '',
    },
  ];

  const handleFilterChange = (field) => (e) => setFilters((f) => ({ ...f, [field]: e.target.value }));

  return (
      <Box>
        <PageHeader title="All Deviations" />
      <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
        <TextField select label="Status" size="small" sx={{ minWidth: 150 }} value={filters.status} onChange={handleFilterChange('status')}>
          <MenuItem value="">All</MenuItem>
          {STATUSES.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
        </TextField>
        <TextField select label="Category" size="small" sx={{ minWidth: 170 }} value={filters.category} onChange={handleFilterChange('category')}>
          <MenuItem value="">All</MenuItem>
          {CATEGORIES.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
        </TextField>
        <TextField label="Search" size="small" sx={{ minWidth: 200 }} value={filters.search} onChange={handleFilterChange('search')} placeholder="Title or Number" />
        <Button variant="outlined" size="small" onClick={() => fetchData()}>Refresh</Button>
        <Button variant="contained" size="small" onClick={() => navigate('/admin/deviation/create')}>New Deviation</Button>
      </Box>
      <Paper sx={{ height: 500 }}>
        <DataGrid
          rows={rows}
          columns={columns}
          getRowId={(r) => r.Deviation_ID}
          loading={loading}
          rowCount={pagination.totalCount}
          pageSizeOptions={[25, 50, 100]}
          paginationMode="server"
          paginationModel={{ page: pagination.page - 1, pageSize: pagination.pageSize }}
          onPaginationModelChange={(m) => fetchData(m.page + 1, m.pageSize)}
          onRowClick={(params) => navigate(`/admin/deviation/${params.id}`)}
          disableRowSelectionOnClick
        />
      </Paper>
      </Box>
  );
}
