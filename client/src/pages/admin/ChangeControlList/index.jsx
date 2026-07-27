import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Typography, TextField, MenuItem, Button, Chip } from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import PageHeader from '../../../components/common/PageHeader';
import useAuth from '../../../hooks/useAuth';
import changeControlService from '../../../services/changeControlService';
import { CHANGE_CONTROL_STATUS_COLORS } from '../../../constants/statusColors';

const CATEGORIES = ['EQUIPMENT', 'PROCESS', 'SOFTWARE', 'PROCEDURE', 'DOCUMENT', 'MATERIAL', 'FACILITY', 'VALIDATION', 'CALIBRATION', 'MAINTENANCE', 'SECURITY', 'CONFIGURATION', 'GENERAL'];
const STATUSES = ['DRAFT', 'SUBMITTED', 'IMPACT_ASSESSMENT', 'RISK_ASSESSMENT', 'PENDING_APPROVAL', 'APPROVED', 'IMPLEMENTATION', 'VERIFICATION', 'EFFECTIVENESS_REVIEW', 'CLOSED', 'CANCELLED'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

export default function ChangeControlList() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({ status: '', category: '', priority: '', search: '', page: 1, pageSize: 25 });

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await changeControlService.getChangeRequests(filters);
      setRows(res.data?.data?.rows || []);
      setTotal(res.data?.data?.totalCount || 0);
    } catch { /* ignore */ } finally { setLoading(false); }
  }, [filters]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const columns = [
    { field: 'CC_Number', headerName: 'CC #', width: 130 },
    { field: 'Title', headerName: 'Title', flex: 1, minWidth: 200 },
    { field: 'Category', headerName: 'Category', width: 130 },
    { field: 'Priority', headerName: 'Priority', width: 100 },
    { field: 'Status', headerName: 'Status', width: 160, renderCell: (p) => <Chip label={p.value} color={CHANGE_CONTROL_STATUS_COLORS[p.value] || 'default'} size="small" variant="outlined" /> },
    { field: 'Created_By_Name', headerName: 'Created By', width: 150 },
    { field: 'Created_At', headerName: 'Created', width: 180, valueFormatter: (v) => v ? new Date(v).toLocaleString() : '' },
  ];

  return (
      <Box>
        <PageHeader title="Change Requests" />
      <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
        <TextField select label="Status" size="small" sx={{ minWidth: 160 }} value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value, page: 1 }))}>
          <MenuItem value="">All</MenuItem>
          {STATUSES.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
        </TextField>
        <TextField select label="Category" size="small" sx={{ minWidth: 150 }} value={filters.category} onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value, page: 1 }))}>
          <MenuItem value="">All</MenuItem>
          {CATEGORIES.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
        </TextField>
        <TextField select label="Priority" size="small" sx={{ minWidth: 120 }} value={filters.priority} onChange={(e) => setFilters((f) => ({ ...f, priority: e.target.value, page: 1 }))}>
          <MenuItem value="">All</MenuItem>
          {PRIORITIES.map((p) => <MenuItem key={p} value={p}>{p}</MenuItem>)}
        </TextField>
        <TextField label="Search" size="small" sx={{ minWidth: 200 }} value={filters.search} onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value, page: 1 }))} placeholder="Title or CC #" />
        <Button variant="contained" onClick={() => navigate('/admin/change-control/create')}>New Change</Button>
      </Box>
      <DataGrid
        rows={rows}
        columns={columns}
        getRowId={(r) => r.Change_ID}
        rowCount={total}
        loading={loading}
        pageSizeOptions={[25, 50, 100]}
        paginationMode="server"
        paginationModel={{ page: filters.page - 1, pageSize: filters.pageSize }}
        onPaginationModelChange={(m) => setFilters((f) => ({ ...f, page: m.page + 1, pageSize: m.pageSize }))}
        onRowClick={(p) => navigate(`/admin/change-control/${p.id}`)}
        disableRowSelectionOnClick
        sx={{ height: 600 }}
      />
      </Box>
  );
}
