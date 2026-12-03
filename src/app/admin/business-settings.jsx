
import Ionicons from "@expo/vector-icons/Ionicons";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as FileSystem from "expo-file-system/legacy";
import * as ImagePicker from "expo-image-picker";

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
    ActivityIndicator,
    Alert,
    Image,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

import { getSession } from "../../utils/auth";

import {
    BUSINESS_DAYS,
    formatBusinessDays,
    formatBusinessHours,
    formatBusinessTime,
    getBusinessSettings,
    resetBusinessSettings,
    updateBusinessSettings,
} from "../../utils/storage";

// ========================================
// THEME
// ========================================

const C = {
  primary: "#2563EB",
  primaryDark: "#1D4ED8",
  background: "#EFF6FF",
  white: "#FFFFFF",
  text: "#0F172A",
  secondary: "#64748B",
  border: "#BFDBFE",
  lightBlue: "#DBEAFE",
  input: "#F8FAFC",
  success: "#15803D",
  successBg: "#DCFCE7",
  danger: "#DC2626",
  dangerBg: "#FEE2E2",
  warning: "#B45309",
  warningBg: "#FEF3C7",
};

// ========================================
// DEFAULT FORM
// ========================================

const EMPTY_FORM = {
  shopName: "",
  logoUri: "",
  tagline: "",
  address: "",
  contactNumber: "",
  email: "",
  operatingDays: [],
  openingTime: "08:00",
  closingTime: "18:00",
  receiptFooter: "",
  updatedAt: "",
  updatedBy: "",
  updatedByName: "",
};

// ========================================
// HELPERS
// ========================================

function timeToDate(value) {
  const date = new Date();

  const match = String(value || "").match(
    /^([01]\d|2[0-3]):([0-5]\d)$/
  );

  const hours = match
    ? Number(match[1])
    : 8;

  const minutes = match
    ? Number(match[2])
    : 0;

  date.setHours(hours, minutes, 0, 0);

  return date;
}

function dateToTime(date) {
  const hours = String(
    date.getHours()
  ).padStart(2, "0");

  const minutes = String(
    date.getMinutes()
  ).padStart(2, "0");

  return `${hours}:${minutes}`;
}

function formatUpdatedDate(value) {
  if (!value) {
    return "Not yet customized";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return date.toLocaleString("en-PH", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function editableSnapshot(settings) {
  return JSON.stringify({
    shopName: settings.shopName || "",
    logoUri: settings.logoUri || "",
    tagline: settings.tagline || "",
    address: settings.address || "",
    contactNumber: settings.contactNumber || "",
    email: settings.email || "",
    operatingDays: BUSINESS_DAYS.filter(
      (day) =>
        (settings.operatingDays || []).includes(day)
    ),
    openingTime: settings.openingTime || "",
    closingTime: settings.closingTime || "",
    receiptFooter: settings.receiptFooter || "",
  });
}

// ========================================
// SAVE LOGO TO LOCAL FILE STORAGE
// ========================================

async function saveBusinessLogo(asset) {
  if (!asset?.uri) {
    throw new Error(
      "No valid image was selected."
    );
  }

  if (!FileSystem.documentDirectory) {
    throw new Error(
      "Local file storage is unavailable."
    );
  }

  const directory =
    FileSystem.documentDirectory +
    "washtrack-business/";

  await FileSystem.makeDirectoryAsync(
    directory,
    {
      intermediates: true,
    }
  );

  const originalName =
    asset.fileName || asset.uri || "";

  const extensionMatch = originalName.match(
    /\.(jpg|jpeg|png|webp|heic|heif)(?:\?.*)?$/i
  );

  const extension = extensionMatch
    ? extensionMatch[1].toLowerCase()
    : asset.mimeType === "image/png"
    ? "png"
    : asset.mimeType === "image/webp"
    ? "webp"
    : asset.mimeType === "image/heic"
    ? "heic"
    : "jpg";

  const uniqueName =
    `logo-${Date.now()}-` +
    `${Math.random().toString(36).slice(2, 9)}` +
    `.${extension}`;

  const destination =
    directory + uniqueName;

  await FileSystem.copyAsync({
    from: asset.uri,
    to: destination,
  });

  const info =
    await FileSystem.getInfoAsync(destination);

  if (!info.exists) {
    throw new Error(
      "The business logo could not be saved."
    );
  }

  return destination;
}

// ========================================
// SECTION COMPONENT
// ========================================

function Section({
  title,
  icon,
  description,
  children,
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionIcon}>
          <Ionicons
            name={icon}
            size={21}
            color={C.primary}
          />
        </View>

        <View style={styles.sectionTitleContainer}>
          <Text style={styles.sectionTitle}>
            {title}
          </Text>

          {description ? (
            <Text style={styles.sectionDescription}>
              {description}
            </Text>
          ) : null}
        </View>
      </View>

      {children}
    </View>
  );
}

// ========================================
// INPUT COMPONENT
// ========================================

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  icon,
  required = false,
  multiline = false,
  keyboardType = "default",
  maxLength,
  autoCapitalize = "sentences",
  disabled = false,
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>
        {label}

        {required ? (
          <Text style={styles.required}>
            {" *"}
          </Text>
        ) : null}
      </Text>

      <View
        style={[
          styles.inputContainer,
          multiline && styles.multilineContainer,
          disabled && styles.disabledInput,
        ]}
      >
        {icon ? (
          <Ionicons
            name={icon}
            size={20}
            color={C.secondary}
            style={styles.inputIcon}
          />
        ) : null}

        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#94A3B8"
          multiline={multiline}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={
            keyboardType !== "email-address"
          }
          maxLength={maxLength}
          editable={!disabled}
          textAlignVertical={
            multiline ? "top" : "center"
          }
          style={[
            styles.input,
            multiline && styles.multilineInput,
          ]}
        />
      </View>

      {maxLength ? (
        <Text style={styles.characterCount}>
          {String(value || "").length}/{maxLength}
        </Text>
      ) : null}
    </View>
  );
}

// ========================================
// BUTTON COMPONENT
// ========================================

function ActionButton({
  title,
  icon,
  onPress,
  disabled = false,
  loading = false,
  variant = "primary",
}) {
  const secondary =
    variant === "secondary";

  const danger =
    variant === "danger";

  const textColor = danger
    ? C.danger
    : secondary
    ? C.primary
    : C.white;

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionButton,

        secondary &&
          styles.secondaryButton,

        danger &&
          styles.dangerButton,

        (disabled || loading) &&
          styles.disabledButton,

        pressed &&
          !disabled &&
          styles.pressedButton,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={textColor}
        />
      ) : (
        <Ionicons
          name={icon}
          size={20}
          color={textColor}
        />
      )}

      <Text
        style={[
          styles.actionButtonText,
          { color: textColor },
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

// ========================================
// NOTICE COMPONENT
// ========================================

function Notice({
  message,
  type = "info",
}) {
  const config = {
    info: {
      background: C.lightBlue,
      color: C.primaryDark,
      icon: "information-circle-outline",
    },

    success: {
      background: C.successBg,
      color: C.success,
      icon: "checkmark-circle-outline",
    },

    warning: {
      background: C.warningBg,
      color: C.warning,
      icon: "alert-circle-outline",
    },

    error: {
      background: C.dangerBg,
      color: C.danger,
      icon: "warning-outline",
    },
  };

  const current =
    config[type] || config.info;

  return (
    <View
      style={[
        styles.notice,
        {
          backgroundColor:
            current.background,
        },
      ]}
    >
      <Ionicons
        name={current.icon}
        size={21}
        color={current.color}
      />

      <Text
        style={[
          styles.noticeText,
          {
            color: current.color,
          },
        ]}
      >
        {message}
      </Text>
    </View>
  );
}

// ========================================
// BUSINESS LOGO COMPONENT
// ========================================

function BusinessLogo({
  uri,
  size = 88,
}) {
  const [failedUri, setFailedUri] =
    useState("");

  const showImage =
    Boolean(uri) && failedUri !== uri;

  return (
    <View
      style={[
        styles.logoContainer,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
        },
      ]}
    >
      {showImage ? (
        <Image
          source={{ uri }}
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
          }}
          resizeMode="contain"
          onError={() =>
            setFailedUri(uri)
          }
        />
      ) : (
        <Ionicons
          name="shirt-outline"
          size={size * 0.48}
          color={C.primary}
        />
      )}
    </View>
  );
}

// ========================================
// LIVE BRANDING PREVIEW
// ========================================

function BrandingPreview({ form }) {
  return (
    <View style={styles.preview}>
      <View style={styles.previewBadge}>
        <Ionicons
          name="eye-outline"
          size={15}
          color={C.white}
        />

        <Text style={styles.previewBadgeText}>
          LIVE PREVIEW
        </Text>
      </View>

      <BusinessLogo
        uri={form.logoUri}
        size={88}
      />

      <Text style={styles.previewName}>
        {form.shopName.trim() ||
          "Your Laundry Shop"}
      </Text>

      {form.tagline.trim() ? (
        <Text style={styles.previewTagline}>
          {form.tagline}
        </Text>
      ) : null}

      {form.address.trim() ? (
        <View style={styles.previewDetail}>
          <Ionicons
            name="location-outline"
            size={16}
            color="#DBEAFE"
          />

          <Text style={styles.previewDetailText}>
            {form.address}
          </Text>
        </View>
      ) : null}

      {form.contactNumber.trim() ? (
        <View style={styles.previewDetail}>
          <Ionicons
            name="call-outline"
            size={16}
            color="#DBEAFE"
          />

          <Text style={styles.previewDetailText}>
            {form.contactNumber}
          </Text>
        </View>
      ) : null}

      <View style={styles.previewDivider} />

      <Text style={styles.previewPoweredBy}>
        Powered by WashTrack
      </Text>
    </View>
  );
}

// ========================================
// MAIN SCREEN
// ========================================

export default function BusinessSettingsScreen() {
  const [form, setForm] = useState({
    ...EMPTY_FORM,
  });

  const [savedSnapshot, setSavedSnapshot] =
    useState("");

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [uploading, setUploading] =
    useState(false);

  const [resetting, setResetting] =
    useState(false);

  const [authorized, setAuthorized] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [timePicker, setTimePicker] =
    useState(null);

  const [draftTime, setDraftTime] =
    useState(new Date());

  const requestVersion = useRef(0);

  const mutationLock = useRef(false);

  const busy =
    saving || uploading || resetting;

  const hasChanges =
    savedSnapshot !== "" &&
    editableSnapshot(form) !== savedSnapshot;

  // ======================================
  // ADMIN AUTHORIZATION
  // ======================================

  const requireAdmin = async () => {
    const session = await getSession();

    if (!session || session.role !== "admin") {
      setAuthorized(false);

      throw new Error(
        "Only administrators can manage business settings."
      );
    }

    return session;
  };

  // ======================================
  // LOAD BUSINESS SETTINGS
  // ======================================

  const loadSettings = useCallback(async () => {
    const version =
      ++requestVersion.current;

    try {
      setLoading(true);
      setError("");
      setSuccess("");

      const session = await getSession();

      if (version !== requestVersion.current) {
        return;
      }

      if (
        !session ||
        session.role !== "admin"
      ) {
        setAuthorized(false);

        setError(
          "Only administrators can access business settings."
        );

        return;
      }

      setAuthorized(true);

      const settings =
        await getBusinessSettings();

      if (version !== requestVersion.current) {
        return;
      }

      const next = {
        ...EMPTY_FORM,
        ...settings,
      };

      setForm(next);

      setSavedSnapshot(
        editableSnapshot(next)
      );
    } catch (err) {
      if (version === requestVersion.current) {
        setError(
          err?.message ||
            "Unable to load business settings."
        );
      }
    } finally {
      if (version === requestVersion.current) {
        setLoading(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadSettings();

      return () => {
        requestVersion.current += 1;
      };
    }, [loadSettings])
  );

  // ======================================
  // UPDATE FORM FIELD
  // ======================================

  function updateField(key, value) {
    setForm((current) => ({
      ...current,
      [key]: value,
    }));

    setSuccess("");
    setError("");
  }

  // ======================================
  // BACK NAVIGATION
  // ======================================

  function navigateBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/admin");
    }
  }

  function handleBack() {
    if (busy) {
      return;
    }

    if (!hasChanges) {
      navigateBack();
      return;
    }

    Alert.alert(
      "Unsaved Changes",
      "Your changes have not been saved. Do you want to leave this screen?",
      [
        {
          text: "Continue Editing",
          style: "cancel",
        },
        {
          text: "Discard Changes",
          style: "destructive",
          onPress: navigateBack,
        },
      ]
    );
  }

  // ======================================
  // UPLOAD BUSINESS LOGO
  // ======================================

  async function handleUploadLogo() {
    if (mutationLock.current || busy) {
      return;
    }

    mutationLock.current = true;

    try {
      setUploading(true);
      setError("");
      setSuccess("");

      await requireAdmin();

      const permission =
        await ImagePicker
          .requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Permission Required",
          "Allow photo library access to upload your business logo."
        );

        return;
      }

      const result =
        await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.8,
        });

      if (result.canceled) {
        return;
      }

      const asset = result.assets?.[0];

      if (!asset?.uri) {
        throw new Error(
          "Please select a valid image."
        );
      }

      if (
        asset.fileSize &&
        asset.fileSize > 10 * 1024 * 1024
      ) {
        throw new Error(
          "Please select an image smaller than 10 MB."
        );
      }

      const savedUri =
        await saveBusinessLogo(asset);

      updateField("logoUri", savedUri);
    } catch (err) {
      setError(
        err?.message ||
          "Unable to upload business logo."
      );
    } finally {
      setUploading(false);

      mutationLock.current = false;
    }
  }

  // ======================================
  // REMOVE BUSINESS LOGO
  // ======================================

  function handleRemoveLogo() {
    if (busy || !form.logoUri) {
      return;
    }

    Alert.alert(
      "Remove Business Logo",
      "The default WashTrack icon will be displayed instead. Save your settings to apply this change.",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Remove",
          style: "destructive",
          onPress: () =>
            updateField("logoUri", ""),
        },
      ]
    );
  }

  // ======================================
  // SELECT OPERATING DAYS
  // ======================================

  function toggleOperatingDay(day) {
    if (busy) {
      return;
    }

    setForm((current) => {
      const selected =
        current.operatingDays || [];

      const next = selected.includes(day)
        ? selected.filter(
            (item) => item !== day
          )
        : [...selected, day];

      return {
        ...current,

        operatingDays:
          BUSINESS_DAYS.filter(
            (item) => next.includes(item)
          ),
      };
    });

    setError("");
    setSuccess("");
  }

  function selectAllDays() {
    updateField(
      "operatingDays",
      [...BUSINESS_DAYS]
    );
  }

  function selectWeekdays() {
    updateField(
      "operatingDays",
      BUSINESS_DAYS.slice(0, 5)
    );
  }

  function selectMondayToSaturday() {
    updateField(
      "operatingDays",
      BUSINESS_DAYS.slice(0, 6)
    );
  }

  // ======================================
  // OPERATING TIME PICKER
  // ======================================

  function openTimePicker(field) {
    if (busy) {
      return;
    }

    setDraftTime(
      timeToDate(form[field])
    );

    setTimePicker(field);
  }

  function handleTimeChange(
    event,
    selectedDate
  ) {
    if (Platform.OS === "android") {
      const field = timePicker;

      setTimePicker(null);

      if (
        event.type === "set" &&
        selectedDate &&
        field
      ) {
        updateField(
          field,
          dateToTime(selectedDate)
        );
      }

      return;
    }

    if (selectedDate) {
      setDraftTime(selectedDate);
    }
  }

  function confirmIOSTime() {
    if (timePicker) {
      updateField(
        timePicker,
        dateToTime(draftTime)
      );
    }

    setTimePicker(null);
  }

  // ======================================
  // SAVE BUSINESS SETTINGS
  // ======================================

  async function handleSave() {
    if (mutationLock.current || busy) {
      return;
    }

    mutationLock.current = true;

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      await requireAdmin();

      if (!form.shopName.trim()) {
        throw new Error(
          "Please enter your laundry shop name."
        );
      }

      if (!form.operatingDays.length) {
        throw new Error(
          "Select at least one operating day."
        );
      }

      const saved =
        await updateBusinessSettings({
          shopName: form.shopName,
          logoUri: form.logoUri,
          tagline: form.tagline,
          address: form.address,
          contactNumber: form.contactNumber,
          email: form.email,
          operatingDays: form.operatingDays,
          openingTime: form.openingTime,
          closingTime: form.closingTime,
          receiptFooter: form.receiptFooter,
        });

      const next = {
        ...EMPTY_FORM,
        ...saved,
      };

      setForm(next);

      setSavedSnapshot(
        editableSnapshot(next)
      );

      setSuccess(
        "Business settings saved successfully."
      );

      Alert.alert(
        "Settings Saved",
        "Your laundry shop information has been saved successfully."
      );
    } catch (err) {
      const message =
        err?.message ||
        "Unable to save business settings.";

      setError(message);

      Alert.alert(
        "Unable to Save",
        message
      );
    } finally {
      setSaving(false);

      mutationLock.current = false;
    }
  }

  // ======================================
  // RESET BUSINESS SETTINGS
  // ======================================

  function handleReset() {
    if (busy || mutationLock.current) {
      return;
    }

    Alert.alert(
      "Reset Business Settings",
      "This will restore the default business name, logo, operating hours, and receipt footer. Existing orders, customers, services, and payments will not be affected.",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Reset Settings",
          style: "destructive",
          onPress: performReset,
        },
      ]
    );
  }

  async function performReset() {
    if (mutationLock.current) {
      return;
    }

    mutationLock.current = true;

    try {
      setResetting(true);
      setError("");
      setSuccess("");

      await requireAdmin();

      const defaults =
        await resetBusinessSettings();

      const next = {
        ...EMPTY_FORM,
        ...defaults,
      };

      setForm(next);

      setSavedSnapshot(
        editableSnapshot(next)
      );

      setSuccess(
        "Default business settings restored."
      );

      Alert.alert(
        "Settings Reset",
        "Default business settings have been restored."
      );
    } catch (err) {
      setError(
        err?.message ||
          "Unable to reset business settings."
      );
    } finally {
      setResetting(false);

      mutationLock.current = false;
    }
  }

  // ======================================
  // LOADING SCREEN
  // ======================================

  if (loading) {
    return (
      <View style={styles.centerScreen}>
        <ActivityIndicator
          size="large"
          color={C.primary}
        />

        <Text style={styles.loadingText}>
          Loading business settings...
        </Text>
      </View>
    );
  }

  // ======================================
  // UNAUTHORIZED SCREEN
  // ======================================

  if (!authorized) {
    return (
      <View style={styles.centerScreen}>
        <View style={styles.accessIcon}>
          <Ionicons
            name="lock-closed-outline"
            size={42}
            color={C.danger}
          />
        </View>

        <Text style={styles.accessTitle}>
          Access Restricted
        </Text>

        <Text style={styles.accessDescription}>
          {error ||
            "Only administrators can manage business settings."}
        </Text>

        <ActionButton
          title="Go Back"
          icon="arrow-back-outline"
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace("/");
            }
          }}
        />
      </View>
    );
  }

  // ======================================
  // SETTINGS LOAD ERROR
  // ======================================

  if (!savedSnapshot) {
    return (
      <View style={styles.centerScreen}>
        <Ionicons
          name="alert-circle-outline"
          size={48}
          color={C.danger}
        />

        <Text style={styles.accessTitle}>
          Unable to Load Settings
        </Text>

        <Text style={styles.accessDescription}>
          {error ||
            "Please try loading your settings again."}
        </Text>

        <ActionButton
          title="Try Again"
          icon="refresh-outline"
          onPress={loadSettings}
        />

        <ActionButton
          title="Go Back"
          icon="arrow-back-outline"
          variant="secondary"
          onPress={navigateBack}
        />
      </View>
    );
  }

  // ======================================
  // MAIN INTERFACE
  // ======================================

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={
        Platform.OS === "ios"
          ? "padding"
          : undefined
      }
    >
      {/* HEADER */}

      <View style={styles.header}>
        <Pressable
          onPress={handleBack}
          disabled={busy}
          accessibilityLabel="Go back"
          style={styles.backButton}
        >
          <Ionicons
            name="arrow-back"
            size={24}
            color={C.primary}
          />
        </Pressable>

        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>
            Business Settings
          </Text>

          <Text style={styles.headerSubtitle}>
            Laundry shop customization
          </Text>
        </View>

        <View style={styles.headerIcon}>
          <Ionicons
            name="storefront-outline"
            size={24}
            color={C.primary}
          />
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={
          styles.scrollContent
        }
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* INTRODUCTION */}

        <Text style={styles.introduction}>
          Personalize your laundry shop's
          branding, contact information,
          operating schedule, and receipt
          message.
        </Text>

        {/* STATUS MESSAGES */}

        {hasChanges ? (
          <Notice
            type="warning"
            message="You have unsaved changes."
          />
        ) : null}

        {error ? (
          <Notice
            type="error"
            message={error}
          />
        ) : null}

        {success ? (
          <Notice
            type="success"
            message={success}
          />
        ) : null}

        {/* LIVE PREVIEW */}

        <BrandingPreview form={form} />

        {/* BUSINESS LOGO */}

        <Section
          title="Business Logo"
          icon="image-outline"
          description="Upload your laundry shop's official logo."
        >
          <View style={styles.logoPreviewArea}>
            <BusinessLogo
              uri={form.logoUri}
              size={110}
            />

            <Text style={styles.logoHint}>
              Square images are recommended.
            </Text>

            <Text style={styles.logoSubHint}>
              JPG, PNG, or other supported
              image formats.
            </Text>
          </View>

          <View style={styles.logoActions}>
            <View style={styles.flexOne}>
              <ActionButton
                title={
                  uploading
                    ? "Uploading..."
                    : form.logoUri
                    ? "Change Logo"
                    : "Upload Logo"
                }
                icon="cloud-upload-outline"
                variant="secondary"
                onPress={handleUploadLogo}
                disabled={busy}
                loading={uploading}
              />
            </View>

            {form.logoUri ? (
              <Pressable
                onPress={handleRemoveLogo}
                disabled={busy}
                accessibilityLabel="Remove business logo"
                style={styles.removeLogoButton}
              >
                <Ionicons
                  name="trash-outline"
                  size={22}
                  color={C.danger}
                />
              </Pressable>
            ) : null}
          </View>

          <Notice
            message="Your logo is stored locally on this device. Save your settings to apply the selected logo."
          />
        </Section>

        {/* BUSINESS INFORMATION */}

        <Section
          title="Business Information"
          icon="storefront-outline"
          description="Information that will be displayed to customers."
        >
          <Field
            label="Laundry Shop Name"
            value={form.shopName}
            onChangeText={(value) =>
              updateField("shopName", value)
            }
            placeholder="Enter laundry shop name"
            icon="storefront-outline"
            required
            maxLength={100}
            disabled={busy}
          />

          <Field
            label="Business Tagline"
            value={form.tagline}
            onChangeText={(value) =>
              updateField("tagline", value)
            }
            placeholder="Enter your business tagline"
            icon="chatbubble-ellipses-outline"
            maxLength={150}
            disabled={busy}
          />

          <Field
            label="Business Address"
            value={form.address}
            onChangeText={(value) =>
              updateField("address", value)
            }
            placeholder="Enter complete business address"
            icon="location-outline"
            multiline
            maxLength={300}
            disabled={busy}
          />

          <Field
            label="Contact Number"
            value={form.contactNumber}
            onChangeText={(value) =>
              updateField(
                "contactNumber",
                value
              )
            }
            placeholder="e.g. 09123456789"
            icon="call-outline"
            keyboardType="phone-pad"
            maxLength={30}
            disabled={busy}
          />

          <Field
            label="Email Address"
            value={form.email}
            onChangeText={(value) =>
              updateField("email", value)
            }
            placeholder="laundry@example.com"
            icon="mail-outline"
            keyboardType="email-address"
            autoCapitalize="none"
            maxLength={254}
            disabled={busy}
          />
        </Section>

        {/* OPERATING SCHEDULE */}

        <Section
          title="Operating Schedule"
          icon="calendar-outline"
          description="Set the days and hours your shop is open."
        >
          <Text style={styles.label}>
            Operating Days
            <Text style={styles.required}>
              {" *"}
            </Text>
          </Text>

          <View style={styles.daysContainer}>
            {BUSINESS_DAYS.map((day) => {
              const selected =
                form.operatingDays.includes(day);

              return (
                <Pressable
                  key={day}
                  disabled={busy}
                  accessibilityRole="checkbox"
                  accessibilityState={{
                    checked: selected,
                    disabled: busy,
                  }}
                  onPress={() =>
                    toggleOperatingDay(day)
                  }
                  style={[
                    styles.dayButton,

                    selected &&
                      styles.selectedDay,
                  ]}
                >
                  <Ionicons
                    name={
                      selected
                        ? "checkmark-circle"
                        : "ellipse-outline"
                    }
                    size={17}
                    color={
                      selected
                        ? C.white
                        : C.secondary
                    }
                  />

                  <Text
                    style={[
                      styles.dayText,

                      selected &&
                        styles.selectedDayText,
                    ]}
                  >
                    {day.slice(0, 3)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* QUICK DAY SELECTION */}

          <View style={styles.quickDays}>
            <Pressable
              disabled={busy}
              onPress={selectAllDays}
              style={styles.quickDayButton}
            >
              <Text style={styles.quickDayText}>
                Every Day
              </Text>
            </Pressable>

            <Pressable
              disabled={busy}
              onPress={selectWeekdays}
              style={styles.quickDayButton}
            >
              <Text style={styles.quickDayText}>
                Mon–Fri
              </Text>
            </Pressable>

            <Pressable
              disabled={busy}
              onPress={selectMondayToSaturday}
              style={styles.quickDayButton}
            >
              <Text style={styles.quickDayText}>
                Mon–Sat
              </Text>
            </Pressable>
          </View>

          {/* OPENING AND CLOSING TIME */}

          <View style={styles.timeRow}>
            <View style={styles.flexOne}>
              <Text style={styles.label}>
                Opening Time
              </Text>

              {Platform.OS === "web" ? (
                <TextInput
                  value={form.openingTime}
                  onChangeText={(value) =>
                    updateField(
                      "openingTime",
                      value
                    )
                  }
                  placeholder="08:00"
                  maxLength={5}
                  editable={!busy}
                  style={styles.webTimeInput}
                />
              ) : (
                <Pressable
                  disabled={busy}
                  onPress={() =>
                    openTimePicker(
                      "openingTime"
                    )
                  }
                  style={styles.timeButton}
                >
                  <Ionicons
                    name="time-outline"
                    size={21}
                    color={C.primary}
                  />

                  <Text style={styles.timeText}>
                    {formatBusinessTime(
                      form.openingTime
                    )}
                  </Text>
                </Pressable>
              )}
            </View>

            <View style={styles.flexOne}>
              <Text style={styles.label}>
                Closing Time
              </Text>

              {Platform.OS === "web" ? (
                <TextInput
                  value={form.closingTime}
                  onChangeText={(value) =>
                    updateField(
                      "closingTime",
                      value
                    )
                  }
                  placeholder="18:00"
                  maxLength={5}
                  editable={!busy}
                  style={styles.webTimeInput}
                />
              ) : (
                <Pressable
                  disabled={busy}
                  onPress={() =>
                    openTimePicker(
                      "closingTime"
                    )
                  }
                  style={styles.timeButton}
                >
                  <Ionicons
                    name="time-outline"
                    size={21}
                    color={C.primary}
                  />

                  <Text style={styles.timeText}>
                    {formatBusinessTime(
                      form.closingTime
                    )}
                  </Text>
                </Pressable>
              )}
            </View>
          </View>

          {/* TIME PICKER */}

          {timePicker &&
          Platform.OS !== "web" ? (
            <View style={styles.timePickerArea}>
              <DateTimePicker
                value={draftTime}
                mode="time"
                display={
                  Platform.OS === "ios"
                    ? "spinner"
                    : "default"
                }
                is24Hour={false}
                onChange={handleTimeChange}
              />

              {Platform.OS === "ios" ? (
                <View style={styles.timePickerActions}>
                  <View style={styles.flexOne}>
                    <ActionButton
                      title="Cancel"
                      icon="close-outline"
                      variant="secondary"
                      onPress={() =>
                        setTimePicker(null)
                      }
                    />
                  </View>

                  <View style={styles.flexOne}>
                    <ActionButton
                      title="Confirm"
                      icon="checkmark-outline"
                      onPress={confirmIOSTime}
                    />
                  </View>
                </View>
              ) : null}
            </View>
          ) : null}

          {/* SCHEDULE PREVIEW */}

          <View style={styles.schedulePreview}>
            <View style={styles.scheduleHeader}>
              <Ionicons
                name="calendar-outline"
                size={20}
                color={C.primary}
              />

              <Text style={styles.scheduleTitle}>
                Schedule Preview
              </Text>
            </View>

            <Text style={styles.scheduleDays}>
              {formatBusinessDays(form)}
            </Text>

            <Text style={styles.scheduleHours}>
              {formatBusinessHours(form)}
            </Text>
          </View>

          <Notice
            message="Operating hours are informational and do not automatically prevent order creation or processing."
          />
        </Section>

        {/* RECEIPT FOOTER */}

        <Section
          title="Receipt Footer"
          icon="receipt-outline"
          description="Customize the message displayed on laundry receipts and order tickets."
        >
          <Field
            label="Footer Message"
            value={form.receiptFooter}
            onChangeText={(value) =>
              updateField(
                "receiptFooter",
                value
              )
            }
            placeholder="Thank you for choosing our laundry services!"
            icon="chatbox-outline"
            multiline
            maxLength={300}
            disabled={busy}
          />

          {/* RECEIPT PREVIEW */}

          <View style={styles.receiptPreview}>
            <Text style={styles.receiptPreviewLabel}>
              SAMPLE RECEIPT
            </Text>

            <BusinessLogo
              uri={form.logoUri}
              size={52}
            />

            <Text style={styles.receiptShopName}>
              {form.shopName.trim() ||
                "Your Laundry Shop"}
            </Text>

            {form.address.trim() ? (
              <Text style={styles.receiptText}>
                {form.address}
              </Text>
            ) : null}

            {form.contactNumber.trim() ? (
              <Text style={styles.receiptText}>
                {form.contactNumber}
              </Text>
            ) : null}

            <View style={styles.receiptDivider} />

            <View style={styles.receiptRow}>
              <Text style={styles.receiptText}>
                Order ID
              </Text>

              <Text style={styles.receiptValue}>
                #0001
              </Text>
            </View>

            <View style={styles.receiptRow}>
              <Text style={styles.receiptText}>
                Laundry Service
              </Text>

              <Text style={styles.receiptValue}>
                Wash & Fold
              </Text>
            </View>

            <View style={styles.receiptRow}>
              <Text style={styles.receiptText}>
                Total Amount
              </Text>

              <Text style={styles.receiptValue}>
                ₱150.00
              </Text>
            </View>

            <View style={styles.receiptDivider} />

            {form.receiptFooter.trim() ? (
              <Text style={styles.receiptFooter}>
                {form.receiptFooter}
              </Text>
            ) : null}

            <Text style={styles.receiptPoweredBy}>
              Powered by WashTrack
            </Text>
          </View>
        </Section>

        {/* UPDATE INFORMATION */}

        <Section
          title="Settings Information"
          icon="information-circle-outline"
        >
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>
              Last Updated
            </Text>

            <Text style={styles.infoValue}>
              {formatUpdatedDate(
                form.updatedAt
              )}
            </Text>
          </View>

          <View style={styles.infoDivider} />

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>
              Updated By
            </Text>

            <Text style={styles.infoValue}>
              {form.updatedByName ||
                form.updatedBy ||
                "Not available"}
            </Text>
          </View>

          <View style={styles.infoDivider} />

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>
              Storage
            </Text>

            <Text style={styles.infoValue}>
              Local Device
            </Text>
          </View>

          <View style={styles.infoDivider} />

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>
              Access Level
            </Text>

            <Text style={styles.adminBadge}>
              Administrator
            </Text>
          </View>
        </Section>

        {/* SAVE BUTTON */}

        <ActionButton
          title={
            saving
              ? "Saving Settings..."
              : "Save Business Settings"
          }
          icon="save-outline"
          onPress={handleSave}
          disabled={busy || !hasChanges}
          loading={saving}
        />

        {/* RESET BUTTON */}

        <ActionButton
          title={
            resetting
              ? "Resetting..."
              : "Reset to Defaults"
          }
          icon="refresh-outline"
          variant="danger"
          onPress={handleReset}
          disabled={busy}
          loading={resetting}
        />

        {/* FOOTER */}

        <View style={styles.footer}>
          <Ionicons
            name="shirt-outline"
            size={24}
            color={C.primary}
          />

          <Text style={styles.footerBrand}>
            WashTrack
          </Text>

          <Text style={styles.footerText}>
            Order and Queue Management System
            for Laundry Shops
          </Text>

          <Text style={styles.footerVersion}>
            Business Customization
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ========================================
// STYLES
// ========================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.background,
  },

  flexOne: {
    flex: 1,
  },

  // HEADER

  header: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.white,
    paddingHorizontal: 16,
    paddingTop: 48,
    paddingBottom: 18,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    gap: 12,
  },

  backButton: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: C.lightBlue,
    alignItems: "center",
    justifyContent: "center",
  },

  headerText: {
    flex: 1,
  },

  headerTitle: {
    fontSize: 21,
    fontWeight: "800",
    color: C.text,
  },

  headerSubtitle: {
    fontSize: 12,
    color: C.secondary,
    marginTop: 3,
  },

  headerIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: C.lightBlue,
    alignItems: "center",
    justifyContent: "center",
  },

  scrollView: {
    flex: 1,
  },

  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 16,
  },

  introduction: {
    fontSize: 14,
    color: C.secondary,
    lineHeight: 22,
  },

  // LOADING AND ACCESS

  centerScreen: {
    flex: 1,
    padding: 28,
    backgroundColor: C.background,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },

  loadingText: {
    fontSize: 14,
    color: C.secondary,
    fontWeight: "500",
  },

  accessIcon: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: C.dangerBg,
    alignItems: "center",
    justifyContent: "center",
  },

  accessTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: C.text,
    textAlign: "center",
  },

  accessDescription: {
    fontSize: 14,
    lineHeight: 22,
    color: C.secondary,
    textAlign: "center",
    marginBottom: 8,
  },

  // SECTION

  section: {
    backgroundColor: C.white,
    borderRadius: 20,
    padding: 17,
    borderWidth: 1,
    borderColor: C.border,
    gap: 16,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  sectionIcon: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: C.lightBlue,
    alignItems: "center",
    justifyContent: "center",
  },

  sectionTitleContainer: {
    flex: 1,
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: C.text,
  },

  sectionDescription: {
    fontSize: 12,
    lineHeight: 18,
    color: C.secondary,
    marginTop: 3,
  },

  // INPUTS

  field: {
    gap: 7,
  },

  label: {
    fontSize: 13,
    fontWeight: "700",
    color: C.text,
  },

  required: {
    color: C.danger,
  },

  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 51,
    backgroundColor: C.input,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    paddingHorizontal: 13,
    gap: 10,
  },

  multilineContainer: {
    alignItems: "flex-start",
    minHeight: 100,
    paddingTop: 13,
  },

  inputIcon: {
    marginRight: 1,
  },

  input: {
    flex: 1,
    color: C.text,
    fontSize: 14,
    paddingVertical: 13,
  },

  multilineInput: {
    minHeight: 88,
    paddingTop: 0,
  },

  disabledInput: {
    opacity: 0.6,
  },

  characterCount: {
    fontSize: 10,
    color: C.secondary,
    textAlign: "right",
  },

  // BUTTONS

  actionButton: {
    minHeight: 51,
    borderRadius: 13,
    backgroundColor: C.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 8,
  },

  secondaryButton: {
    backgroundColor: C.lightBlue,
    borderWidth: 1,
    borderColor: C.border,
  },

  dangerButton: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: "#FCA5A5",
  },

  actionButtonText: {
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
    flexShrink: 1,
  },

  disabledButton: {
    opacity: 0.5,
  },

  pressedButton: {
    opacity: 0.8,
  },

  // NOTICE

  notice: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 13,
    borderRadius: 12,
    gap: 10,
  },

  noticeText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 19,
    fontWeight: "500",
  },

  // BUSINESS LOGO

  logoContainer: {
    backgroundColor: C.white,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: C.border,
    overflow: "hidden",
  },

  logoPreviewArea: {
    alignItems: "center",
    paddingVertical: 12,
    gap: 9,
  },

  logoHint: {
    fontSize: 13,
    fontWeight: "600",
    color: C.text,
    textAlign: "center",
  },

  logoSubHint: {
    fontSize: 11,
    color: C.secondary,
    textAlign: "center",
  },

  logoActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  removeLogoButton: {
    width: 51,
    height: 51,
    borderRadius: 13,
    backgroundColor: C.dangerBg,
    borderWidth: 1,
    borderColor: "#FCA5A5",
    alignItems: "center",
    justifyContent: "center",
  },

  // BRANDING PREVIEW

  preview: {
    backgroundColor: C.primary,
    borderRadius: 22,
    padding: 22,
    alignItems: "center",
    gap: 10,
  },

  previewBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.18)",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 5,
    gap: 6,
  },

  previewBadgeText: {
    color: C.white,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.7,
  },

  previewName: {
    color: C.white,
    fontSize: 23,
    fontWeight: "800",
    textAlign: "center",
    marginTop: 3,
  },

  previewTagline: {
    color: "#DBEAFE",
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
  },

  previewDetail: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },

  previewDetailText: {
    fontSize: 12,
    color: "#DBEAFE",
    flexShrink: 1,
    textAlign: "center",
  },

  previewDivider: {
    height: 1,
    width: "100%",
    backgroundColor: "rgba(255,255,255,0.25)",
    marginVertical: 5,
  },

  previewPoweredBy: {
    color: "#DBEAFE",
    fontSize: 11,
    fontWeight: "600",
  },

  // OPERATING DAYS

  daysContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },

  dayButton: {
    minWidth: 65,
    flexGrow: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    paddingVertical: 12,
    borderRadius: 11,
    backgroundColor: C.input,
    borderWidth: 1,
    borderColor: C.border,
    gap: 5,
  },

  selectedDay: {
    backgroundColor: C.primary,
    borderColor: C.primary,
  },

  dayText: {
    color: C.secondary,
    fontSize: 12,
    fontWeight: "700",
  },

  selectedDayText: {
    color: C.white,
  },

  quickDays: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },

  quickDayButton: {
    backgroundColor: C.lightBlue,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },

  quickDayText: {
    fontSize: 11,
    fontWeight: "700",
    color: C.primary,
  },

  // TIME PICKER

  timeRow: {
    flexDirection: "row",
    gap: 12,
  },

  timeButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: C.input,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    minHeight: 51,
    paddingHorizontal: 8,
    marginTop: 8,
  },

  timeText: {
    fontSize: 13,
    fontWeight: "700",
    color: C.text,
  },

  webTimeInput: {
    backgroundColor: C.input,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    padding: 14,
    fontSize: 14,
    color: C.text,
    marginTop: 8,
  },

  timePickerArea: {
    backgroundColor: C.input,
    borderRadius: 12,
  },

  timePickerActions: {
    flexDirection: "row",
    gap: 10,
    padding: 10,
  },

  // SCHEDULE PREVIEW

  schedulePreview: {
    backgroundColor: C.background,
    borderRadius: 13,
    padding: 15,
    borderWidth: 1,
    borderColor: C.border,
    gap: 8,
  },

  scheduleHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  scheduleTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: C.primary,
  },

  scheduleDays: {
    fontSize: 14,
    fontWeight: "700",
    color: C.text,
  },

  scheduleHours: {
    fontSize: 13,
    color: C.secondary,
  },

  // RECEIPT PREVIEW

  receiptPreview: {
    borderWidth: 1,
    borderColor: C.border,
    borderStyle: "dashed",
    borderRadius: 13,
    backgroundColor: C.input,
    padding: 18,
    alignItems: "center",
    gap: 9,
  },

  receiptPreviewLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: C.secondary,
    letterSpacing: 1,
    marginBottom: 4,
  },

  receiptShopName: {
    fontSize: 16,
    fontWeight: "800",
    color: C.text,
    textAlign: "center",
  },

  receiptText: {
    fontSize: 12,
    color: C.secondary,
    textAlign: "center",
    flexShrink: 1,
  },

  receiptDivider: {
    borderTopWidth: 1,
    borderStyle: "dashed",
    borderColor: "#CBD5E1",
    width: "100%",
    marginVertical: 6,
  },

  receiptRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },

  receiptValue: {
    fontSize: 12,
    color: C.text,
    fontWeight: "700",
    flexShrink: 1,
    textAlign: "right",
  },

  receiptFooter: {
    fontSize: 12,
    color: C.text,
    textAlign: "center",
    lineHeight: 19,
  },

  receiptPoweredBy: {
    fontSize: 10,
    color: C.secondary,
    textAlign: "center",
    marginTop: 5,
  },

  // SETTINGS INFORMATION

  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },

  infoLabel: {
    fontSize: 12,
    color: C.secondary,
    flex: 1,
  },

  infoValue: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    color: C.text,
    textAlign: "right",
  },

  infoDivider: {
    height: 1,
    backgroundColor: "#E2E8F0",
  },

  adminBadge: {
    fontSize: 11,
    fontWeight: "700",
    color: C.primary,
    backgroundColor: C.lightBlue,
    borderRadius: 20,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },

  // FOOTER

  footer: {
    alignItems: "center",
    paddingVertical: 20,
    gap: 6,
  },

  footerBrand: {
    fontSize: 19,
    fontWeight: "800",
    color: C.primary,
  },

  footerText: {
    fontSize: 11,
    color: C.secondary,
    textAlign: "center",
    lineHeight: 17,
  },

  footerVersion: {
    fontSize: 10,
    color: "#94A3B8",
    marginTop: 3,
  },
});
