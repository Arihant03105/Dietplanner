/**
 * App Design System — Purple/Violet Theme
 */

export const AppColors = {
  // Primary
  PRIMARY: "#6C63FF",
  PRIMARY_DARK: "#5548E0",
  PRIMARY_LIGHT: "#E8E6FF",

  // Backgrounds
  BACKGROUND: "#F5F5FA",
  SURFACE: "#FFFFFF",

  // Text
  TEXT_PRIMARY: "#1A1A2E",
  TEXT_SECONDARY: "#6B7280",
  TEXT_MUTED: "#9CA3AF",

  // Status
  SUCCESS: "#10B981",
  SUCCESS_LIGHT: "#D1FAE5",
  WARNING: "#F59E0B",
  WARNING_LIGHT: "#FEF3C7",
  DANGER: "#EF4444",
  DANGER_LIGHT: "#FEE2E2",
  INFO: "#3B82F6",
  INFO_LIGHT: "#DBEAFE",

  // Neutrals
  BORDER: "#E5E7EB",
  CARD_SHADOW: "rgba(108, 99, 255, 0.08)",

  // Nav
  NAV_BG: "#FFFFFF",
  NAV_ICON_DEFAULT: "#9CA3AF",
  NAV_ICON_ACTIVE: "#FFFFFF",
  NAV_ACTIVE_BG: "#6C63FF",
};

// Legacy export kept for any remaining usages
export const Colors = {
  light: {
    text: AppColors.TEXT_PRIMARY,
    background: AppColors.BACKGROUND,
    tint: AppColors.PRIMARY,
    icon: AppColors.TEXT_SECONDARY,
    tabIconDefault: AppColors.NAV_ICON_DEFAULT,
    tabIconSelected: AppColors.PRIMARY,
  },
  dark: {
    text: "#ECEDEE",
    background: "#151718",
    tint: "#fff",
    icon: "#9BA1A6",
    tabIconDefault: "#9BA1A6",
    tabIconSelected: "#fff",
  },
};
