import Ionicons from "@expo/vector-icons/Ionicons";

import { useState } from "react";

import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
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
// APP INPUT
// ========================================

export function AppInput({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = "default",
  error,
  helperText,
  required = false,
  disabled = false,
  editable = true,
  icon,
  secureTextEntry = false,
  multiline = false,
  numberOfLines = 4,
  maxLength,
  showCharacterCount = false,
  containerStyle,
  inputStyle,
  style,
  onFocus,
  onBlur,
  accessibilityLabel,
  ...rest
}) {
  const [focused, setFocused] = useState(false);
  const [passwordVisible, setPasswordVisible] =
    useState(false);

  const isEditable = editable && !disabled;

  const borderColor = error
    ? colors.danger
    : focused
      ? colors.primary
      : colors.border;

  const characterCount = String(value ?? "").length;

  return (
    <View
      style={[
        styles.container,
        containerStyle,
      ]}
    >
      {!!label && (
        <Text style={styles.label}>
          {label}

          {required && (
            <Text style={styles.required}>
              {" *"}
            </Text>
          )}
        </Text>
      )}

      <View
        style={[
          styles.inputContainer,
          { borderColor },
          multiline && styles.multilineContainer,
          !isEditable && styles.disabledContainer,
        ]}
      >
        {!!icon && (
          <Ionicons
            name={icon}
            size={20}
            color={
              error
                ? colors.danger
                : focused
                  ? colors.primary
                  : colors.textSecondary
            }
            style={styles.leftIcon}
          />
        )}

        <TextInput
          {...rest}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          keyboardType={keyboardType}
          editable={isEditable}
          secureTextEntry={
            secureTextEntry && !passwordVisible
          }
          multiline={multiline}
          numberOfLines={
            multiline ? numberOfLines : undefined
          }
          maxLength={maxLength}
          accessibilityLabel={
            accessibilityLabel || label || placeholder
          }
          accessibilityState={{
            disabled: !isEditable,
          }}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[
            styles.input,
            multiline && styles.multilineInput,
            !isEditable && styles.disabledInput,
            style,
            inputStyle,
          ]}
        />

        {secureTextEntry && (
          <Pressable
            onPress={() =>
              setPasswordVisible(
                (previous) => !previous
              )
            }
            disabled={!isEditable}
            accessibilityRole="button"
            accessibilityLabel={
              passwordVisible
                ? "Hide password"
                : "Show password"
            }
            style={styles.passwordButton}
          >
            <Ionicons
              name={
                passwordVisible
                  ? "eye-off-outline"
                  : "eye-outline"
              }
              size={21}
              color={colors.textSecondary}
            />
          </Pressable>
        )}
      </View>

      {(error ||
        helperText ||
        showCharacterCount) && (
        <View style={styles.footer}>
          <View style={styles.messageContainer}>
            {!!error ? (
              <Text
                style={styles.errorText}
                accessibilityLiveRegion="polite"
              >
                {error}
              </Text>
            ) : !!helperText ? (
              <Text style={styles.helperText}>
                {helperText}
              </Text>
            ) : null}
          </View>

          {showCharacterCount && (
            <Text style={styles.characterCount}>
              {characterCount}
              {maxLength != null
                ? `/${maxLength}`
                : ""}
            </Text>
          )}
        </View>
      )}
    </View>
  );
}

export default AppInput;

// ========================================
// STYLES
// ========================================

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.md,
  },

  label: {
    color: colors.text,
    fontSize: typography.size.body,
    fontWeight: typography.weight.semibold,
    marginBottom: spacing.sm,
  },

  required: {
    color: colors.danger,
  },

  inputContainer: {
    minHeight: sizes.inputHeight,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.smd,
  },

  input: {
    flex: 1,
    minWidth: 0,
    minHeight: sizes.inputHeight - 2,
    color: colors.text,
    fontSize: typography.size.lg,
    paddingVertical: spacing.smd,
  },

  leftIcon: {
    marginRight: spacing.sm,
  },

  multilineContainer: {
    alignItems: "flex-start",
  },

  multilineInput: {
    minHeight: 110,
    textAlignVertical: "top",
  },

  passwordButton: {
    minWidth: sizes.touchTarget,
    minHeight: sizes.touchTarget,
    alignItems: "center",
    justifyContent: "center",
  },

  disabledContainer: {
    backgroundColor: colors.surfaceMuted,
  },

  disabledInput: {
    color: colors.textDisabled,
  },

  footer: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginTop: spacing.xs,
    gap: spacing.sm,
  },

  messageContainer: {
    flex: 1,
  },

  errorText: {
    color: colors.danger,
    fontSize: typography.size.sm,
    lineHeight: 18,
  },

  helperText: {
    color: colors.textSecondary,
    fontSize: typography.size.sm,
    lineHeight: 18,
  },

  characterCount: {
    color: colors.textSecondary,
    fontSize: typography.size.sm,
  },
});