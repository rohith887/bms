import { Box, Paper, Typography } from '@mui/material';

/**
 * PAMS — Enterprise Authentication Layout
 * Pharmaceutical Asset Management System
 */

export default function AuthLayout({ children }) {
  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        position: 'relative',
        overflow: 'hidden',

        background:
          'linear-gradient(180deg, #F8FBFF 0%, #EEF5FB 45%, #E7F0FA 100%)',
      }}
    >
      {/* Top Right Circle */}
      <Box
        sx={{
          position: 'absolute',
          top: -140,
          right: -140,
          width: 420,
          height: 420,
          borderRadius: '50%',
          background: 'rgba(25,118,210,0.05)',
        }}
      />

      {/* Bottom Left Circle */}
      <Box
        sx={{
          position: 'absolute',
          bottom: -160,
          left: -160,
          width: 380,
          height: 380,
          borderRadius: '50%',
          background: 'rgba(25,118,210,0.05)',
        }}
      />

      {/* Subtle Grid */}
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          opacity: 0.03,
          backgroundImage: `
            linear-gradient(rgba(25,118,210,.18) 1px, transparent 1px),
            linear-gradient(90deg, rgba(25,118,210,.18) 1px, transparent 1px)
          `,
          backgroundSize: '40px 40px',
        }}
      />

      <Paper
        elevation={0}
        sx={{
          width: '100%',
          maxWidth: 480,
          px: 5,
          py: 5,
          borderRadius: '18px',

          background: 'rgba(255,255,255,.96)',

          border: '1px solid rgba(25,118,210,.08)',

          boxShadow: '0 18px 50px rgba(15,23,42,.10)',

          position: 'relative',
          zIndex: 2,
        }}
      >
        {/* Branding */}
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            mb: 4,
          }}
        >
<Box
  sx={{
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    mb: 2,
  }}
>
  {/* Biocon Logo */}
  <Box
    component="img"
    src="/Biocon_Logo.svg.png"
    alt="Biocon"
    sx={{
      height: 55,
      width: 'auto',
      objectFit: 'contain',
    }}
  />

  {/* Vertical Divider */}
  <Box
    sx={{
      width: '1px',
      height: 42,
      bgcolor: 'rgba(0,0,0,0.18)',
    }}
  />

  {/* PAMS Logo */}
  <Box
    component="img"
    src="/pams.png"   // replace with your actual logo filename
    alt="PAMS"
    sx={{
      height: 42,
      width: 'auto',
      objectFit: 'contain',
    }}
  />
</Box>

          <Typography
            sx={{
              fontSize: '0.95rem',
              color: '#64748B',
              textAlign: 'center',
            }}
          >
            Pharmaceutical Asset Management System
          </Typography>
        </Box>

        {children}

    <Box
  sx={{
    mt: 4,
    pt: 2,
    borderTop: '1px solid rgba(0,0,0,0.08)',
    textAlign: 'center',
  }}
>
  {/* Powered By */}
  <Box
    sx={{
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      gap: 1,
      mb: 1.5,
    }}
  >
    <Typography
      variant="caption"
      sx={{
        color: '#64748B',
        fontWeight: 500,
      }}
    >
      Powered by
    </Typography>

    <Box
      component="img"
      src="/gr3.png" // Change to .png if required
      alt="Grassroots"
      sx={{
        height: 18,
        width: 'auto',
      }}
    />
  </Box>

  {/* Compliance Statement */}
  <Typography
    variant="caption"
    sx={{
      display: 'block',
      color: '#94A3B8',
      fontSize: '0.72rem',
      lineHeight: 1.6,
      maxWidth: 380,
      mx: 'auto',
    }}
  >
    PAMS is designed to support compliance with
    <strong> 21 CFR Part 11</strong>,
    <strong> EU GMP Annex 11</strong>,
    <strong> cGMP</strong>, and the
    Digital Personal Data Protection Act (DPDP) 2023 
    through secure electronic records, audit trails, electronic signatures,
    role-based access, and data protection controls.
  </Typography>
</Box>
      </Paper>
    </Box>
  );
}