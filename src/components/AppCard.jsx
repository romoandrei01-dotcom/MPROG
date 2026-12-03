import {
  Pressable,
  StyleSheet,
  View,
} from "react-native";

import {
  colors,
  radius,
  shadows,
  spacing,
} from "../constants/theme";

// ========================================
// APP CARD
// ========================================

export function AppCard({
  children,
  style,
  padding = spacing.md,
  variant = "default",
  elevated = false,
  onPress,
  disabled = false,
  accessibilityLabel,
  accessibilityHint,
  ...rest
}) {
  const appearance =
    variant === "highlight"
      ? styles.highlight
      : variant === "flat"
        ? styles.flat
        : styles.default;

  const cardStyles = [
    styles.card,
    appearance,
    { padding },
    elevated && shadows.small,
    style,
  ];

  if (typeof onPress === "function") {
    return (
      <Pressable
        {...rest}
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled }}
        style={({ pressed }) => [
          cardStyles,
          pressed && styles.pressed,
          disabled && styles.disabled,
        ]}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <View
      {...rest}
      style={cardStyles}
      accessibilityLabel={accessibilityLabel}
    >
      {children}
    </View>
  );
}

export default AppCard;

// ========================================
// STYLES
// ========================================

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
  },

  default: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },

  highlight: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.borderStrong,
  },

  flat: {
    backgroundColor: colors.surface,
    borderColor: colors.transparent,
  },

  pressed: {
    opacity: 0.85,
  },

  disabled: {
    opacity: 0.5,
  },
});