import { useState, useCallback } from 'react';
import { Box } from '@mui/material';
import { Outlet, useLocation } from 'react-router-dom';
import MobileHeader from '../components/MobileHeader';
import MobileDrawer from '../components/MobileDrawer';
import Footer from '../../components/layout/Footer';
import { COLORS } from '../../theme/tokens';

// Scanner page is fullscreen — header floats over it instead of pushing content down.
// Footer is also hidden on the scanner to maximise camera real-estate.
const FULLSCREEN_PAGES = ['/mobile/scan'];

export default function MobileShell() {
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const isFullscreen = FULLSCREEN_PAGES.includes(location.pathname);

  const openDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: '100vh',
        bgcolor: COLORS.background,
        fontFamily: '"Manrope","Roboto","Helvetica",sans-serif',
      }}
    >
      {/* Header always renders — transparent + floating on the scan page */}
      <MobileHeader onMenuClick={openDrawer} transparent={isFullscreen} />

      <MobileDrawer open={drawerOpen} onClose={closeDrawer} />

      <Box
        component="main"
        sx={{
          flex: 1,
          // Fullscreen (scanner): content sits under the floating header from top:0.
          // All other pages: content starts below the 64px fixed header.
          pt: isFullscreen ? 0 : '64px',
          overflowY: 'auto',
          WebkitOverflowScrolling: 'touch',
        }}
      >
        <Outlet />
      </Box>

      {/* Footer — hidden on scanner page to preserve full-screen camera */}
      {!isFullscreen && <Footer />}
    </Box>
  );
}
