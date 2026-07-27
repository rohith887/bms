import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Drawer, List, ListItem, ListItemButton, ListItemIcon,
  ListItemText, useMediaQuery, useTheme, Box, Typography,
  Collapse,
} from '@mui/material';
import ExpandLess from '@mui/icons-material/ExpandLess';
import ExpandMore from '@mui/icons-material/ExpandMore';
import DashboardIcon from '@mui/icons-material/Dashboard';
import InventoryIcon from '@mui/icons-material/Inventory';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import StorageIcon from '@mui/icons-material/Storage';
import ScienceIcon from '@mui/icons-material/Science';
import PeopleIcon from '@mui/icons-material/People';
import AssessmentIcon from '@mui/icons-material/Assessment';
import NotificationsIcon from '@mui/icons-material/Notifications';
import QrCodeScannerIcon from '@mui/icons-material/QrCodeScanner';
import TableChartIcon from '@mui/icons-material/TableChart';
import DnsIcon from '@mui/icons-material/Dns';
import { sidebarConfig } from '../../../constants/routePaths';
import { ROLE_LABELS } from '../../../constants/roles';

const HEADER_HEIGHT = 64;
const FOOTER_HEIGHT = 42;
const DRAWER_WIDTH = 220;
const COLLAPSED_WIDTH = 72;

const ICON_MAP = {
  Dashboard: DashboardIcon,
  Bins: InventoryIcon,
  Bays: LocationOnIcon,
  Tanks: StorageIcon,
  Materials: ScienceIcon,
  Users: PeopleIcon,
  Reports: AssessmentIcon,
  'Bin Summary': TableChartIcon,
  'System Logs': DnsIcon,
  Alerts: NotificationsIcon,
  'Scan & Load': QrCodeScannerIcon,
  'Scan & Unload': QrCodeScannerIcon,
  'Scan & Clean': QrCodeScannerIcon,
  'Inspection Queue': QrCodeScannerIcon,
  'Scan & Inspect': QrCodeScannerIcon,
};

// Groups whose title is null contain standalone items that render flat (no collapsible header).
// All other groups become collapsible sections.

function SidebarContent({ open, userRole }) {
  const location = useLocation();
  const navigate = useNavigate();
  const theme = useTheme();

  const navGroups = useMemo(() => {
    if (!userRole || !sidebarConfig[userRole]) return [];
    return sidebarConfig[userRole].groups.map((group) => ({
      ...group,
      items: group.items.map((item) => ({
        ...item,
        Icon: ICON_MAP[item.label] || DashboardIcon,
      })),
    }));
  }, [userRole]);

  const isActive = useCallback(
    (path) => location.pathname === path || location.pathname.startsWith(`${path}/`),
    [location.pathname],
  );

  // Determine which collapsible group contains the current route
  const activeGroupTitle = useMemo(() => {
    for (const group of navGroups) {
      if (!group.title) continue; // skip flat/untitled groups (e.g. Dashboard)
      if (group.items.some((item) => isActive(item.path))) return group.title;
    }
    return null;
  }, [navGroups, isActive, location.pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  // Track which sections are expanded — only one by default (the active one)
  const [expanded, setExpanded] = useState({});

  // Auto-expand the group containing the active route on navigation
  useEffect(() => {
    if (activeGroupTitle) {
      setExpanded((prev) => (prev[activeGroupTitle] ? prev : { ...prev, [activeGroupTitle]: true }));
    }
  }, [activeGroupTitle]);

  const toggleSection = useCallback((title) => {
    setExpanded((prev) => ({ ...prev, [title]: !prev[title] }));
  }, []);

  if (!userRole || !sidebarConfig[userRole]) return null;

  // ─── Collapsed mode: icons only ─────────────────────────────────────────

  if (!open) {
    return (
      <List disablePadding sx={{ py: 1 }}>
        {navGroups.flatMap((g) => g.items).map((item) => {
          const active = isActive(item.path);
          return (
            <ListItem key={item.path} disablePadding>
              <ListItemButton
                onClick={() => navigate(item.path)}
                selected={active}
                title={item.label}
                sx={{
                  minHeight: 40,
                  justifyContent: 'center',
                  mx: 0.5,
                  my: 0.25,
                  borderRadius: 1,
                  transition: 'all 0.15s ease',
                  '&.Mui-selected': {
                    bgcolor: `${theme.palette.primary.main}0A`,
                    '& .MuiListItemIcon-root': { color: '#212529' },
                  },
                  '&:hover': { bgcolor: '#F8F9FA' },
                }}
              >
                <ListItemIcon sx={{ minWidth: 0, justifyContent: 'center', color: active ? '#212529' : '#6C757D', '& .MuiSvgIcon-root': { fontSize: 20 } }}>
                  <item.Icon />
                </ListItemIcon>
              </ListItemButton>
            </ListItem>
          );
        })}
      </List>
    );
  }

  // ─── Expanded mode ──────────────────────────────────────────────────────

  const renderNavItem = (item, indent = false) => {
    const active = isActive(item.path);
    return (
      <ListItem key={item.path} disablePadding>
        <ListItemButton
          onClick={() => navigate(item.path)}
          selected={active}
          sx={{
            height: 40,
            px: '18px',
            pl: indent ? '36px' : '18px',
            py: 0,
            borderRadius: 0,
            borderLeft: '3px solid',
            borderColor: active ? 'primary.main' : 'transparent',
            transition: 'all 0.15s ease',
            '&.Mui-selected': {
              bgcolor: `${theme.palette.primary.main}08`,
              '&:hover': { bgcolor: `${theme.palette.primary.main}0F` },
            },
            '&:hover': {
              bgcolor: '#F8F9FA',
              '& .MuiListItemIcon-root': { color: '#212529' },
              '& .MuiListItemText-primary': { color: '#212529' },
            },
          }}
        >
          <ListItemIcon sx={{ minWidth: 28, mr: 1, color: active ? '#212529' : '#6C757D', '& .MuiSvgIcon-root': { fontSize: 18 } }}>
            <item.Icon />
          </ListItemIcon>
          <ListItemText
            primary={item.label}
            primaryTypographyProps={{
              fontSize: '14px',
              fontWeight: active ? 600 : 500,
              color: active ? '#212529' : '#495057',
              noWrap: true,
            }}
          />
        </ListItemButton>
      </ListItem>
    );
  };

  const renderCollapsibleGroup = (group) => {
    const isOpen = !!expanded[group.title];
    const groupHasActive = group.items.some((item) => isActive(item.path));

    return (
      <Box key={group.title} sx={{ mt: 0.5 }}>
        {/* Section header — clickable toggle */}
        <ListItemButton
          onClick={() => toggleSection(group.title)}
          sx={{
            height: 36,
            px: '18px',
            py: 0,
            borderRadius: 0,
            transition: 'all 0.15s ease',
            '&:hover': { bgcolor: '#F8F9FA' },
          }}
        >
          <ListItemText
            primary={group.title}
            primaryTypographyProps={{
              fontSize: '12px',
              fontWeight: 600,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              color: '#343A40',
            }}
          />
          {isOpen
            ? <ExpandLess sx={{ fontSize: 18, color: '#6C757D' }} />
            : <ExpandMore sx={{ fontSize: 18, color: '#6C757D' }} />}
        </ListItemButton>

        {/* Collapsible children */}
        <Collapse in={isOpen} timeout={200} unmountOnExit={false}>
          <List disablePadding>
            {group.items.map((item) => renderNavItem(item, true))}
          </List>
        </Collapse>
      </Box>
    );
  };

  return (
    <Box sx={{ overflowY: 'auto', overflowX: 'hidden', flex: 1, '&::-webkit-scrollbar': { width: 4 }, '&::-webkit-scrollbar-thumb': { bgcolor: 'divider', borderRadius: 2 } }}>
      {/* Role label */}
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
        {ROLE_LABELS[userRole] || userRole}
      </Typography>

      {navGroups.map((group) => {
        // Groups with no title render as flat top-level items (e.g. Dashboard)
        if (!group.title) {
          return (
            <List key={group.id || group.title} disablePadding sx={{ mb: 0.5 }}>
              {group.items.map((item) => renderNavItem(item, false))}
            </List>
          );
        }
        // All titled groups are collapsible
        return renderCollapsibleGroup(group);
      })}
    </Box>
  );
}

export default function Sidebar({ open = true, onToggle, userRole }) {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'));

  const drawerPaperSx = {
    top: HEADER_HEIGHT,
    height: `calc(100vh - ${HEADER_HEIGHT}px - ${FOOTER_HEIGHT}px)`,
    width: open ? DRAWER_WIDTH : COLLAPSED_WIDTH,
    boxSizing: 'border-box',
    transition: theme.transitions.create('width', { easing: theme.transitions.easing.sharp, duration: 200 }),
    overflowX: 'hidden',
    borderRight: '1px solid',
    borderColor: 'divider',
    display: 'flex',
    flexDirection: 'column',
  };

  return isDesktop ? (
    <Drawer
      variant="permanent"
      sx={{ width: open ? DRAWER_WIDTH : COLLAPSED_WIDTH, flexShrink: 0, '& .MuiDrawer-paper': drawerPaperSx }}
    >
      <SidebarContent open={open} userRole={userRole} />
    </Drawer>
  ) : (
    <Drawer
      variant="temporary"
      open={open}
      onClose={onToggle}
      sx={{ '& .MuiDrawer-paper': { ...drawerPaperSx, width: DRAWER_WIDTH } }}
    >
      <SidebarContent open userRole={userRole} />
    </Drawer>
  );
}
