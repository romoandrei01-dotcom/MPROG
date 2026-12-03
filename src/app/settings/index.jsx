import Ionicons from "@expo/vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Directory, File, Paths } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";

import BackButton from "../../components/BackButton";

import {
  getSession,
  logout,
} from "../../utils/auth";

import {
  getPaymentSettings,
  updatePaymentSettings,
} from "../../utils/storage";

import { useAuth } from "../_layout";

// ========================================
// COLORS
// ========================================

const COLORS = {
  primary: "#2563EB",
  background: "#EFF6FF",
  white: "#FFFFFF",
  text: "#0F172A",
  secondary: "#64748B",
  border: "#BFDBFE",
  lightBlue: "#DBEAFE",
  danger: "#DC2626",
  green: "#047857",
  greenBg: "#ECFDF5",
  warning: "#B45309",
  warningBg: "#FFFBEB",
  gray: "#E2E8F0",
  lightGray: "#F8FAFC",
};

const DEFAULT_PAYMENT_SETTINGS = {
  gcashEnabled: false,
  gcashAccountName: "",
  gcashAccountNumber: "",
  gcashQrUri: "",
};

// ========================================
// IMAGE STORAGE HELPER
// ========================================

function saveLocalImage(asset, folder, prefix) {
  if (!asset?.uri) {
    throw new Error("No image was selected.");
  }

  const directory = new Directory(
    Paths.document,
    folder
  );

  directory.create({
    idempotent: true,
    intermediates: true,
  });

  const extensionMatch = (
    asset.fileName ||
    asset.uri ||
    ""
  ).match(/\.(jpg|jpeg|png|webp|heic|heif)(?:\?|$)/i);

  const extension =
    extensionMatch?.[1]?.toLowerCase() ||
    (
      asset.mimeType === "image/png"
        ? "png"
        : "jpg"
    );

  const sourceFile = new File(asset.uri);

  const destination = new File(
    directory,
    `${prefix}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}.${extension}`
  );

  sourceFile.copy(destination);

  return destination.uri;
}

function deleteLocalImage(uri) {
  if (!uri) return;

  try {
    const file = new File(uri);

    if (file.exists) {
      file.delete();
    }
  } catch {
    // Image cleanup must not interrupt
    // successfully saved settings.
  }
}

// ========================================
// DATE FORMATTER
// ========================================

function formatTimestamp(value) {
  if (!value) return "Not yet configured";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleString("en-PH", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

// ========================================
// MAIN SETTINGS SCREEN
// ========================================

export default function SettingsScreen() {
  const { setSession } = useAuth();

  // ======================================
  // ACCOUNT STATES
  // ======================================

  const [session, setLocalSession] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  const [loggingOut, setLoggingOut] =
    useState(false);

  // ======================================
  // PROFILE PHOTO STATES
  // ======================================

  const [photoUri, setPhotoUri] =
    useState(null);

  const [photoBusy, setPhotoBusy] =
    useState(false);

  const [profilePhotoError, setProfilePhotoError] =
    useState(false);

  const [photoOptionsVisible, setPhotoOptionsVisible] =
    useState(false);

  // ======================================
  // PAYMENT SETTINGS STATES
  // ======================================

  const [paymentSettings, setPaymentSettings] =
    useState(DEFAULT_PAYMENT_SETTINGS);

  const [paymentLoading, setPaymentLoading] =
    useState(false);

  const [paymentError, setPaymentError] =
    useState("");

  const [paymentSaving, setPaymentSaving] =
    useState(false);

  const [paymentModal, setPaymentModal] =
    useState(false);

  // ======================================
  // GCASH FORM STATES
  // ======================================

  const [gcashEnabled, setGcashEnabled] =
    useState(false);

  const [gcashAccountName, setGcashAccountName] =
    useState("");

  const [gcashAccountNumber, setGcashAccountNumber] =
    useState("");

  const [gcashQrUri, setGcashQrUri] =
    useState("");

  const [selectedQrAsset, setSelectedQrAsset] =
    useState(null);

  const [qrBusy, setQrBusy] =
    useState(false);

  const [qrImageError, setQrImageError] =
    useState(false);

  const [qrPreviewVisible, setQrPreviewVisible] =
    useState(false);

  const [savedQrError, setSavedQrError] =
    useState(false);

  const isAdmin = session?.role === "admin";

  const paymentBusy =
    paymentSaving || qrBusy;

  // ======================================
  // PROFILE PHOTO STORAGE KEY
  // ======================================

  const photoKey = (account) =>
  `washtrack:profile-photo:${String(
    account?.id || ""
  )
    .trim()
    .toLowerCase()}`;

  // ======================================
  // LOAD PROFILE PHOTO
  // ======================================

  async function loadPhoto(
    account,
    isActive = () => true
  ) {
    if (!account?.email && !account?.id) {
      return;
    }

    const uri = await AsyncStorage.getItem(
      photoKey(account)
    );

    if (isActive()) {
      setPhotoUri(uri);
      setProfilePhotoError(false);
    }
  }

  // ======================================
  // SELECT PROFILE PHOTO
  // ======================================

  async function choosePhoto(source) {
    if (
      photoBusy ||
      !session ||
      loggingOut
    ) {
      return;
    }

    setPhotoOptionsVisible(false);
    setPhotoBusy(true);

    try {
      const permission =
        source === "camera"
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Permission Required",

          source === "camera"
            ? "Allow camera access to take a profile photo."
            : "Allow photo access to choose a profile photo."
        );

        return;
      }

      const options = {
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      };

      const result =
        source === "camera"
          ? await ImagePicker.launchCameraAsync(
              options
            )
          : await ImagePicker.launchImageLibraryAsync(
              options
            );

      if (
        result.canceled ||
        !result.assets?.[0]?.uri
      ) {
        return;
      }

      const savedUri = saveLocalImage(
        result.assets[0],
        "washtrack-profile-photos",
        "profile"
      );

      const previous = photoUri;

      await AsyncStorage.setItem(
        photoKey(session),
        savedUri
      );

      setPhotoUri(savedUri);
      setProfilePhotoError(false);

      if (
        previous &&
        previous !== savedUri
      ) {
        deleteLocalImage(previous);
      }
    } catch (error) {
      Alert.alert(
        "Photo Error",
        error?.message ||
          "Unable to save profile photo."
      );
    } finally {
      setPhotoBusy(false);
    }
  }

  // ======================================
  // REMOVE PROFILE PHOTO
  // ======================================

  function removePhoto() {
    if (
      photoBusy ||
      !session ||
      loggingOut
    ) {
      return;
    }

    setPhotoOptionsVisible(false);

    Alert.alert(
      "Remove Photo",
      "Remove your profile picture?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            setPhotoBusy(true);

            try {
              await AsyncStorage.removeItem(
                photoKey(session)
              );

              const previous = photoUri;

              setPhotoUri(null);
              setProfilePhotoError(false);

              deleteLocalImage(previous);
            } catch (error) {
              Alert.alert(
                "Error",
                error?.message ||
                  "Unable to remove profile photo."
              );
            } finally {
              setPhotoBusy(false);
            }
          },
        },
      ]
    );
  }

  // ======================================
  // OPEN PROFILE PHOTO OPTIONS
  // ======================================

  function openPhotoOptions() {
    if (
      photoBusy ||
      loggingOut ||
      !session
    ) {
      return;
    }

    setPhotoOptionsVisible(true);
  }

  // ======================================
  // LOAD PAYMENT SETTINGS
  // ======================================

  async function loadPaymentConfiguration(
    isActive = () => true
  ) {
    if (isActive()) {
      setPaymentLoading(true);
      setPaymentError("");
    }

    try {
      const settings =
        await getPaymentSettings();

      if (isActive()) {
        setPaymentSettings(settings);
        setSavedQrError(false);
      }

      return settings;
    } catch (error) {
      if (isActive()) {
        setPaymentError(
          error?.message ||
            "Unable to load payment settings."
        );
      }

      return null;
    } finally {
      if (isActive()) {
        setPaymentLoading(false);
      }
    }
  }

  // ======================================
  // REFRESH ACCOUNT DETAILS
  // ======================================

  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function loadSession() {
        setLoading(true);

        try {
          const currentSession =
            await getSession();

          if (!active) return;

          if (
            !currentSession ||
            !["admin", "staff"].includes(
              currentSession.role
            )
          ) {
            setLocalSession(null);
            setSession(null);
            router.replace("/login");
            return;
          }

          setLocalSession(currentSession);

          await loadPhoto(
            currentSession,
            () => active
          );

          if (
            currentSession.role === "admin"
          ) {
            await loadPaymentConfiguration(
              () => active
            );
          }
        } catch (error) {
          if (active) {
            Alert.alert(
              "Error",
              error?.message ||
                "Unable to load account."
            );
          }
        } finally {
          if (active) {
            setLoading(false);
          }
        }
      }

      loadSession();

      return () => {
        active = false;
      };
    }, [setSession])
  );

  // ======================================
  // OPEN GCASH CONFIGURATION
  // ======================================

  async function openPaymentSettings() {
    if (
      !isAdmin ||
      paymentBusy ||
      paymentLoading ||
      loggingOut
    ) {
      return;
    }

    const currentSession =
      await getSession();

    if (
      currentSession?.role !== "admin"
    ) {
      Alert.alert(
        "Access Denied",
        "Only administrators can configure payment settings."
      );

      return;
    }

    const settings =
      await loadPaymentConfiguration();

    if (!settings) {
      Alert.alert(
        "Unable to Open Settings",
        "Please reload your saved payment configuration."
      );

      return;
    }

    setGcashEnabled(
      settings.gcashEnabled === true
    );

    setGcashAccountName(
      settings.gcashAccountName || ""
    );

    setGcashAccountNumber(
      settings.gcashAccountNumber || ""
    );

    setGcashQrUri(
      settings.gcashQrUri || ""
    );

    setSelectedQrAsset(null);
    setQrImageError(false);
    setPaymentModal(true);
  }

  // ======================================
  // CLOSE GCASH CONFIGURATION
  // ======================================

  function closePaymentSettings() {
    if (paymentBusy) return;

    setQrPreviewVisible(false);
    setPaymentModal(false);
    setSelectedQrAsset(null);
    setQrImageError(false);
  }

  // ======================================
  // SELECT GCASH QR IMAGE
  // ======================================

  async function chooseGcashQr() {
    if (
      !isAdmin ||
      paymentBusy
    ) {
      return;
    }

    setQrBusy(true);

    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Permission Required",
          "Allow photo access to upload your GCash QR code."
        );

        return;
      }

      const result =
        await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],

          allowsEditing: false,

          quality: 1,
        });

      if (
        result.canceled ||
        !result.assets?.[0]?.uri
      ) {
        return;
      }

      const asset = result.assets[0];

      // Keep the selected image temporary
      // until the administrator saves.

      setSelectedQrAsset(asset);

      setGcashQrUri(asset.uri);

      setQrImageError(false);
    } catch (error) {
      Alert.alert(
        "QR Upload Error",
        error?.message ||
          "Unable to select GCash QR code."
      );
    } finally {
      setQrBusy(false);
    }
  }

  // ======================================
  // REMOVE GCASH QR IMAGE
  // ======================================

  function removeGcashQr() {
    if (
      !isAdmin ||
      paymentBusy
    ) {
      return;
    }

    Alert.alert(
      "Remove QR Code",
      "Removing the QR code will disable GCash payments when you save your settings.",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => {
            setGcashQrUri("");
            setSelectedQrAsset(null);
            setGcashEnabled(false);
            setQrImageError(false);
          },
        },
      ]
    );
  }

  // ======================================
  // SAVE GCASH CONFIGURATION
  // ======================================

  async function savePaymentSettings() {
    if (
      !isAdmin ||
      paymentBusy
    ) {
      return;
    }

    const accountName =
      gcashAccountName.trim();

    let accountNumber =
      gcashAccountNumber
        .trim()
        .replace(/[\s-]/g, "");

    if (accountNumber.startsWith("+63")) {
      accountNumber =
        "0" + accountNumber.slice(3);
    }

    if (
      accountNumber.startsWith("63") &&
      accountNumber.length === 12
    ) {
      accountNumber =
        "0" + accountNumber.slice(2);
    }

    // ====================================
    // VALIDATE ACCOUNT NAME
    // ====================================

    if (
      gcashEnabled &&
      !accountName
    ) {
      Alert.alert(
        "Account Name Required",
        "Enter the registered GCash account name."
      );

      return;
    }

    // ====================================
    // VALIDATE MOBILE NUMBER
    // ====================================

    if (
      accountNumber &&
      !/^09\d{9}$/.test(accountNumber)
    ) {
      Alert.alert(
        "Invalid Mobile Number",
        "Enter a valid 11-digit Philippine mobile number."
      );

      return;
    }

    if (
      gcashEnabled &&
      !accountNumber
    ) {
      Alert.alert(
        "Mobile Number Required",
        "Enter the registered GCash mobile number."
      );

      return;
    }

    // ====================================
    // VALIDATE QR CODE
    // ====================================

    if (
      gcashEnabled &&
      !gcashQrUri
    ) {
      Alert.alert(
        "QR Code Required",
        "Upload your official GCash QR code before enabling payments."
      );

      return;
    }

    if (
      gcashEnabled &&
      qrImageError
    ) {
      Alert.alert(
        "QR Code Unavailable",
        "Please upload a readable QR code image."
      );

      return;
    }

    // ====================================
    // CONFIRM RECEIVING ACCOUNT
    // ====================================

    Alert.alert(
      "Save Payment Settings",

      gcashEnabled
        ? `Confirm that the QR code belongs to ${accountName} (${accountNumber}). Customers will use this account for payments.`
        : "Save these settings with GCash payments disabled?",

      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Save",
          onPress: async () => {
            setPaymentSaving(true);

            try {
              const currentSession =
                await getSession();

              if (
                currentSession?.role !==
                "admin"
              ) {
                throw new Error(
                  "Only administrators can configure payment settings."
                );
              }

              let savedQrUri =
                gcashQrUri;

              // Copy newly selected QR
              // to persistent storage.

              if (selectedQrAsset) {
                savedQrUri =
                  saveLocalImage(
                    selectedQrAsset,
                    "washtrack-payment-qr",
                    "gcash-qr"
                  );
              }

              if (
                gcashEnabled &&
                savedQrUri
              ) {
                const qrFile =
                  new File(savedQrUri);

                if (!qrFile.exists) {
                  throw new Error(
                    "The QR image is missing. Please upload it again."
                  );
                }
              }

              const previousQrUri =
                paymentSettings.gcashQrUri;

              // Save using the Phase 2
              // storage.js payment functions.

              const updated =
                await updatePaymentSettings({
                  gcashEnabled,

                  gcashAccountName:
                    accountName,

                  gcashAccountNumber:
                    accountNumber,

                  gcashQrUri:
                    savedQrUri,
                });

              setPaymentSettings(updated);

              setGcashAccountNumber(
                updated.gcashAccountNumber
              );

              setGcashQrUri(
                updated.gcashQrUri
              );

              setSelectedQrAsset(null);

              setSavedQrError(false);

              setPaymentModal(false);

              setQrPreviewVisible(false);

              // Delete previous QR only
              // after saving successfully.

              if (
                previousQrUri &&
                previousQrUri !== savedQrUri
              ) {
                deleteLocalImage(
                  previousQrUri
                );
              }

              Alert.alert(
                "Settings Saved",

                updated.gcashEnabled
                  ? "GCash payments are now enabled."
                  : "GCash payment settings have been saved."
              );
            } catch (error) {
              Alert.alert(
                "Unable to Save Settings",

                error?.message ||
                  "Please try again."
              );
            } finally {
              setPaymentSaving(false);
            }
          },
        },
      ]
    );
  }

  // ======================================
  // LOG OUT WITH CONFIRMATION
  // ======================================

  function handleLogout() {
    if (
      loggingOut ||
      photoBusy ||
      paymentBusy
    ) {
      return;
    }

    Alert.alert(
      "Log Out",
      "Are you sure you want to log out of WashTrack?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Log Out",
          style: "destructive",
          onPress: async () => {
            setLoggingOut(true);

            try {
              await logout();

              setSession(null);

              setLocalSession(null);

              router.replace("/login");
            } catch (error) {
              Alert.alert(
                "Error",
                error?.message ||
                  "Unable to log out."
              );

              setLoggingOut(false);
            }
          },
        },
      ]
    );
  }

  // ======================================
  // LOADING SCREEN
  // ======================================

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator
          size="large"
          color={COLORS.primary}
        />

        <Text style={styles.loadingText}>
          Loading settings...
        </Text>
      </View>
    );
  }

  if (!session) {
    return (
      <View style={styles.center}>
        <Ionicons
          name="person-circle-outline"
          size={55}
          color={COLORS.secondary}
        />

        <Text style={styles.emptyTitle}>
          Session Unavailable
        </Text>

        <Pressable
          style={styles.primaryButton}
          onPress={() =>
            router.replace("/login")
          }
        >
          <Text style={styles.primaryButtonText}>
            Return to Login
          </Text>
        </Pressable>
      </View>
    );
  }

  // ======================================
  // MAIN SETTINGS UI
  // ======================================

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER */}

        <BackButton />

        <Text style={styles.title}>
          Settings
        </Text>

        <Text style={styles.subtitle}>
          Manage your account and application
          preferences.
        </Text>

        {/* ============================== */}
        {/* PROFILE CARD                   */}
        {/* ============================== */}

        <View style={styles.profileCard}>
          <Pressable
            style={styles.avatar}
            onPress={openPhotoOptions}
            disabled={photoBusy || loggingOut}
            accessibilityRole="button"
            accessibilityLabel="Change profile photo"
          >
            {photoUri &&
            !profilePhotoError ? (
              <Image
                source={{
                  uri: photoUri,
                }}
                style={styles.avatarImage}
                onError={() =>
                  setProfilePhotoError(true)
                }
              />
            ) : (
              <Text style={styles.avatarText}>
                {(session.name || "U")
                  .charAt(0)
                  .toUpperCase()}
              </Text>
            )}

            <View style={styles.cameraBadge}>
              {photoBusy ? (
                <ActivityIndicator
                  size="small"
                  color={COLORS.white}
                />
              ) : (
                <Ionicons
                  name="camera"
                  size={14}
                  color={COLORS.white}
                />
              )}
            </View>
          </Pressable>

          <View style={styles.profileDetails}>
            <Text style={styles.profileName}>
              {session.name ||
                "WashTrack User"}
            </Text>

            <Text style={styles.profileEmail}>
              {session.email ||
                "No email available"}
            </Text>

            <View style={styles.roleBadge}>
              <Text style={styles.roleText}>
                {isAdmin
                  ? "Administrator"
                  : "Staff"}
              </Text>
            </View>
          </View>
        </View>

        {/* ============================== */}
        {/* ACCOUNT SETTINGS               */}
        {/* ============================== */}

        <Text style={styles.sectionTitle}>
          Account Settings
        </Text>

        <View style={styles.settingsCard}>
          <SettingsItem
            icon="person-outline"
            title="My Profile"
            description="View and update your account details"
            onPress={() =>
              router.push("/settings/profile")
            }
          />

          <View style={styles.divider} />

          <SettingsItem
            icon="lock-closed-outline"
            title="Change Password"
            description="Update your account password"
            onPress={() =>
              router.push(
                "/settings/change-password"
              )
            }
          />
        </View>

        {/* ============================== */}
        {/* BUSINESS MANAGEMENT            */}
        {/* ADMIN ONLY                     */}
        {/* ============================== */}

        {isAdmin && (
          <>
            <Text style={styles.sectionTitle}>
              Business Management
            </Text>

            <View style={styles.settingsCard}>
              <SettingsItem
                icon="business-outline"
                title="Business Settings"
                description="Manage laundry shop information"
                onPress={() =>
                  router.push(
                    "/settings/business"
                  )
                }
              />

              <View style={styles.divider} />

              <SettingsItem
                icon="people-outline"
                title="Staff Management"
                description="Manage employee accounts"
                onPress={() =>
                  router.push("/admin/staff")
                }
              />

              <View style={styles.divider} />

              <SettingsItem
                icon="shirt-outline"
                title="Manage Services"
                description="Update laundry services and pricing"
                onPress={() =>
                  router.push(
                    "/admin/services"
                  )
                }
              />
            </View>

            {/* ========================== */}
            {/* PAYMENT MANAGEMENT         */}
            {/* ========================== */}

            <Text style={styles.sectionTitle}>
              Payment Management
            </Text>

            <View style={styles.settingsCard}>
              {/* CASH PAYMENT */}

              <View style={styles.infoRow}>
                <View
                  style={[
                    styles.iconBox,
                    styles.cashIcon,
                  ]}
                >
                  <Ionicons
                    name="cash-outline"
                    size={23}
                    color={COLORS.green}
                  />
                </View>

                <View style={styles.itemContent}>
                  <Text style={styles.itemTitle}>
                    Cash Payment
                  </Text>

                  <Text
                    style={styles.itemDescription}
                  >
                    Accept and record cash
                    payments.
                  </Text>
                </View>

                <View style={styles.enabledBadge}>
                  <Text
                    style={styles.enabledBadgeText}
                  >
                    Enabled
                  </Text>
                </View>
              </View>

              <View style={styles.divider} />

              {/* GCASH SETTINGS */}

              <SettingsItem
                icon="qr-code-outline"
                title="GCash Payment Settings"
                description="Configure receiving account and payment QR code"
                onPress={openPaymentSettings}
                disabled={
                  paymentLoading ||
                  paymentBusy ||
                  loggingOut
                }
              />

              {/* GCASH CONFIGURATION SUMMARY */}

              <View
                style={styles.paymentSummary}
              >
                {paymentLoading ? (
                  <ActivityIndicator
                    color={COLORS.primary}
                  />
                ) : paymentError ? (
                  <View>
                    <Text
                      style={styles.errorText}
                    >
                      {paymentError}
                    </Text>

                    <Pressable
                      style={styles.outlineButton}
                      onPress={() =>
                        loadPaymentConfiguration()
                      }
                    >
                      <Text
                        style={styles.outlineButtonText}
                      >
                        Retry
                      </Text>
                    </Pressable>
                  </View>
                ) : (
                  <>
                    <View
                      style={styles.summaryHeader}
                    >
                      <Text
                        style={styles.summaryTitle}
                      >
                        GCash Payment
                      </Text>

                      <View
                        style={[
                          styles.statusBadge,

                          paymentSettings.gcashEnabled
                            ? styles.enabledBadge
                            : styles.inactiveBadge,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusBadgeText,

                            {
                              color:
                                paymentSettings.gcashEnabled
                                  ? COLORS.green
                                  : COLORS.secondary,
                            },
                          ]}
                        >
                          {paymentSettings.gcashEnabled
                            ? "Enabled"
                            : "Disabled"}
                        </Text>
                      </View>
                    </View>

                    {!!paymentSettings.gcashAccountName && (
                      <View
                        style={styles.summaryRow}
                      >
                        <Text
                          style={styles.summaryLabel}
                        >
                          Account Name
                        </Text>

                        <Text
                          style={styles.summaryValue}
                        >
                          {
                            paymentSettings.gcashAccountName
                          }
                        </Text>
                      </View>
                    )}

                    {!!paymentSettings.gcashAccountNumber && (
                      <View
                        style={styles.summaryRow}
                      >
                        <Text
                          style={styles.summaryLabel}
                        >
                          Mobile Number
                        </Text>

                        <Text
                          style={styles.summaryValue}
                        >
                          {
                            paymentSettings.gcashAccountNumber
                          }
                        </Text>
                      </View>
                    )}

                    <View
                      style={styles.summaryRow}
                    >
                      <Text
                        style={styles.summaryLabel}
                      >
                        QR Code
                      </Text>

                      <Text
                        style={[
                          styles.summaryValue,

                          {
                            color:
                              paymentSettings.gcashQrUri &&
                              !savedQrError
                                ? COLORS.green
                                : COLORS.secondary,
                          },
                        ]}
                      >
                        {savedQrError
                          ? "Unavailable"
                          : paymentSettings.gcashQrUri
                          ? "Uploaded"
                          : "Not configured"}
                      </Text>
                    </View>

                    {!!paymentSettings.gcashQrUri &&
                      !savedQrError && (
                        <Image
                          source={{
                            uri: paymentSettings.gcashQrUri,
                          }}
                          style={styles.savedQrImage}
                          resizeMode="contain"
                          onError={() =>
                            setSavedQrError(true)
                          }
                        />
                      )}

                    {savedQrError && (
                      <Text
                        style={styles.errorText}
                      >
                        The saved QR image
                        could not be loaded.
                        Please upload it again.
                      </Text>
                    )}

                    {!!paymentSettings.updatedAt && (
                      <Text
                        style={styles.updatedText}
                      >
                        Last updated:{" "}
                        {formatTimestamp(
                          paymentSettings.updatedAt
                        )}
                      </Text>
                    )}

                    {!paymentSettings.gcashEnabled && (
                      <Text
                        style={styles.summaryHint}
                      >
                        Configure your GCash
                        account and upload a
                        QR code to accept
                        GCash payments.
                      </Text>
                    )}
                  </>
                )}
              </View>
            </View>

            {/* PAYMENT INFORMATION */}

            <View style={styles.noticeCard}>
              <Ionicons
                name="information-circle-outline"
                size={23}
                color={COLORS.primary}
              />

              <View style={styles.flex}>
                <Text style={styles.noticeTitle}>
                  Manual Payment Verification
                </Text>

                <Text style={styles.noticeText}>
                  WashTrack records GCash
                  payments for manual
                  verification. Staff must
                  confirm receipt of funds
                  in the receiving account
                  before marking an order
                  as paid.
                </Text>
              </View>
            </View>
          </>
        )}

        {/* ============================== */}
        {/* HELP AND SUPPORT               */}
        {/* ============================== */}

        <Text style={styles.sectionTitle}>
          Help & Support
        </Text>

        <View style={styles.settingsCard}>
          <SettingsItem
            icon="book-outline"
            title="User Manual"
            description="Step-by-step guide to using WashTrack"
            onPress={() =>
              router.push("/manual")
            }
          />
        </View>

        {/* ============================== */}
        {/* APPLICATION INFORMATION        */}
        {/* ============================== */}

        <Text style={styles.sectionTitle}>
          Application
        </Text>

        <View style={styles.settingsCard}>
          <View style={styles.infoRow}>
            <View style={styles.iconBox}>
              <Ionicons
                name="information-circle-outline"
                size={22}
                color={COLORS.primary}
              />
            </View>

            <View style={styles.itemContent}>
              <Text style={styles.itemTitle}>
                About WashTrack
              </Text>

              <Text
                style={styles.itemDescription}
              >
                Laundry Order and Queue
                Management System
              </Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.versionRow}>
            <Text style={styles.versionLabel}>
              Application Version
            </Text>

            <Text style={styles.versionValue}>
              1.0.0
            </Text>
          </View>
        </View>

        {/* ============================== */}
        {/* LOG OUT                        */}
        {/* ============================== */}

        <Pressable
          style={[
            styles.logoutButton,

            (
              loggingOut ||
              photoBusy ||
              paymentBusy
            ) &&
              styles.disabledButton,
          ]}
          onPress={handleLogout}
          disabled={
            loggingOut ||
            photoBusy ||
            paymentBusy
          }
          accessibilityRole="button"
          accessibilityLabel="Log Out"
        >
          {loggingOut ? (
            <ActivityIndicator
              size="small"
              color={COLORS.danger}
            />
          ) : (
            <Ionicons
              name="log-out-outline"
              size={21}
              color={COLORS.danger}
            />
          )}

          <Text style={styles.logoutText}>
            {loggingOut
              ? "Logging Out..."
              : "Log Out"}
          </Text>
        </Pressable>

        <Text style={styles.footer}>
          WashTrack © 2026
        </Text>
      </ScrollView>

      {/* ================================ */}
      {/* PROFILE PHOTO OPTIONS MODAL      */}
      {/* ================================ */}

      <Modal
        visible={photoOptionsVisible}
        transparent
        animationType="fade"
        onRequestClose={() =>
          setPhotoOptionsVisible(false)
        }
      >
        <View style={styles.modalOverlay}>
          <View style={styles.optionsCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Profile Photo
              </Text>

              <Pressable
                style={styles.closeButton}
                onPress={() =>
                  setPhotoOptionsVisible(false)
                }
              >
                <Ionicons
                  name="close"
                  size={23}
                  color={COLORS.text}
                />
              </Pressable>
            </View>

            <SettingsItem
              icon="camera-outline"
              title="Take Photo"
              description="Use your device camera"
              onPress={() =>
                choosePhoto("camera")
              }
            />

            <View style={styles.divider} />

            <SettingsItem
              icon="images-outline"
              title="Choose from Device"
              description="Select an existing photo"
              onPress={() =>
                choosePhoto("library")
              }
            />

            {!!photoUri && (
              <>
                <View style={styles.divider} />

                <SettingsItem
                  icon="trash-outline"
                  title="Remove Photo"
                  description="Remove your current profile picture"
                  onPress={removePhoto}
                  danger
                />
              </>
            )}

            <Pressable
              style={styles.cancelButton}
              onPress={() =>
                setPhotoOptionsVisible(false)
              }
            >
              <Text style={styles.cancelButtonText}>
                Cancel
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* ================================ */}
      {/* GCASH PAYMENT SETTINGS MODAL     */}
      {/* ================================ */}

      <Modal
        visible={paymentModal && isAdmin}
        animationType="slide"
        transparent={false}
        onRequestClose={closePaymentSettings}
      >
        <View style={styles.modalContainer}>
          {/* MODAL HEADER */}

          <View style={styles.paymentModalHeader}>
            <Pressable
              style={styles.modalBackButton}
              onPress={closePaymentSettings}
              disabled={paymentBusy}
            >
              <Ionicons
                name="arrow-back"
                size={23}
                color={COLORS.primary}
              />
            </Pressable>

            <View style={styles.flex}>
              <Text
                style={styles.paymentModalTitle}
              >
                GCash Payment Settings
              </Text>

              <Text
                style={styles.paymentModalSubtitle}
              >
                Configure your receiving account
              </Text>
            </View>
          </View>

          <ScrollView
            contentContainerStyle={
              styles.paymentModalContent
            }
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* ========================== */}
            {/* GCASH ENABLE SWITCH        */}
            {/* ========================== */}

            <View style={styles.formCard}>
              <View style={styles.switchRow}>
                <View style={styles.iconBox}>
                  <Ionicons
                    name="wallet-outline"
                    size={24}
                    color={COLORS.primary}
                  />
                </View>

                <View style={styles.flex}>
                  <Text style={styles.formTitle}>
                    Enable GCash
                  </Text>

                  <Text style={styles.formDescription}>
                    Allow customers to select
                    GCash as a payment method.
                  </Text>
                </View>

                <Switch
                  value={gcashEnabled}
                  onValueChange={setGcashEnabled}
                  disabled={paymentBusy}
                  trackColor={{
                    false: "#CBD5E1",
                    true: "#93C5FD",
                  }}
                  thumbColor={
                    gcashEnabled
                      ? COLORS.primary
                      : COLORS.white
                  }
                />
              </View>

              <View
                style={[
                  styles.configurationStatus,

                  {
                    backgroundColor:
                      gcashEnabled
                        ? COLORS.greenBg
                        : COLORS.lightGray,
                  },
                ]}
              >
                <Ionicons
                  name={
                    gcashEnabled
                      ? "checkmark-circle-outline"
                      : "pause-circle-outline"
                  }
                  size={20}
                  color={
                    gcashEnabled
                      ? COLORS.green
                      : COLORS.secondary
                  }
                />

                <Text
                  style={[
                    styles.configurationStatusText,

                    {
                      color: gcashEnabled
                        ? COLORS.green
                        : COLORS.secondary,
                    },
                  ]}
                >
                  {gcashEnabled
                    ? "GCash will be enabled after saving."
                    : "GCash will remain disabled after saving."}
                </Text>
              </View>
            </View>

            {/* ========================== */}
            {/* RECEIVING ACCOUNT          */}
            {/* ========================== */}

            <View style={styles.formCard}>
              <View style={styles.formHeader}>
                <Ionicons
                  name="person-circle-outline"
                  size={23}
                  color={COLORS.primary}
                />

                <Text style={styles.formTitle}>
                  Receiving Account
                </Text>
              </View>

              <Text style={styles.formDescription}>
                Enter the GCash account
                authorized to receive payments
                for your laundry shop.
              </Text>

              <Text style={styles.inputLabel}>
                GCash Account Name
              </Text>

              <TextInput
                style={styles.input}
                value={gcashAccountName}
                onChangeText={setGcashAccountName}
                placeholder="Enter registered account name"
                placeholderTextColor="#94A3B8"
                autoCapitalize="words"
                autoCorrect={false}
                maxLength={100}
                editable={!paymentBusy}
              />

              <Text style={styles.inputLabel}>
                GCash Mobile Number
              </Text>

              <TextInput
                style={styles.input}
                value={gcashAccountNumber}
                onChangeText={setGcashAccountNumber}
                placeholder="09XXXXXXXXX"
                placeholderTextColor="#94A3B8"
                keyboardType="phone-pad"
                maxLength={18}
                editable={!paymentBusy}
              />

              <Text style={styles.inputHint}>
                Enter the mobile number linked
                to your receiving GCash account.
              </Text>
            </View>

            {/* ========================== */}
            {/* GCASH QR CODE              */}
            {/* ========================== */}

            <View style={styles.formCard}>
              <View style={styles.formHeader}>
                <Ionicons
                  name="qr-code-outline"
                  size={24}
                  color={COLORS.primary}
                />

                <Text style={styles.formTitle}>
                  GCash Payment QR Code
                </Text>
              </View>

              <Text style={styles.formDescription}>
                Upload your official receiving
                QR code from the GCash app.
                Customers will use it to send
                their laundry payments.
              </Text>

              {gcashQrUri &&
              !qrImageError ? (
                <>
                  <Pressable
                    style={styles.qrPreview}
                    onPress={() =>
                      setQrPreviewVisible(true)
                    }
                    disabled={paymentBusy}
                  >
                    <Image
                      source={{
                        uri: gcashQrUri,
                      }}
                      style={styles.qrImage}
                      resizeMode="contain"
                      onError={() =>
                        setQrImageError(true)
                      }
                    />

                    <View
                      style={styles.qrExpandBadge}
                    >
                      <Ionicons
                        name="expand-outline"
                        size={17}
                        color={COLORS.white}
                      />

                      <Text
                        style={styles.qrExpandText}
                      >
                        View Full QR
                      </Text>
                    </View>
                  </Pressable>

                  <View style={styles.qrReadyNotice}>
                    <Ionicons
                      name="checkmark-circle"
                      size={20}
                      color={COLORS.green}
                    />

                    <Text
                      style={styles.qrReadyText}
                    >
                      {selectedQrAsset
                        ? "New QR code selected"
                        : "Saved QR code available"}
                    </Text>
                  </View>

                  <View style={styles.buttonRow}>
                    <Pressable
                      style={[
                        styles.outlineButton,
                        styles.flex,
                        paymentBusy &&
                          styles.disabledButton,
                      ]}
                      onPress={chooseGcashQr}
                      disabled={paymentBusy}
                    >
                      {qrBusy ? (
                        <ActivityIndicator
                          color={COLORS.primary}
                        />
                      ) : (
                        <>
                          <Ionicons
                            name="refresh-outline"
                            size={19}
                            color={COLORS.primary}
                          />

                          <Text
                            style={styles.outlineButtonText}
                          >
                            Replace
                          </Text>
                        </>
                      )}
                    </Pressable>

                    <Pressable
                      style={[
                        styles.removeButton,
                        styles.flex,
                        paymentBusy &&
                          styles.disabledButton,
                      ]}
                      onPress={removeGcashQr}
                      disabled={paymentBusy}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={19}
                        color={COLORS.danger}
                      />

                      <Text
                        style={styles.removeButtonText}
                      >
                        Remove
                      </Text>
                    </Pressable>
                  </View>
                </>
              ) : (
                <Pressable
                  style={styles.uploadArea}
                  onPress={chooseGcashQr}
                  disabled={paymentBusy}
                >
                  {qrBusy ? (
                    <ActivityIndicator
                      size="large"
                      color={COLORS.primary}
                    />
                  ) : (
                    <>
                      <View
                        style={styles.uploadIcon}
                      >
                        <Ionicons
                          name="qr-code-outline"
                          size={40}
                          color={COLORS.primary}
                        />
                      </View>

                      <Text
                        style={styles.uploadTitle}
                      >
                        {qrImageError
                          ? "QR Code Unavailable"
                          : "Upload GCash QR Code"}
                      </Text>

                      <Text
                        style={styles.uploadDescription}
                      >
                        Tap to select a QR
                        image from your device.
                      </Text>

                      <View
                        style={styles.uploadLabel}
                      >
                        <Ionicons
                          name="cloud-upload-outline"
                          size={19}
                          color={COLORS.primary}
                        />

                        <Text
                          style={styles.uploadLabelText}
                        >
                          Choose Image
                        </Text>
                      </View>
                    </>
                  )}
                </Pressable>
              )}

              <Text style={styles.inputHint}>
                Use a clear and complete QR
                image. Avoid cropping or
                covering any part of the
                QR code.
              </Text>
            </View>

            {/* ========================== */}
            {/* PAYMENT WORKFLOW           */}
            {/* ========================== */}

            <View style={styles.formCard}>
              <View style={styles.formHeader}>
                <Ionicons
                  name="list-outline"
                  size={23}
                  color={COLORS.primary}
                />

                <Text style={styles.formTitle}>
                  How GCash Payments Work
                </Text>
              </View>

              <WorkflowStep
                number="1"
                title="Select GCash"
                description="Choose GCash as the order payment method."
              />

              <WorkflowStep
                number="2"
                title="Scan and Pay"
                description="The customer uses GCash to send the exact order amount."
              />

              <WorkflowStep
                number="3"
                title="Submit Payment Proof"
                description="Record the transaction reference and payment screenshot."
              />

              <WorkflowStep
                number="4"
                title="Verify Payment"
                description="Staff confirms actual receipt of funds before marking the order as paid."
                last
              />
            </View>

            {/* ========================== */}
            {/* SECURITY NOTICE            */}
            {/* ========================== */}

            <View style={styles.warningCard}>
              <Ionicons
                name="shield-checkmark-outline"
                size={25}
                color={COLORS.warning}
              />

              <View style={styles.flex}>
                <Text style={styles.warningTitle}>
                  Verify Your Receiving Account
                </Text>

                <Text style={styles.warningText}>
                  Make sure the uploaded QR
                  code belongs to the account
                  specified above. WashTrack
                  does not automatically
                  validate QR ownership or
                  connect to the GCash
                  payment gateway.
                </Text>
              </View>
            </View>

            <View style={styles.noticeCard}>
              <Ionicons
                name="phone-portrait-outline"
                size={22}
                color={COLORS.primary}
              />

              <View style={styles.flex}>
                <Text style={styles.noticeTitle}>
                  Local Device Configuration
                </Text>

                <Text style={styles.noticeText}>
                  Your payment settings and
                  QR image are stored on this
                  device. They are not yet
                  synchronized with other
                  devices.
                </Text>
              </View>
            </View>

            {/* ========================== */}
            {/* SAVE SETTINGS              */}
            {/* ========================== */}

            <Pressable
              style={[
                styles.primaryButton,

                paymentBusy &&
                  styles.disabledButton,
              ]}
              onPress={savePaymentSettings}
              disabled={paymentBusy}
            >
              {paymentSaving ? (
                <ActivityIndicator
                  color={COLORS.white}
                />
              ) : (
                <Ionicons
                  name="save-outline"
                  size={21}
                  color={COLORS.white}
                />
              )}

              <Text style={styles.primaryButtonText}>
                {paymentSaving
                  ? "Saving Settings..."
                  : "Save Payment Settings"}
              </Text>
            </Pressable>

            <Pressable
              style={[
                styles.cancelButton,

                paymentBusy &&
                  styles.disabledButton,
              ]}
              onPress={closePaymentSettings}
              disabled={paymentBusy}
            >
              <Text style={styles.cancelButtonText}>
                Cancel
              </Text>
            </Pressable>
          </ScrollView>

          {/* ============================ */}
          {/* FULL QR PREVIEW OVERLAY      */}
          {/* ============================ */}

          {qrPreviewVisible && (
            <View style={styles.fullQrContainer}>
              <View style={styles.fullQrHeader}>
                <View style={styles.flex}>
                  <Text style={styles.fullQrTitle}>
                    GCash QR Code
                  </Text>

                  <Text
                    style={styles.fullQrSubtitle}
                  >
                    Receiving Account Preview
                  </Text>
                </View>

                <Pressable
                  style={styles.fullQrClose}
                  onPress={() =>
                    setQrPreviewVisible(false)
                  }
                >
                  <Ionicons
                    name="close"
                    size={28}
                    color={COLORS.white}
                  />
                </Pressable>
              </View>

              <View style={styles.fullQrImageArea}>
                {gcashQrUri &&
                !qrImageError ? (
                  <Image
                    source={{
                      uri: gcashQrUri,
                    }}
                    style={styles.fullQrImage}
                    resizeMode="contain"
                    onError={() =>
                      setQrImageError(true)
                    }
                  />
                ) : (
                  <Text
                    style={styles.fullQrSubtitle}
                  >
                    QR image unavailable.
                  </Text>
                )}
              </View>

              <View style={styles.fullQrFooter}>
                <Text
                  style={styles.fullQrAccountName}
                >
                  {gcashAccountName ||
                    "GCash Account"}
                </Text>

                <Text
                  style={styles.fullQrAccountNumber}
                >
                  {gcashAccountNumber ||
                    "No mobile number entered"}
                </Text>

                <Text style={styles.fullQrHint}>
                  Verify the QR code before
                  saving your payment settings.
                </Text>
              </View>
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
}

// ========================================
// REUSABLE SETTINGS ITEM
// ========================================

function SettingsItem({
  icon,
  title,
  description,
  onPress,
  disabled = false,
  danger = false,
}) {
  return (
    <Pressable
      style={[
        styles.settingsItem,

        disabled &&
          styles.disabledButton,
      ]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      <View
        style={[
          styles.iconBox,

          danger && {
            backgroundColor: "#FEF2F2",
          },
        ]}
      >
        <Ionicons
          name={icon}
          size={22}
          color={
            danger
              ? COLORS.danger
              : COLORS.primary
          }
        />
      </View>

      <View style={styles.itemContent}>
        <Text
          style={[
            styles.itemTitle,

            danger && {
              color: COLORS.danger,
            },
          ]}
        >
          {title}
        </Text>

        <Text style={styles.itemDescription}>
          {description}
        </Text>
      </View>

      <Ionicons
        name="chevron-forward"
        size={19}
        color={COLORS.secondary}
      />
    </Pressable>
  );
}

// ========================================
// REUSABLE PAYMENT WORKFLOW STEP
// ========================================

function WorkflowStep({
  number,
  title,
  description,
  last = false,
}) {
  return (
    <View
      style={[
        styles.workflowRow,

        last && {
          marginBottom: 0,
        },
      ]}
    >
      <View style={styles.workflowNumber}>
        <Text style={styles.workflowNumberText}>
          {number}
        </Text>
      </View>

      <View style={styles.flex}>
        <Text style={styles.workflowTitle}>
          {title}
        </Text>

        <Text style={styles.workflowDescription}>
          {description}
        </Text>
      </View>
    </View>
  );
}

// ========================================
// STYLES
// ========================================

const styles = StyleSheet.create({
  // ======================================
  // GENERAL
  // ======================================

  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  flex: {
    flex: 1,
  },

  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: COLORS.background,
    padding: 25,
    gap: 15,
  },

  loadingText: {
    color: COLORS.secondary,
    fontSize: 13,
  },

  emptyTitle: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: "800",
  },

  content: {
    padding: 20,
    paddingTop: 55,
    paddingBottom: 45,
  },

  title: {
    color: COLORS.text,
    fontSize: 27,
    fontWeight: "800",
  },

  subtitle: {
    color: COLORS.secondary,
    fontSize: 13,
    marginTop: 7,
    marginBottom: 23,
    lineHeight: 20,
  },

  // ======================================
  // PROFILE
  // ======================================

  profileCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 17,
    padding: 20,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 28,
    gap: 15,
  },

  avatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: COLORS.white,
    justifyContent: "center",
    alignItems: "center",
  },

  avatarImage: {
    width: 58,
    height: 58,
    borderRadius: 29,
  },

  cameraBadge: {
    position: "absolute",
    right: -3,
    bottom: -3,
    width: 25,
    height: 25,
    borderRadius: 13,
    backgroundColor: COLORS.primary,
    borderWidth: 2,
    borderColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
  },

  avatarText: {
    color: COLORS.primary,
    fontSize: 25,
    fontWeight: "800",
  },

  profileDetails: {
    flex: 1,
  },

  profileName: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: "800",
  },

  profileEmail: {
    color: COLORS.lightBlue,
    fontSize: 12,
    marginTop: 5,
  },

  roleBadge: {
    alignSelf: "flex-start",
    backgroundColor:
      "rgba(255,255,255,0.18)",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 15,
    marginTop: 10,
  },

  roleText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: "700",
  },

  // ======================================
  // SETTINGS SECTIONS
  // ======================================

  sectionTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: "800",
    marginBottom: 12,
  },

  settingsCard: {
    backgroundColor: COLORS.white,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 25,
    overflow: "hidden",
  },

  settingsItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    gap: 13,
  },

  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    gap: 13,
  },

  iconBox: {
    width: 43,
    height: 43,
    borderRadius: 12,
    backgroundColor: COLORS.lightBlue,
    justifyContent: "center",
    alignItems: "center",
  },

  cashIcon: {
    backgroundColor: COLORS.greenBg,
  },

  itemContent: {
    flex: 1,
  },

  itemTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
  },

  itemDescription: {
    color: COLORS.secondary,
    fontSize: 12,
    marginTop: 5,
    lineHeight: 18,
  },

  divider: {
    height: 1,
    backgroundColor: COLORS.gray,
    marginLeft: 72,
  },

  // ======================================
  // PAYMENT STATUS BADGES
  // ======================================

  enabledBadge: {
    backgroundColor: COLORS.greenBg,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 15,
  },

  enabledBadgeText: {
    color: COLORS.green,
    fontSize: 10,
    fontWeight: "700",
  },

  inactiveBadge: {
    backgroundColor: COLORS.gray,
  },

  statusBadge: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 15,
  },

  statusBadgeText: {
    fontSize: 11,
    fontWeight: "700",
  },

  // ======================================
  // PAYMENT CONFIGURATION SUMMARY
  // ======================================

  paymentSummary: {
    backgroundColor: COLORS.lightGray,
    borderWidth: 1,
    borderColor: COLORS.gray,
    borderRadius: 12,
    padding: 15,
    marginHorizontal: 15,
    marginBottom: 15,
  },

  summaryHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 15,
  },

  summaryTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
    flex: 1,
  },

  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 12,
  },

  summaryLabel: {
    color: COLORS.secondary,
    fontSize: 12,
    flex: 1,
  },

  summaryValue: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
    flex: 1,
    textAlign: "right",
  },

  summaryHint: {
    color: COLORS.secondary,
    fontSize: 12,
    lineHeight: 19,
    marginTop: 8,
  },

  savedQrImage: {
    width: "100%",
    height: 160,
    backgroundColor: COLORS.white,
    borderRadius: 10,
    marginTop: 5,
    marginBottom: 10,
  },

  updatedText: {
    color: COLORS.secondary,
    fontSize: 10,
    marginTop: 8,
    lineHeight: 17,
  },

  errorText: {
    color: COLORS.danger,
    fontSize: 12,
    lineHeight: 19,
    marginBottom: 10,
  },

  // ======================================
  // INFORMATION NOTICES
  // ======================================

  noticeCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 11,
    backgroundColor: COLORS.lightBlue,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 15,
    marginBottom: 24,
  },

  noticeTitle: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 6,
  },

  noticeText: {
    color: COLORS.secondary,
    fontSize: 12,
    lineHeight: 19,
  },

  warningCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 11,
    backgroundColor: COLORS.warningBg,
    borderWidth: 1,
    borderColor: "#FCD34D",
    borderRadius: 12,
    padding: 15,
    marginBottom: 17,
  },

  warningTitle: {
    color: COLORS.warning,
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 6,
  },

  warningText: {
    color: "#92400E",
    fontSize: 12,
    lineHeight: 19,
  },

  // ======================================
  // APPLICATION INFORMATION
  // ======================================

  versionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 17,
  },

  versionLabel: {
    color: COLORS.secondary,
    fontSize: 13,
  },

  versionValue: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },

  // ======================================
  // LOGOUT
  // ======================================

  logoutButton: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: 13,
    padding: 17,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
    marginTop: 3,
  },

  logoutText: {
    color: COLORS.danger,
    fontSize: 15,
    fontWeight: "800",
  },

  disabledButton: {
    opacity: 0.6,
  },

  footer: {
    color: COLORS.secondary,
    fontSize: 12,
    textAlign: "center",
    marginTop: 27,
  },

  // ======================================
  // PROFILE PHOTO OPTIONS MODAL
  // ======================================

  modalOverlay: {
    flex: 1,
    backgroundColor:
      "rgba(15,23,42,0.55)",
    justifyContent: "center",
    padding: 20,
  },

  optionsCard: {
    backgroundColor: COLORS.white,
    borderRadius: 18,
    padding: 10,
    overflow: "hidden",
  },

  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 14,
  },

  modalTitle: {
    color: COLORS.text,
    fontSize: 19,
    fontWeight: "800",
  },

  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.lightGray,
    alignItems: "center",
    justifyContent: "center",
  },

  // ======================================
  // PAYMENT SETTINGS MODAL
  // ======================================

  modalContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  paymentModalHeader: {
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingTop: 55,
    paddingBottom: 20,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
  },

  modalBackButton: {
    width: 40,
    height: 40,
    borderRadius: 11,
    backgroundColor: COLORS.lightBlue,
    alignItems: "center",
    justifyContent: "center",
  },

  paymentModalTitle: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: "800",
  },

  paymentModalSubtitle: {
    color: COLORS.secondary,
    fontSize: 12,
    marginTop: 5,
  },

  paymentModalContent: {
    padding: 20,
    paddingBottom: 45,
  },

  // ======================================
  // PAYMENT FORM CARDS
  // ======================================

  formCard: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 15,
    padding: 18,
    marginBottom: 17,
  },

  formHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginBottom: 12,
  },

  formTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
    flexShrink: 1,
  },

  formDescription: {
    color: COLORS.secondary,
    fontSize: 12,
    lineHeight: 19,
    marginTop: 4,
  },

  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  configurationStatus: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 9,
    padding: 12,
    marginTop: 17,
  },

  configurationStatusText: {
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 18,
    flex: 1,
  },

  // ======================================
  // TEXT INPUTS
  // ======================================

  inputLabel: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
    marginTop: 20,
    marginBottom: 8,
  },

  input: {
    backgroundColor: COLORS.lightGray,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    paddingHorizontal: 14,
    paddingVertical: 14,
    color: COLORS.text,
    fontSize: 14,
  },

  inputHint: {
    color: COLORS.secondary,
    fontSize: 11,
    lineHeight: 18,
    marginTop: 11,
  },

  // ======================================
  // QR UPLOAD
  // ======================================

  uploadArea: {
    backgroundColor: COLORS.lightGray,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#93C5FD",
    borderRadius: 13,
    minHeight: 235,
    padding: 20,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 17,
  },

  uploadIcon: {
    width: 78,
    height: 78,
    borderRadius: 20,
    backgroundColor: COLORS.lightBlue,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 15,
  },

  uploadTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
    textAlign: "center",
  },

  uploadDescription: {
    color: COLORS.secondary,
    fontSize: 12,
    lineHeight: 19,
    textAlign: "center",
    marginTop: 8,
  },

  uploadLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: COLORS.lightBlue,
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 9,
    marginTop: 15,
  },

  uploadLabelText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "700",
  },

  // ======================================
  // QR PREVIEW
  // ======================================

  qrPreview: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.gray,
    borderRadius: 13,
    overflow: "hidden",
    marginTop: 17,
    position: "relative",
    padding: 12,
  },

  qrImage: {
    width: "100%",
    height: 285,
  },

  qrExpandBadge: {
    position: "absolute",
    bottom: 10,
    right: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor:
      "rgba(15,23,42,0.80)",
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 8,
  },

  qrExpandText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: "700",
  },

  qrReadyNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.greenBg,
    padding: 12,
    borderRadius: 9,
    marginTop: 12,
  },

  qrReadyText: {
    color: COLORS.green,
    fontSize: 12,
    fontWeight: "700",
    flex: 1,
  },

  // ======================================
  // BUTTONS
  // ======================================

  buttonRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
  },

  primaryButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },

  primaryButtonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "800",
  },

  outlineButton: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },

  outlineButtonText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "700",
  },

  removeButton: {
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: 10,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },

  removeButtonText: {
    color: COLORS.danger,
    fontSize: 12,
    fontWeight: "700",
  },

  cancelButton: {
    borderWidth: 1,
    borderColor: COLORS.gray,
    backgroundColor: COLORS.white,
    borderRadius: 11,
    padding: 15,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
  },

  cancelButtonText: {
    color: COLORS.secondary,
    fontSize: 14,
    fontWeight: "700",
  },

  // ======================================
  // PAYMENT WORKFLOW
  // ======================================

  workflowRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginTop: 12,
    marginBottom: 12,
  },

  workflowNumber: {
    width: 31,
    height: 31,
    borderRadius: 16,
    backgroundColor: COLORS.lightBlue,
    alignItems: "center",
    justifyContent: "center",
  },

  workflowNumberText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: "800",
  },

  workflowTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 4,
  },

  workflowDescription: {
    color: COLORS.secondary,
    fontSize: 12,
    lineHeight: 19,
  },

  // ======================================
  // FULL-SCREEN QR PREVIEW
  // ======================================

  fullQrContainer: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#0F172A",
    zIndex: 100,
    elevation: 20,
  },

  fullQrHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 15,
  },

  fullQrTitle: {
    color: COLORS.white,
    fontSize: 22,
    fontWeight: "800",
  },

  fullQrSubtitle: {
    color: "#CBD5E1",
    fontSize: 12,
    marginTop: 5,
  },

  fullQrClose: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#334155",
    alignItems: "center",
    justifyContent: "center",
  },

  fullQrImageArea: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },

  fullQrImage: {
    width: "100%",
    height: "100%",
  },

  fullQrFooter: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
    alignItems: "center",
  },

  fullQrAccountName: {
    color: COLORS.white,
    fontSize: 19,
    fontWeight: "800",
    textAlign: "center",
  },

  fullQrAccountNumber: {
    color: "#CBD5E1",
    fontSize: 14,
    marginTop: 7,
  },

  fullQrHint: {
    color: "#94A3B8",
    fontSize: 12,
    lineHeight: 19,
    textAlign: "center",
    marginTop: 15,
  },
});