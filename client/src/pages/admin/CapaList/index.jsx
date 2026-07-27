import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Typography, Button, TextField, MenuItem, Paper } from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import PageHeader from '../../../components/common/PageHeader';
import useAuth from '../../../hooks/useAuth';
import capaService from '../../../services/capaService';

const STATUSES = ['DRAFT', 'ASSIGNED', 'ROOT_CAUSE_CONFIRMED', 'ACTION_PLAN', 'PENDING_APPROVAL', 'APPROVED', 'IMPLEMENTATION', 'VERIFICATION', 'EFFECTIVENESS_REVIEW', 'CLOSED', 'CANCELLED'];
const CAPA_TYPES = ['CORRECTIVE', 'PREVENTIVE', 'CAPA', 'DEV_CAPA', 'COMP_CAPA', 'REGULATORY', 'AUDIT_CAPA', 'RISK_CAPA'];

export default function CapaList() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 25, totalCount: 0 });
  const [filters, setFilters] = useState({ status: '', capaType: '', search: '' });

  const fetchData = useCallback(async (page = 1, pageSize = 25) => {
    setLoading(true);
    try {
      const res = await capaService.getCapas({ ...filters, page, pageSize });
      const d = res.data?.data;
      setRows(d?.rows || []);
      setPagination({ page: d?.page || 1, pageSize: d?.pageSize || 25, totalCount: d?.totalCount || 0 });
    } catch (err) {
      setRows([]);
    } finally { setLoading(false); }
  }, [filters]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const columns = [
    { field: 'Capa_Number', headerName: 'Number', width: 150 },
    { field: 'Title', headerName: 'Title', flex: 1, minWidth: 200 },
    { field: 'Capa_Type', headerName: 'Type', width: 130 },
    { field: 'Severity', headerName: 'Severity', width: 100 },
    { field: 'Priority', headerName: 'Priority', width: 100 },
    { field: 'Status', headerName: 'Status', width: 170,
      renderCell: ({ value }) => <span style={{ fontWeight: 600 }}>{value}</span>,
    },
    { field: 'Source_Module', headerName: 'Source', width: 120 },
    { field: 'Owner_Name', headerName: 'Owner', width: 150 },
    { field: 'Created_At', headerName: 'Created', width: 180,
      valueFormatter: (v) => v ? new Date(v).toLocaleString() : '',
    },
  ];

  const handleFilterChange = (field) => (e) => setFilters((f) => ({ ...f, [field]: e.target.value }));

  return (
      <Box>
        <PageHeader title="All CAPAs" />
      <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
        <TextField select label="Status" size="small" sx={{ minWidth: 150 }} value={filters.status} onChange={handleFilterChange('status')}>
          <MenuItem value="">All</MenuItem>
          {STATUSES.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
        </TextField>
        <TextField select label="Type" size="small" sx={{ minWidth: 150 }} value={filters.capaType} onChange={handleFilterChange('capaType')}>
          <MenuItem value="">All</MenuItem>
          {CAPA_TYPES.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
        </TextField>
        <TextField label="Search" size="small" sx={{ minWidth: 200 }} value={filters.search} onChange={handleFilterChange('search')} placeholder="Title or Number" />
        <Button variant="outlined" size="small" onClick={() => fetchData()}>Refresh</Button>
        <Button variant="contained" size="small" onClick={() => navigate('/admin/capa/create')}>New CAPA</Button>
      </Box>
      <Paper sx={{ height: 500 }}>
        <DataGrid
          rows={rows}
          columns={columns}
          getRowId={(r) => r.Capa_ID}
          loading={loading}
          rowCount={pagination.totalCount}
          pageSizeOptions={[25, 50, 100]}
          paginationMode="server"
          paginationModel={{ page: pagination.page - 1, pageSize: pagination.pageSize }}
          onPaginationModelChange={(m) => fetchData(m.page + 1, m.pageSize)}
          onRowClick={(params) => navigate(`/admin/capa/${params.id}`)}
          disableRowSelectionOnClick
        />
      </Paper>
      </Box>
  );
}
