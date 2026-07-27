import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AppBar, Toolbar, Typography, IconButton, Badge, Box, Divider,
  useTheme, Menu, MenuItem, Avatar,
} from '@mui/material';
import ROLES from '../../../constants/roles';
import { BiMenu } from 'react-icons/bi';
import LogoutIcon from '@mui/icons-material/Logout';
import NotificationsIcon from '@mui/icons-material/Notifications';
import PersonIcon from '@mui/icons-material/Person';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';

const ROLE_INITIALS = {
  [ROLES.ADMINISTRATOR]: 'A',
  [ROLES.MANAGER]: 'M',
  [ROLES.LOADER]: 'L',
  [ROLES.UNLOADER]: 'U',
  [ROLES.CLEANER]: 'C',
  [ROLES.QA_INSPECTOR]: 'Q',
};

const getRoleInitial = (role) => ROLE_INITIALS[role] || role?.charAt(0)?.toUpperCase() || 'U';

const ROLE_DASHBOARDS = {
  Administrator: '/admin/dashboard',
  Manager: '/manager/dashboard',
  Loader: '/loader/dashboard',
  Unloader: '/unloader/dashboard',
  Cleaner: '/cleaner/dashboard',
  QA_Inspector: '/qa/dashboard',
};

export default function Header({ onMenuToggle, user, alertCount = 0, onLogout }) {
  const theme = useTheme();
  const navigate = useNavigate();
  const [userMenuAnchor, setUserMenuAnchor] = useState(null);

  const handleLogout = useCallback(() => {
    setUserMenuAnchor(null);
    onLogout?.();
    navigate('/login', { replace: true });
  }, [onLogout, navigate]);

  return (
    <AppBar
      position="fixed"
      color="inherit"
      elevation={0}
      sx={{
        borderBottom: '1px solid',
        borderColor: 'divider',
        bgcolor: 'background.paper',
        zIndex: theme.zIndex.drawer + 1,
      }}
    >
      <Toolbar sx={{ minHeight: 64, px: { xs: 2, sm: 2.5 }, justifyContent: 'space-between' }}>
        {/* LEFT — Menu toggle + Logos */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5 }}>
          <IconButton
            onClick={onMenuToggle}
            aria-label="Toggle sidebar"
            sx={{ width: 40, height: 40, color: 'text.primary', '&:hover': { bgcolor: 'action.hover' } }}
          >
            <BiMenu style={{ fontSize: 22 }} />
          </IconButton>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box component="img" src="/Biocon_Logo.svg.png" alt="Biocon" sx={{ height: 37, width: 'auto', objectFit: 'contain' }} />
            <Divider orientation="vertical" flexItem sx={{ mx: 0.5, borderColor: 'divider' }} />
            <Box component="img" src="/pams.png" alt="PAMS" sx={{ height: 39, width: 'auto', objectFit: 'contain' }} />
          </Box>
        </Box>

        {/* RIGHT — Notifications + User */}
        {user && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            {(user.role === 'Administrator' || user.role === 'Manager') && (
              <IconButton
                size="small"
                aria-label={`${alertCount} unread alerts`}
                onClick={() => navigate('/admin/alerts')}
                sx={{ '&:hover': { bgcolor: 'action.hover' } }}
              >
                <Badge badgeContent={alertCount} color="error" max={99}>
                  <NotificationsIcon sx={{ fontSize: 20, color: 'text.secondary' }} />
                </Badge>
              </IconButton>
            )}

            {/* User */}
            <Box
              onClick={(e) => setUserMenuAnchor(e.currentTarget)}
              sx={{ display: 'flex', alignItems: 'center', gap: 1, cursor: 'pointer', borderRadius: 1.5, px: 1, py: 0.5, '&:hover': { bgcolor: 'action.hover' } }}
            >
              <Avatar
                sx={{
                  width: 36,
                  height: 36,
                  bgcolor: '#212529',
                  color: '#FFFFFF',
                  fontFamily: '"Manrope","Roboto","Helvetica",Arial,sans-serif',
                  fontWeight: 700,
                  fontSize: '16px',
                  lineHeight: 1,
                }}
              >
                {getRoleInitial(user.role)}
              </Avatar>
              <Typography sx={{ fontSize: '0.82rem', fontWeight: 500, display: { xs: 'none', sm: 'block' } }}>
                {user.fullName || user.username}
              </Typography>
              <KeyboardArrowDownIcon sx={{ fontSize: 18, color: 'text.secondary', display: { xs: 'none', sm: 'block' } }} />
            </Box>

            <Menu
              anchorEl={userMenuAnchor}
              open={Boolean(userMenuAnchor)}
              onClose={() => setUserMenuAnchor(null)}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
              transformOrigin={{ vertical: 'top', horizontal: 'right' }}
              slotProps={{ paper: { sx: { mt: 0.5, minWidth: 200, borderRadius: 2 } } }}
            >
              <MenuItem disabled sx={{ opacity: '1 !important', mb: 0.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                  <Avatar
                    sx={{
                      width: 36,
                      height: 36,
                      bgcolor: '#212529',
                      color: '#FFFFFF',
                      fontFamily: '"Manrope","Roboto","Helvetica",Arial,sans-serif',
                      fontWeight: 700,
                      fontSize: '16px',
                      lineHeight: 1,
                    }}
                  >
                    {getRoleInitial(user.role)}
                  </Avatar>
                  <Box>
                    <Typography sx={{ fontWeight: 600, fontSize: '0.82rem', color: 'text.primary' }}>{user.fullName}</Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>{user.role?.replace('_', ' ') || 'User'}</Typography>
                  </Box>
                </Box>
              </MenuItem>
              <Divider sx={{ my: 0.5 }} />
              <MenuItem onClick={() => { setUserMenuAnchor(null); navigate(ROLE_DASHBOARDS[user?.role] || '/login'); }} sx={{ gap: 1.25, py: 1 }}>
                <PersonIcon sx={{ fontSize: 18 }} />
                <Typography sx={{ fontSize: '0.82rem' }}>Profile</Typography>
              </MenuItem>
              <MenuItem onClick={handleLogout} sx={{ gap: 1.25, py: 1 }}>
                <LogoutIcon sx={{ fontSize: 18 }} />
                <Typography sx={{ fontSize: '0.82rem' }}>Logout</Typography>
              </MenuItem>
            </Menu>
          </Box>
        )}
      </Toolbar>
    </AppBar>
  );
}
