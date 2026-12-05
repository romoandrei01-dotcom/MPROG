import Ionicons from "@expo/vector-icons/Ionicons";

import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import {
  colors,
  radius,
  sizes,
  spacing,
  typography,
} from "../constants/theme";

// ========================================
// BUTTON VARIANTS
// ========================================

const VARIANTS = {
  primary: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
    textColor: colors.white,
  },

  secondary: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primaryLight,
    textColor: colors.primaryDark,
  },

  outline: {
    backgroundColor: colors.white,
    borderColor: colors.primary,
    textColor: colors.primary,
  },

  danger: {
    backgroundColor: colors.danger,
    borderColor: colors.danger,
    textColor: colors.white,
  },

  success: {
    backgroundColor: colors.success,
    borderColor: colors.success,
    textColor: colors.white,
  },

  ghost: {
    backgroundColor: colors.transparent,
    borderColor: colors.transparent,
    textColor: colors.primary,
  },
};

// ========================================
// APP BUTTON
// ========================================

export function AppButton({
  title,
  children,
  onPress,
  loading = false,
  loadingText = "Please wait...",
  disabled = false,
  variant = "primary",
  icon,
  iconPosition = "left",
  iconSize = 20,
  fullWidth = true,
  size = "medium",
  style,
  textStyle,
  accessibilityLabel,
  accessibilityHint,
  ...rest
}) {
  const appearance =
    VARIANTS[variant] || VARIANTS.primary;

  const isDisabled = disabled || loading;

  const buttonHeight =
    size === "small"
      ? 44
      : size === "large"
        ? 58
        : sizes.buttonHeight;

  const renderIcon = () =>
    icon ? (
      <Ionicons
        name={icon}
        size={iconSize}
        color={appearance.textColor}
      />
    ) : null;

  return (
    <Pressable
      {...rest}
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={
        accessibilityLabel ||
        (typeof title === "string" ? title : undefined)
      }
      accessibilityHint={accessibilityHint}
      accessibilityState={{
        disabled: isDisabled,
        busy: loading,
      }}
      style={({ pressed }) => [
        styles.button,
        {
          minHeight: buttonHeight,
          backgroundColor:
            appearance.backgroundColor,
          borderColor: appearance.borderColor,
          width: fullWidth ? "100%" : undefined,
        },
        style,
        pressed &&
          !isDisabled &&
          styles.pressed,
        isDisabled && styles.disabled,
      ]}
    >
      <View style={styles.content}>
        {loading ? (
          <>
            <ActivityIndicator
              size="small"
              color={appearance.textColor}
            />

            <Text
              style={[
                styles.text,
                { color: appearance.textColor },
                textStyle,
              ]}
            >
              {loadingText}
            </Text>
          </>
        ) : (
          <>
            {iconPosition === "left" &&
              renderIcon()}

            {children ?? (
              <Text
                style={[
                  styles.text,
                  {
                    color: appearance.textColor,
                  },
                  textStyle,
                ]}
              >
                {title}
              </Text>
            )}

            {iconPosition === "right" &&
              renderIcon()}
          </>
        )}
      </View>
    </Pressable>
  );
}

export default AppButton;

// ========================================
// STYLES
// ========================================

const styles = StyleSheet.create({
  button: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.smd,
    justifyContent: "center",
    alignItems: "center",
  },

  content: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    maxWidth: "100%",
  },

  text: {
    fontSize: typography.size.lg,
    fontWeight: typography.weight.bold,
    textAlign: "center",
    flexShrink: 1,
  },

  pressed: {
    opacity: 0.8,
  },

  disabled: {
    opacity: 0.5,
  },
});