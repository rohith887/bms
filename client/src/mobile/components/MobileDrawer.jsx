import {
  Box, Drawer, Typography, Divider, List, ListItem,
  ListItemButton, ListItemIcon, ListItemText, Avatar,
} from '@mui/material';
import QrCodeScannerIcon from '@mui/icons-material/QrCodeScanner';
import PeopleIcon from '@mui/icons-material/People';
import HistoryIcon from '@mui/icons-material/History';
import LogoutIcon from '@mui/icons-material/Logout';
import { useNavigate, useLocation } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';

const NAV_ITEMS = [
  { label: 'Scan Bin',         path: '/mobile/scan',       Icon: QrCodeScannerIcon },
  { label: 'Delegations',      path: '/mobile/delegation',  Icon: PeopleIcon },
  { label: 'Recent Activity',  path: '/mobile/recent',      Icon: HistoryIcon },
];

const ROLE_INITIALS = {
  Manager:      'M',
  Administrator:'A',
  Loader:       'L',
  Unloader:     'U',
  Cleaner:      'C',
  QA_Inspector: 'Q',
};

export default function MobileDrawer({ open, onClose }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();

  const handleNav = (path) => { navigate(path); onClose(); };
  const handleLogout = async () => { await logout(); navigate('/login'); };

  const initial = ROLE_INITIALS[user?.role] || user?.fullName?.charAt(0)?.toUpperCase() || 'M';

  return (
    <Drawer
      anchor="left"
      open={open}
      onClose={onClose}
      PaperProps={{
        sx: {
          width: 264,
          display: 'flex',
          flexDirection: 'column',
          bgcolor: 'background.paper',
        },
      }}
    >
      {/* ── Brand header ──────────────────────────────────────── */}
      <Box
        sx={{
          px: 2,
          pt: 3,
          pb: 2.5,
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          borderBottom: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Box
          component="img"
          src="/Biocon_Logo.svg.png"
          alt="Biocon"
          sx={{ height: 28, width: 'auto', objectFit: 'contain' }}
        />
        <Divider orientation="vertical" flexItem sx={{ borderColor: 'divider' }} />
        <Box
          component="img"
          src="/pams.png"
          alt="PAMS"
          sx={{ height: 30, width: 'auto', objectFit: 'contain' }}
        />
      </Box>

      {/* ── Role label ────────────────────────────────────────── */}
      <Typography
        sx={{
          px: '18px',
          pt: 1.5,
          pb: 0.5,
          fontSize: '12px',
          fontWeight: 600,
          letterSpacing: '0.04em',
          textTransform: 'uppercase',
          color: '#343A40',
        }}
      >
        Manager Mobile
      </Typography>

      {/* ── Navigation ────────────────────────────────────────── */}
      <List disablePadding sx={{ flex: 1 }}>
        {NAV_ITEMS.map(({ label, path, Icon }) => {
          const isActive = location.pathname === path || location.pathname.startsWith(`${path}/`);
          return (
            <ListItem key={path} disablePadding>
              <ListItemButton
                selected={isActive}
                onClick={() => handleNav(path)}
                sx={{
                  height: 40,
                  px: '18px',
                  borderLeft: '3px solid',
                  borderColor: isActive ? 'primary.main' : 'transparent',
                  '&.Mui-selected': {
                    bgcolor: 'primary.main' + '08',
                    '&:hover': { bgcolor: 'primary.main' + '0F' },
                  },
                  '&:hover': { bgcolor: '#F8F9FA' },
                }}
              >
                <ListItemIcon
                  sx={{
                    minWidth: 28,
                    mr: 1,
                    color: isActive ? '#212529' : '#6C757D',
                    '& .MuiSvgIcon-root': { fontSize: 18 },
                  }}
                >
                  <Icon />
                </ListItemIcon>
                <ListItemText
                  primary={label}
                  primaryTypographyProps={{
                    fontSize: '14px',
                    fontWeight: isActive ? 600 : 500,
                    color: isActive ? '#212529' : '#495057',
                    noWrap: true,
                  }}
                />
              </ListItemButton>
            </ListItem>
          );
        })}
      </List>

      <Divider />

      {/* ── User + Logout ─────────────────────────────────────── */}
      <Box sx={{ py: 1 }}>
        {/* User identity row */}
        <Box sx={{ px: '18px', py: 1, display: 'flex', alignItems: 'center', gap: 1.25 }}>
          <Avatar
            sx={{
              width: 32,
              height: 32,
              bgcolor: '#212529',
              color: '#fff',
              fontSize: '13px',
              fontWeight: 700,
            }}
          >
            {initial}
          </Avatar>
          <Box sx={{ minWidth: 0 }}>
            <Typography noWrap sx={{ fontSize: '0.8rem', fontWeight: 600, color: 'text.primary' }}>
              {user?.fullName || user?.username || 'Manager'}
            </Typography>
            <Typography sx={{ fontSize: '0.68rem', color: 'text.secondary' }}>
              {user?.role?.replace('_', ' ') || 'Manager'}
            </Typography>
          </Box>
        </Box>

        {/* Logout */}
        <ListItem disablePadding>
          <ListItemButton
            onClick={handleLogout}
            sx={{
              height: 40,
              px: '18px',
              '&:hover': { bgcolor: '#F8F9FA' },
            }}
          >
            <ListItemIcon sx={{ minWidth: 28, mr: 1, color: '#6C757D', '& .MuiSvgIcon-root': { fontSize: 18 } }}>
              <LogoutIcon />
            </ListItemIcon>
            <ListItemText
              primary="Logout"
              primaryTypographyProps={{ fontSize: '14px', fontWeight: 500, color: '#495057' }}
            />
          </ListItemButton>
        </ListItem>
      </Box>
    </Drawer>
  );
}
