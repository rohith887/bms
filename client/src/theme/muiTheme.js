
import { createTheme } from '@mui/material/styles';
import {
  COLORS, FONT_FAMILY, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS, TRANSITIONS,
  STATUS_COLORS, OPERATOR_STATUS_COLORS, USER_STATUS_COLORS, ACTION_COLORS,
} from './tokens';

// ─── Custom theme object (accessible via theme.custom from any component) ───
const THEME = {
  colors: COLORS,
  status: STATUS_COLORS,
  operatorStatus: OPERATOR_STATUS_COLORS,
  userStatus: USER_STATUS_COLORS,
  actionType: ACTION_COLORS,
  spacing: {
    pagePadding: SPACING.pagePadding,
    sectionGap: SPACING.sectionGap,
    cardPadding: SPACING.cardPadding,
    formGap: SPACING.formGap,
    dialogPadding: SPACING.dialogPadding,
  },
};

// ─── Build MUI Theme ────────────────────────────────────────────────────────
const muiTheme = createTheme({
  palette: {
    primary:   { main: COLORS.primary,   light: COLORS.primaryLight,   dark: COLORS.primaryDark,   contrastText: COLORS.textInverse },
    secondary: { main: COLORS.secondary, light: COLORS.secondaryLight, dark: COLORS.secondaryDark, contrastText: COLORS.textInverse },
    background: { default: COLORS.background, paper: COLORS.surface },
    text: { primary: COLORS.textPrimary, secondary: COLORS.textSecondary, disabled: COLORS.textDisabled },
    divider: COLORS.border,
    error:   { main: COLORS.error,   light: COLORS.errorLight,   dark: COLORS.errorDark },
    warning: { main: COLORS.warning, light: COLORS.warningLight, dark: COLORS.warningDark },
    success: { main: COLORS.success, light: COLORS.successLight, dark: COLORS.successDark },
    info:    { main: COLORS.info,    light: COLORS.infoLight,    dark: COLORS.infoDark },
    action: {
      active: COLORS.textSecondary,
      hover: COLORS.hover,
      selected: COLORS.selected,
      disabled: COLORS.disabledText,
      disabledBackground: COLORS.disabledBg,
      focus: COLORS.focus,
    },
  },

  typography: {
    fontFamily: FONT_FAMILY,
    htmlFontSize: 16,
    display:   TYPOGRAPHY.display,
    h1:        { ...TYPOGRAPHY.h1,        color: COLORS.textPrimary },
    h2:        { ...TYPOGRAPHY.h2,        color: COLORS.textPrimary },
    h3:        { ...TYPOGRAPHY.h3,        color: COLORS.textPrimary },
    h4:        { ...TYPOGRAPHY.h4,        color: COLORS.textPrimary },
    h5:        { ...TYPOGRAPHY.title,     color: COLORS.textPrimary },
    h6:        { ...TYPOGRAPHY.subtitle,  color: COLORS.textSecondary },
    subtitle1: { ...TYPOGRAPHY.subtitle,  color: COLORS.textPrimary },
    subtitle2: { ...TYPOGRAPHY.bodySm,    color: COLORS.textSecondary },
    body1:     { ...TYPOGRAPHY.bodyLg,    color: COLORS.textPrimary },
    body2:     { ...TYPOGRAPHY.body,      color: COLORS.textPrimary },
    caption:   { ...TYPOGRAPHY.caption,   color: COLORS.textSecondary },
    overline:  { ...TYPOGRAPHY.overline,  color: COLORS.textSecondary },
    button:    { ...TYPOGRAPHY.button,    textTransform: 'none' },
  },

  shape: { borderRadius: BORDER_RADIUS.sm },

  spacing: 8,

  // ─── Component Overrides ──────────────────────────────────────────────────
  components: {

    // ── Navigation ──────────────────────────────────────────────────────────
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: COLORS.background,
          fontFamily: FONT_FAMILY,
          WebkitFontSmoothing: 'antialiased',
          MozOsxFontSmoothing: 'grayscale',
        },
      },
    },

    // ── Buttons ─────────────────────────────────────────────────────────────
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          minHeight: 40,
          textTransform: 'none',
          borderRadius: BORDER_RADIUS.md,
          fontWeight: 500,
          fontSize: '0.8125rem',
          padding: '8px 20px',
          transition: TRANSITIONS.fast,
          '&:hover': { boxShadow: 'none' },
          '&.MuiLoadingButton-root': { position: 'relative' },
        },
        containedPrimary: {
          backgroundColor: COLORS.primary,
          color: COLORS.textInverse,
          '&:hover': { backgroundColor: COLORS.primaryDark },
          '&.Mui-disabled': { backgroundColor: COLORS.disabledBg, color: COLORS.disabledText },
        },
        containedSecondary: {
          backgroundColor: COLORS.secondary,
          color: COLORS.textInverse,
          '&:hover': { backgroundColor: COLORS.secondaryDark },
        },
        outlined: {
          borderColor: COLORS.border,
          color: COLORS.textPrimary,
          '&:hover': { backgroundColor: COLORS.hover, borderColor: COLORS.border },
        },
        outlinedPrimary: {
          borderColor: COLORS.primary,
          color: COLORS.primary,
          '&:hover': { backgroundColor: COLORS.primaryBg, borderColor: COLORS.primary },
        },
        text: {
          color: COLORS.textSecondary,
          '&:hover': { backgroundColor: COLORS.hover },
        },
        textPrimary: {
          color: COLORS.primary,
          '&:hover': { backgroundColor: COLORS.primaryBg },
        },
        sizeSmall: { minHeight: 32, padding: '4px 12px', fontSize: '0.75rem' },
        sizeLarge: { minHeight: 48, padding: '10px 28px', fontSize: '0.875rem' },
      },
    },

    MuiIconButton: {
      styleOverrides: {
        root: {
          borderRadius: BORDER_RADIUS.md,
          padding: 8,
          minWidth: 36,
          minHeight: 36,
          color: COLORS.textSecondary,
          transition: TRANSITIONS.fast,
          '&:hover': { backgroundColor: COLORS.hover },
        },
        sizeSmall: { padding: 4, minWidth: 32, minHeight: 32 },
      },
    },

    MuiButtonGroup: {
      styleOverrides: {
        root: { borderRadius: BORDER_RADIUS.md },
        grouped: { minHeight: 40 },
      },
    },

    // ── Inputs ──────────────────────────────────────────────────────────────
    MuiTextField: {
      defaultProps: { variant: 'outlined', fullWidth: true },
    },

    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: BORDER_RADIUS.sm,
          backgroundColor: COLORS.surface,
          fontSize: '0.8125rem',
          '& .MuiOutlinedInput-notchedOutline': { borderColor: COLORS.border },
          '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: COLORS.primaryLight },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: COLORS.primary, borderWidth: 2 },
          '&.Mui-error .MuiOutlinedInput-notchedOutline': { borderColor: COLORS.error },
          '&.Mui-disabled': { backgroundColor: COLORS.disabledBg },
        },
        input: { padding: '10px 14px' },
        inputSizeSmall: { padding: '6px 10px', fontSize: '0.75rem' },
        adornedStart: { paddingLeft: 8 },
      },
    },

    MuiInputLabel: {
      styleOverrides: {
        root: {
          fontSize: '0.8125rem',
          color: COLORS.textSecondary,
          '&.Mui-focused': { color: COLORS.primary },
          '&.Mui-error': { color: COLORS.error },
        },
        sizeSmall: { fontSize: '0.75rem' },
      },
    },

    MuiFormHelperText: {
      styleOverrides: {
        root: { fontSize: '0.7rem', marginTop: 4 },
        contained: { marginLeft: 0 },
      },
    },

    MuiSelect: {
      styleOverrides: { root: { borderRadius: BORDER_RADIUS.sm } },
    },

    MuiAutocomplete: {
      styleOverrides: {
        root: { '& .MuiOutlinedInput-root': { padding: '4px' } },
        paper: { borderRadius: BORDER_RADIUS.sm, boxShadow: SHADOWS.menu, marginTop: 4 },
        option: { fontSize: '0.8125rem', minHeight: 36 },
      },
    },

    MuiCheckbox: {
      styleOverrides: {
        root: { color: COLORS.border, '&.Mui-checked': { color: COLORS.primary }, '&.Mui-disabled': { color: COLORS.disabledBg } },
      },
    },

    MuiRadio: {
      styleOverrides: {
        root: { color: COLORS.border, '&.Mui-checked': { color: COLORS.primary } },
      },
    },

    MuiSwitch: {
      styleOverrides: {
        root: { width: 44, height: 24, padding: 0 },
        switchBase: { padding: 3, '&.Mui-checked': { transform: 'translateX(20px)' } },
        thumb: { width: 18, height: 18, color: COLORS.surface, boxShadow: SHADOWS.sm },
        track: { borderRadius: 12, backgroundColor: COLORS.border, opacity: 1, '&.Mui-checked': { backgroundColor: COLORS.primary, opacity: 1 } },
      },
    },

    // ── Layout ──────────────────────────────────────────────────────────────
    MuiPaper: {
      styleOverrides: {
        root: { borderRadius: BORDER_RADIUS.md },
        elevation1: { boxShadow: SHADOWS.sm },
        elevation2: { boxShadow: SHADOWS.md },
        elevation3: { boxShadow: SHADOWS.lg },
      },
    },

    MuiCard: {
      styleOverrides: { root: { borderRadius: BORDER_RADIUS.lg, boxShadow: SHADOWS.sm } },
    },

    MuiCardContent: {
      styleOverrides: { root: { padding: '16px', '&:last-child': { paddingBottom: '16px' } } },
    },

    MuiCardActions: {
      styleOverrides: { root: { padding: '12px 16px', gap: 8 } },
    },

    // ── Data Display ────────────────────────────────────────────────────────
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 6,
          fontWeight: 500,
          fontSize: '0.75rem',
          height: 28,
          transition: TRANSITIONS.fast,
        },
        sizeSmall: { height: 22, fontSize: '0.7rem', borderRadius: 4 },
        outlined: { borderColor: COLORS.border },
        filled: { backgroundColor: COLORS.hover },
        deleteIcon: { width: 16, height: 16 },
      },
    },

    MuiAvatar: {
      styleOverrides: {
        root: { borderRadius: BORDER_RADIUS.sm },
        colorDefault: { backgroundColor: COLORS.primaryBg, color: COLORS.primary },
      },
    },

    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          backgroundColor: COLORS.textPrimary,
          fontSize: '0.75rem',
          padding: '6px 10px',
          borderRadius: 4,
          boxShadow: SHADOWS.md,
        },
        arrow: { color: COLORS.textPrimary },
      },
    },

    // ── Feedback ────────────────────────────────────────────────────────────
    MuiAlert: {
      styleOverrides: {
        root: {
          borderRadius: BORDER_RADIUS.sm,
          padding: '10px 16px',
          fontSize: '0.8125rem',
          border: '1px solid transparent',
        },
        standardError:   { backgroundColor: COLORS.errorBg,   borderColor: COLORS.errorBorder,   color: COLORS.error },
        standardWarning: { backgroundColor: COLORS.warningBg, borderColor: COLORS.warningBorder, color: COLORS.warning },
        standardSuccess: { backgroundColor: COLORS.successBg, borderColor: COLORS.successBorder, color: COLORS.success },
        standardInfo:    { backgroundColor: COLORS.infoBg,    borderColor: COLORS.infoBorder,    color: COLORS.info },
      },
    },

    MuiSnackbarContent: {
      styleOverrides: { root: { borderRadius: BORDER_RADIUS.sm, boxShadow: SHADOWS.lg } },
    },

    MuiBackdrop: {
      styleOverrides: { root: { backgroundColor: 'rgba(15, 76, 129, 0.15)' } },
    },

    MuiLinearProgress: {
      styleOverrides: {
        root: { borderRadius: 4, height: 6, backgroundColor: COLORS.disabledBg },
        bar: { borderRadius: 4 },
      },
    },

    MuiSkeleton: {
      styleOverrides: { root: { backgroundColor: COLORS.hover, borderRadius: BORDER_RADIUS.sm } },
    },

    // ── Data Table (SAP Fiori inspired) ─────────────────────────────────────
    MuiTableContainer: {
      styleOverrides: {
        root: { borderRadius: BORDER_RADIUS.sm, border: `1px solid ${COLORS.border}`, overflow: 'hidden' },
      },
    },

    MuiTable: {
      styleOverrides: { root: { borderCollapse: 'separate', borderSpacing: 0 } },
    },

    MuiTableHead: {
      styleOverrides: {
        root: {
          '& .MuiTableRow-root': { backgroundColor: '#F5F7FA' },
          '& .MuiTableCell-head': {
            fontWeight: 600,
            fontSize: '0.7rem',
            color: COLORS.textSecondary,
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
            borderBottom: `1px solid ${COLORS.border}`,
            padding: '10px 14px',
            lineHeight: 1.2,
            backgroundColor: '#F5F7FA',
            userSelect: 'none',
          },
        },
      },
    },

    MuiTableBody: {
      styleOverrides: {
        root: {
          '& .MuiTableRow-root': {
            transition: 'background-color 100ms ease',
            '&:hover': { backgroundColor: `${COLORS.hover} !important` },
            '&.Mui-selected': { backgroundColor: `${COLORS.selected} !important` },
            '&:last-child td': { borderBottom: 'none' },
          },
        },
      },
    },

    MuiTableCell: {
      styleOverrides: {
        root: {
          padding: '10px 14px',
          fontSize: '0.8125rem',
          borderBottom: `1px solid ${COLORS.borderLight}`,
          color: COLORS.textPrimary,
          lineHeight: 1.4,
        },
        sizeSmall: { padding: '6px 10px', fontSize: '0.8rem' },
      },
    },

    MuiTableSortLabel: {
      styleOverrides: {
        root: {
          '&.Mui-active': { color: COLORS.textPrimary, fontWeight: 600 },
          '&.Mui-active .MuiTableSortLabel-icon': { color: COLORS.primary, opacity: 1 },
          '&:hover': { color: COLORS.textPrimary },
        },
        icon: { opacity: 0.4, fontSize: 16 },
      },
    },

    MuiTablePagination: {
      styleOverrides: {
        root: {
          borderTop: `1px solid ${COLORS.borderLight}`,
          backgroundColor: COLORS.surface,
          overflow: 'hidden',
          minHeight: 44,
        },
        toolbar: { minHeight: 44, paddingLeft: 14 },
        selectLabel: { fontSize: '0.75rem', color: COLORS.textSecondary },
        displayedRows: { fontSize: '0.75rem', color: COLORS.textSecondary },
        select: { fontSize: '0.75rem', color: COLORS.textPrimary },
        actions: { color: COLORS.textSecondary, '& .MuiIconButton-root': { padding: 6 } },
      },
    },

    // ── Overlays ────────────────────────────────────────────────────────────
    MuiDialog: {
      styleOverrides: { paper: { borderRadius: BORDER_RADIUS.lg, boxShadow: SHADOWS.dialog } },
    },

    MuiDialogTitle: {
      styleOverrides: { root: { padding: '24px 24px 12px 24px', fontSize: '1.125rem', fontWeight: 600, color: COLORS.textPrimary } },
    },

    MuiDialogContent: {
      styleOverrides: { root: { padding: '20px 24px', '&.MuiDialogContent-root': { paddingTop: '20px' } } },
    },

    MuiDialogActions: {
      styleOverrides: { root: { padding: '12px 24px 20px 24px', gap: 8 } },
    },

    MuiDrawer: {
      styleOverrides: { paper: { border: 'none', boxShadow: SHADOWS.lg } },
    },

    MuiMenu: {
      styleOverrides: { paper: { borderRadius: BORDER_RADIUS.sm, boxShadow: SHADOWS.menu, border: `1px solid ${COLORS.border}` } },
    },

    MuiMenuItem: {
      styleOverrides: {
        root: {
          fontSize: '0.8125rem',
          minHeight: 36,
          padding: '6px 16px',
          borderRadius: 4,
          transition: TRANSITIONS.fast,
          '&:hover': { backgroundColor: COLORS.hover },
          '&.Mui-selected': { backgroundColor: COLORS.selected, '&:hover': { backgroundColor: COLORS.selected } },
        },
      },
    },

    MuiList: {
      styleOverrides: { root: { padding: 4 } },
    },

    MuiListItem: {
      styleOverrides: { root: { borderRadius: BORDER_RADIUS.sm } },
    },

    MuiPopover: {
      styleOverrides: { paper: { borderRadius: BORDER_RADIUS.sm, boxShadow: SHADOWS.menu } },
    },

    // ── Navigation Tabs ─────────────────────────────────────────────────────
    MuiTab: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          fontWeight: 500,
          fontSize: '0.8125rem',
          minHeight: 44,
          padding: '8px 16px',
          transition: TRANSITIONS.fast,
          '&.Mui-selected': { fontWeight: 600, color: COLORS.primary },
        },
      },
    },

    MuiTabs: {
      styleOverrides: {
        indicator: { backgroundColor: COLORS.primary, height: 3, borderRadius: '3px 3px 0 0' },
        root: { minHeight: 44, '& .MuiTabs-flexContainer': { gap: 0 } },
      },
    },

    // ── Dividers ────────────────────────────────────────────────────────────
    MuiDivider: {
      styleOverrides: { root: { borderColor: COLORS.border, margin: '8px 0' } },
    },
  },
});

// Attach custom theme for runtime access via useTheme().custom
muiTheme.custom = THEME;

export default muiTheme;
