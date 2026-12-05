
import Ionicons from "@expo/vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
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
    Switch,
    Text,
    TextInput,
    View,
} from "react-native";

import { getSession } from "../../utils/auth";

const STORAGE_KEY = "washtrack_business_settings_v1";

const COLORS = {
  primary: "#2563EB",
  background: "#EFF6FF",
  white: "#FFFFFF",
  text: "#0F172A",
  secondary: "#64748B",
  border: "#BFDBFE",
  lightBlue: "#DBEAFE",
  success: "#16A34A",
};

const DEFAULT_SETTINGS = {
  businessName: "WashTrack Laundry Shop",
  ownerName: "",
  phone: "",
  email: "",
  address: "",
  openingTime: "8:00 AM",
  closingTime: "6:00 PM",
  openDaily: true,
  receiptFooter: "Thank you for choosing WashTrack!",
};

export default function BusinessSettingsScreen() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [original, setOriginal] = useState(DEFAULT_SETTINGS);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function loadSettings() {
        try {
          const session = await getSession();

          if (!active) return;

          if (!session) {
            router.replace("/login");
            return;
          }

          if (session.role !== "admin") {
            Alert.alert(
              "Access Denied",
              "Only administrators can manage business settings.",
              [
                {
                  text: "OK",
                  onPress: () => router.replace("/settings"),
                },
              ]
            );
            return;
          }

          const saved = await AsyncStorage.getItem(STORAGE_KEY);

          const parsed = saved ? JSON.parse(saved) : {};

          const data = {
            ...DEFAULT_SETTINGS,
            ...parsed,
          };

          if (active) {
            setSettings(data);
            setOriginal(data);
          }
        } catch (error) {
          if (active) {
            Alert.alert(
              "Error",
              error.message || "Unable to load business settings."
            );
          }
        } finally {
          if (active) setLoading(false);
        }
      }

      loadSettings();

      return () => {
        active = false;
      };
    }, [])
  );

  const updateField = (field, value) => {
    setSettings((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const hasChanges =
    JSON.stringify(settings) !== JSON.stringify(original);

  const handleSave = async () => {
    if (saving) return;

    const businessName = settings.businessName.trim();
    const email = settings.email.trim().toLowerCase();

    if (!businessName) {
      Alert.alert(
        "Required Field",
        "Please enter your business name."
      );
      return;
    }

    if (
      email &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      Alert.alert(
        "Invalid Email",
        "Please enter a valid business email address."
      );
      return;
    }

    const updated = {
      ...settings,
      businessName,
      ownerName: settings.ownerName.trim(),
      phone: settings.phone.trim(),
      email,
      address: settings.address.trim(),
      openingTime: settings.openingTime.trim(),
      closingTime: settings.closingTime.trim(),
      receiptFooter: settings.receiptFooter.trim(),
    };

    setSaving(true);

    try {
      const session = await getSession();

      if (!session || session.role !== "admin") {
        throw new Error("Administrator access is required.");
      }

      await AsyncStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(updated)
      );

      setSettings(updated);
      setOriginal(updated);

      Alert.alert(
        "Settings Saved",
        "Your business information has been updated successfully."
      );
    } catch (error) {
      Alert.alert(
        "Save Failed",
        error.message || "Unable to save business settings."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleBack = () => {
    if (saving) return;

    if (!hasChanges) {
      router.replace("/settings");
      return;
    }

    Alert.alert(
      "Discard Changes?",
      "You have unsaved business settings.",
      [
        { text: "Keep Editing", style: "cancel" },
        {
          text: "Discard",
          style: "destructive",
          onPress: () => router.replace("/settings"),
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable style={styles.backRow} onPress={handleBack}>
          <View style={styles.backIcon}>
            <Ionicons
              name="arrow-back"
              size={21}
              color={COLORS.primary}
            />
          </View>
          <Text style={styles.backText}>Back to Settings</Text>
        </Pressable>

        <Text style={styles.title}>Business Settings</Text>
        <Text style={styles.subtitle}>
          Manage your laundry shop's business information
          and operating preferences.
        </Text>

        <View style={styles.infoBanner}>
          <Ionicons
            name="shield-checkmark-outline"
            size={22}
            color={COLORS.primary}
          />
          <Text style={styles.infoText}>
            Administrator access only. Changes are saved
            locally on this device.
          </Text>
        </View>

        <SectionTitle
          icon="business-outline"
          title="Business Information"
        />

        <View style={styles.card}>
          <FormField
            label="Laundry Shop Name"
            value={settings.businessName}
            onChangeText={(value) =>
              updateField("businessName", value)
            }
            placeholder="Enter business name"
          />

          <FormField
            label="Owner / Manager Name"
            value={settings.ownerName}
            onChangeText={(value) =>
              updateField("ownerName", value)
            }
            placeholder="Enter owner or manager"
          />

          <FormField
            label="Contact Number"
            value={settings.phone}
            onChangeText={(value) =>
              updateField("phone", value)
            }
            placeholder="Enter contact number"
            keyboardType="phone-pad"
          />

          <FormField
            label="Business Email"
            value={settings.email}
            onChangeText={(value) =>
              updateField("email", value)
            }
            placeholder="Enter business email"
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <FormField
            label="Business Address"
            value={settings.address}
            onChangeText={(value) =>
              updateField("address", value)
            }
            placeholder="Enter complete business address"
            multiline
          />
        </View>

        <SectionTitle
          icon="time-outline"
          title="Operating Hours"
        />

        <View style={styles.card}>
          <FormField
            label="Opening Time"
            value={settings.openingTime}
            onChangeText={(value) =>
              updateField("openingTime", value)
            }
            placeholder="Example: 8:00 AM"
          />

          <FormField
            label="Closing Time"
            value={settings.closingTime}
            onChangeText={(value) =>
              updateField("closingTime", value)
            }
            placeholder="Example: 6:00 PM"
          />

          <View style={styles.switchRow}>
            <View style={styles.switchText}>
              <Text style={styles.fieldLabel}>
                Open Every Day
              </Text>
              <Text style={styles.helperText}>
                Enable if your laundry shop operates daily.
              </Text>
            </View>

            <Switch
              value={settings.openDaily}
              onValueChange={(value) =>
                updateField("openDaily", value)
              }
              trackColor={{
                false: "#CBD5E1",
                true: "#93C5FD",
              }}
              thumbColor={
                settings.openDaily ? COLORS.primary : "#F8FAFC"
              }
            />
          </View>
        </View>

        <SectionTitle
          icon="receipt-outline"
          title="Receipt Preferences"
        />

        <View style={styles.card}>
          <FormField
            label="Receipt Footer Message"
            value={settings.receiptFooter}
            onChangeText={(value) =>
              updateField("receiptFooter", value)
            }
            placeholder="Enter a message for customers"
            multiline
          />

          <Text style={styles.helperText}>
            This message can be used when receipt printing
            is implemented.
          </Text>
        </View>

        <Pressable
          style={[
            styles.saveButton,
            (!hasChanges || saving) && styles.disabledButton,
          ]}
          onPress={handleSave}
          disabled={!hasChanges || saving}
        >
          {saving ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <>
              <Ionicons
                name="save-outline"
                size={20}
                color={COLORS.white}
              />
              <Text style={styles.saveText}>
                Save Business Settings
              </Text>
            </>
          )}
        </Pressable>

        <Pressable
          style={styles.cancelButton}
          onPress={handleBack}
          disabled={saving}
        >
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>

        <Text style={styles.footer}>
          WashTrack Business Management
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function SectionTitle({ icon, title }) {
  return (
    <View style={styles.sectionRow}>
      <Ionicons name={icon} size={20} color={COLORS.primary} />
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
  );
}

function FormField({
  label,
  value,
  onChangeText,
  placeholder,
  multiline = false,
  keyboardType = "default",
  autoCapitalize = "sentences",
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>

      <TextInput
        style={[
          styles.input,
          multiline && styles.multilineInput,
        ]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#94A3B8"
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        multiline={multiline}
        textAlignVertical={multiline ? "top" : "center"}
      />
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
    lineHeight: 21,
    marginTop: 7,
    marginBottom: 22,
  },
  infoBanner: {
    backgroundColor: COLORS.lightBlue,
    borderRadius: 12,
    padding: 15,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 27,
  },
  infoText: {
    flex: 1,
    color: "#1E40AF",
    fontSize: 12,
    lineHeight: 19,
  },
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginBottom: 13,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: "800",
  },
  card: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 15,
    padding: 19,
    marginBottom: 26,
  },
  field: {
    marginBottom: 19,
  },
  fieldLabel: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 9,
  },
  input: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    paddingHorizontal: 14,
    paddingVertical: 13,
    color: COLORS.text,
    fontSize: 14,
  },
  multilineInput: {
    minHeight: 90,
  },
  helperText: {
    color: COLORS.secondary,
    fontSize: 12,
    lineHeight: 19,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 15,
  },
  switchText: {
    flex: 1,
  },
  saveButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    padding: 17,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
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
