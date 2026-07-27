import { AppBar, Toolbar, Box, Divider } from '@mui/material';

export default function ScannerHeader() {
  return (
    <AppBar
      position="fixed"
      elevation={0}
      sx={{
        bgcolor: 'rgba(0,0,0,0.55)',
        backdropFilter: 'blur(4px)',
        borderBottom: 'none',
        zIndex: (theme) => theme.zIndex.appBar,
      }}
    >
      <Toolbar
        sx={{
          minHeight: '64px !important',
          px: { xs: 1.5, sm: 2.5 },
          justifyContent: 'center',
        }}
      >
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
            sx={{
              mx: 0.5,
              borderColor: 'rgba(255,255,255,0.35)',
            }}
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
      </Toolbar>
    </AppBar>
  );
}
