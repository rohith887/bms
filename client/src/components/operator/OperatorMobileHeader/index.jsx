/**
 * OperatorMobileHeader
 *
 * Operator-only transparent header shown on mobile viewports during scanning.
 * Completely independent of Manager Mobile components (MobileShell, MobileHeader,
 * MobileDrawer). Shares zero imports with the mobile companion.
 *
 * Visual: transparent AppBar floating over the ImmersiveScanner camera feed.
 * Layout: hamburger (opens existing Sidebar) | logos | avatar / account menu.
 *
 * This component is rendered by PortalLayout when ALL of:
 *   - isMobile === true  (viewport < md breakpoint)
 *   - isScannerOpen === true
 */
import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AppBar, Toolbar, IconButton, Box, Divider, Avatar,
  Menu, MenuItem, Typography,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import PersonIcon from '@mui/icons-material/Person';
import LogoutIcon from '@mui/icons-material/Logout';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';

const ROLE_INITIALS = {
  Administrator: 'A',
  Manager:       'M',
  Loader:        'L',
  Unloader:      'U',
  Cleaner:       'C',
  QA_Inspector:  'Q',
};

const getRoleInitial = (role) =>
  ROLE_INITIALS[role] || role?.charAt(0)?.toUpperCase() || 'U';

export default function OperatorMobileHeader({ onMenuToggle, user, onLogout }) {
  const navigate = useNavigate();
  const [menuAnchor, setMenuAnchor] = useState(null);

  const handleLogout = useCallback(() => {
    setMenuAnchor(null);
    onLogout?.();
    navigate('/login', { replace: true });
  }, [onLogout, navigate]);

  return (
    <AppBar
      position="fixed"
      elevation={0}
      sx={{
        bgcolor: 'rgba(0,0,0,0.45)',
        backdropFilter: 'blur(6px)',
        borderBottom: 'none',
        zIndex: (theme) => theme.zIndex.appBar,
      }}
    >
      <Toolbar
        sx={{
          minHeight: '64px !important',
          px: { xs: 1.5, sm: 2 },
          justifyContent: 'space-between',
        }}
      >
        {/* LEFT — Hamburger + Logos */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <IconButton
            onClick={onMenuToggle}
            aria-label="Toggle sidebar"
            sx={{
              width: 40,
              height: 40,
              color: '#fff',
              '&:hover': { bgcolor: 'rgba(255,255,255,0.12)' },
            }}
          >
            <MenuIcon sx={{ fontSize: 22 }} />
          </IconButton>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box
              component="img"
              src="/Biocon_Logo.svg.png"
              alt="Biocon"
              sx={{
                height: 37,
                width: 'auto',
                objectFit: 'contain',
                filter: 'brightness(0) invert(1)',
                flexShrink: 0,
              }}
            />
            <Divider
              orientation="vertical"
              flexItem
              sx={{ mx: 0.5, borderColor: 'rgba(255,255,255,0.35)' }}
            />
            <Box
              component="img"
              src="/pams.png"
              alt="PAMS"
              sx={{
                height: 39,
                width: 'auto',
                objectFit: 'contain',
                filter: 'brightness(0) invert(1)',
                flexShrink: 0,
              }}
            />
          </Box>
        </Box>

        {/* RIGHT — Avatar + Account Menu */}
        {user && (
          <Box
            onClick={(e) => setMenuAnchor(e.currentTarget)}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              cursor: 'pointer',
              borderRadius: 1.5,
              px: 1,
              py: 0.5,
              '&:hover': { bgcolor: 'rgba(255,255,255,0.12)' },
            }}
          >
            <Avatar
              sx={{
                width: 36,
                height: 36,
                bgcolor: '#fff',
                color: '#212529',
                fontWeight: 700,
                fontSize: '16px',
                lineHeight: 1,
              }}
            >
              {getRoleInitial(user.role)}
            </Avatar>
            <KeyboardArrowDownIcon
              sx={{ fontSize: 18, color: 'rgba(255,255,255,0.7)', display: { xs: 'none', sm: 'block' } }}
            />
          </Box>
        )}

        <Menu
          anchorEl={menuAnchor}
          open={Boolean(menuAnchor)}
          onClose={() => setMenuAnchor(null)}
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
                  color: '#fff',
                  fontWeight: 700,
                  fontSize: '16px',
                  lineHeight: 1,
                }}
              >
                {getRoleInitial(user.role)}
              </Avatar>
              <Box>
                <Typography sx={{ fontWeight: 600, fontSize: '0.82rem', color: 'text.primary' }}>
                  {user.fullName}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
                  {user.role?.replace('_', ' ') || 'Operator'}
                </Typography>
              </Box>
            </Box>
          </MenuItem>
          <Divider sx={{ my: 0.5 }} />
          <MenuItem onClick={handleLogout} sx={{ gap: 1.25, py: 1 }}>
            <LogoutIcon sx={{ fontSize: 18 }} />
            <Typography sx={{ fontSize: '0.82rem' }}>Logout</Typography>
          </MenuItem>
        </Menu>
      </Toolbar>
    </AppBar>
  );
}
