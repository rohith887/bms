import { useState, useCallback } from 'react';
import { Box } from '@mui/material';
import Sidebar from '../Sidebar';
import Header from '../Header';
import Footer from '../Footer';
import ErrorBoundary from '../../common/ErrorBoundary';
import PageBreadcrumb from '../../common/PageBreadcrumb';
import { BreadcrumbProvider } from '../../../contexts/BreadcrumbContext';
import { useAlertContext } from '../../../contexts/AlertContext';

const MOBILE_BREAKPOINT = 900;

export default function PortalLayout({
  user,
  alertCount: propAlertCount,
  onLogout,
  children,
}) {
  const { unreadCount } = useAlertContext();
  const alertCount = propAlertCount ?? unreadCount;
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth >= MOBILE_BREAKPOINT);

  const handleSidebarToggle = useCallback(() => {
    setSidebarOpen((prev) => !prev);
  }, []);

  return (
    <BreadcrumbProvider>
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          height: '100vh',
          overflow: 'hidden',
          bgcolor: 'background.default',
        }}
      >
        <Header
          onMenuToggle={handleSidebarToggle}
          user={user}
          alertCount={alertCount}
          onLogout={onLogout}
        />

        <Box
          sx={{
            display: 'flex',
            flex: 1,
            minHeight: 0,
          }}
        >
          <Sidebar
            open={sidebarOpen}
            onToggle={handleSidebarToggle}
            userRole={user?.role}
          />

          <Box
            component="main"
            sx={{
              flex: 1,
              overflowY: 'auto',
              overflowX: 'hidden',
              pt: '64px',
              px: { xs: 1, sm: 2, md: 3 },
              pb: { xs: 1.5, sm: 2, md: 3 },
              minWidth: 0,
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
              backgroundColor: 'background.default',
            }}
          >
            <PageBreadcrumb />
            <ErrorBoundary variant={user?.role === 'Admin' || user?.role === 'SuperAdmin' ? 'admin' : 'operator'}>{children}</ErrorBoundary>
          </Box>
        </Box>

        <Footer />
      </Box>
    </BreadcrumbProvider>
  );
}
