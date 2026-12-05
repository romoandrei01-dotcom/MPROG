// ========================================
// WASHTRACK DESIGN SYSTEM
// ========================================

export const colors = {
  // BRAND
  primary: "#2563EB",
  primaryDark: "#1D4ED8",
  primaryLight: "#DBEAFE",
  primarySoft: "#EFF6FF",

  // ACCENT
  accent: "#F59E0B",
  accentLight: "#FEF3C7",

  // BACKGROUNDS
  background: "#EFF6FF",
  surface: "#FFFFFF",
  surfaceSecondary: "#F8FAFC",
  surfaceMuted: "#F1F5F9",

  // TEXT
  text: "#0F172A",
  textSecondary: "#64748B",
  textMuted: "#64748B",
  textDisabled: "#94A3B8",

  // BORDERS
  border: "#BFDBFE",
  borderLight: "#E2E8F0",
  borderStrong: "#93C5FD",

  // SUCCESS
  success: "#059669",
  successDark: "#047857",
  successLight: "#D1FAE5",

  // WARNING
  warning: "#D97706",
  warningDark: "#B45309",
  warningLight: "#FEF3C7",

  // ERROR
  danger: "#DC2626",
  dangerDark: "#B91C1C",
  dangerLight: "#FEE2E2",

  // INFORMATION
  info: "#2563EB",
  infoLight: "#DBEAFE",

  // NEUTRAL
  white: "#FFFFFF",
  black: "#000000",
  transparent: "transparent",
  overlay: "rgba(15, 23, 42, 0.5)",
};

// ========================================
// SPACING
// ========================================

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  smd: 12,
  md: 16,
  mlg: 20,
  lg: 24,
  xl: 32,
  xxl: 40,
  xxxl: 48,
};

// ========================================
// BORDER RADIUS
// ========================================

export const radius = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 18,
  xl: 24,
  xxl: 32,
  full: 999,
};

// ========================================
// TYPOGRAPHY
// ========================================

export const typography = {
  size: {
    xs: 11,
    sm: 12,
    bodySmall: 13,
    body: 14,
    md: 15,
    lg: 16,
    xl: 18,
    heading: 20,
    title: 24,
    display: 28,
    hero: 32,
  },

  weight: {
    regular: "400",
    medium: "500",
    semibold: "600",
    bold: "700",
    extraBold: "800",
  },

  lineHeight: {
    small: 16,
    body: 21,
    heading: 28,
    title: 34,
  },
};

// ========================================
// COMPONENT SIZES
// ========================================

export const sizes = {
  touchTarget: 44,
  buttonHeight: 52,
  inputHeight: 50,
  iconSmall: 16,
  iconMedium: 20,
  iconLarge: 24,
  screenPadding: 20,
  maxContentWidth: 1200,
};

// ========================================
// SHADOWS
// ========================================

export const shadows = {
  none: {
    elevation: 0,
    shadowOpacity: 0,
  },

  small: {
    shadowColor: "#0F172A",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },

  medium: {
    shadowColor: "#0F172A",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
};

// ========================================
// COMPLETE THEME
// ========================================

export const theme = {
  colors,
  spacing,
  radius,
  typography,
  sizes,
  shadows,
};

export default theme;