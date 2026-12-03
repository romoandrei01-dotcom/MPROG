
import Ionicons from "@expo/vector-icons/Ionicons";

import {
    router,
    useFocusEffect,
} from "expo-router";

import {
    useCallback,
    useRef,
    useState,
} from "react";

import {
    AppState,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";

import {
    getUnreadNotificationCount,
} from "../utils/notifications";

// ========================================
// COLORS
// ========================================

const COLORS = {
  primary: "#2563EB",
  primaryDark: "#1D4ED8",
  background: "#EFF6FF",
  white: "#FFFFFF",
  border: "#BFDBFE",
  danger: "#DC2626",
  secondary: "#64748B",
  disabled: "#CBD5E1",
  lightBlue: "#DBEAFE",
};

// ========================================
// CONFIGURATION
// ========================================

const REFRESH_INTERVAL = 5000;

// ========================================
// NOTIFICATION BELL COMPONENT
// ========================================

export default function NotificationBell({
  customerId = "",
  variant = "light",
  size = 24,
  disabled = false,
  style,
}) {
  // ======================================
  // STATE
  // ======================================

  const [unreadCount, setUnreadCount] =
    useState(0);

  const [hasError, setHasError] =
    useState(false);

  const activeRef = useRef(false);

  const requestVersion = useRef(0);

  const loadingRef = useRef(false);

  const navigationLock = useRef(false);

  const isDark = variant === "dark";

  // ======================================
  // LOAD UNREAD NOTIFICATION COUNT
  // ======================================

  const refreshCount = useCallback(
    async () => {
      if (
        !activeRef.current ||
        loadingRef.current ||
        disabled
      ) {
        return;
      }

      loadingRef.current = true;

      const version =
        ++requestVersion.current;

      try {
        const count =
          await getUnreadNotificationCount(
            customerId
          );

        if (
          !activeRef.current ||
          version !== requestVersion.current
        ) {
          return;
        }

        const normalizedCount =
          Number(count);

        setUnreadCount(
          Number.isFinite(normalizedCount)
            ? Math.max(
                0,
                Math.floor(normalizedCount)
              )
            : 0
        );

        setHasError(false);
      } catch (error) {
        if (
          activeRef.current &&
          version === requestVersion.current
        ) {
          setHasError(true);
        }

        console.warn(
          "Unable to load notifications:",
          error?.message || error
        );
      } finally {
        if (
          version === requestVersion.current
        ) {
          loadingRef.current = false;
        }
      }
    },
    [customerId, disabled]
  );

  // ======================================
  // REFRESH WHEN SCREEN IS FOCUSED
  // ======================================

  useFocusEffect(
    useCallback(() => {
      activeRef.current = true;

      navigationLock.current = false;

      loadingRef.current = false;

      requestVersion.current += 1;

      setUnreadCount(0);

      setHasError(false);

      if (disabled) {
        return () => {
          activeRef.current = false;

          requestVersion.current += 1;
        };
      }

      refreshCount();

      // Refresh periodically while the
      // dashboard is active.

      const interval = setInterval(() => {
        if (
          AppState.currentState === "active"
        ) {
          refreshCount();
        }
      }, REFRESH_INTERVAL);

      // Refresh when returning to the app.

      const subscription =
        AppState.addEventListener(
          "change",
          (nextState) => {
            if (
              nextState === "active" &&
              activeRef.current
            ) {
              refreshCount();
            }
          }
        );

      // Clean up when leaving the screen.

      return () => {
        activeRef.current = false;

        requestVersion.current += 1;

        loadingRef.current = false;

        clearInterval(interval);

        subscription.remove();
      };
    }, [refreshCount, disabled])
  );

  // ======================================
  // OPEN NOTIFICATION CENTER
  // ======================================

  const handlePress = () => {
    if (
      disabled ||
      navigationLock.current
    ) {
      return;
    }

    navigationLock.current = true;

    const normalizedCustomerId =
      String(customerId ?? "").trim();

    try {
      if (normalizedCustomerId) {
        router.push({
          pathname: "/notifications",
          params: {
            customerId:
              normalizedCustomerId,
          },
        });
      } else {
        router.push("/notifications");
      }
    } catch (error) {
      navigationLock.current = false;

      console.warn(
        "Unable to open notifications:",
        error?.message || error
      );
    }
  };

  // ======================================
  // BADGE LABEL
  // ======================================

  const badgeLabel =
    unreadCount > 99
      ? "99+"
      : String(unreadCount);

  // ======================================
  // ACCESSIBILITY LABEL
  // ======================================

  const accessibilityLabel =
    unreadCount > 0
      ? `Notifications, ${unreadCount} unread`
      : "Notifications";

  // ======================================
  // RENDER COMPONENT
  // ======================================

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={
        accessibilityLabel
      }
      accessibilityHint={
        "Opens your notification center"
      }
      accessibilityState={{
        disabled,
      }}
      hitSlop={8}
      style={({ pressed }) => [
        styles.button,

        isDark
          ? styles.darkButton
          : styles.lightButton,

        disabled &&
          styles.disabledButton,

        pressed &&
          !disabled &&
          styles.pressedButton,

        style,
      ]}
    >
      {/* NOTIFICATION ICON */}

      <Ionicons
        name={
          unreadCount > 0
            ? "notifications"
            : "notifications-outline"
        }
        size={size}
        color={
          disabled
            ? COLORS.disabled
            : isDark
            ? COLORS.white
            : COLORS.primary
        }
      />

      {/* UNREAD NOTIFICATION BADGE */}

      {!disabled &&
        !hasError &&
        unreadCount > 0 && (
          <View
            style={[
              styles.badge,

              unreadCount > 9 &&
                styles.wideBadge,

              unreadCount > 99 &&
                styles.extraWideBadge,

              isDark &&
                styles.darkBadgeBorder,
            ]}
            pointerEvents="none"
          >
            <Text
              style={styles.badgeText}
              numberOfLines={1}
            >
              {badgeLabel}
            </Text>
          </View>
        )}

      {/* NOTIFICATION LOAD ERROR */}

      {!disabled && hasError && (
        <View
          style={[
            styles.errorBadge,

            isDark &&
              styles.darkBadgeBorder,
          ]}
          pointerEvents="none"
        >
          <Text
            style={styles.errorBadgeText}
          >
            !
          </Text>
        </View>
      )}
    </Pressable>
  );
}

// ========================================
// STYLES
// ========================================

const styles = StyleSheet.create({
  button: {
    width: 46,
    height: 46,

    borderRadius: 15,

    alignItems: "center",
    justifyContent: "center",

    position: "relative",

    overflow: "visible",

    borderWidth: 1,
  },

  lightButton: {
    backgroundColor: COLORS.background,

    borderColor: COLORS.border,
  },

  darkButton: {
    backgroundColor:
      "rgba(255, 255, 255, 0.16)",

    borderColor:
      "rgba(255, 255, 255, 0.30)",
  },

  disabledButton: {
    opacity: 0.55,
  },

  pressedButton: {
    opacity: 0.75,

    transform: [
      {
        scale: 0.96,
      },
    ],
  },

  badge: {
    position: "absolute",

    top: -6,
    right: -6,

    minWidth: 21,
    height: 21,

    paddingHorizontal: 4,

    borderRadius: 11,

    backgroundColor: COLORS.danger,

    borderWidth: 2,

    borderColor: COLORS.white,

    alignItems: "center",
    justifyContent: "center",

    zIndex: 10,
  },

  wideBadge: {
    minWidth: 25,

    paddingHorizontal: 5,
  },

  extraWideBadge: {
    minWidth: 31,

    paddingHorizontal: 5,
  },

  darkBadgeBorder: {
    borderColor: COLORS.primary,
  },

  badgeText: {
    color: COLORS.white,

    fontSize: 10,

    fontWeight: "800",

    textAlign: "center",

    includeFontPadding: false,
  },

  errorBadge: {
    position: "absolute",

    top: -4,
    right: -4,

    width: 17,
    height: 17,

    borderRadius: 9,

    backgroundColor: "#F59E0B",

    borderWidth: 2,

    borderColor: COLORS.white,

    alignItems: "center",
    justifyContent: "center",

    zIndex: 10,
  },

  errorBadgeText: {
    color: COLORS.white,

    fontSize: 10,

    fontWeight: "800",

    includeFontPadding: false,
  },
});
