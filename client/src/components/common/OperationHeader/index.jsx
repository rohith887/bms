import { Box, Typography, Chip } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import PamsButton from '../PamsButton';
import { COLORS, TYPOGRAPHY } from '../../../theme/tokens';

export default function OperationHeader({ title, subtitle, role, onBack }) {
  return (
    <Box sx={{ mb: { xs: 1.5, sm: 2 } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        {onBack && (
          <PamsButton
            variant="ghost"
            size="sm"
            onClick={onBack}
            startIcon={<ArrowBackIcon sx={{ fontSize: '18px !important' }} />}
            sx={{ minWidth: 'auto', px: 1, mr: 0.5 }}
          />
        )}
        <Typography variant="h4" sx={{ fontSize: { xs: '0.9rem', sm: '1rem' }, wordBreak: 'break-word' }}>{title}</Typography>
        {role && <Chip label={role} size="small" variant="outlined" sx={{ height: { xs: 22, sm: 24 }, fontSize: { xs: '0.6rem', sm: '0.7rem' } }} />}
      </Box>
      {subtitle && (
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{
            mt: 0.5,
            ml: onBack ? 6.5 : 0,
            ...TYPOGRAPHY.bodySm,
            fontSize: { xs: '0.75rem', sm: '0.8125rem' },
          }}
        >
          {subtitle}
        </Typography>
      )}
    </Box>
  );
}
