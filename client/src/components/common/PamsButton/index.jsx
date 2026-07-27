import { forwardRef } from 'react';
import { Button, CircularProgress } from '@mui/material';
import { COLORS, BORDER_RADIUS } from '../../../theme/tokens';

const variantStyles = {
  primary: {
    bg: COLORS.primary,
    color: COLORS.textInverse,
    hoverBg: COLORS.primaryDark,
    border: 'none',
  },
  secondary: {
    bg: COLORS.secondary,
    color: COLORS.textInverse,
    hoverBg: COLORS.secondaryDark,
    border: 'none',
  },
  outline: {
    bg: 'transparent',
    color: COLORS.primary,
    hoverBg: COLORS.primaryBg,
    border: `1px solid ${COLORS.border}`,
  },
  ghost: {
    bg: 'transparent',
    color: COLORS.textSecondary,
    hoverBg: COLORS.hover,
    border: 'none',
  },
  danger: {
    bg: COLORS.error,
    color: COLORS.textInverse,
    hoverBg: COLORS.errorDark,
    border: 'none',
  },
  success: {
    bg: COLORS.success,
    color: COLORS.textInverse,
    hoverBg: COLORS.successDark,
    border: 'none',
  },
};

const sizeMap = {
  sm: { height: 36, px: '12px', fs: '0.75rem', loader: 16 },
  md: { height: 44, px: '20px', fs: '0.8125rem', loader: 20 },
  lg: { height: 52, px: '28px', fs: '0.875rem', loader: 24 },
};

const PamsButton = forwardRef(({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  startIcon,
  endIcon,
  fullWidth = false,
  onClick,
  sx,
  ...rest
}, ref) => {
  const v = variantStyles[variant] || variantStyles.primary;
  const s = sizeMap[size] || sizeMap.md;

  return (
    <Button
      ref={ref}
      disabled={disabled || loading}
      onClick={onClick}
      startIcon={!loading && startIcon}
      endIcon={!loading && endIcon}
      fullWidth={fullWidth}
      sx={{
        minHeight: s.height,
        height: s.height,
        padding: `0 ${s.px}`,
        fontSize: s.fs,
        fontWeight: 500,
        lineHeight: 1.2,
        borderRadius: `${BORDER_RADIUS.sm}px`,
        backgroundColor: v.bg,
        color: v.color,
        border: v.border,
        textTransform: 'none',
        transition: '150ms ease',
        whiteSpace: 'nowrap',
        '&:hover': {
          backgroundColor: v.hoverBg,
          boxShadow: 'none',
        },
        '&.Mui-disabled': {
          backgroundColor: v.bg === 'transparent' ? 'transparent' : '#E5E7EB',
          color: v.bg === 'transparent' ? '#9EAFC2' : '#9CA3AF',
        },
        ...sx,
      }}
      {...rest}
    >
      {loading && (
        <CircularProgress size={s.loader} sx={{ color: 'inherit', mr: 1 }} />
      )}
      {children}
    </Button>
  );
});

PamsButton.displayName = 'PamsButton';
export default PamsButton;
