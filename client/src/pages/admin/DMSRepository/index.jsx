import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, TextField, MenuItem, Button, Chip } from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import PageHeader from '../../../components/common/PageHeader';
import useAuth from '../../../hooks/useAuth';
import documentService from '../../../services/documentService';
import { routePaths } from '../../../constants/routePaths';

const STATUSES = ['DRAFT','UNDER_REVIEW','PENDING_APPROVAL','EFFECTIVE','SUPERSEDED','ARCHIVED'];
const DOC_TYPES = ['SOP','WORK_INSTRUCTION','FORM','TEMPLATE','SPECIFICATION','VALIDATION_PROTOCOL','VALIDATION_REPORT','MANUAL','POLICY','CERTIFICATE','DRAWING','CONTROLLED_DOCUMENT','EXTERNAL_REFERENCE'];
const STATUS_COLORS = { DRAFT:'default', UNDER_REVIEW:'info', PENDING_APPROVAL:'warning', EFFECTIVE:'success', SUPERSEDED:'secondary', ARCHIVED:'default', TRAINING:'info', PERIODIC_REVIEW:'warning', REVISION:'info', RETAINED:'default' };

export default function DMSRepository() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({ status: '', documentType: '', search: '', page: 1, pageSize: 25 });

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await documentService.getDocuments(filters);
      setRows(res.data?.data?.rows || []);
      setTotal(res.data?.data?.totalCount || 0);
    } catch { setRows([]); }
    finally { setLoading(false); }
  }, [filters]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const columns = [
    { field: 'Document_Number', headerName: 'Doc #', width: 180 },
    { field: 'Title', headerName: 'Title', flex: 1, minWidth: 250 },
    { field: 'Document_Type', headerName: 'Type', width: 160,
      renderCell: ({ value }) => <Chip label={(value || '').replace(/_/g, ' ')} size="small" variant="outlined" /> },
    { field: 'Status', headerName: 'Status', width: 150,
      renderCell: ({ value }) => <Chip label={value} size="small" color={STATUS_COLORS[value] || 'default'} /> },
    { field: 'Major_Version', headerName: 'Ver', width: 70,
      renderCell: (p) => `${p.row.Major_Version}.${p.row.Minor_Version}` },
    { field: 'Department', headerName: 'Department', width: 130 },
    { field: 'Owner_Name', headerName: 'Owner', width: 150 },
    { field: 'Effective_Date', headerName: 'Effective', width: 120,
      valueFormatter: (v) => v ? new Date(v).toLocaleDateString() : '' },
    { field: 'Created_At', headerName: 'Created', width: 160,
      valueFormatter: (v) => v ? new Date(v).toLocaleString() : '' },
  ];

  return (
      <Box>
        <PageHeader title="Document Repository" subtitle="Browse and manage all controlled documents" />
        <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
          <TextField select label="Status" size="small" sx={{ minWidth: 150 }}
            value={filters.status} onChange={(e) => setFilters(f => ({ ...f, status: e.target.value, page: 1 }))}>
            <MenuItem value="">All</MenuItem>
            {STATUSES.map(s => <MenuItem key={s} value={s}>{s.replace(/_/g, ' ')}</MenuItem>)}
          </TextField>
          <TextField select label="Type" size="small" sx={{ minWidth: 180 }}
            value={filters.documentType} onChange={(e) => setFilters(f => ({ ...f, documentType: e.target.value, page: 1 }))}>
            <MenuItem value="">All</MenuItem>
            {DOC_TYPES.map(t => <MenuItem key={t} value={t}>{t.replace(/_/g, ' ')}</MenuItem>)}
          </TextField>
          <TextField label="Search" size="small" sx={{ minWidth: 200 }} placeholder="Title or Doc #"
            value={filters.search} onChange={(e) => setFilters(f => ({ ...f, search: e.target.value, page: 1 }))} />
          <Button variant="outlined" size="small" onClick={fetchData}>Refresh</Button>
          <Button variant="contained" size="small" onClick={() => navigate(routePaths.ADMIN_DMS_REPOSITORY + '/create')}>New Document</Button>
        </Box>
        <DataGrid
          rows={rows}
          columns={columns}
          getRowId={(r) => r.Document_ID}
          rowCount={total}
          loading={loading}
          pageSizeOptions={[25, 50, 100]}
          paginationMode="server"
          paginationModel={{ page: filters.page - 1, pageSize: filters.pageSize }}
          onPaginationModelChange={(m) => setFilters(f => ({ ...f, page: m.page + 1, pageSize: m.pageSize }))}
          onRowClick={(p) => navigate(`/admin/documents/${p.id}`)}
          disableRowSelectionOnClick
          sx={{ height: 600 }}
        />
      </Box>
  );
}
