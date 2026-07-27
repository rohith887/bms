import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  Box, TextField, MenuItem, Button, IconButton, Dialog,
  DialogTitle, DialogContent, DialogActions, Alert, Grid, Tooltip,
  InputAdornment, Paper, FormControl, Chip, Typography,
  Drawer, Avatar, Divider, Collapse, useMediaQuery, useTheme,Menu
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  LockReset as ResetIcon,
  Block as BlockIcon,
  CheckCircle as ActivateIcon,
  Delete as DeleteIcon,
  Search as SearchIcon,
  Refresh as RefreshIcon,
  FileDownload as ExportIcon,
  MoreVert as MoreVertIcon,
  Close as CloseIcon,
  People as PeopleIcon,
  Lock as LockIcon,
  VpnKey as VpnKeyIcon,
  FilterList as FilterListIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
  Clear as ClearIcon,
} from '@mui/icons-material';

import PageHeader from '../../../components/common/PageHeader';
import DataTable from '../../../components/common/DataTable';
import StatusChip from '../../../components/common/StatusChip';
import EmptyState from '../../../components/common/EmptyState';
import FormCard from '../../../components/enterprise/FormCard';
import ConfirmationDialog from '../../../components/common/ConfirmationDialog';
import useAuth from '../../../hooks/useAuth';
import userService from '../../../services/userService';
import { ROLE_OPTIONS, ROLE_LABELS } from '../../../constants/roles';
import { COLORS, SHADOWS, BORDER_RADIUS, FONT_FAMILY } from '../../../theme/tokens';

// ── Constants ────────────────────────────────────────────────────────────────

const ROLE_CHIP_COLORS = {
  Administrator: { bg: '#EEF2F6', text: '#475569' },
  Loader:        { bg: '#E8F0E8', text: '#2E7D32' },
  Unloader:      { bg: '#FFF5E6', text: '#CC5500' },
  Cleaner:       { bg: '#E6F3F2', text: '#006974' },
  'QA Inspector':{ bg: '#F0EAF2', text: '#7B1FA2' },
};

const emptyForm = {
  employeeId: '', username: '', password: '', confirmPassword: '',
  fullName: '', role: 'Loader', email: '', phone: '',
  department: '', designation: '', isActive: true,
};

const formatLastLogin = (d) => {
  if (!d) return 'Never Logged In';
  const date = new Date(d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const time = date.toLocaleString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  if (date >= today) return `Today, ${time}`;
  if (date >= yesterday) return `Yesterday, ${time}`;
  const day = String(date.getDate()).padStart(2, '0');
  const month = new Intl.DateTimeFormat('en-US', { month: 'short' }).format(date);
  const year = date.getFullYear();
  return `${day} ${month} ${year}, ${time}`;
};

const formatDateFull = (d) => {
  if (!d) return '—';
  const date = new Date(d);
  if (isNaN(date.getTime())) return '—';
  const day = String(date.getDate()).padStart(2, '0');
  const month = new Intl.DateTimeFormat('en-US', { month: 'short' }).format(date);
  const year = date.getFullYear();
  const time = date.toLocaleString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  return `${day} ${month} ${year}, ${time}`;
};

// ── Main Component ───────────────────────────────────────────────────────────

export default function UserManagement() {
  const { user, logout } = useAuth();
  const muiTheme = useTheme();
  const isTablet = useMediaQuery(muiTheme.breakpoints.down('lg'));
  const isMobile = useMediaQuery(muiTheme.breakpoints.down('sm'));
  const searchTimer = useRef(null);

  // Data state
  const [rows, setRows] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Server pagination / sort
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [sortBy, setSortBy] = useState('created_date');
  const [sortOrder, setSortOrder] = useState('desc');

  // Filters
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showFilters, setShowFilters] = useState(false);

  // Selection
  const [selected, setSelected] = useState([]);

  // Drawer
  const [drawerUser, setDrawerUser] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerLoading, setDrawerLoading] = useState(false);

  // Add / Edit dialog
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState('add');
  const [form, setForm] = useState({ ...emptyForm });
  const [formErrors, setFormErrors] = useState({});
  const [dialogError, setDialogError] = useState('');
  const [saving, setSaving] = useState(false);
  const [originalRole, setOriginalRole] = useState('');
  const [signaturePassword, setSignaturePassword] = useState('');

  // Reset password dialog
  const [resetDialog, setResetDialog] = useState({ open: false, user: null, tempPassword: '' });
  const [resetting, setResetting] = useState(false);
  const [resetSignaturePassword, setResetSignaturePassword] = useState('');

  // Confirm dialog
  const [confirmDialog, setConfirmDialog] = useState({ open: false, action: null, user: null });
  const [confirmLoading, setConfirmLoading] = useState(false);

  // Row action menu
  const [menuAnchor, setMenuAnchor] = useState(null);
  const [menuUser, setMenuUser] = useState(null);

  // ── Data Fetch ──────────────────────────────────────────────────────────────

  const fetchUsers = useCallback(async () => {
    setError(''); setSuccessMsg(''); setLoading(true);
    try {
      const params = { page: page + 1, pageSize, sortBy, sortOrder };
      if (search) params.search = search;
      if (roleFilter !== 'all') params.role = roleFilter;
      if (statusFilter !== 'all') params.status = statusFilter;
      const res = await userService.listUsers(params);
      const data = res.data?.data || {};
      setRows(data.rows || []);
      setTotalCount(data.totalCount || 0);
      setSelected([]);
    } catch (e) {
      setError(e.response?.data?.error?.message || 'Failed to load users');
      setRows([]); setTotalCount(0);
    } finally { setLoading(false); }
  }, [page, pageSize, sortBy, sortOrder, search, roleFilter, statusFilter]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  useEffect(() => {
    if (error || successMsg) {
      const t = setTimeout(() => { setError(''); setSuccessMsg(''); }, 8000);
      return () => clearTimeout(t);
    }
  }, [error, successMsg]);

  // ── KPI Counts ────────────────────────────────────────────────────────────

  const kpiCounts = useMemo(() => ({
    total: totalCount,
    active: rows.filter(r => r.Status === 'Active').length,
    locked: rows.filter(r => r.Status === 'Locked').length,
    passwordExpiring: rows.filter(r => r.Status === 'Password Change Required').length,
  }), [rows, totalCount]);

  // ── Filter chips ───────────────────────────────────────────────────────────

  const activeFilterChips = useMemo(() => {
    const chips = [];
    if (roleFilter !== 'all') {
      const label = ROLE_LABELS[roleFilter] || roleFilter;
      chips.push({ key: 'role', label: `Role: ${label}` });
    }
    if (statusFilter !== 'all') {
      chips.push({ key: 'status', label: `Status: ${statusFilter}` });
    }
    return chips;
  }, [roleFilter, statusFilter]);

  const hasActiveFilters = activeFilterChips.length > 0;

  const removeFilter = (key) => {
    if (key === 'role') setRoleFilter('all');
    if (key === 'status') setStatusFilter('all');
    setPage(0);
  };

  const clearAllFilters = () => {
    setRoleFilter('all');
    setStatusFilter('all');
    setPage(0);
  };

  // ── Handlers ────────────────────────────────────────────────────────────────

  const handleSearchChange = useCallback((e) => {
    const val = e.target.value;
    setSearch(val);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => setPage(0), 400);
  }, []);

  useEffect(() => {
    return () => {
      if (searchTimer.current) clearTimeout(searchTimer.current);
    };
  }, []);

  const handleExport = useCallback(() => {
    const headers = ['Employee_ID', 'Full_Name', 'Username', 'Role', 'Status', 'Email', 'Phone', 'Department', 'Last_Login_At'];
    const csv = [
      headers.join(','),
      ...rows.map(r =>
        headers.map(h => {
          const v = h === 'Last_Login_At' ? formatLastLogin(r[h]) : (r[h] ?? '');
          return `"${String(v).replace(/"/g, '""')}"`;
        }).join(',')
      ),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'users_export.csv'; a.click();
    URL.revokeObjectURL(url);
  }, [rows]);

  const handlePageChange = useCallback((_, p) => setPage(p), []);
  const handlePageSizeChange = useCallback((e) => { setPageSize(Number(e.target.value)); setPage(0); }, []);

  // ── Drawer ──────────────────────────────────────────────────────────────────

  const openDrawer = useCallback(async (u) => {
    setDrawerLoading(true); setDrawerUser(u); setDrawerOpen(true);
    try {
      const res = await userService.getUserById(u.User_ID);
      setDrawerUser(res.data?.data || u);
    } catch { /* use stale row data */ }
    finally { setDrawerLoading(false); }
  }, []);

  const closeDrawer = useCallback(() => { setDrawerOpen(false); setDrawerUser(null); }, []);

  // ── Add / Edit ───────────────────────────────────────────────────────────────

  const openAddDialog = useCallback(() => {
    setForm({ ...emptyForm }); setFormErrors({}); setDialogError(''); setError(''); setDialogMode('add'); setDialogOpen(true);
  }, []);

  const openEditDialog = useCallback(async (u) => {
    setFormErrors({}); setDialogError(''); setDialogMode('edit');
    setSignaturePassword('');
    try {
      const res = await userService.getUserById(u.User_ID);
      const d = res.data?.data || u;
      setOriginalRole(d.Role || 'Loader');
      setForm({
        User_ID: d.User_ID, employeeId: d.Employee_ID || '',
        username: d.Username || '', password: '', confirmPassword: '',
        fullName: d.Full_Name || '', role: d.Role || 'Loader',
        email: d.Email || '', phone: d.Phone || '',
        department: d.Department || '', designation: d.Designation || '',
        isActive: d.Is_Active === 1 || d.Is_Active === true,
      });
    } catch {
      const fallbackRole = u.Role || 'Loader';
      setOriginalRole(fallbackRole);
      setForm({
        User_ID: u.User_ID, employeeId: u.Employee_ID || '',
        username: u.Username || '', password: '', confirmPassword: '',
        fullName: u.Full_Name || '', role: fallbackRole,
        email: u.Email || '', phone: u.Phone || '',
        department: u.Department || '', designation: u.Designation || '',
        isActive: u.Is_Active === 1 || u.Is_Active === true,
      });
    }
    setDialogOpen(true);
  }, []);

  const validateForm = useCallback(() => {
    const errs = {};
    if (!form.fullName.trim()) errs.fullName = 'Full name is required';
    if (!form.role) errs.role = 'Role is required';
    if (dialogMode === 'add') {
      if (!form.employeeId.trim()) errs.employeeId = 'Employee ID is required';
      if (!form.username.trim()) errs.username = 'Username is required';
      else if (form.username.trim().length < 3) errs.username = 'Must be at least 3 characters';
      if (!form.password) errs.password = 'Password is required';
      else if (form.password.length < 8) errs.password = 'Must be at least 8 characters';
      else if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?])/.test(form.password))
        errs.password = 'Must include uppercase, lowercase, number, and special character';
      if (form.password !== form.confirmPassword) errs.confirmPassword = 'Passwords do not match';
    }
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errs.email = 'Invalid email';
    if (form.phone && !/^[+]?[\d\s()-]{7,20}$/.test(form.phone)) errs.phone = 'Invalid phone';
    setFormErrors(errs);
    setDialogError('');
    return Object.keys(errs).length === 0;
  }, [form, dialogMode]);

  const handleSave = useCallback(async () => {
    if (!validateForm()) return;

    const isRoleChanging = dialogMode === 'edit' && form.role !== originalRole;
    if (isRoleChanging && !signaturePassword) {
      setDialogError('Password is required to authorize role change');
      return;
    }

    setSaving(true); setDialogError(''); setError('');
    try {
      const payload = {
        employeeId: form.employeeId.trim() || null, fullName: form.fullName.trim(),
        role: form.role, email: form.email.trim() || null, phone: form.phone.trim() || null,
        department: form.department.trim() || null, designation: form.designation.trim() || null,
      };
      if (dialogMode === 'add') {
        payload.username = form.username.trim(); payload.password = form.password;
        await userService.createUser(payload);
      } else {
        payload.isActive = form.isActive;
        if (isRoleChanging) payload.signaturePassword = signaturePassword;
        await userService.updateUser(form.User_ID, payload);
      }
      setDialogOpen(false);
      setSuccessMsg(dialogMode === 'add' ? 'User created successfully.' : 'User updated successfully.');
      fetchUsers();
    } catch (e) {
      const errCode = e.response?.data?.error?.code;
      const errMsg = e.response?.data?.error?.message || 'Save failed';
      if (errCode === 'DUPLICATE_USERNAME') {
        setFormErrors(prev => ({ ...prev, username: 'This username is already taken.' }));
        setDialogError('Please correct the highlighted field and try again.');
      } else if (errCode === 'DUPLICATE_ENTRY') {
        setDialogError(errMsg);
      } else if (errCode === 'VALIDATION_ERROR') {
        const fields = e.response?.data?.error?.fields || [];
        const fieldErrs = {};
        fields.forEach(f => { fieldErrs[f.path || f.field || f.param || 'unknown'] = f.msg || f.message || 'Invalid value'; });
        setFormErrors(prev => ({ ...prev, ...fieldErrs }));
        setDialogError('Please correct the highlighted fields and try again.');
      } else if (errCode === 'RBAC_FORBIDDEN') {
        setDialogError('You do not have permission to perform this action.');
      } else if (errCode === 'INTERNAL_ERROR' || errCode === 'INTERNAL_DB_ERROR' || errCode === 'SP_NO_OUTPUT' || !errCode) {
        setDialogError('An unexpected error occurred. Please try again or contact your administrator.');
      } else {
        setDialogError(errMsg);
      }
    }
    finally { setSaving(false); }
  }, [validateForm, form, dialogMode, fetchUsers, signaturePassword, originalRole]);

  // ── Confirm Actions ──────────────────────────────────────────────────────────

  const handleConfirmAction = useCallback(async () => {
    setConfirmLoading(true);
    try {
      let msg = '';
      if (confirmDialog.action === 'deactivate') {
        await userService.deactivateUser(confirmDialog.user.User_ID);
        msg = 'User deactivated successfully.';
      } else if (confirmDialog.action === 'activate') {
        await userService.activateUser(confirmDialog.user.User_ID);
        msg = 'User activated successfully.';
      } else if (confirmDialog.action === 'unlock') {
        await userService.unlockUser(confirmDialog.user.User_ID);
        msg = 'User unlocked successfully.';
      } else if (confirmDialog.action === 'delete') {
        await userService.deleteUser(confirmDialog.user.User_ID);
        msg = 'User deleted successfully.';
      }
      setConfirmDialog({ open: false, action: null, user: null });
      if (drawerOpen && drawerUser?.User_ID === confirmDialog.user?.User_ID) closeDrawer();
      if (msg) setSuccessMsg(msg);
      fetchUsers();
    } catch (e) {
      setError(e.response?.data?.error?.message || 'Action failed');
      setConfirmDialog({ open: false, action: null, user: null });
    } finally { setConfirmLoading(false); }
  }, [confirmDialog, drawerOpen, drawerUser, closeDrawer, fetchUsers]);

  const handleResetPassword = useCallback(async () => {
    if (!resetSignaturePassword) {
      setError('Password is required to authorize password reset');
      return;
    }
    setResetting(true);
    try {
      const res = await userService.resetPassword(resetDialog.user.User_ID, { signaturePassword: resetSignaturePassword });
      setResetDialog(prev => ({ ...prev, tempPassword: res.data?.data?.tempPassword || '' }));
    } catch (e) {
      setError(e.response?.data?.error?.message || 'Password reset failed');
      setResetDialog({ open: false, user: null, tempPassword: '' });
    } finally { setResetting(false); }
  }, [resetDialog.user, resetSignaturePassword]);

  const getConfirmProps = useCallback(() => {
    const { action, user: u } = confirmDialog;
    if (!u) return { title: '', message: '', severity: 'info', confirmLabel: 'Confirm' };
    if (action === 'deactivate') return { title: 'Deactivate User', message: `Deactivate ${u.Full_Name}? They will lose login access.`, severity: 'warning', confirmLabel: 'Deactivate' };
    if (action === 'activate')   return { title: 'Activate User',   message: `Activate ${u.Full_Name}?`,                                    severity: 'info',    confirmLabel: 'Activate' };
    if (action === 'unlock')     return { title: 'Unlock User',     message: `Unlock ${u.Full_Name}? This will clear the lockout and reset failed login count.`, severity: 'info', confirmLabel: 'Unlock' };
    if (action === 'delete')     return { title: 'Delete User',     message: `Permanently delete ${u.Full_Name}? This cannot be undone.`,    severity: 'danger',  confirmLabel: 'Delete' };
    return { title: '', message: '', severity: 'info', confirmLabel: 'Confirm' };
  }, [confirmDialog]);

  // ── Row keyboard handler ──────────────────────────────────────────────────────

  const handleRowKeyDown = useCallback((e, row) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDrawer(row); }
  }, [openDrawer]);

  // ── Table Columns ────────────────────────────────────────────────────────────

  const showLastLogin  = !isMobile;
  const showEmployeeId = !isTablet;
  const showDept       = !isTablet;

  const columns = useMemo(() => {
    const cols = [
      {
        key: 'Full_Name',
        label: 'User',
        minWidth: 180,
        sortable: true,
        sortKey: 'full_name',
        render: (r) => (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
            <Avatar
              sx={{
                width: 32, height: 32,
                bgcolor: COLORS.primaryBg,
                color: COLORS.primary,
                fontFamily: FONT_FAMILY,
                fontWeight: 700,
                fontSize: '0.75rem',
                border: `1.5px solid ${COLORS.border}`,
              }}
            >
              {(r.Full_Name || '').split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase()}
            </Avatar>
            <Typography variant="body2" sx={{ fontWeight: 600, color: COLORS.textPrimary, fontSize: '0.8125rem', lineHeight: 1.3 }}>
              {r.Full_Name}
            </Typography>
          </Box>
        ),
      },
    ];

    if (!isMobile) {
      cols.push({
        key: 'Username',
        label: 'Username',
        minWidth: 120,
        sortable: true,
        render: (r) => (
          <Typography variant="body2" sx={{ fontSize: '0.8125rem', color: COLORS.textSecondary }}>
            {r.Username || '—'}
          </Typography>
        ),
      });
    }

    if (showEmployeeId) {
      cols.push({
        key: 'Employee_ID',
        label: 'Employee ID',
        minWidth: 100,
        render: (r) => (
          <Typography variant="body2" sx={{ fontSize: '0.8125rem', color: COLORS.textSecondary }}>
            {r.Employee_ID || '—'}
          </Typography>
        ),
      });
    }

    if (showDept) {
      cols.push({
        key: 'Department',
        label: 'Department',
        minWidth: 110,
        render: (r) => (
          <Typography variant="body2" sx={{ fontSize: '0.8125rem', color: COLORS.textSecondary }}>
            {r.Department || '—'}
          </Typography>
        ),
      });
    }

    cols.push({
      key: 'Role',
      label: 'Role',
      minWidth: 110,
      render: (r) => {
        const label = ROLE_LABELS[r.Role] || r.Role;
        const colors = ROLE_CHIP_COLORS[label] || { bg: '#F5F5F5', text: '#757575' };
        return (
          <Chip
            label={label}
            size="small"
            sx={{
              backgroundColor: colors.bg, color: colors.text,
              fontWeight: 600, fontSize: '0.7rem', height: 22, borderRadius: '4px',
            }}
          />
        );
      },
    });

    cols.push({
      key: 'Status',
      label: 'Status',
      minWidth: 90,
      render: (r) => <StatusChip status={r.Status} type="user" />,
    });

    if (showLastLogin) {
      cols.push({
        key: 'Last_Login_At',
        label: 'Last Login',
        minWidth: 150,
        sortable: true,
        sortKey: 'last_login_at',
        render: (r) => {
          const hasLogin = !!r.Last_Login_At;
          return (
            <Typography
              variant="body2"
              sx={{
                fontSize: '0.8125rem',
                color: hasLogin ? COLORS.textSecondary : COLORS.textDisabled,
                fontStyle: hasLogin ? 'normal' : 'italic',
              }}
            >
              {formatLastLogin(r.Last_Login_At)}
            </Typography>
          );
        },
      });
    }

    cols.push({
      key: 'actions',
      label: '',
      minWidth: 60,
      sx: { textAlign: 'right' },
      cellSx: { textAlign: 'right' },
      render: (r) => (
        <IconButton
          size="small"
          aria-label={`Actions for ${r.Full_Name}`}
          sx={{ p: 0.5, color: COLORS.textSecondary, '&:hover': { color: COLORS.textPrimary, bgcolor: COLORS.hover } }}
          onClick={(e) => { e.stopPropagation(); setMenuAnchor(e.currentTarget); setMenuUser(r); }}
        >
          <MoreVertIcon fontSize="small" />
        </IconButton>
      ),
    });

    return cols;
  }, [isMobile, isTablet, showEmployeeId, showDept, showLastLogin]);

  // ── Render ───────────────────────────────────────────────────────────────────

  const confirmProps = getConfirmProps();

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>

      {/* ── Page Header ──────────────────────────────────────────────────────── */}
      <PageHeader
        title="Users"
        subtitle="Manage administrators, operators, and system access"
        actionLabel="Add User"
        onAction={openAddDialog}
      />

      {/* ── Alerts ────────────────────────────────────────────────────────────── */}
      {error && (
        <Alert severity="error" sx={{ mb: 1, flexShrink: 0 }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}
      {successMsg && (
        <Alert severity="success" sx={{ mb: 1, flexShrink: 0 }} onClose={() => setSuccessMsg('')}>
          {successMsg}
        </Alert>
      )}

      {/* ── KPI Tiles ─────────────────────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', gap: 1, mb: 1.5, flexShrink: 0 }}>
        {[
          { icon: <PeopleIcon sx={{ fontSize: 20 }} />, value: totalCount, label: 'Total Users', color: COLORS.primary },
          { icon: <ActivateIcon sx={{ fontSize: 20 }} />, value: kpiCounts.active, label: 'Active Users', color: COLORS.success },
          { icon: <LockIcon sx={{ fontSize: 20 }} />, value: kpiCounts.locked, label: 'Locked Accounts', color: COLORS.error },
          { icon: <VpnKeyIcon sx={{ fontSize: 20 }} />, value: kpiCounts.passwordExpiring, label: 'Password Expiring', color: COLORS.warning },
        ].map((kpi) => (
          <Paper
            key={kpi.label}
            variant="outlined"
            sx={{
              flex: '1 1 0',
              minWidth: 130,
              p: 1.25,
              display: 'flex',
              alignItems: 'center',
              gap: 1.25,
              borderColor: COLORS.border,
              borderRadius: `${BORDER_RADIUS.sm}px`,
            }}
          >
            <Box sx={{ color: kpi.color, display: 'flex', opacity: 0.8 }}>{kpi.icon}</Box>
            <Box>
              <Typography variant="h4" sx={{ fontWeight: 700, color: kpi.color, fontSize: '1.25rem', lineHeight: 1.2 }}>
                {kpi.value}
              </Typography>
              <Typography variant="caption" sx={{ color: COLORS.textSecondary, fontWeight: 500, fontSize: '0.68rem', lineHeight: 1 }}>
                {kpi.label}
              </Typography>
            </Box>
          </Paper>
        ))}
      </Box>

      {/* ── Search + Filter toolbar ──────────────────────────────────────────── */}
      <Box sx={{ flexShrink: 0, mb: 1 }}>
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: showFilters ? 1 : 0 }}>
          <TextField
            size="small"
            placeholder="Search by name, username, or ID"
            value={search}
            onChange={handleSearchChange}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
            }}
            sx={{ flex: 1, maxWidth: 380 }}
            inputProps={{ 'aria-label': 'Search users' }}
          />
          <Button
            size="small"
            variant={showFilters ? 'contained' : 'outlined'}
            startIcon={<FilterListIcon sx={{ fontSize: 15 }} />}
            onClick={() => setShowFilters(p => !p)}
            endIcon={showFilters ? <ExpandLessIcon sx={{ fontSize: 14 }} /> : <ExpandMoreIcon sx={{ fontSize: 14 }} />}
            sx={{ fontSize: '0.72rem', borderRadius: 1.5, whiteSpace: 'nowrap' }}
          >
            Filters {hasActiveFilters ? `(${activeFilterChips.length})` : ''}
          </Button>
          {hasActiveFilters && (
            <Button
              size="small"
              variant="text"
              startIcon={<ClearIcon sx={{ fontSize: 14 }} />}
              onClick={clearAllFilters}
              sx={{ fontSize: '0.7rem', color: COLORS.textSecondary, borderRadius: 1.5, whiteSpace: 'nowrap' }}
            >
              Clear All
            </Button>
          )}
          <Box sx={{ flex: 1 }} />
          <Tooltip title="Refresh">
            <IconButton size="small" onClick={fetchUsers} sx={{ p: 0.5 }} aria-label="Refresh users">
              <RefreshIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Export CSV">
            <IconButton size="small" onClick={handleExport} sx={{ p: 0.5 }} aria-label="Export to CSV">
              <ExportIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </Tooltip>
        </Box>

        {/* Collapsible filter panel */}
        <Collapse in={showFilters}>
          <Paper
            elevation={0}
            sx={{
              p: 1.5,
              borderRadius: `${BORDER_RADIUS.sm}px`,
              border: `1px solid ${COLORS.border}`,
              bgcolor: '#FAFBFC',
              display: 'flex',
              gap: 1.25,
              flexWrap: 'wrap',
              alignItems: 'center',
            }}
          >
            <FormControl size="small" sx={{ minWidth: 150 }}>
              <TextField select label="Role" value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); setPage(0); }} size="small">
                <MenuItem value="all">All Roles</MenuItem>
                {ROLE_OPTIONS.map(r => <MenuItem key={r.value} value={r.value}>{r.label}</MenuItem>)}
              </TextField>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 140 }}>
              <TextField select label="Status" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }} size="small">
                <MenuItem value="all">All Statuses</MenuItem>
                <MenuItem value="Active">Active</MenuItem>
                <MenuItem value="Inactive">Inactive</MenuItem>
                <MenuItem value="Locked">Locked</MenuItem>
                <MenuItem value="Password Change Required">Password Change Required</MenuItem>
              </TextField>
            </FormControl>
          </Paper>
        </Collapse>

        {/* Active filter chips */}
        {hasActiveFilters && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mt: 0.75, flexWrap: 'wrap' }}>
            {activeFilterChips.map(chip => (
              <Chip
                key={chip.key}
                label={chip.label}
                size="small"
                onDelete={() => removeFilter(chip.key)}
                sx={{ height: 22, fontSize: '0.68rem', fontWeight: 500 }}
              />
            ))}
          </Box>
        )}
      </Box>

      {/* ── Table ─────────────────────────────────────────────────────────────── */}
      <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        {loading ? (
          <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Typography variant="body2" color="text.secondary">Loading users...</Typography>
          </Box>
        ) : rows.length === 0 && !hasActiveFilters && !search ? (
          <EmptyState
            icon={<PeopleIcon sx={{ fontSize: 48 }} />}
            title="No users found"
            message="Get started by adding your first system user."
            actionLabel="Add User"
            onAction={openAddDialog}
          />
        ) : (
          <DataTable
            columns={columns}
            rows={rows}
            keyField="User_ID"
            loading={false}
            totalCount={totalCount}
            page={page}
            pageSize={pageSize}
            onPageChange={handlePageChange}
            onPageSizeChange={handlePageSizeChange}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onRowClick={(r) => openDrawer(r)}
            emptyMessage={hasActiveFilters || search ? 'No users match your search or filters' : 'No users yet'}
            hideToolbar
            sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}
          />
        )}
      </Box>

      {/* ── Overflow Action Menu ──────────────────────────────────────────────── */}
      <Box
        component="span"
        sx={{ display: 'none' }}
        ref={(el) => {
          if (el) el._anchorEl = menuAnchor;
        }}
      />
      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={() => { setMenuAnchor(null); setMenuUser(null); }}
        PaperProps={{ sx: { minWidth: 180, boxShadow: SHADOWS.menu, borderRadius: `${BORDER_RADIUS.md}px` } }}
      >
        <MenuItem onClick={() => { openEditDialog(menuUser); setMenuAnchor(null); setMenuUser(null); }}>
          <EditIcon fontSize="small" sx={{ mr: 1.5, color: COLORS.textSecondary }} /> Edit
        </MenuItem>
        <MenuItem onClick={() => { setResetDialog({ open: true, user: menuUser, tempPassword: '' }); setMenuAnchor(null); setMenuUser(null); }}>
          <ResetIcon fontSize="small" sx={{ mr: 1.5, color: COLORS.textSecondary }} /> Reset Password
        </MenuItem>
        {menuUser?.Status === 'Active' && (
          <MenuItem onClick={() => { setConfirmDialog({ open: true, action: 'deactivate', user: menuUser }); setMenuAnchor(null); setMenuUser(null); }}>
            <BlockIcon fontSize="small" sx={{ mr: 1.5, color: COLORS.warning }} /> Deactivate
          </MenuItem>
        )}
        {menuUser?.Status === 'Locked' && (
          <MenuItem onClick={() => { setConfirmDialog({ open: true, action: 'unlock', user: menuUser }); setMenuAnchor(null); setMenuUser(null); }}>
            <ActivateIcon fontSize="small" sx={{ mr: 1.5, color: COLORS.success }} /> Unlock
          </MenuItem>
        )}
        {menuUser?.Status !== 'Active' && menuUser?.Status !== 'Locked' && (
          <MenuItem onClick={() => { setConfirmDialog({ open: true, action: 'activate', user: menuUser }); setMenuAnchor(null); setMenuUser(null); }}>
            <ActivateIcon fontSize="small" sx={{ mr: 1.5, color: COLORS.success }} /> Activate
          </MenuItem>
        )}
        <Divider />
        <MenuItem
          onClick={() => { setConfirmDialog({ open: true, action: 'delete', user: menuUser }); setMenuAnchor(null); setMenuUser(null); }}
          sx={{ color: COLORS.error }}
        >
          <DeleteIcon fontSize="small" sx={{ mr: 1.5 }} /> Delete
        </MenuItem>
      </Menu>

      {/* ── User Detail Drawer ────────────────────────────────────────────────── */}
      <Drawer
        anchor="right"
        open={drawerOpen}
        onClose={closeDrawer}
        PaperProps={{ sx: { width: { xs: '100vw', sm: 400 }, p: 0 } }}
        aria-label="User detail drawer"
      >
        {drawerLoading ? (
          <Box sx={{ p: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
              <Typography variant="h3">User Details</Typography>
              <IconButton onClick={closeDrawer} aria-label="Close drawer" size="small"><CloseIcon /></IconButton>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
              <Avatar sx={{ width: 48, height: 48, bgcolor: COLORS.border }} />
              <Box sx={{ flex: 1 }}>
                <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>Loading...</Typography>
              </Box>
            </Box>
            {[...Array(6)].map((_, i) => (
              <Box key={i} sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: `1px solid ${COLORS.borderLight}` }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.75rem' }}>Loading</Typography>
                <Typography variant="body2" sx={{ fontSize: '0.8125rem' }}>&nbsp;</Typography>
              </Box>
            ))}
          </Box>
        ) : drawerUser ? (
          <>
            {/* Drawer header */}
            <Box sx={{ p: 2.5, borderBottom: `1px solid ${COLORS.borderLight}`, bgcolor: '#F8FAFC' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
                <Typography variant="overline" sx={{ fontSize: '0.65rem', fontWeight: 700, color: COLORS.textSecondary, letterSpacing: '0.08em' }}>
                  User Detail
                </Typography>
                <IconButton onClick={closeDrawer} aria-label="Close drawer" size="small" sx={{ p: 0.5 }}>
                  <CloseIcon sx={{ fontSize: 18 }} />
                </IconButton>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Avatar
                  sx={{
                    width: 44, height: 44,
                    bgcolor: COLORS.primaryBg,
                    color: COLORS.primary,
                    fontWeight: 700,
                    fontSize: '1rem',
                    border: `2px solid ${COLORS.border}`,
                  }}
                >
                  {(drawerUser.Full_Name || '').split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase()}
                </Avatar>
                <Box>
                  <Typography variant="h6" sx={{ fontWeight: 700, fontSize: '0.9rem', lineHeight: 1.2 }}>
                    {drawerUser.Full_Name}
                  </Typography>
                  <Typography variant="caption" sx={{ color: COLORS.textSecondary, fontSize: '0.75rem' }}>
                    @{drawerUser.Username}
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 0.75, mt: 0.5 }}>
                    <Chip
                      label={ROLE_LABELS[drawerUser.Role] || drawerUser.Role}
                      size="small"
                      sx={{
                        height: 20, fontSize: '0.65rem', fontWeight: 600, borderRadius: '4px',
                        bgcolor: (ROLE_CHIP_COLORS[ROLE_LABELS[drawerUser.Role]] || { bg: '#F5F5F5' }).bg,
                        color: (ROLE_CHIP_COLORS[ROLE_LABELS[drawerUser.Role]] || { text: '#757575' }).text,
                      }}
                    />
                    <StatusChip status={drawerUser.Status} type="user" />
                  </Box>
                </Box>
              </Box>
            </Box>

            {/* Detail fields */}
            <Box sx={{ p: 2.5 }}>
              {[
                { label: 'Employee ID', value: drawerUser.Employee_ID || '—' },
                { label: 'User ID', value: drawerUser.User_ID },
                { label: 'Email', value: drawerUser.Email || '—' },
                { label: 'Phone', value: drawerUser.Phone || '—' },
                { label: 'Department', value: drawerUser.Department || '—' },
                { label: 'Designation', value: drawerUser.Designation || '—' },
                { label: 'Last Login', value: formatLastLogin(drawerUser.Last_Login_At) },
                { label: 'Created', value: formatDateFull(drawerUser.Created_At) },
                { label: 'Created By', value: drawerUser.Created_By_Name || `User #${drawerUser.Created_By}` || '—' },
              ].map(({ label, value }) => (
                <Box key={label} sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: `1px solid ${COLORS.borderLight}` }}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.75rem', fontWeight: 500 }}>{label}</Typography>
                  <Typography variant="body2" sx={{ fontSize: '0.8125rem', fontWeight: 500, color: COLORS.textPrimary, textAlign: 'right', maxWidth: '55%', wordBreak: 'break-word' }}>{value}</Typography>
                </Box>
              ))}
            </Box>

            <Divider />

            {/* Quick actions */}
            <Box sx={{ p: 2.5 }}>
              <Typography variant="overline" sx={{ fontSize: '0.6rem', fontWeight: 700, color: COLORS.textSecondary, letterSpacing: '0.08em', mb: 1.5, display: 'block' }}>
                Quick Actions
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Button fullWidth variant="outlined" startIcon={<EditIcon />} onClick={() => { openEditDialog(drawerUser); closeDrawer(); }} aria-label="Edit user" sx={{ justifyContent: 'flex-start', textTransform: 'none', fontSize: '0.8125rem' }}>
                  Edit User
                </Button>
                <Button fullWidth variant="outlined" startIcon={<ResetIcon />} onClick={() => { setResetDialog({ open: true, user: drawerUser, tempPassword: '' }); }} aria-label="Reset password" sx={{ justifyContent: 'flex-start', textTransform: 'none', fontSize: '0.8125rem' }}>
                  Reset Password
                </Button>
                {drawerUser.Status === 'Active' ? (
                  <Button fullWidth variant="outlined" color="warning" startIcon={<BlockIcon />}
                    onClick={() => setConfirmDialog({ open: true, action: 'deactivate', user: drawerUser })}
                    aria-label="Deactivate user" sx={{ justifyContent: 'flex-start', textTransform: 'none', fontSize: '0.8125rem' }}>
                    Deactivate
                  </Button>
                ) : (
                  <Button fullWidth variant="outlined" color="success" startIcon={<ActivateIcon />}
                    onClick={() => setConfirmDialog({ open: true, action: 'activate', user: drawerUser })}
                    aria-label="Activate user" sx={{ justifyContent: 'flex-start', textTransform: 'none', fontSize: '0.8125rem' }}>
                    Activate
                  </Button>
                )}
                <Button fullWidth variant="outlined" color="error" startIcon={<DeleteIcon />}
                  onClick={() => setConfirmDialog({ open: true, action: 'delete', user: drawerUser })}
                  aria-label="Delete user" sx={{ justifyContent: 'flex-start', textTransform: 'none', fontSize: '0.8125rem' }}>
                  Delete User
                </Button>
              </Box>
            </Box>
          </>
        ) : (
          <Box sx={{ p: 3 }}>
            <Typography color="text.secondary">Failed to load user details.</Typography>
          </Box>
        )}
      </Drawer>

      {/* ── Add / Edit Dialog ─────────────────────────────────────────────────── */}
      <Dialog open={dialogOpen} onClose={() => { if (!saving) setDialogOpen(false); }} maxWidth="sm" fullWidth aria-labelledby="user-dialog-title">
        <DialogTitle id="user-dialog-title" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          {dialogMode === 'add' ? 'Add User' : 'Edit User'}
          <IconButton size="small" onClick={() => setDialogOpen(false)} disabled={saving} aria-label="Close"><CloseIcon fontSize="small" /></IconButton>
        </DialogTitle>
        <Divider />
        <DialogContent>
          {dialogError && (
            <Alert severity="error" sx={{ mb: 2 }} onClose={() => setDialogError('')}>{dialogError}</Alert>
          )}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 0.5 }}>
            <FormCard title="Personal Details" subtitle="Employee information">
              <Grid container spacing={1.5}>
                <Grid item xs={12} sm={6}><TextField label="Employee ID" value={form.employeeId} onChange={e => setForm(f => ({ ...f, employeeId: e.target.value }))} required={dialogMode === 'add'} error={!!formErrors.employeeId} helperText={formErrors.employeeId} size="small" fullWidth /></Grid>
                <Grid item xs={12} sm={6}><TextField label="Full Name" value={form.fullName} onChange={e => setForm(f => ({ ...f, fullName: e.target.value }))} required error={!!formErrors.fullName} helperText={formErrors.fullName} size="small" fullWidth /></Grid>
                <Grid item xs={12} sm={6}><TextField label="Email" type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} error={!!formErrors.email} helperText={formErrors.email} size="small" fullWidth /></Grid>
                <Grid item xs={12} sm={6}><TextField label="Phone" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} error={!!formErrors.phone} helperText={formErrors.phone} size="small" fullWidth /></Grid>
                <Grid item xs={12} sm={6}><TextField label="Department" value={form.department} onChange={e => setForm(f => ({ ...f, department: e.target.value }))} size="small" fullWidth /></Grid>
                <Grid item xs={12} sm={6}><TextField label="Designation" value={form.designation} onChange={e => setForm(f => ({ ...f, designation: e.target.value }))} size="small" fullWidth /></Grid>
              </Grid>
            </FormCard>
            <FormCard title="Login" subtitle="Account credentials">
              <Grid container spacing={1.5}>
                <Grid item xs={12} sm={dialogMode === 'add' ? 6 : 12}>
                  <TextField label="Username" value={form.username} onChange={e => setForm(f => ({ ...f, username: e.target.value }))} required={dialogMode === 'add'} disabled={dialogMode === 'edit'} error={!!formErrors.username} helperText={formErrors.username} size="small" fullWidth />
                </Grid>
                {dialogMode === 'add' && (
                  <>
                    <Grid item xs={12} sm={6}><TextField label="Password" type="password" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} required error={!!formErrors.password} helperText={formErrors.password} size="small" fullWidth /></Grid>
                    <Grid item xs={12} sm={6}><TextField label="Confirm Password" type="password" value={form.confirmPassword} onChange={e => setForm(f => ({ ...f, confirmPassword: e.target.value }))} required error={!!formErrors.confirmPassword} helperText={formErrors.confirmPassword} size="small" fullWidth /></Grid>
                  </>
                )}
              </Grid>
              {dialogMode === 'edit' && (
                <Box sx={{ mt: 0.5 }}>
                  <Button variant="outlined" startIcon={<ResetIcon />} size="small" onClick={() => setResetDialog({ open: true, user: rows.find(r => r.User_ID === form.User_ID) || null, tempPassword: '' })} aria-label="Reset password for this user">
                    Reset Password
                  </Button>
                </Box>
              )}
            </FormCard>
            <FormCard title="Role & Status">
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <TextField select label="Role" value={form.role} onChange={e => { setForm(f => ({ ...f, role: e.target.value })); setDialogError(''); }} required error={!!formErrors.role} helperText={formErrors.role} size="small" fullWidth>
                  {ROLE_OPTIONS.map(r => <MenuItem key={r.value} value={r.value}>{r.label}</MenuItem>)}
                </TextField>
                {dialogMode === 'edit' && form.role !== originalRole && (
                  <TextField type="password" label="Enter your password to authorize role change" value={signaturePassword} onChange={e => setSignaturePassword(e.target.value)} fullWidth size="small" required />
                )}
                {dialogMode === 'edit' && (
                  <TextField select label="Status" value={form.isActive ? 'Active' : 'Inactive'} onChange={e => setForm(f => ({ ...f, isActive: e.target.value === 'Active' }))} size="small" fullWidth>
                    <MenuItem value="Active">Active</MenuItem>
                    <MenuItem value="Inactive">Inactive</MenuItem>
                  </TextField>
                )}
              </Box>
            </FormCard>
          </Box>
        </DialogContent>
        <Divider />
        <DialogActions sx={{ px: 3, pb: 1.5, gap: 1 }}>
          <Button onClick={() => setDialogOpen(false)} disabled={saving} color="inherit" sx={{ minHeight: 36 }}>Cancel</Button>
          <Button variant="contained" onClick={handleSave} disabled={saving} sx={{ minHeight: 36 }} aria-label={saving ? 'Saving' : 'Save user'}>
            {saving ? 'Saving\u2026' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── Reset Password Dialog ─────────────────────────────────────────────── */}
      <Dialog open={resetDialog.open} onClose={() => { setResetDialog({ open: false, user: null, tempPassword: '' }); setResetSignaturePassword(''); }} maxWidth="xs" fullWidth aria-labelledby="reset-dialog-title">
        <DialogTitle id="reset-dialog-title" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          Reset Password
          <IconButton size="small" onClick={() => { setResetDialog({ open: false, user: null, tempPassword: '' }); setResetSignaturePassword(''); }} aria-label="Close"><CloseIcon fontSize="small" /></IconButton>
        </DialogTitle>
        <Divider />
        <DialogContent>
          {resetDialog.tempPassword ? (
            <Box sx={{ mt: 1 }}>
              <Alert severity="success" sx={{ mb: 2 }}>Password has been reset successfully.</Alert>
              <Typography variant="body2" gutterBottom>
                Temporary password for <strong>{resetDialog.user?.Username}</strong>:
              </Typography>
              <Box sx={{ p: 2, bgcolor: 'grey.100', borderRadius: 1, fontFamily: 'monospace', fontSize: '1.1rem', textAlign: 'center', mb: 2 }}>
                {resetDialog.tempPassword}
              </Box>
              <Typography variant="caption" color="text.secondary">
                The user will be required to change this password on next login.
              </Typography>
            </Box>
          ) : (
            <Box sx={{ mt: 1 }}>
              <Typography variant="body2" gutterBottom>
                Reset password for <strong>{resetDialog.user?.Full_Name}</strong>?
              </Typography>
              <Typography variant="caption" color="text.secondary">
                A temporary password will be generated. The user must change it on next login.
              </Typography>
              <TextField type="password" label="Enter your password to authorize" value={resetSignaturePassword} onChange={e => setResetSignaturePassword(e.target.value)} fullWidth size="small" sx={{ mt: 2 }} required />
            </Box>
          )}
        </DialogContent>
        <Divider />
        <DialogActions sx={{ px: 3, pb: 1.5, gap: 1 }}>
          {resetDialog.tempPassword ? (
            <Button variant="contained" onClick={() => { setResetDialog({ open: false, user: null, tempPassword: '' }); setResetSignaturePassword(''); }} sx={{ minHeight: 36 }}>Done</Button>
          ) : (
            <>
              <Button onClick={() => { setResetDialog({ open: false, user: null, tempPassword: '' }); setResetSignaturePassword(''); }} disabled={resetting} color="inherit" sx={{ minHeight: 36 }}>Cancel</Button>
              <Button variant="contained" onClick={handleResetPassword} disabled={resetting || !resetSignaturePassword} sx={{ minHeight: 36 }} aria-label={resetting ? 'Resetting password' : 'Reset password'}>
                {resetting ? 'Resetting\u2026' : 'Reset Password'}
              </Button>
            </>
          )}
        </DialogActions>
      </Dialog>

      {/* ── Confirmation Dialog ───────────────────────────────────────────────── */}
      <ConfirmationDialog
        open={confirmDialog.open}
        title={confirmProps.title}
        message={confirmProps.message}
        severity={confirmProps.severity}
        confirmLabel={confirmProps.confirmLabel}
        onConfirm={handleConfirmAction}
        onCancel={() => setConfirmDialog({ open: false, action: null, user: null })}
        loading={confirmLoading}
      />
    </Box>
  );
}
