import Ionicons from "@expo/vector-icons/Ionicons";

import {
    StyleSheet,
    Text,
    View,
} from "react-native";

import AppButton from "./AppButton";

import {
    colors,
    radius,
    spacing,
    typography,
} from "../constants/theme";

// ========================================
// EMPTY STATE PRESETS
// ========================================

export const EMPTY_STATE_PRESETS = {
  default: {
    icon: "file-tray-outline",
    title: "No records found",
    description:
      "There are no records available at the moment.",
  },

  orders: {
    icon: "clipboard-outline",
    title: "No orders yet",
    description:
      "Laundry orders will appear here once created.",
  },

  customers: {
    icon: "people-outline",
    title: "No customers yet",
    description:
      "Registered customers will appear here.",
  },

  services: {
    icon: "shirt-outline",
    title: "No services available",
    description:
      "Laundry services will appear here once added.",
  },

  staff: {
    icon: "person-outline",
    title: "No staff accounts",
    description:
      "Staff accounts will appear here once registered.",
  },

  search: {
    icon: "search-outline",
    title: "No results found",
    description:
      "Try another search keyword or adjust your filters.",
  },

  notifications: {
    icon: "notifications-off-outline",
    title: "No notifications",
    description:
      "New updates and notifications will appear here.",
  },

  feedback: {
    icon: "chatbubbles-outline",
    title: "No customer feedback yet",
    description:
      "Customer ratings and reviews will appear here after submission.",
  },

  reports: {
    icon: "bar-chart-outline",
    title: "No report data",
    description:
      "There are no available records for the selected reporting period.",
  },

  payments: {
    icon: "wallet-outline",
    title: "No payment records",
    description:
      "Recorded payment transactions will appear here.",
  },

  releases: {
    icon: "bag-check-outline",
    title: "No release records",
    description:
      "Completed order releases will appear here.",
  },

  activity: {
    icon: "time-outline",
    title: "No recent activity",
    description:
      "Recorded activities will appear here.",
  },
};

// ========================================
// EMPTY STATE COMPONENT
// ========================================

export function EmptyState({
  type = "default",
  title,
  description,
  icon,
  actionLabel,
  actionIcon,
  onAction,
  actionVariant = "primary",
  secondaryActionLabel,
  onSecondaryAction,
  compact = false,
  bordered = true,
  style,
}) {
  const preset =
    EMPTY_STATE_PRESETS[type] ||
    EMPTY_STATE_PRESETS.default;

  const displayTitle =
    title ?? preset.title;

  const displayDescription =
    description ?? preset.description;

  const displayIcon =
    icon || preset.icon;

  const hasAction =
    !!actionLabel &&
    typeof onAction === "function";

  const hasSecondaryAction =
    !!secondaryActionLabel &&
    typeof onSecondaryAction === "function";

  return (
    <View
      style={[
        styles.container,
        bordered && styles.bordered,
        compact && styles.compact,
        style,
      ]}
    >
      <View
        style={[
          styles.iconContainer,
          compact && styles.compactIcon,
        ]}
      >
        <Ionicons
          name={displayIcon}
          size={compact ? 26 : 34}
          color={colors.primary}
        />
      </View>

      <Text
        style={[
          styles.title,
          compact && styles.compactTitle,
        ]}
        accessibilityRole="header"
      >
        {displayTitle}
      </Text>

      {!!displayDescription && (
        <Text style={styles.description}>
          {displayDescription}
        </Text>
      )}

      {(hasAction || hasSecondaryAction) && (
        <View style={styles.actions}>
          {hasAction && (
            <AppButton
              title={actionLabel}
              icon={actionIcon}
              variant={actionVariant}
              onPress={onAction}
              size="small"
            />
          )}

          {hasSecondaryAction && (
            <AppButton
              title={secondaryActionLabel}
              variant="ghost"
              onPress={onSecondaryAction}
              size="small"
            />
          )}
        </View>
      )}
    </View>
  );
}

export default EmptyState;

// ========================================
// STYLES
// ========================================

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xxl,
  },

  bordered: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
  },

  compact: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.lg,
  },

  iconContainer: {
    width: 72,
    height: 72,
    borderRadius: radius.full,
    backgroundColor: colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
  },

  compactIcon: {
    width: 52,
    height: 52,
    marginBottom: spacing.smd,
  },

  title: {
    fontSize: typography.size.xl,
    fontWeight: typography.weight.bold,
    color: colors.text,
    textAlign: "center",
  },

  compactTitle: {
    fontSize: typography.size.lg,
  },

  description: {
    color: colors.textSecondary,
    fontSize: typography.size.body,
    lineHeight: typography.lineHeight.body,
    textAlign: "center",
    marginTop: spacing.sm,
    maxWidth: 360,
  },

  actions: {
    width: "100%",
    maxWidth: 280,
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
});
