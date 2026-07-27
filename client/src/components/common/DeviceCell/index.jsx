import { Box, Typography, Chip, Tooltip } from '@mui/material';
import { getPlatformIcon } from '../../../utils/sessionHelpers';

export default function DeviceCell({ deviceType, browser, os, platform, deviceLabel, source }) {
  const parts = [browser, os].filter(Boolean);
  const hasData = parts.length > 0;

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0 }}>
      {getPlatformIcon(platform)}
      <Box sx={{ minWidth: 0, flex: 1 }}>
        {deviceType && (
          <Chip
            label={deviceType}
            size="small"
            sx={{
              height: 16, fontSize: '0.6rem', fontWeight: 600, mb: 0.25,
              bgcolor: deviceType === 'Desktop' ? '#e3f2fd' : deviceType === 'Tablet' ? '#f3e5f5' : '#e8f5e9',
              color: deviceType === 'Desktop' ? '#1565c0' : deviceType === 'Tablet' ? '#7b1fa2' : '#2e7d32',
              '& .MuiChip-label': { px: 0.5 },
            }}
          />
        )}
        {hasData ? (
          <Typography variant="caption" sx={{ fontSize: '0.72rem', lineHeight: 1.3, display: 'block', fontWeight: 500 }}>
            {browser || <span style={{ opacity: 0.35 }}>{'\u2014'}</span>}
          </Typography>
        ) : null}
        {os && (
          <Typography variant="caption" sx={{ fontSize: '0.68rem', lineHeight: 1.3, display: 'block', color: 'text.secondary' }}>
            {os}
          </Typography>
        )}
        {!hasData && !deviceType && (
          <Typography variant="caption" sx={{ fontSize: '0.7rem', color: 'text.secondary' }}>{'\u2014'}</Typography>
        )}
        {deviceLabel && (
          <Chip label={deviceLabel} size="small" sx={{ mt: 0.25, height: 16, fontSize: '0.6rem', maxWidth: 140, '& .MuiChip-label': { overflow: 'hidden', textOverflow: 'ellipsis' } }} />
        )}
      </Box>
    </Box>
  );
}
