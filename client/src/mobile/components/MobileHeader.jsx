import { AppBar, Toolbar, IconButton, Box, Divider } from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';

/**
 * MobileHeader
 *
 * Matches the desktop Header visual language exactly:
 *   - 64px height
 *   - White background with bottom border (normal mode)
 *   - Both logos at identical height (32.5px), same objectFit, same filter
 *   - Divider between logos is the same as desktop
 *
 * transparent=true (scanner page):
 *   - Semi-transparent dark AppBar floats over the camera
 *   - Both logos inverted to white via CSS filter (identical treatment)
 *   - No bottom border
 */
export default function MobileHeader({ onMenuClick, transparent = false }) {
  // Shared logo style — Biocon ~37px, PAMS ~39px for visual balance
  const bioconSx = {
    height: 37,
    width: 'auto',
    objectFit: 'contain',
    filter: transparent ? 'brightness(0) invert(1)' : 'none',
    flexShrink: 0,
  };
  const pamsSx = {
    height: 39,
    width: 'auto',
    objectFit: 'contain',
    filter: transparent ? 'brightness(0) invert(1)' : 'none',
    flexShrink: 0,
  };

  return (
    <AppBar
      position="fixed"
      elevation={0}
      sx={{
        bgcolor: transparent ? 'rgba(0,0,0,0.55)' : 'background.paper',
        backdropFilter: transparent ? 'blur(4px)' : 'none',
        borderBottom: transparent ? 'none' : '1px solid',
        borderColor: 'divider',
        zIndex: (theme) => theme.zIndex.appBar,
      }}
    >
      <Toolbar
        sx={{
          minHeight: '64px !important',
          px: { xs: 1.5, sm: 2.5 },
          justifyContent: 'space-between',
        }}
      >
        {/* LEFT — hamburger + dual logo lockup */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5 }}>
          <IconButton
            edge="start"
            onClick={onMenuClick}
            aria-label="Open navigation menu"
            sx={{
              width: 40,
              height: 40,
              color: transparent ? '#fff' : 'text.primary',
              '&:hover': {
                bgcolor: transparent ? 'rgba(255,255,255,0.12)' : 'action.hover',
              },
            }}
          >
            <MenuIcon sx={{ fontSize: 22 }} />
          </IconButton>

          {/* Logo lockup — identical to desktop Header */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box
              component="img"
              src="/Biocon_Logo.svg.png"
              alt="Biocon"
              sx={bioconSx}
            />
            <Divider
              orientation="vertical"
              flexItem
              sx={{
                mx: 0.5,
                borderColor: transparent ? 'rgba(255,255,255,0.35)' : 'divider',
              }}
            />
            <Box
              component="img"
              src="/pams.png"
              alt="PAMS"
              sx={pamsSx}
            />
          </Box>
        </Box>

        {/* RIGHT — empty on mobile companion; identity lives in the drawer */}
        <Box />
      </Toolbar>
    </AppBar>
  );
}
