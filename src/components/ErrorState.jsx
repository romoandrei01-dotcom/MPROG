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
// ERROR PRESETS
// ========================================

export const ERROR_STATE_PRESETS = {
  default: {
    icon: "alert-circle-outline",
    title: "Something went wrong",
    description:
      "An unexpected error occurred. Please try again.",
    tone: "danger",
  },

  loading: {
    icon: "alert-circle-outline",
    title: "Unable to load records",
    description:
      "We could not retrieve your records. Please try again.",
    tone: "danger",
  },

  saving: {
    icon: "save-outline",
    title: "Unable to save changes",
    description:
      "Your changes could not be saved. Please try again.",
    tone: "danger",
  },

  access: {
    icon: "shield-outline",
    title: "Access Restricted",
    description:
      "You do not have permission to access this feature.",
    tone: "warning",
  },

  session: {
    icon: "lock-closed-outline",
    title: "Session Expired",
    description:
      "Please sign in again to continue.",
    tone: "warning",
  },

  notFound: {
    icon: "search-outline",
    title: "Record Not Found",
    description:
      "The requested record is no longer available or could not be found.",
    tone: "warning",
  },

  storage: {
    icon: "server-outline",
    title: "Storage Unavailable",
    description:
      "WashTrack could not access the locally stored records.",
    tone: "danger",
  },

  validation: {
    icon: "alert-circle-outline",
    title: "Check Your Information",
    description:
      "Please review the required information and try again.",
    tone: "warning",
  },

  payment: {
    icon: "wallet-outline",
    title: "Payment Unavailable",
    description:
      "The payment operation could not be completed.",
    tone: "danger",
  },

  export: {
    icon: "document-outline",
    title: "Report Export Failed",
    description:
      "The requested report could not be generated. Please try again.",
    tone: "danger",
  },

  camera: {
    icon: "camera-outline",
    title: "Camera Unavailable",
    description:
      "Check your camera permissions or use manual order lookup.",
    tone: "warning",
  },
};

// ========================================
// ERROR APPEARANCES
// ========================================

const ERROR_APPEARANCES = {
  danger: {
    foreground: colors.danger,
    background: colors.dangerLight,
    border: "#FECACA",
  },

  warning: {
    foreground: colors.warningDark,
    background: colors.warningLight,
    border: "#FDE68A",
  },

  info: {
    foreground: colors.primary,
    background: colors.primaryLight,
    border: colors.border,
  },
};

// ========================================
// ERROR STATE
// ========================================

export function ErrorState({
  type = "default",
  title,
  description,
  icon,
  tone,
  onRetry,
  retryLabel = "Try Again",
  retrying = false,
  onAction,
  actionLabel,
  actionIcon,
  actionVariant = "outline",
  compact = false,
  fullScreen = false,
  bordered = true,
  style,
}) {
  const preset =
    ERROR_STATE_PRESETS[type] ||
    ERROR_STATE_PRESETS.default;

  const appearance =
    ERROR_APPEARANCES[tone || preset.tone] ||
    ERROR_APPEARANCES.danger;

  const displayTitle =
    title ?? preset.title;

  const displayDescription =
    description ?? preset.description;

  const displayIcon =
    icon || preset.icon;

  const hasRetry =
    typeof onRetry === "function";

  const hasAction =
    typeof onAction === "function" &&
    !!actionLabel;

  return (
    <View
      style={[
        styles.container,
        fullScreen && styles.fullScreen,
        bordered && {
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: appearance.border,
          borderRadius: radius.lg,
        },
        compact && styles.compact,
        style,
      ]}
    >
      <View
        style={[
          styles.iconContainer,
          {
            backgroundColor:
              appearance.background,
          },
          compact && styles.compactIcon,
        ]}
      >
        <Ionicons
          name={displayIcon}
          size={compact ? 26 : 34}
          color={appearance.foreground}
        />
      </View>

      <Text
        accessibilityRole="header"
        accessibilityLiveRegion="polite"
        style={[
          styles.title,
          compact && styles.compactTitle,
        ]}
      >
        {displayTitle}
      </Text>

      {!!displayDescription && (
        <Text style={styles.description}>
          {displayDescription}
        </Text>
      )}

      {(hasRetry || hasAction) && (
        <View style={styles.actions}>
          {hasRetry && (
            <AppButton
              title={retryLabel}
              icon="refresh-outline"
              onPress={onRetry}
              loading={retrying}
              loadingText="Retrying..."
              size="small"
            />
          )}

          {hasAction && (
            <AppButton
              title={actionLabel}
              icon={actionIcon}
              variant={actionVariant}
              onPress={onAction}
              disabled={retrying}
              size="small"
            />
          )}
        </View>
      )}
    </View>
  );
}

export default ErrorState;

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

  fullScreen: {
    flex: 1,
    backgroundColor: colors.background,
  },

  compact: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.lg,
  },

  iconContainer: {
    width: 72,
    height: 72,
    borderRadius: radius.full,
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
    color: colors.text,
    fontSize: typography.size.xl,
    fontWeight: typography.weight.bold,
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