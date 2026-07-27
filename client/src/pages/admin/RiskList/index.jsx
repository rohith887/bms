import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Typography, Button, TextField, MenuItem, Paper } from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import PageHeader from '../../../components/common/PageHeader';
import useAuth from '../../../hooks/useAuth';
import riskService from '../../../services/riskService';

const STATUSES = ['DRAFT', 'ASSESSMENT', 'MITIGATION_PLANNED', 'MITIGATION_IMPLEMENTED', 'RESIDUAL_RISK_REVIEW', 'APPROVED', 'MONITORING', 'CLOSED', 'CANCELLED'];
const RISK_LEVELS = ['LOW', 'MEDIUM', 'HIGH'];
const BUSINESS_PROCESSES = ['Warehouse', 'Manufacturing', 'Packaging', 'Laboratory', 'Engineering', 'QA', 'IT'];

export default function RiskList() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 25, totalCount: 0 });
  const [filters, setFilters] = useState({ status: '', riskLevel: '', businessProcess: '', search: '' });

  const fetchData = useCallback(async (page = 1, pageSize = 25) => {
    setLoading(true);
    try {
      const res = await riskService.getRisks({ ...filters, page, pageSize });
      const d = res.data?.data;
      setRows(d?.rows || []);
      setPagination({ page: d?.page || 1, pageSize: d?.pageSize || 25, totalCount: d?.totalCount || 0 });
    } catch (err) {
      setRows([]);
    } finally { setLoading(false); }
  }, [filters]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const columns = [
    { field: 'Risk_Number', headerName: 'Risk ID', width: 150 },
    { field: 'Title', headerName: 'Title', flex: 1, minWidth: 200 },
    { field: 'Risk_Type_Name', headerName: 'Type', width: 130 },
    { field: 'Initial_RPN', headerName: 'Initial RPN', width: 100 },
    { field: 'Residual_RPN', headerName: 'Residual RPN', width: 110 },
    { field: 'Residual_Risk_Level', headerName: 'Risk Level', width: 100,
      renderCell: ({ value }) => {
        const color = value === 'HIGH' ? 'error.main' : value === 'MEDIUM' ? 'warning.main' : 'success.main';
        return <span style={{ color, fontWeight: 600 }}>{value || '—'}</span>;
      },
    },
    { field: 'Status', headerName: 'Status', width: 180,
      renderCell: ({ value }) => <span style={{ fontWeight: 600 }}>{value?.replace('_', ' ')}</span>,
    },
    { field: 'Business_Process', headerName: 'Process', width: 120 },
    { field: 'Source_Module', headerName: 'Source', width: 120 },
    { field: 'Next_Review_Date', headerName: 'Next Review', width: 130,
      valueFormatter: (v) => v ? new Date(v).toLocaleDateString() : '',
    },
    { field: 'Risk_Owner_Name', headerName: 'Owner', width: 150 },
    { field: 'Created_At', headerName: 'Created', width: 180,
      valueFormatter: (v) => v ? new Date(v).toLocaleString() : '',
    },
  ];

  const handleFilterChange = (field) => (e) => setFilters((f) => ({ ...f, [field]: e.target.value }));

  return (
      <Box>
        <PageHeader title="Risk Register" />
      <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
        <TextField select label="Status" size="small" sx={{ minWidth: 150 }} value={filters.status} onChange={handleFilterChange('status')}>
          <MenuItem value="">All</MenuItem>
          {STATUSES.map((s) => <MenuItem key={s} value={s}>{s.replace('_', ' ')}</MenuItem>)}
        </TextField>
        <TextField select label="Risk Level" size="small" sx={{ minWidth: 130 }} value={filters.riskLevel} onChange={handleFilterChange('riskLevel')}>
          <MenuItem value="">All</MenuItem>
          {RISK_LEVELS.map((l) => <MenuItem key={l} value={l}>{l}</MenuItem>)}
        </TextField>
        <TextField select label="Business Process" size="small" sx={{ minWidth: 170 }} value={filters.businessProcess} onChange={handleFilterChange('businessProcess')}>
          <MenuItem value="">All</MenuItem>
          {BUSINESS_PROCESSES.map((p) => <MenuItem key={p} value={p}>{p}</MenuItem>)}
        </TextField>
        <TextField label="Search" size="small" sx={{ minWidth: 200 }} value={filters.search} onChange={handleFilterChange('search')} placeholder="Title or Risk ID" />
        <Button variant="outlined" size="small" onClick={() => fetchData()}>Refresh</Button>
        <Button variant="contained" size="small" onClick={() => navigate('/admin/risk/create')}>New Risk</Button>
      </Box>
      <Paper sx={{ height: 500 }}>
        <DataGrid
          rows={rows}
          columns={columns}
          getRowId={(r) => r.Risk_ID}
          loading={loading}
          rowCount={pagination.totalCount}
          pageSizeOptions={[25, 50, 100]}
          paginationMode="server"
          paginationModel={{ page: pagination.page - 1, pageSize: pagination.pageSize }}
          onPaginationModelChange={(m) => fetchData(m.page + 1, m.pageSize)}
          onRowClick={(params) => navigate(`/admin/risk/${params.id}`)}
          disableRowSelectionOnClick
        />
      </Paper>
      </Box>
  );
}
