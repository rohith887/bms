// ─── Color Palette ──────────────────────────────────────────────────────────
export const COLORS = {
  // Brand – primary identity
  primary: '#0F4C81',
  primaryLight: '#3A6FA0',
  primaryDark: '#0A3560',
  primaryBg: '#E3F0FF',

  secondary: '#2A7F62',
  secondaryLight: '#4E9E82',
  secondaryDark: '#1E5E48',
  secondaryBg: '#E8F5E9',

  // Semantic – communicate meaning, never decoration
  success: '#2E7D32',
  successLight: '#4CAF50',
  successDark: '#1B5E20',
  successBg: '#E8F5E9',
  successBorder: '#C8E6C9',

  warning: '#EF6C00',
  warningLight: '#FF9800',
  warningDark: '#E65100',
  warningBg: '#FFF3E0',
  warningBorder: '#FFE082',

  error: '#C62828',
  errorLight: '#EF5350',
  errorDark: '#B71C1C',
  errorBg: '#FFEBEE',
  errorBorder: '#FFCDD2',

  info: '#1565C0',
  infoLight: '#1976D2',
  infoDark: '#0D47A1',
  infoBg: '#E3F2FD',
  infoBorder: '#BBDEFB',

  // Neutral
  background: '#F5F7FA',
  surface: '#FFFFFF',
  border: '#D8E2EC',
  borderLight: '#E5E7EB',

  // Text
  textPrimary: '#1F2937',
  textSecondary: '#6B7280',
  textDisabled: '#9EAFC2',
  textInverse: '#FFFFFF',

  // Interaction states
  hover: '#F0F4F8',
  focus: 'rgba(15, 76, 129, 0.12)',
  selected: 'rgba(15, 76, 129, 0.08)',
  disabledBg: '#E5E7EB',
  disabledText: '#9CA3AF',
};

// ─── Typography Scale (Manrope) ─────────────────────────────────────────────
export const FONT_FAMILY = '"Manrope","Roboto","Helvetica","Arial",sans-serif';

export const TYPOGRAPHY = {
  display:   { fontSize: '2rem',     fontWeight: 700, lineHeight: 1.2, letterSpacing: '-0.02em' },
  h1:        { fontSize: '1.75rem',  fontWeight: 600, lineHeight: 1.3, letterSpacing: '-0.01em' },
  h2:        { fontSize: '1.25rem',  fontWeight: 600, lineHeight: 1.4, letterSpacing: '-0.01em' },
  h3:        { fontSize: '1.125rem', fontWeight: 600, lineHeight: 1.4 },
  h4:        { fontSize: '1rem',     fontWeight: 500, lineHeight: 1.5 },
  title:     { fontSize: '0.875rem', fontWeight: 600, lineHeight: 1.5 },
  subtitle:  { fontSize: '0.8125rem',fontWeight: 500, lineHeight: 1.5 },
  bodyLg:    { fontSize: '1rem',     fontWeight: 400, lineHeight: 1.6 },
  body:      { fontSize: '0.875rem', fontWeight: 400, lineHeight: 1.5 },
  bodySm:    { fontSize: '0.8125rem',fontWeight: 400, lineHeight: 1.4 },
  caption:   { fontSize: '0.75rem',  fontWeight: 500, lineHeight: 1.4 },
  overline:  { fontSize: '0.7rem',   fontWeight: 600, letterSpacing: '0.06em', lineHeight: 1.2, textTransform: 'uppercase' },
  button:    { fontSize: '0.8125rem',fontWeight: 500, lineHeight: 1.2 },
  tableHead: { fontSize: '0.7rem',   fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase' },
  tableCell: { fontSize: '0.8125rem',fontWeight: 400, lineHeight: 1.3 },
};

// ─── Spacing (8px grid) ─────────────────────────────────────────────────────
export const SPACING = {
  '4xs': 4,
  '3xs': 8,
  '2xs': 12,
  xs: 16,
  sm: 24,
  md: 32,
  lg: 40,
  xl: 48,
  '2xl': 64,

  // Semantic – use these in pages
  pagePadding: 3,
  sectionGap: 2,
  cardPadding: 2,
  formGap: 1.5,
  dialogPadding: 2,
  gridGap: 1.5,
};

// ─── Border Radius (SAP Fiori-inspired rounded rectangles) ──────────────────
export const BORDER_RADIUS = {
  sm: 8,   // Inputs, Alerts, Chips, Avatars, List items
  md: 10,  // Buttons, Paper (sections), IconButtons, Menus
  lg: 12,  // Cards, Dialogs, Form containers
  xl: 14,  // Reserved (currently unused)
};

// ─── Elevation / Shadows ────────────────────────────────────────────────────
export const SHADOWS = {
  sm:     '0 2px 8px rgba(0,0,0,0.05)',
  md:     '0 4px 16px rgba(0,0,0,0.08)',
  lg:     '0 8px 32px rgba(0,0,0,0.10)',
  dialog: '0 8px 32px rgba(0,0,0,0.08), 0 2px 8px rgba(0,0,0,0.04)',
  menu:   '0 4px 16px rgba(0,0,0,0.08), 0 1px 4px rgba(0,0,0,0.04)',
  hover:  '0 10px 24px rgba(0,0,0,0.12)',
};

// ─── Transitions ────────────────────────────────────────────────────────────
export const TRANSITIONS = {
  fast:   '150ms ease',
  normal: '200ms ease',
  slow:   '300ms ease',
  spring: '250ms cubic-bezier(0.4, 0, 0.2, 1)',
};

// ─── Workflow Status Colors (admin / desktop) ────────────────────────────────
export const STATUS_COLORS = {
  Awaiting_Loading:        { bg: '#E3F0FF', text: '#0A3560' },
  Loading_In_Progress:     { bg: '#E8E0F0', text: '#2E1065' },
  Awaiting_Unloading:      { bg: '#FFF2D6', text: '#7C5E00' },
  Unloading_In_Progress:   { bg: '#FFE8D6', text: '#B33D00' },
  Awaiting_Cleaning:       { bg: '#E3F5F5', text: '#005661' },
  Cleaning_In_Progress:    { bg: '#E0F7FA', text: '#005661' },
  Awaiting_QA:             { bg: '#F3E5F5', text: '#5C1780' },
  QA_In_Progress:          { bg: '#EDE7F6', text: '#3A1D8E' },
  QA_Passed:               { bg: '#E8F5E9', text: '#1B5E20' },
  QA_Failed:               { bg: '#FFEBEE', text: '#B71C1C' },
  Reinspection_Cleaning:   { bg: '#FFF3E0', text: '#B33D00' },
  Awaiting_Reinspection:   { bg: '#FFF8E1', text: '#8D6200' },
  Retired:                 { bg: '#EEEEEE', text: '#37474F' },
};

// ─── Operator Workflow Status Colors (high-contrast, mobile factory) ─────────
export const OPERATOR_STATUS_COLORS = {
  Loading_In_Progress:     { bg: '#1976D2', text: '#FFFFFF' },
  Awaiting_Loading:        { bg: '#90CAF9', text: '#0D47A1' },
  Unloading_In_Progress:   { bg: '#EF6C00', text: '#FFFFFF' },
  Awaiting_Unloading:      { bg: '#FFB74D', text: '#E65100' },
  Cleaning_In_Progress:    { bg: '#00ACC1', text: '#FFFFFF' },
  Awaiting_Cleaning:       { bg: '#FFD54F', text: '#F57F17' },
  QA_In_Progress:          { bg: '#7B1FA2', text: '#FFFFFF' },
  Awaiting_QA:             { bg: '#BA68C8', text: '#4A148C' },
  Awaiting_Reinspection:   { bg: '#CE93D8', text: '#4A148C' },
  QA_Failed:               { bg: '#D32F2F', text: '#FFFFFF' },
  QA_Passed:               { bg: '#2E7D32', text: '#FFFFFF' },
  Retired:                 { bg: '#37474F', text: '#FFFFFF' },
  Reinspection_Cleaning:   { bg: '#C62828', text: '#FFFFFF' },
};

// ─── User Status Colors ─────────────────────────────────────────────────────
export const USER_STATUS_COLORS = {
  Active:   { bg: '#E8F5E9', text: '#2E7D32' },
  Inactive: { bg: '#F5F5F5', text: '#9E9E9E' },
  Locked:   { bg: '#FFEBEE', text: '#C62828' },
};

// ─── Audit Action Colors ────────────────────────────────────────────────────
export const ACTION_COLORS = {
  LOGIN:           { bg: '#E3F0FF', text: '#0F4C81' },
  LOGOUT:          { bg: '#F5F5F5', text: '#757575' },
  FAILED_LOGIN:    { bg: '#FFEBEE', text: '#C62828' },
  ACCOUNT_LOCKED:  { bg: '#FFEBEE', text: '#C62828' },
  CREATE:          { bg: '#E8F5E9', text: '#2E7D32' },
  UPDATE:          { bg: '#FFF8E1', text: '#F57F17' },
  DEACTIVATE:      { bg: '#F5F5F5', text: '#757575' },
  ROLE_CHANGED:    { bg: '#FFF8E1', text: '#F57F17' },
  ACTIVATE:        { bg: '#E8F5E9', text: '#2E7D32' },
  PASSWORD_RESET:  { bg: '#E3F2FD', text: '#1565C0' },
  DELETE:          { bg: '#FFEBEE', text: '#C62828' },
};

// ─── Semantic State Colors (for inline states, badges, indicators) ──────────
export const SEMANTIC_STATES = {
  success:  { bg: COLORS.successBg,  text: COLORS.success,  border: COLORS.successBorder },
  warning:  { bg: COLORS.warningBg,  text: COLORS.warning,  border: COLORS.warningBorder },
  error:    { bg: COLORS.errorBg,    text: COLORS.error,    border: COLORS.errorBorder },
  info:     { bg: COLORS.infoBg,     text: COLORS.info,     border: COLORS.infoBorder },
  neutral:  { bg: '#F5F5F5',         text: '#6B7280',       border: '#E5E7EB' },
};

// ─── Workflow Process Colors (operation type indicators) ────────────────────
export const PROCESS_COLORS = {
  Loading:   '#3B82F6',
  Unloading: '#F59E0B',
  Cleaning:  '#14B8A6',
  QA:       '#8B5CF6',
};