import {
    ActivityIndicator,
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
// SKELETON CARD
// ========================================

function SkeletonCard({ compact = false }) {
  return (
    <View
      accessible={false}
      style={[
        styles.skeletonCard,
        compact && styles.compactSkeleton,
      ]}
    >
      <View style={styles.skeletonHeader}>
        <View style={styles.skeletonIcon} />

        <View style={styles.skeletonText}>
          <View
            style={[
              styles.skeletonLine,
              styles.skeletonTitle,
            ]}
          />

          <View
            style={[
              styles.skeletonLine,
              styles.skeletonSubtitle,
            ]}
          />
        </View>
      </View>

      {!compact && (
        <>
          <View
            style={[
              styles.skeletonLine,
              styles.skeletonFull,
            ]}
          />

          <View
            style={[
              styles.skeletonLine,
              styles.skeletonMedium,
            ]}
          />
        </>
      )}
    </View>
  );
}

// ========================================
// LOADING STATE
// ========================================

export function LoadingState({
  title = "Loading...",
  description,
  variant = "spinner",
  fullScreen = false,
  bordered = false,
  compact = false,
  count = 3,
  color = colors.primary,
  style,
}) {
  const safeCount = Math.min(
    10,
    Math.max(
      1,
      Math.floor(Number(count) || 3)
    )
  );

  // ======================================
  // SKELETON LOADING
  // ======================================

  if (variant === "skeleton") {
    return (
      <View
        accessible
        accessibilityLabel={title}
        accessibilityState={{ busy: true }}
        style={[
          styles.skeletonContainer,
          fullScreen && styles.fullScreen,
          style,
        ]}
      >
        {Array.from(
          { length: safeCount },
          (_, index) => (
            <SkeletonCard
              key={`skeleton-${index}`}
              compact={compact}
            />
          )
        )}
      </View>
    );
  }

  // ======================================
  // INLINE LOADING
  // ======================================

  if (variant === "inline") {
    return (
      <View
        accessible
        accessibilityLabel={title}
        accessibilityState={{ busy: true }}
        accessibilityLiveRegion="polite"
        style={[
          styles.inline,
          bordered && styles.bordered,
          style,
        ]}
      >
        <ActivityIndicator
          size="small"
          color={color}
        />

        {!!title && (
          <Text style={styles.inlineText}>
            {title}
          </Text>
        )}
      </View>
    );
  }

  // ======================================
  // STANDARD SPINNER
  // ======================================

  return (
    <View
      accessible
      accessibilityLabel={title}
      accessibilityState={{ busy: true }}
      accessibilityLiveRegion="polite"
      style={[
        styles.container,
        fullScreen && styles.fullScreen,
        bordered && styles.bordered,
        compact && styles.compact,
        style,
      ]}
    >
      <ActivityIndicator
        size={compact ? "small" : "large"}
        color={color}
      />

      {!!title && (
        <Text
          style={[
            styles.title,
            compact && styles.compactTitle,
          ]}
        >
          {title}
        </Text>
      )}

      {!!description && (
        <Text style={styles.description}>
          {description}
        </Text>
      )}
    </View>
  );
}

export default LoadingState;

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

  bordered: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
  },

  compact: {
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
  },

  title: {
    color: colors.text,
    fontSize: typography.size.lg,
    fontWeight: typography.weight.semibold,
    textAlign: "center",
    marginTop: spacing.md,
  },

  compactTitle: {
    fontSize: typography.size.body,
    marginTop: spacing.sm,
  },

  description: {
    color: colors.textSecondary,
    fontSize: typography.size.bodySmall,
    lineHeight: typography.lineHeight.body,
    textAlign: "center",
    marginTop: spacing.sm,
    maxWidth: 320,
  },

  inline: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.smd,
    gap: spacing.sm,
  },

  inlineText: {
    color: colors.textSecondary,
    fontSize: typography.size.body,
    flexShrink: 1,
  },

  skeletonContainer: {
    gap: spacing.smd,
  },

  skeletonCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.smd,
  },

  compactSkeleton: {
    padding: spacing.smd,
  },

  skeletonHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.smd,
  },

  skeletonIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.primaryLight,
  },

  skeletonText: {
    flex: 1,
    gap: spacing.sm,
  },

  skeletonLine: {
    backgroundColor: colors.borderLight,
    borderRadius: radius.full,
    height: 10,
  },

  skeletonTitle: {
    width: "65%",
    height: 14,
  },

  skeletonSubtitle: {
    width: "45%",
  },

  skeletonFull: {
    width: "100%",
    backgroundColor: colors.surfaceMuted,
  },

  skeletonMedium: {
    width: "75%",
    backgroundColor: colors.surfaceMuted,
  },
});