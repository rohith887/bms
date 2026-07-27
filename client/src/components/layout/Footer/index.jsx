import { Box, Typography } from '@mui/material';

export default function Footer() {
  return (
    <Box
      component="footer"
      sx={{
        height: 42,
        px: 2.5,
        borderTop: '1px solid',
        borderColor: 'divider',
        bgcolor: 'background.paper',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-end',
        flexShrink: 0,
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 3,
        }}
      >
        {/* Powered By */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 0.75,
          }}
        >
          <Typography
            variant="caption"
            sx={{
              fontSize: '0.75rem',
              color: '#6B7280',
              fontWeight: 500,
            }}
          >
            Powered by
          </Typography>

          <Box
            component="img"
            src="/gr3.png" // Replace with your logo
            alt="Grassroots"
            sx={{
              height: 22,
              width: 'auto',
              objectFit: 'contain',
            }}
          />
        </Box>

        {/* Copyright */}
        <Typography
          variant="caption"
          sx={{
            fontSize: '0.75rem',
            color: '#6B7280',
          }}
        >
          © {new Date().getFullYear()} PAMS
        </Typography>
      </Box>
    </Box>
  );
}