import { useState, useCallback, useEffect } from 'react';
import {
  Box, TextField, MenuItem, Button, Alert, IconButton, Tooltip, Typography,
  Drawer, Chip, Divider, Grid, Paper, Stack, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow,
} from '@mui/material';
import {
  Search as SearchIcon, Refresh as RefreshIcon, Close as CloseIcon,
  CheckCircle as CheckCircleIcon, Cancel as CancelIcon,
  HowToReg as HowToRegIcon, Person as PersonIcon,
  Event as EventIcon, Info as InfoIcon,
} from '@mui/icons-material';
import PageHeader from '../../../components/common/PageHeader';
import DataTable from '../../../components/common/DataTable';
import ConfirmationDialog from '../../../components/common/ConfirmationDialog';
import EmptyState from '../../../components/common/EmptyState';
import useAuth from '../../../hooks/useAuth';
import approvalService from '../../../services/approvalService';

const STATUS_CONFIG = {
  PENDING: { label: 'Pending', color: 'warning' },
  APPROVED: { label: 'Approved', color: 'success' },
  REJECTED: { label: 'Rejected', color: 'error' },
  CANCELLED: { label: 'Cancelled', color: 'default' },
};

const OPERATION_LABELS = {
  DEACTIVATE_USER: 'Deactivate User',
  ACTIVATE_USER: 'Activate User',
  UNLOCK_USER: 'Unlock User',
  RESET_PASSWORD: 'Reset Password',
  DEACTIVATE_BIN: 'Deactivate Bin',
};

const EMPTY_FILTERS = {
  status: '',
  operationType: '',
  search: '',
  fromDate: '',
  toDate: '',
};

const FILTER_STATUSES = [
  { value: '', label: 'All Statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

const FILTER_OPERATIONS = [
  { value: '', label: 'All Operations' },
  ...Object.entries(OPERATION_LABELS).map(([value, label]) => ({ value, label })),
];

export default function ApprovalRequests() {
  const { user, logout } = useAuth();

  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [rows, setRows] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [drawerRequest, setDrawerRequest] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [selectedRequestId, setSelectedRequestId] = useState(null);

  const fetchRequests = useCallback(async (p = page, ps = pageSize) => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (filters.status) params.status = filters.status;
      if (filters.operationType) params.operationType = filters.operationType;
      if (filters.search) params.search = filters.search;
      if (filters.fromDate) params.fromDate = filters.fromDate;
      if (filters.toDate) params.toDate = filters.toDate;
      params.page = p + 1;
      params.pageSize = ps;

      const res = await approvalService.listRequests(params);
      const data = res.data?.data || {};
      setRows(data.rows || []);
      setTotalCount(data.totalCount || 0);
    } catch (e) {
      setError(e.response?.data?.error?.message || 'Failed to load approval requests');
    } finally {
      setLoading(false);
    }
  }, [filters, page, pageSize]);

  useEffect(() => {
    fetchRequests(0, pageSize);
  }, [filters, pageSize]);

  const handleApplyFilters = () => {
    setPage(0);
    fetchRequests(0, pageSize);
  };

  const handleResetFilters = () => {
    setFilters(EMPTY_FILTERS);
    setPage(0);
  };

  const handlePageChange = (e, newPage) => {
    setPage(newPage);
  };

  const handlePageSizeChange = (e) => {
    const newSize = parseInt(e.target.value, 10);
    setPageSize(newSize);
    setPage(0);
  };

  const handleViewDetail = (row) => {
    setDrawerRequest(row);
    setDrawerOpen(true);
  };

  const handleCloseDrawer = () => {
    setDrawerOpen(false);
    setDrawerRequest(null);
  };

  const handleApproveClick = (requestId) => {
    setSelectedRequestId(requestId);
    setApproveDialogOpen(true);
  };

  const handleApproveConfirm = async ({ signaturePassword } = {}) => {
    setActionLoading(true);
    setError('');
    try {
      const res = await approvalService.approveRequest(selectedRequestId, {
        signaturePassword,
        approvalReason: null,
      });
      const result = res.data?.data || {};
      setSuccessMsg(`Request #${selectedRequestId} approved successfully`);
      setApproveDialogOpen(false);
      setSelectedRequestId(null);
      handleCloseDrawer();
      fetchRequests(page, pageSize);
    } catch (e) {
      setError(e.response?.data?.error?.message || 'Failed to approve request');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRejectClick = (requestId) => {
    setSelectedRequestId(requestId);
    setRejectReason('');
    setRejectDialogOpen(true);
  };

  const handleRejectConfirm = async () => {
    setActionLoading(true);
    setError('');
    try {
      await approvalService.rejectRequest(selectedRequestId, {
        approvalReason: rejectReason,
      });
      setSuccessMsg(`Request #${selectedRequestId} rejected`);
      setRejectDialogOpen(false);
      setSelectedRequestId(null);
      handleCloseDrawer();
      fetchRequests(page, pageSize);
    } catch (e) {
      setError(e.response?.data?.error?.message || 'Failed to reject request');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelRequest = async (requestId) => {
    setActionLoading(true);
    setError('');
    try {
      await approvalService.cancelRequest(requestId);
      setSuccessMsg(`Request #${requestId} cancelled`);
      handleCloseDrawer();
      fetchRequests(page, pageSize);
    } catch (e) {
      setError(e.response?.data?.error?.message || 'Failed to cancel request');
    } finally {
      setActionLoading(false);
    }
  };

  const isRequester = (row) => row.requestedByUserId === user?.userId;
  const canActOn = (row) => row.status === 'PENDING' && !isRequester(row);

  const columns = [
    {
      key: 'approvalRequestId',
      label: 'ID',
      minWidth: 60,
      sortable: false,
    },
    {
      key: 'status',
      label: 'Status',
      minWidth: 100,
      sortable: false,
      render: (r) => {
        const cfg = STATUS_CONFIG[r.status] || { label: r.status, color: 'default' };
        return <Chip label={cfg.label} color={cfg.color} size="small" variant="outlined" />;
      },
    },
    {
      key: 'operationType',
      label: 'Operation',
      minWidth: 150,
      sortable: false,
      render: (r) => OPERATION_LABELS[r.operationType] || r.operationType,
    },
    {
      key: 'targetEntity',
      label: 'Entity',
      minWidth: 110,
      sortable: false,
    },
    {
      key: 'requestedByFullName',
      label: 'Requested By',
      minWidth: 140,
      sortable: false,
    },
    {
      key: 'reasonForChange',
      label: 'Reason',
      minWidth: 200,
      sortable: false,
      render: (r) => r.reasonForChange || '\u2014',
    },
    {
      key: 'createdAt',
      label: 'Created',
      minWidth: 140,
      sortable: false,
      render: (r) => r.createdAt ? new Date(r.createdAt + 'Z').toLocaleString() : '\u2014',
    },
  ];

  const detailSections = drawerRequest ? [
    { label: 'Request ID', value: `#${drawerRequest.approvalRequestId}` },
    { label: 'Status', value: drawerRequest.status, chip: STATUS_CONFIG[drawerRequest.status] },
    { label: 'Operation', value: OPERATION_LABELS[drawerRequest.operationType] || drawerRequest.operationType },
    { label: 'Target Entity', value: drawerRequest.targetEntity },
    { label: 'Target ID', value: drawerRequest.targetId || '\u2014' },
    { label: 'Reason for Change', value: drawerRequest.reasonForChange || '\u2014' },
    { label: 'Requested By', value: drawerRequest.requestedByFullName || drawerRequest.requestedByUsername || `User #${drawerRequest.requestedByUserId}` },
    { label: 'Created', value: drawerRequest.createdAt ? new Date(drawerRequest.createdAt + 'Z').toLocaleString() : '\u2014' },
    { label: 'Expires', value: drawerRequest.expiresAt ? new Date(drawerRequest.expiresAt + 'Z').toLocaleString() : '\u2014' },
    ...(drawerRequest.approvedByFullName ? [
      { label: 'Approved/Rejected By', value: drawerRequest.approvedByFullName || drawerRequest.approvedByUsername || `User #${drawerRequest.approvedByUserId}` },
    ] : []),
    ...(drawerRequest.approvalReason ? [
      { label: 'Approval Reason', value: drawerRequest.approvalReason },
    ] : []),
    ...(drawerRequest.updatedAt ? [
      { label: 'Last Updated', value: new Date(drawerRequest.updatedAt + 'Z').toLocaleString() },
    ] : []),
  ] : [];

  return (
    <>
      <PageHeader
        title="Approval Requests"
        subtitle="Review and approve GMP-critical operations requiring dual authorization"
        icon={<HowToRegIcon />}
      />

      {error && (
        <Alert severity="error" onClose={() => setError('')} sx={{ mb: 1.5 }}>
          {error}
        </Alert>
      )}

      {successMsg && (
        <Alert severity="success" onClose={() => setSuccessMsg('')} sx={{ mb: 1.5 }}>
          {successMsg}
        </Alert>
      )}

      <Paper variant="outlined" sx={{ p: 1.5, mb: 1.5 }}>
        <Grid container spacing={1.5} alignItems="flex-end">
          <Grid item xs={12} sm={2}>
            <TextField
              select
              label="Status"
              value={filters.status}
              onChange={(e) => setFilters(p => ({ ...p, status: e.target.value }))}
              size="small"
              fullWidth
            >
              {FILTER_STATUSES.map(o => (
                <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>
              ))}
            </TextField>
          </Grid>
          <Grid item xs={12} sm={2.5}>
            <TextField
              select
              label="Operation"
              value={filters.operationType}
              onChange={(e) => setFilters(p => ({ ...p, operationType: e.target.value }))}
              size="small"
              fullWidth
            >
              {FILTER_OPERATIONS.map(o => (
                <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>
              ))}
            </TextField>
          </Grid>
          <Grid item xs={12} sm={2}>
            <TextField
              label="From Date"
              type="date"
              value={filters.fromDate}
              onChange={(e) => setFilters(p => ({ ...p, fromDate: e.target.value }))}
              size="small"
              fullWidth
              InputLabelProps={{ shrink: true }}
            />
          </Grid>
          <Grid item xs={12} sm={2}>
            <TextField
              label="To Date"
              type="date"
              value={filters.toDate}
              onChange={(e) => setFilters(p => ({ ...p, toDate: e.target.value }))}
              size="small"
              fullWidth
              InputLabelProps={{ shrink: true }}
            />
          </Grid>
          <Grid item xs={12} sm={2}>
            <TextField
              label="Search"
              placeholder="User, operation, entity..."
              value={filters.search}
              onChange={(e) => setFilters(p => ({ ...p, search: e.target.value }))}
              size="small"
              fullWidth
              InputProps={{
                startAdornment: <SearchIcon sx={{ fontSize: 16, mr: 0.5, color: 'text.secondary' }} />,
              }}
            />
          </Grid>
          <Grid item xs={6} sm={0.75}>
            <Button variant="contained" size="small" fullWidth onClick={handleApplyFilters}>
              Filter
            </Button>
          </Grid>
          <Grid item xs={6} sm={0.75}>
            <Button variant="outlined" size="small" fullWidth onClick={handleResetFilters}>
              Clear
            </Button>
          </Grid>
        </Grid>
      </Paper>

      <DataTable
        columns={columns}
        rows={rows}
        keyField="approvalRequestId"
        loading={loading}
        totalCount={totalCount}
        page={page}
        pageSize={pageSize}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
        onRefresh={() => fetchRequests(page, pageSize)}
        onRowClick={handleViewDetail}
        emptyMessage="No approval requests found"
        emptyIcon={<HowToRegIcon />}
        size="small"
      />

      <Drawer
        anchor="right"
        open={drawerOpen}
        onClose={handleCloseDrawer}
        PaperProps={{ sx: { width: { xs: '100vw', sm: 420 }, p: 2.5 } }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
          <Typography variant="h3" sx={{ fontSize: '1rem', fontWeight: 700 }}>
            Request #{drawerRequest?.approvalRequestId}
          </Typography>
          <IconButton size="small" onClick={handleCloseDrawer}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>

        <Divider sx={{ mb: 2 }} />

        <Stack spacing={1.5}>
          {detailSections.map((s, i) => (
            <Box key={i} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, minWidth: 110, fontSize: '0.7rem', mt: 0.3 }}>
                {s.label}
              </Typography>
              <Box sx={{ flex: 1, textAlign: 'right' }}>
                {s.chip ? (
                  <Chip label={s.chip.label} color={s.chip.color} size="small" variant="outlined" />
                ) : (
                  <Typography variant="body2" sx={{ fontSize: '0.75rem', color: 'text.primary', wordBreak: 'break-word' }}>
                    {s.value}
                  </Typography>
                )}
              </Box>
            </Box>
          ))}
        </Stack>

        {drawerRequest?.status === 'PENDING' && (
          <>
            <Divider sx={{ my: 2 }} />
            <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', display: 'block', mb: 1.5, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Actions
            </Typography>

            {isRequester(drawerRequest) ? (
              <Button
                variant="outlined"
                color="warning"
                size="small"
                fullWidth
                onClick={() => handleCancelRequest(drawerRequest.approvalRequestId)}
                disabled={actionLoading}
                startIcon={<CancelIcon />}
              >
                Cancel Request
              </Button>
            ) : (
              <Stack direction="row" spacing={1}>
                <Button
                  variant="contained"
                  color="success"
                  size="small"
                  fullWidth
                  onClick={() => handleApproveClick(drawerRequest.approvalRequestId)}
                  disabled={actionLoading}
                  startIcon={<CheckCircleIcon />}
                >
                  Approve
                </Button>
                <Button
                  variant="outlined"
                  color="error"
                  size="small"
                  fullWidth
                  onClick={() => handleRejectClick(drawerRequest.approvalRequestId)}
                  disabled={actionLoading}
                  startIcon={<CancelIcon />}
                >
                  Reject
                </Button>
              </Stack>
            )}
          </>
        )}

        {drawerRequest?.status !== 'PENDING' && (
          <Box sx={{ mt: 2 }}>
            <Alert severity="info" icon={<InfoIcon />} sx={{ fontSize: '0.75rem' }}>
              This request has been {drawerRequest?.status?.toLowerCase()}. No further action is available.
            </Alert>
          </Box>
        )}
      </Drawer>

      <ConfirmationDialog
        open={approveDialogOpen}
        title="Approve Request"
        message="You are about to approve this request. The operation will be executed immediately. Enter your password to authorize."
        severity="warning"
        confirmLabel="Approve"
        onConfirm={handleApproveConfirm}
        onCancel={() => { setApproveDialogOpen(false); setSelectedRequestId(null); }}
        loading={actionLoading}
        requireSignature
        signatureMeaning="Authorize"
      />

      <ConfirmationDialog
        open={rejectDialogOpen}
        title="Reject Request"
        message="Are you sure you want to reject this request?"
        severity="danger"
        confirmLabel="Reject"
        onConfirm={handleRejectConfirm}
        onCancel={() => { setRejectDialogOpen(false); setSelectedRequestId(null); }}
        loading={actionLoading}
        requireReason
        reasonLabel="Reason for rejection"
      />
    </>
  );
}
