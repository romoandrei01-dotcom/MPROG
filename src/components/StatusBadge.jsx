import Ionicons from "@expo/vector-icons/Ionicons";

import {
    StyleSheet,
    Text,
    View,
} from "react-native";

import {
    colors,
    radius,
    spacing,
    typography,
} from "../constants/theme";

// ========================================
// STATUS APPEARANCES
// ========================================

const APPEARANCES = {
  blue: {
    background: colors.primaryLight,
    foreground: colors.primaryDark,
    border: "#BFDBFE",
  },

  green: {
    background: colors.successLight,
    foreground: colors.successDark,
    border: "#A7F3D0",
  },

  amber: {
    background: colors.warningLight,
    foreground: colors.warningDark,
    border: "#FDE68A",
  },

  red: {
    background: colors.dangerLight,
    foreground: colors.dangerDark,
    border: "#FECACA",
  },

  gray: {
    background: colors.surfaceMuted,
    foreground: "#475569",
    border: "#E2E8F0",
  },

  purple: {
    background: "#EDE9FE",
    foreground: "#6D28D9",
    border: "#DDD6FE",
  },
};

// ========================================
// STATUS CONFIGURATIONS
// ========================================

const STATUS_CONFIG = {
  // ORDER STATUSES

  pending: {
    tone: "amber",
    icon: "time-outline",
  },

  processing: {
    tone: "blue",
    icon: "sync-outline",
  },

  ongoing: {
    tone: "blue",
    icon: "sync-outline",
  },

  washing: {
    tone: "blue",
    icon: "water-outline",
  },

  drying: {
    tone: "blue",
    icon: "sunny-outline",
  },

  folding: {
    tone: "blue",
    icon: "shirt-outline",
  },

  ironing: {
    tone: "blue",
    icon: "shirt-outline",
  },

  ready: {
    tone: "green",
    icon: "checkmark-circle-outline",
  },

  "ready for pickup": {
    tone: "green",
    icon: "bag-check-outline",
  },

  "ready for release": {
    tone: "green",
    icon: "bag-check-outline",
  },

  completed: {
    tone: "gray",
    icon: "checkmark-done-outline",
  },

  released: {
    tone: "green",
    icon: "checkmark-done-outline",
  },

  "completed (legacy)": {
    tone: "gray",
    icon: "checkmark-done-outline",
  },

  cancelled: {
    tone: "red",
    icon: "close-circle-outline",
  },

  canceled: {
    tone: "red",
    icon: "close-circle-outline",
  },

  delayed: {
    tone: "amber",
    icon: "alert-circle-outline",
  },

  overdue: {
    tone: "red",
    icon: "alert-circle-outline",
  },

  // PAYMENT STATUSES

  paid: {
    tone: "green",
    icon: "checkmark-circle-outline",
  },

  unpaid: {
    tone: "red",
    icon: "wallet-outline",
  },

  "partially paid": {
    tone: "amber",
    icon: "wallet-outline",
  },

  "pending verification": {
    tone: "amber",
    icon: "time-outline",
  },

  "for verification": {
    tone: "amber",
    icon: "time-outline",
  },

  "awaiting payment": {
    tone: "amber",
    icon: "wallet-outline",
  },

  verified: {
    tone: "green",
    icon: "shield-checkmark-outline",
  },

  rejected: {
    tone: "red",
    icon: "close-circle-outline",
  },

  failed: {
    tone: "red",
    icon: "alert-circle-outline",
  },

  cash: {
    tone: "green",
    icon: "cash-outline",
  },

  gcash: {
    tone: "blue",
    icon: "phone-portrait-outline",
  },

  // QUEUE CLASSIFICATIONS

  normal: {
    tone: "gray",
    icon: "list-outline",
  },

  regular: {
    tone: "gray",
    icon: "list-outline",
  },

  priority: {
    tone: "amber",
    icon: "flag-outline",
  },

  express: {
    tone: "blue",
    icon: "flash-outline",
  },

  // ACCOUNT STATUSES

  active: {
    tone: "green",
    icon: "checkmark-circle-outline",
  },

  inactive: {
    tone: "gray",
    icon: "remove-circle-outline",
  },

  disabled: {
    tone: "red",
    icon: "ban-outline",
  },

  deactivated: {
    tone: "gray",
    icon: "ban-outline",
  },

  admin: {
    tone: "purple",
    icon: "shield-checkmark-outline",
  },

  staff: {
    tone: "blue",
    icon: "person-outline",
  },

  customer: {
    tone: "gray",
    icon: "person-outline",
  },

  // CUSTOMER FEEDBACK

  positive: {
    tone: "green",
    icon: "happy-outline",
  },

  neutral: {
    tone: "amber",
    icon: "remove-circle-outline",
  },

  negative: {
    tone: "red",
    icon: "sad-outline",
  },

  "very satisfied": {
    tone: "green",
    icon: "happy-outline",
  },

  satisfied: {
    tone: "green",
    icon: "happy-outline",
  },

  dissatisfied: {
    tone: "red",
    icon: "sad-outline",
  },

  "very dissatisfied": {
    tone: "red",
    icon: "sad-outline",
  },

  "not rated": {
    tone: "gray",
    icon: "star-outline",
  },

  // GENERAL STATUSES

  available: {
    tone: "green",
    icon: "checkmark-circle-outline",
  },

  unavailable: {
    tone: "gray",
    icon: "remove-circle-outline",
  },

  "open now": {
    tone: "green",
    icon: "storefront-outline",
  },

  closed: {
    tone: "red",
    icon: "time-outline",
  },

  unread: {
    tone: "blue",
    icon: "mail-unread-outline",
  },

  read: {
    tone: "gray",
    icon: "mail-open-outline",
  },
};

// ========================================
// STATUS HELPERS
// ========================================

function normalizeStatus(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
}

function formatStatus(value) {
  const normalized = normalizeStatus(value);

  if (!normalized) {
    return "Unknown";
  }

  if (normalized === "gcash") {
    return "GCash";
  }

  return normalized.replace(
    /\b\w/g,
    (character) => character.toUpperCase()
  );
}

export function getStatusAppearance(status) {
  const normalized = normalizeStatus(status);

  const configuration =
    STATUS_CONFIG[normalized] || {
      tone: "gray",
      icon: "help-circle-outline",
    };

  const appearance =
    APPEARANCES[configuration.tone] ||
    APPEARANCES.gray;

  return {
    status: normalized,
    label: formatStatus(status),
    tone: configuration.tone,
    icon: configuration.icon,
    ...appearance,
  };
}

// ========================================
// STATUS BADGE
// ========================================

export function StatusBadge({
  status,
  label,
  tone,
  icon,
  showIcon = true,
  outlined = false,
  size = "small",
  style,
  textStyle,
  accessibilityLabel,
}) {
  const configuration =
    getStatusAppearance(status);

  const appearance =
    APPEARANCES[tone] || configuration;

  const displayLabel =
    label ?? configuration.label;

  const displayIcon =
    icon || configuration.icon;

  const medium = size === "medium";
  const large = size === "large";

  const iconSize = large
    ? 17
    : medium
      ? 15
      : 13;

  const fontSize = large
    ? typography.size.body
    : medium
      ? typography.size.bodySmall
      : typography.size.sm;

  return (
    <View
      accessible
      accessibilityLabel={
        accessibilityLabel ||
        `Status: ${displayLabel}`
      }
      style={[
        styles.badge,
        {
          backgroundColor:
            appearance.background,

          borderColor: outlined
            ? appearance.border
            : colors.transparent,

          paddingHorizontal: large
            ? spacing.smd
            : spacing.sm,

          paddingVertical: large
            ? spacing.sm
            : spacing.xs,
        },
        style,
      ]}
    >
      {showIcon && !!displayIcon && (
        <Ionicons
          name={displayIcon}
          size={iconSize}
          color={appearance.foreground}
        />
      )}

      <Text
        style={[
          styles.label,
          {
            color: appearance.foreground,
            fontSize,
          },
          textStyle,
        ]}
      >
        {displayLabel}
      </Text>
    </View>
  );
}

export default StatusBadge;

// ========================================
// STYLES
// ========================================

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    borderRadius: radius.full,
    borderWidth: 1,
    gap: spacing.xs,
    maxWidth: "100%",
  },

  label: {
    fontWeight: typography.weight.semibold,
    flexShrink: 1,
  },
});