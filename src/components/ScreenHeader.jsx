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
// SCREEN HEADER
// ========================================

export function ScreenHeader({
  title,
  subtitle,
  icon,
  rightAction,
  style,
  titleStyle,
  subtitleStyle,
  compact = false,
}) {
  return (
    <View
      style={[
        styles.container,
        compact && styles.compact,
        style,
      ]}
    >
      <View style={styles.main}>
        {!!icon && (
          <View style={styles.iconContainer}>
            <Ionicons
              name={icon}
              size={25}
              color={colors.primary}
            />
          </View>
        )}

        <View style={styles.textContainer}>
          <Text
            accessibilityRole="header"
            style={[
              styles.title,
              compact && styles.compactTitle,
              titleStyle,
            ]}
          >
            {title}
          </Text>

          {!!subtitle && (
            <Text
              style={[
                styles.subtitle,
                subtitleStyle,
              ]}
            >
              {subtitle}
            </Text>
          )}
        </View>
      </View>

      {!!rightAction && (
        <View style={styles.rightAction}>
          {rightAction}
        </View>
      )}
    </View>
  );
}

export default ScreenHeader;

// ========================================
// STYLES
// ========================================

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: spacing.smd,
    marginBottom: spacing.lg,
  },

  compact: {
    marginBottom: spacing.md,
  },

  main: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    minWidth: 160,
    gap: spacing.smd,
  },

  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },

  textContainer: {
    flex: 1,
    minWidth: 0,
  },

  title: {
    color: colors.text,
    fontSize: typography.size.display,
    fontWeight: typography.weight.extraBold,
  },

  compactTitle: {
    fontSize: typography.size.title,
  },

  subtitle: {
    color: colors.textSecondary,
    fontSize: typography.size.body,
    lineHeight: typography.lineHeight.body,
    marginTop: spacing.xs,
  },

  rightAction: {
    flexShrink: 0,
  },
});