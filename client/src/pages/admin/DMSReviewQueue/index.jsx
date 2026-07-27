import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Button, Chip, MenuItem, Dialog, DialogTitle, DialogContent,
  DialogActions, TextField, Radio, RadioGroup, FormControl,
  FormControlLabel, FormLabel, Alert,
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import PageHeader from '../../../components/common/PageHeader';
import EmptyState from '../../../components/common/EmptyState';
import useAuth from '../../../hooks/useAuth';
import documentService from '../../../services/documentService';

const STATUS_COLORS = { PENDING:'default', IN_PROGRESS:'info', APPROVED:'success', REJECTED:'error', SKIPPED:'secondary', RETURNED_FOR_REVISION:'warning' };
const REVIEW_STATUSES = ['PENDING', 'IN_PROGRESS', 'APPROVED', 'REJECTED', 'SKIPPED', 'RETURNED_FOR_REVISION'];

export default function DMSReviewQueue() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({ status: '', page: 1, pageSize: 25 });
  const [dialog, setDialog] = useState(null);
  const [dialogData, setDialogData] = useState({});
  const [error, setError] = useState('');

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await documentService.listPendingReviews(filters);
      setRows(res.data?.data?.rows || []);
      setTotal(res.data?.data?.totalCount || 0);
    } catch { setRows([]); }
    finally { setLoading(false); }
  }, [filters]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleSubmitDecision = async () => {
    setError('');
    try {
      const payload = {
        reviewerId: dialogData.reviewerId,
        decision: dialogData.decision,
        comments: dialogData.comments,
        signaturePassword: dialogData.signaturePassword,
      };
      await documentService.submitReviewDecision(payload);
      setDialog(null); setDialogData({}); fetchData();
    } catch (e) {
      setError(e.response?.data?.error?.message || 'Failed to submit review decision');
    }
  };

  const columns = [
    { field: 'Document_Number', headerName: 'Doc #', width: 180 },
    { field: 'Title', headerName: 'Title', flex: 1, minWidth: 250 },
    { field: 'Document_Type', headerName: 'Type', width: 140,
      renderCell: ({ value }) => <Chip label={(value || '').replace(/_/g, ' ')} size="small" variant="outlined" /> },
    { field: 'Status', headerName: 'Status', width: 130,
      renderCell: ({ value }) => <Chip label={value} size="small" color={STATUS_COLORS[value] || 'default'} /> },
    { field: 'Review_Type', headerName: 'Review Type', width: 150,
      renderCell: ({ value }) => <Chip label={(value || '').replace(/_/g, ' ')} size="small" variant="outlined" /> },
    { field: 'Review_Order', headerName: 'Order', width: 70 },
    { field: 'Due_Date', headerName: 'Due Date', width: 120,
      valueFormatter: (v) => v ? new Date(v).toLocaleDateString() : '\u2014' },
    { field: 'Assigned_By_Name', headerName: 'Assigned By', width: 150 },
    { field: 'Created_At', headerName: 'Assigned', width: 160,
      valueFormatter: (v) => v ? new Date(v).toLocaleString() : '' },
    { field: 'actions', headerName: 'Actions', width: 140, sortable: false,
      renderCell: ({ row }) => (
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          {['PENDING', 'IN_PROGRESS'].includes(row.Status) ? (
            <Button size="small" variant="contained" onClick={(e) => { e.stopPropagation(); setDialog('review'); setDialogData({ reviewerId: row.Reviewer_ID, decision: 'APPROVED', comments: '', signaturePassword: '' }); setError(''); }}>
              Review
            </Button>
          ) : (
            <Chip label={row.Status} size="small" color={STATUS_COLORS[row.Status] || 'default'} variant="outlined" />
          )}
        </Box>
      ),
    },
  ];

  return (
      <Box>
        <PageHeader title="My Review Queue" subtitle="Documents assigned to you for review" />
        <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap', alignItems: 'center' }}>
          <TextField select label="Status" size="small" sx={{ minWidth: 150 }}
            value={filters.status} onChange={(e) => setFilters(f => ({ ...f, status: e.target.value, page: 1 }))}>
            <MenuItem value="">All</MenuItem>
            {REVIEW_STATUSES.map(s => <MenuItem key={s} value={s}>{s.replace(/_/g, ' ')}</MenuItem>)}
          </TextField>
          <Button variant="outlined" size="small" onClick={fetchData}>Refresh</Button>
        </Box>

        {!loading && rows.length === 0 ? (
          <EmptyState title="No Pending Reviews" message="No documents are currently assigned to you for review." />
        ) : (
          <DataGrid
            rows={rows}
            columns={columns}
            getRowId={(r) => r.Reviewer_ID}
            rowCount={total}
            loading={loading}
            pageSizeOptions={[10, 25, 50, 100]}
            paginationMode="server"
            paginationModel={{ page: filters.page - 1, pageSize: filters.pageSize }}
            onPaginationModelChange={(m) => setFilters(f => ({ ...f, page: m.page + 1, pageSize: m.pageSize }))}
            onRowClick={(p) => navigate(`/admin/documents/${p.row.Document_ID}`)}
            disableRowSelectionOnClick
            sx={{ height: 600 }}
          />
        )}

        <Dialog open={dialog === 'review'} onClose={() => setDialog(null)} maxWidth="sm" fullWidth>
          <DialogTitle>Submit Review Decision</DialogTitle>
          <DialogContent>
            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
            <FormControl sx={{ mt: 2, mb: 2 }}>
              <FormLabel>Decision</FormLabel>
              <RadioGroup row value={dialogData.decision} onChange={(e) => setDialogData(d => ({ ...d, decision: e.target.value }))}>
                <FormControlLabel value="APPROVED" control={<Radio />} label="Approve" />
                <FormControlLabel value="REJECTED" control={<Radio />} label="Reject" />
                <FormControlLabel value="RETURNED_FOR_REVISION" control={<Radio />} label="Return for Revision" />
                <FormControlLabel value="SKIPPED" control={<Radio />} label="Skip" />
              </RadioGroup>
            </FormControl>
            <TextField fullWidth label="Review Comments" multiline minRows={2} sx={{ mb: 2 }}
              value={dialogData.comments || ''} onChange={(e) => setDialogData(d => ({ ...d, comments: e.target.value }))} />
            <TextField fullWidth label="Electronic Signature Password" type="password"
              value={dialogData.signaturePassword || ''} onChange={(e) => setDialogData(d => ({ ...d, signaturePassword: e.target.value }))} />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDialog(null)}>Cancel</Button>
            <Button variant="contained" onClick={handleSubmitDecision} disabled={!dialogData.signaturePassword}>Submit Decision</Button>
          </DialogActions>
        </Dialog>
      </Box>
  );
}
