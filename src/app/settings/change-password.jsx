
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

import {
    changeMyPassword,
    getSession,
} from "../../utils/auth";

const COLORS = {
  primary: "#2563EB",
  background: "#EFF6FF",
  white: "#FFFFFF",
  text: "#0F172A",
  secondary: "#64748B",
  border: "#BFDBFE",
  lightBlue: "#DBEAFE",
  success: "#16A34A",
  danger: "#DC2626",
};

export default function ChangePasswordScreen() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [currentPassword, setCurrentPassword] =
    useState("");

  const [newPassword, setNewPassword] =
    useState("");

  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [showCurrent, setShowCurrent] =
    useState(false);

  const [showNew, setShowNew] =
    useState(false);

  const [showConfirm, setShowConfirm] =
    useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function checkSession() {
        try {
          const session = await getSession();

          if (!active) return;

          if (!session) {
            router.replace("/login");
          }
        } catch {
          if (active) {
            router.replace("/login");
          }
        } finally {
          if (active) {
            setLoading(false);
          }
        }
      }

      checkSession();

      return () => {
        active = false;
      };
    }, [])
  );

  const hasInput =
    currentPassword.length > 0 ||
    newPassword.length > 0 ||
    confirmPassword.length > 0;

  const passwordLengthValid =
    newPassword.length >= 8;

  const passwordsMatch =
    confirmPassword.length > 0 &&
    newPassword === confirmPassword;

  const differentPassword =
    newPassword.length > 0 &&
    currentPassword !== newPassword;

  const canSave =
    currentPassword.length > 0 &&
    passwordLengthValid &&
    passwordsMatch &&
    differentPassword &&
    !saving;

  const handleBack = () => {
    if (saving) return;

    if (!hasInput) {
      router.back();
      return;
    }

    Alert.alert(
      "Discard Changes?",
      "Your password changes have not been saved.",
      [
        {
          text: "Keep Editing",
          style: "cancel",
        },
        {
          text: "Discard",
          style: "destructive",
          onPress: () => router.back(),
        },
      ]
    );
  };

  const handleChangePassword = () => {
    if (saving) return;

    if (!currentPassword) {
      Alert.alert(
        "Current Password Required",
        "Please enter your current password."
      );
      return;
    }

    if (newPassword.length < 8) {
      Alert.alert(
        "Password Too Short",
        "Your new password must contain at least 8 characters."
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert(
        "Passwords Do Not Match",
        "Please confirm your new password correctly."
      );
      return;
    }

    if (currentPassword === newPassword) {
      Alert.alert(
        "Choose a Different Password",
        "Your new password must be different from your current password."
      );
      return;
    }

    Alert.alert(
      "Change Password",
      "Are you sure you want to update your account password?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Confirm",
          onPress: savePassword,
        },
      ]
    );
  };

  const savePassword = async () => {
    if (saving) return;

    setSaving(true);

    try {
      await changeMyPassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      Alert.alert(
        "Password Updated",
        "Your password has been changed successfully. Use your new password the next time you log in.",
        [
          {
            text: "OK",
            onPress: () =>
              router.replace("/settings"),
          },
        ]
      );
    } catch (error) {
      Alert.alert(
        "Unable to Change Password",
        error.message || "Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator
          size="large"
          color={COLORS.primary}
        />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={
        Platform.OS === "ios"
          ? "padding"
          : undefined
      }
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* BACK BUTTON */}

        <Pressable
          style={styles.backRow}
          onPress={handleBack}
        >
          <View style={styles.backIcon}>
            <Ionicons
              name="arrow-back"
              size={21}
              color={COLORS.primary}
            />
          </View>

          <Text style={styles.backText}>
            Back to Settings
          </Text>
        </Pressable>

        {/* HEADER */}

        <Text style={styles.title}>
          Change Password
        </Text>

        <Text style={styles.subtitle}>
          Keep your WashTrack account secure by
          updating your password.
        </Text>

        {/* SECURITY ICON */}

        <View style={styles.securityCard}>
          <View style={styles.securityIcon}>
            <Ionicons
              name="shield-checkmark"
              size={36}
              color={COLORS.primary}
            />
          </View>

          <Text style={styles.securityTitle}>
            Account Security
          </Text>

          <Text style={styles.securityDescription}>
            Choose a strong password that you
            haven't used before.
          </Text>
        </View>

        {/* PASSWORD FORM */}

        <Text style={styles.sectionTitle}>
          Update Password
        </Text>

        <View style={styles.formCard}>
          <PasswordField
            label="Current Password"
            placeholder="Enter current password"
            value={currentPassword}
            onChangeText={setCurrentPassword}
            visible={showCurrent}
            onToggle={() =>
              setShowCurrent(!showCurrent)
            }
          />

          <View style={styles.divider} />

          <PasswordField
            label="New Password"
            placeholder="Enter new password"
            value={newPassword}
            onChangeText={setNewPassword}
            visible={showNew}
            onToggle={() =>
              setShowNew(!showNew)
            }
          />

          <PasswordField
            label="Confirm New Password"
            placeholder="Re-enter new password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            visible={showConfirm}
            onToggle={() =>
              setShowConfirm(!showConfirm)
            }
          />
        </View>

        {/* PASSWORD REQUIREMENTS */}

        <Text style={styles.sectionTitle}>
          Password Requirements
        </Text>

        <View style={styles.requirementsCard}>
          <RequirementRow
            label="At least 8 characters"
            valid={passwordLengthValid}
          />

          <RequirementRow
            label="Different from current password"
            valid={differentPassword}
          />

          <RequirementRow
            label="New passwords match"
            valid={passwordsMatch}
          />
        </View>

        {/* SAVE BUTTON */}

        <Pressable
          style={[
            styles.saveButton,
            !canSave && styles.disabledButton,
          ]}
          onPress={handleChangePassword}
          disabled={!canSave}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Ionicons
                name="lock-closed-outline"
                size={20}
                color="#FFFFFF"
              />

              <Text style={styles.saveText}>
                Update Password
              </Text>
            </>
          )}
        </Pressable>

        <Pressable
          style={styles.cancelButton}
          onPress={handleBack}
          disabled={saving}
        >
          <Text style={styles.cancelText}>
            Cancel
          </Text>
        </Pressable>

        <Text style={styles.footer}>
          WashTrack Account Security
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// REUSABLE PASSWORD FIELD

function PasswordField({
  label,
  placeholder,
  value,
  onChangeText,
  visible,
  onToggle,
}) {
  return (
    <View style={styles.fieldContainer}>
      <Text style={styles.label}>
        {label}
      </Text>

      <View style={styles.inputContainer}>
        <Ionicons
          name="lock-closed-outline"
          size={19}
          color={COLORS.secondary}
        />

        <TextInput
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor="#94A3B8"
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="password"
        />

        <Pressable
          onPress={onToggle}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={
            visible ? "Hide password" : "Show password"
          }
        >
          <Ionicons
            name={
              visible
                ? "eye-off-outline"
                : "eye-outline"
            }
            size={21}
            color={COLORS.secondary}
          />
        </Pressable>
      </View>
    </View>
  );
}

// PASSWORD REQUIREMENT ROW

function RequirementRow({ label, valid }) {
  return (
    <View style={styles.requirementRow}>
      <Ionicons
        name={
          valid
            ? "checkmark-circle"
            : "ellipse-outline"
        }
        size={19}
        color={
          valid
            ? COLORS.success
            : COLORS.secondary
        }
      />

      <Text
        style={[
          styles.requirementText,
          valid && styles.requirementValid,
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: COLORS.background,
  },

  content: {
    padding: 20,
    paddingTop: 55,
    paddingBottom: 50,
  },

  backRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 25,
  },

  backIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: COLORS.lightBlue,
    justifyContent: "center",
    alignItems: "center",
  },

  backText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: "700",
  },

  title: {
    color: COLORS.text,
    fontSize: 28,
    fontWeight: "800",
  },

  subtitle: {
    color: COLORS.secondary,
    fontSize: 14,
    marginTop: 7,
    marginBottom: 24,
    lineHeight: 21,
  },

  securityCard: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    padding: 23,
    alignItems: "center",
    marginBottom: 27,
  },

  securityIcon: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: COLORS.lightBlue,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14,
  },

  securityTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "800",
  },

  securityDescription: {
    color: COLORS.secondary,
    fontSize: 13,
    lineHeight: 20,
    textAlign: "center",
    marginTop: 8,
  },

  sectionTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: "800",
    marginBottom: 13,
  },

  formCard: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 15,
    padding: 19,
    marginBottom: 26,
  },

  fieldContainer: {
    marginBottom: 19,
  },

  label: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 9,
  },

  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "#F8FAFC",
    borderRadius: 11,
    paddingHorizontal: 13,
    gap: 10,
  },

  input: {
    flex: 1,
    paddingVertical: 14,
    color: COLORS.text,
    fontSize: 14,
  },

  divider: {
    height: 1,
    backgroundColor: "#E2E8F0",
    marginBottom: 20,
  },

  requirementsCard: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 15,
    padding: 19,
    marginBottom: 26,
    gap: 16,
  },

  requirementRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  requirementText: {
    color: COLORS.secondary,
    fontSize: 13,
  },

  requirementValid: {
    color: COLORS.success,
    fontWeight: "600",
  },

  saveButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },

  disabledButton: {
    opacity: 0.5,
  },

  saveText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "800",
  },

  cancelButton: {
    padding: 16,
    alignItems: "center",
    marginTop: 8,
  },

  cancelText: {
    color: COLORS.secondary,
    fontSize: 14,
    fontWeight: "700",
  },

  footer: {
    color: COLORS.secondary,
    fontSize: 12,
    textAlign: "center",
    marginTop: 25,
  },
});
