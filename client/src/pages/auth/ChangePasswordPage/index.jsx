import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Typography, Alert } from '@mui/material';
import AuthLayout from '../../../components/layout/AuthLayout';
import FormField from '../../../components/common/FormField';
import LoadingSpinner from '../../../components/common/LoadingSpinner';
import useAuth from '../../../hooks/useAuth';
import ERRORS from '../../../constants/errorMessages';
import { routePaths } from '../../../constants/routePaths';

const ROLE_DASHBOARDS = {
  Administrator: routePaths.ADMIN_DASHBOARD,
  Manager: routePaths.MANAGER_DASHBOARD,
  Loader: routePaths.LOADER_SCAN_LOAD,
  Unloader: routePaths.UNLOADER_SCAN_UNLOAD,
  Cleaner: routePaths.CLEANER_SCAN_CLEAN,
  QA_Inspector: routePaths.QA_SCAN_INSPECT,
};

export default function ChangePasswordPage() {
  const { user, changePassword } = useAuth();
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user?.mustChangePassword) {
      const target = user?.role ? ROLE_DASHBOARDS[user.role] || '/' : '/login';
      navigate(target, { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!currentPassword) { setError('Current password is required'); return; }
    if (!newPassword) { setError('New password is required'); return; }
    if (newPassword !== confirmPassword) { setError('Passwords do not match'); return; }

    setLoading(true);
    try {
      await changePassword({ currentPassword, newPassword });
      const target = user?.role ? ROLE_DASHBOARDS[user.role] : '/login';
      navigate(target, { replace: true });
    } catch (err) {
      const apiError = err.response?.data?.error;
      if (apiError?.code) {
        setError(ERRORS[apiError.code] || apiError.message);
      } else {
        setError(ERRORS.NETWORK_ERROR);
      }
    } finally {
      setLoading(false);
    }
  };

  if (!user?.mustChangePassword) return null;

  return (
    <AuthLayout>
      {loading && <LoadingSpinner fullScreen message="Updating password..." />}
      <Box component="form" onSubmit={handleSubmit} noValidate>
        <Typography variant="h2" align="center" gutterBottom>
          Change Password
        </Typography>
        <Typography variant="body2" align="center" color="text.secondary" sx={{ mb: 3 }}>
          Your password has been reset or expired. Please set a new password.
        </Typography>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <FormField
            name="currentPassword"
            label="Current Password"
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
            disabled={loading}
            autoComplete="current-password"
          />
          <FormField
            name="newPassword"
            label="New Password"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            disabled={loading}
            autoComplete="new-password"
          />
          <FormField
            name="confirmPassword"
            label="Confirm New Password"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            disabled={loading}
            autoComplete="new-password"
          />
          <Box
            component="button"
            type="submit"
            disabled={loading}
            sx={{
              mt: 1,
              minHeight: 56,
              backgroundColor: 'primary.main',
              color: 'primary.contrastText',
              border: 'none',
              borderRadius: 1,
              fontSize: '1rem',
              fontWeight: 600,
              cursor: 'pointer',
              '&:hover': { backgroundColor: 'primary.dark' },
              '&:disabled': { opacity: 0.6, cursor: 'not-allowed' },
            }}
          >
            {loading ? 'Updating...' : 'Change Password'}
          </Box>
        </Box>
      </Box>
    </AuthLayout>
  );
}
