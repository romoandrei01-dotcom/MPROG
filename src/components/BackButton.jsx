import Ionicons from "@expo/vector-icons/Ionicons";

import { router } from "expo-router";

import { useRef, useState } from "react";

import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { getSession } from "../utils/auth";

import {
  colors,
  radius,
  spacing,
  typography,
} from "../constants/theme";

// ========================================
// BACK BUTTON
// ========================================

export default function BackButton({
  title = "Back to Dashboard",
  destination,
  onPress,
  useHistory = false,
  disabled = false,
  style,
  textStyle,
}) {
  const navigationLock = useRef(false);
  const [navigating, setNavigating] =
    useState(false);

  const handleBack = async () => {
    if (disabled || navigationLock.current) {
      return;
    }

    navigationLock.current = true;
    setNavigating(true);

    try {
      if (typeof onPress === "function") {
        await onPress();
        return;
      }

      if (destination) {
        router.replace(destination);
        return;
      }

      if (useHistory && router.canGoBack()) {
        router.back();
        return;
      }

      const session = await getSession();

      if (!session) {
        router.replace("/login");
        return;
      }

      if (session.role === "admin") {
        router.replace("/admin");
      } else if (session.role === "staff") {
        router.replace("/staff");
      } else {
        router.replace("/login");
      }
    } catch (error) {
      console.error(
        "Navigation error:",
        error
      );

      router.replace("/login");
    } finally {
      navigationLock.current = false;
      setNavigating(false);
    }
  };

  return (
    <Pressable
      onPress={handleBack}
      disabled={disabled || navigating}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{
        disabled: disabled || navigating,
        busy: navigating,
      }}
      style={({ pressed }) => [
        styles.button,
        style,
        pressed && styles.pressed,
        (disabled || navigating) &&
          styles.disabled,
      ]}
    >
      <View style={styles.icon}>
        <Ionicons
          name="chevron-back"
          size={22}
          color={colors.primary}
        />
      </View>

      <Text
        style={[
          styles.label,
          textStyle,
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

// ========================================
// STYLES
// ========================================

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    minHeight: 44,
    paddingVertical: 10,
    marginBottom: spacing.smd,
    maxWidth: "100%",
  },

  icon: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },

  label: {
    color: colors.primary,
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    flexShrink: 1,
  },

  pressed: {
    opacity: 0.75,
  },

  disabled: {
    opacity: 0.5,
  },
});