import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Typography, Button, TextField, MenuItem, Paper } from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import PageHeader from '../../../components/common/PageHeader';
import useAuth from '../../../hooks/useAuth';
import calibrationService from '../../../services/calibrationService';

const STATUSES = ['DRAFT', 'SUBMITTED', 'IN_PROGRESS', 'PENDING_APPROVAL', 'COMPLETED', 'CANCELLED'];
const EQUIPMENT_TYPES = ['CRITICAL', 'MAJOR', 'MINOR', 'REFERENCE_STANDARD', 'MEASURING_INSTRUMENT'];
const CRITICALITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

export default function CalibrationSchedule() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 25, totalCount: 0 });
  const [filters, setFilters] = useState({ status: '', equipmentType: '', criticality: '', search: '' });

  const fetchData = useCallback(async (page = 1, pageSize = 25) => {
    setLoading(true);
    try {
      const res = await calibrationService.getCalibrations({ ...filters, page, pageSize });
      const d = res.data?.data;
      setRows(d?.rows || []);
      setPagination({ page: d?.page || 1, pageSize: d?.pageSize || 25, totalCount: d?.totalCount || 0 });
    } catch {
      setRows([]);
    } finally { setLoading(false); }
  }, [filters]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const columns = [
    { field: 'Calibration_Number', headerName: 'Cal #', width: 140 },
    { field: 'Title', headerName: 'Title', flex: 1, minWidth: 200 },
    { field: 'Equipment_Type', headerName: 'Equipment Type', width: 150 },
    { field: 'Criticality', headerName: 'Criticality', width: 110 },
    { field: 'Status', headerName: 'Status', width: 160,
      renderCell: ({ value }) => <span style={{ fontWeight: 600 }}>{value}</span>,
    },
    { field: 'Assigned_To_Name', headerName: 'Assigned To', width: 150 },
    { field: 'Due_Date', headerName: 'Due Date', width: 140,
      valueFormatter: (v) => v ? new Date(v).toLocaleDateString() : '',
    },
    { field: 'Created_At', headerName: 'Created', width: 180,
      valueFormatter: (v) => v ? new Date(v).toLocaleString() : '',
    },
  ];

  const handleFilterChange = (field) => (e) => setFilters((f) => ({ ...f, [field]: e.target.value }));

  return (
      <Box>
        <PageHeader title="Calibration Schedule" />
      <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
        <TextField select label="Status" size="small" sx={{ minWidth: 150 }} value={filters.status} onChange={handleFilterChange('status')}>
          <MenuItem value="">All</MenuItem>
          {STATUSES.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
        </TextField>
        <TextField select label="Equipment Type" size="small" sx={{ minWidth: 170 }} value={filters.equipmentType} onChange={handleFilterChange('equipmentType')}>
          <MenuItem value="">All</MenuItem>
          {EQUIPMENT_TYPES.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
        </TextField>
        <TextField select label="Criticality" size="small" sx={{ minWidth: 130 }} value={filters.criticality} onChange={handleFilterChange('criticality')}>
          <MenuItem value="">All</MenuItem>
          {CRITICALITIES.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
        </TextField>
        <TextField label="Search" size="small" sx={{ minWidth: 200 }} value={filters.search} onChange={handleFilterChange('search')} placeholder="Title or Cal #" />
        <Button variant="outlined" size="small" onClick={() => fetchData()}>Refresh</Button>
        <Button variant="contained" size="small" onClick={() => navigate('/admin/calibration/create')}>New Calibration</Button>
      </Box>
      <Paper sx={{ height: 500 }}>
        <DataGrid
          rows={rows}
          columns={columns}
          getRowId={(r) => r.Calibration_ID}
          loading={loading}
          rowCount={pagination.totalCount}
          pageSizeOptions={[25, 50, 100]}
          paginationMode="server"
          paginationModel={{ page: pagination.page - 1, pageSize: pagination.pageSize }}
          onPaginationModelChange={(m) => fetchData(m.page + 1, m.pageSize)}
          onRowClick={(params) => navigate(`/admin/calibration/${params.id}`)}
          disableRowSelectionOnClick
        />
      </Paper>
      </Box>
  );
}
