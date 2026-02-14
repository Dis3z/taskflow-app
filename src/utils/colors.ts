/**
 * TaskFlow Design Tokens
 *
 * Color system based on a cohesive palette with semantic naming.
 * Supports both light and dark themes via the `Colors` export.
 */

const palette = {
  // Primary (Indigo)
  indigo50: '#EEF2FF',
  indigo100: '#E0E7FF',
  indigo200: '#C7D2FE',
  indigo300: '#A5B4FC',
  indigo400: '#818CF8',
  indigo500: '#6366F1',
  indigo600: '#4F46E5',
  indigo700: '#4338CA',
  indigo800: '#3730A3',
  indigo900: '#312E81',

  // Neutral (Slate)
  slate50: '#F8FAFC',
  slate100: '#F1F5F9',
  slate200: '#E2E8F0',
  slate300: '#CBD5E1',
  slate400: '#94A3B8',
  slate500: '#64748B',
  slate600: '#475569',
  slate700: '#334155',
  slate800: '#1E293B',
  slate900: '#0F172A',
  slate950: '#020617',

  // Success (Emerald)
  emerald50: '#ECFDF5',
  emerald100: '#D1FAE5',
  emerald400: '#34D399',
  emerald500: '#10B981',
  emerald600: '#059669',
  emerald700: '#047857',

  // Warning (Amber)
  amber50: '#FFFBEB',
  amber100: '#FEF3C7',
  amber400: '#FBBF24',
  amber500: '#F59E0B',
  amber600: '#D97706',

  // Danger (Rose)
  rose50: '#FFF1F2',
  rose100: '#FFE4E6',
  rose400: '#FB7185',
  rose500: '#F43F5E',
  rose600: '#E11D48',

  // Info (Sky)
  sky50: '#F0F9FF',
  sky100: '#E0F2FE',
  sky400: '#38BDF8',
  sky500: '#0EA5E9',
  sky600: '#0284C7',

  // Accent (Violet)
  violet400: '#A78BFA',
  violet500: '#8B5CF6',
  violet600: '#7C3AED',

  // Pure
  white: '#FFFFFF',
  black: '#000000',
  transparent: 'transparent',
} as const;

// ── Column Status Colors ───────────────────────────────────────────

export const columnColors = {
  todo: palette.slate400,
  in_progress: palette.indigo500,
  done: palette.emerald500,
  archived: palette.slate300,
} as const;

// ── Priority Colors ────────────────────────────────────────────────

export const priorityColors = {
  low: palette.slate400,
  medium: palette.sky500,
  high: palette.amber500,
  urgent: palette.rose500,
} as const;

// ── Project Default Colors ─────────────────────────────────────────

export const projectColors = [
  palette.indigo500,
  palette.emerald500,
  palette.amber500,
  palette.rose500,
  palette.sky500,
  palette.violet500,
] as const;

// ── Theme Definitions ──────────────────────────────────────────────

export interface ThemeColors {
  // Backgrounds
  background: string;
  surface: string;
  surfaceElevated: string;
  card: string;
  modal: string;

  // Text
  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  textInverse: string;

  // Interactive
  primary: string;
  primaryLight: string;
  primaryDark: string;

  // Semantic
  success: string;
  successLight: string;
  warning: string;
  warningLight: string;
  danger: string;
  dangerLight: string;
  info: string;
  infoLight: string;

  // Borders
  border: string;
  borderLight: string;
  divider: string;

  // Components
  inputBackground: string;
  tabBarBackground: string;
  headerBackground: string;
  chatBubbleOwn: string;
  chatBubbleOther: string;
  skeleton: string;

  // Shadows
  shadowColor: string;
}

export const lightTheme: ThemeColors = {
  background: palette.slate50,
  surface: palette.white,
  surfaceElevated: palette.white,
  card: palette.white,
  modal: palette.white,

  textPrimary: palette.slate900,
  textSecondary: palette.slate600,
  textTertiary: palette.slate400,
  textInverse: palette.white,

  primary: palette.indigo500,
  primaryLight: palette.indigo100,
  primaryDark: palette.indigo700,

  success: palette.emerald500,
  successLight: palette.emerald50,
  warning: palette.amber500,
  warningLight: palette.amber50,
  danger: palette.rose500,
  dangerLight: palette.rose50,
  info: palette.sky500,
  infoLight: palette.sky50,

  border: palette.slate200,
  borderLight: palette.slate100,
  divider: palette.slate100,

  inputBackground: palette.slate100,
  tabBarBackground: palette.white,
  headerBackground: palette.white,
  chatBubbleOwn: palette.indigo500,
  chatBubbleOther: palette.slate100,
  skeleton: palette.slate200,

  shadowColor: palette.black,
};

export const darkTheme: ThemeColors = {
  background: palette.slate950,
  surface: palette.slate900,
  surfaceElevated: palette.slate800,
  card: palette.slate800,
  modal: palette.slate800,

  textPrimary: palette.slate50,
  textSecondary: palette.slate400,
  textTertiary: palette.slate500,
  textInverse: palette.slate900,

  primary: palette.indigo400,
  primaryLight: palette.indigo900,
  primaryDark: palette.indigo300,

  success: palette.emerald400,
  successLight: palette.emerald700,
  warning: palette.amber400,
  warningLight: palette.amber600,
  danger: palette.rose400,
  dangerLight: palette.rose600,
  info: palette.sky400,
  infoLight: palette.sky600,

  border: palette.slate700,
  borderLight: palette.slate800,
  divider: palette.slate800,

  inputBackground: palette.slate800,
  tabBarBackground: palette.slate900,
  headerBackground: palette.slate900,
  chatBubbleOwn: palette.indigo600,
  chatBubbleOther: palette.slate700,
  skeleton: palette.slate700,

  shadowColor: palette.black,
};

// ── Spacing & Layout ───────────────────────────────────────────────

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const borderRadius = {
  sm: 6,
  md: 10,
  lg: 16,
  xl: 24,
  full: 9999,
} as const;

export const fontSize = {
  xs: 11,
  sm: 13,
  md: 15,
  lg: 17,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  display: 40,
} as const;

export const fontWeight = {
  regular: '400' as const,
  medium: '500' as const,
  semibold: '600' as const,
  bold: '700' as const,
};

// ── Default Export ──────────────────────────────────────────────────

const Colors = {
  light: lightTheme,
  dark: darkTheme,
  palette,
  columnColors,
  priorityColors,
  projectColors,
  spacing,
  borderRadius,
  fontSize,
  fontWeight,
};

export default Colors;
