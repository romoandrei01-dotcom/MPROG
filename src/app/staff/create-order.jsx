import Ionicons from "@expo/vector-icons/Ionicons";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as FileSystem from "expo-file-system/legacy";
import * as ImagePicker from "expo-image-picker";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";

import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import BackButton from "../../components/BackButton";
import AppButton from "../../components/AppButton";
import AppCard from "../../components/AppCard";
import LoadingState from "../../components/LoadingState";

import {
  colors as themeColors,
  radius as themeRadius,
  sizes as themeSizes,
} from "../../constants/theme";
import { getSession } from "../../utils/auth";

import {
  addOrder,
  getCustomers,
  getPaymentSettings,
  getPriorityFees,
  getServicePrice,
  getServices,
  initializeData,
} from "../../utils/storage";

// ========================================
// CONSTANTS
// ========================================

const BLUE = "#2563EB";

const COLORS = {
  primary: BLUE,
  background: "#EFF6FF",
  white: "#FFFFFF",
  text: "#0F172A",
  secondary: "#64748B",
  border: "#BFDBFE",
  lightBlue: "#DBEAFE",
  gray: "#E2E8F0",
  lightGray: "#F8FAFC",
  green: "#047857",
  greenBg: "#ECFDF5",
  danger: "#DC2626",
  warning: "#B45309",
  warningBg: "#FFFBEB",
};

const QUEUES = [
  "Normal",
  "Priority",
  "Express",
];

const CARE_OPTIONS = [
  "No Softener",
  "Low Heat",
  "Delicate Wash",
  "Stain Treatment",
  "Ironing",
];

const INSPECTION_OPTIONS = [
  "Existing Stains",
  "Tears or Damage",
  "Missing Buttons",
  "Pockets Checked",
];

const DEFAULT_PAYMENT_SETTINGS = {
  gcashEnabled: false,
  gcashAccountName: "",
  gcashAccountNumber: "",
  gcashQrUri: "",
};

// ========================================
// HELPERS
// ========================================

const money = (value) =>
  `₱${Number(value || 0).toLocaleString(
    "en-PH",
    {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }
  )}`;

const roundMoney = (value) =>
  Math.round(
    (Number(value) + Number.EPSILON) * 100
  ) / 100;

function formatPickupDate(date) {
  const pad = (value) =>
    String(value).padStart(2, "0");

  return (
    `${date.getFullYear()}-` +
    `${pad(date.getMonth() + 1)}-` +
    `${pad(date.getDate())} ` +
    `${pad(date.getHours())}:` +
    `${pad(date.getMinutes())}`
  );
}

function formatDisplayDate(date) {
  return date.toLocaleDateString("en-PH", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatDisplayTime(date) {
  return date.toLocaleTimeString("en-PH", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

// ========================================
// SAVE INTAKE PHOTO PERMANENTLY
// ========================================

async function persistIntakePhoto(uri) {
  if (!uri) return "";

  if (!FileSystem.documentDirectory) {
    throw new Error(
      "Device image storage is unavailable."
    );
  }

  const directory =
    `${FileSystem.documentDirectory}intake-photos/`;

  await FileSystem.makeDirectoryAsync(
    directory,
    {
      intermediates: true,
    }
  );

  const extensionMatch = uri.match(
    /\.(jpg|jpeg|png|webp|heic|heif)(?:\?|$)/i
  );

  const extension =
    extensionMatch?.[1]?.toLowerCase() ||
    "jpg";

  const destination =
    `${directory}intake-${Date.now()}-` +
    `${Math.random()
      .toString(36)
      .slice(2, 9)}.${extension}`;

  await FileSystem.copyAsync({
    from: uri,
    to: destination,
  });

  return destination;
}

// ========================================
// REUSABLE COMPONENTS
// ========================================

function SummaryRow({
  label,
  value,
  strong = false,
}) {
  return (
    <View style={styles.summaryRow}>
      <Text
        style={[
          styles.summaryLabel,
          strong && styles.bold,
        ]}
      >
        {label}
      </Text>

      <Text
        style={[
          styles.summaryValue,
          strong && styles.bold,
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

function Section({
  title,
  icon,
  description,
  children,
}) {
  return (
    <AppCard style={styles.section} padding={0}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionIcon}>
          <Ionicons
            name={icon}
            size={21}
            color={BLUE}
          />
        </View>

        <View style={styles.flex}>
          <Text style={styles.sectionTitle}>
            {title}
          </Text>

          {!!description && (
            <Text style={styles.sectionDescription}>
              {description}
            </Text>
          )}
        </View>
      </View>

      {children}
    </AppCard>
  );
}

function CheckOption({
  label,
  selected,
  onPress,
  disabled,
}) {
  return (
    <Pressable
      style={[
        styles.checkOption,

        selected &&
          styles.selectedCheckOption,
      ]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityState={{
        checked: selected,
      }}
    >
      <Ionicons
        name={
          selected
            ? "checkbox"
            : "square-outline"
        }
        size={21}
        color={
          selected
            ? BLUE
            : COLORS.secondary
        }
      />

      <Text
        style={[
          styles.checkLabel,

          selected &&
            styles.selectedCheckLabel,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function TabButton({
  title,
  icon,
  onPress,
  active = false,
  disabled = false,
}) {
  return (
    <Pressable
      style={styles.tabButton}
      onPress={onPress}
      disabled={disabled}
    >
      <Ionicons
        name={icon}
        size={22}
        color={
          active
            ? BLUE
            : COLORS.secondary
        }
      />

      <Text
        style={[
          styles.tabText,

          active &&
            styles.activeTabText,
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

// ========================================
// PAYMENT METHOD OPTION
// ========================================

function PaymentMethodOption({
  title,
  description,
  icon,
  selected,
  onPress,
  disabled = false,
}) {
  return (
    <Pressable
      style={[
        styles.paymentOption,

        selected &&
          styles.selectedPaymentOption,

        disabled &&
          styles.disabledPaymentOption,
      ]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{
        checked: selected,
        disabled,
      }}
    >
      <View
        style={[
          styles.paymentIcon,

          selected &&
            styles.selectedPaymentIcon,
        ]}
      >
        <Ionicons
          name={icon}
          size={25}
          color={
            selected
              ? COLORS.white
              : BLUE
          }
        />
      </View>

      <View style={styles.flex}>
        <Text
          style={[
            styles.paymentOptionTitle,

            selected && {
              color: BLUE,
            },
          ]}
        >
          {title}
        </Text>

        <Text
          style={styles.paymentOptionDescription}
        >
          {description}
        </Text>
      </View>

      <Ionicons
        name={
          selected
            ? "radio-button-on"
            : "radio-button-off"
        }
        size={23}
        color={
          selected
            ? BLUE
            : "#94A3B8"
        }
      />
    </Pressable>
  );
}

// ========================================
// MAIN CREATE ORDER SCREEN
// ========================================

export default function CreateOrderScreen() {
  // ======================================
  // CUSTOMER AND SERVICE STATES
  // ======================================

  const [customers, setCustomers] =
    useState([]);

  const [services, setServices] =
    useState([]);

  const [search, setSearch] =
    useState("");

  const [customer, setCustomer] =
    useState(null);

  const [service, setService] =
    useState(null);

  const [weight, setWeight] =
    useState("");

  const [notes, setNotes] =
    useState("");

  const [showServices, setShowServices] =
    useState(false);

  const [saving, setSaving] =
    useState(false);

  const [loading, setLoading] =
    useState(true);

  const [loadError, setLoadError] =
    useState("");

  const [role, setRole] =
    useState("");

  // ======================================
  // QUEUE AND PRIORITY STATES
  // ======================================

  const [queue, setQueue] =
    useState("Normal");

  const [priorityFees, setPriorityFees] =
    useState({
      Normal: 0,
      Priority: 0,
      Express: 0,
    });

  // ======================================
  // SPECIAL CARE AND INSPECTION
  // ======================================

  const [specialCare, setSpecialCare] =
    useState([]);

  const [inspection, setInspection] =
    useState([]);

  const [inspectionRemarks, setInspectionRemarks] =
    useState("");

  // ======================================
  // INTAKE PHOTO STATES
  // ======================================

  const [intakePhotoUri, setIntakePhotoUri] =
    useState("");

  const [capturing, setCapturing] =
    useState(false);

  const [intakePhotoError, setIntakePhotoError] =
    useState(false);

  // ======================================
  // PICKUP SCHEDULE STATES
  // ======================================

  const [pickupDate, setPickupDate] =
    useState(new Date());

  const [dateSelected, setDateSelected] =
    useState(false);

  const [timeSelected, setTimeSelected] =
    useState(false);

  const [pickerMode, setPickerMode] =
    useState(null);

  // ======================================
  // PAYMENT STATES
  // ======================================

  const [paymentMethod, setPaymentMethod] =
    useState("Cash");

  const [paymentSettings, setPaymentSettings] =
    useState(DEFAULT_PAYMENT_SETTINGS);

  const [paymentSettingsError, setPaymentSettingsError] =
    useState("");

  const [qrImageError, setQrImageError] =
    useState(false);

  // ======================================
  // IMAGE PREVIEW STATES
  // ======================================

  const [preview, setPreview] =
    useState(null);

  const [previewError, setPreviewError] =
    useState(false);

  // ======================================
  // ACTION LOCKS
  // ======================================

  const saveLock = useRef(false);
  const cameraLock = useRef(false);

  const busy = saving || capturing;

  const expectedPickup =
    dateSelected && timeSelected
      ? formatPickupDate(pickupDate)
      : "";

  const gcashAvailable =
    paymentSettings.gcashEnabled === true &&
    !!paymentSettings.gcashAccountName &&
    !!paymentSettings.gcashAccountNumber &&
    !!paymentSettings.gcashQrUri &&
    !qrImageError &&
    !paymentSettingsError;

  // ======================================
  // LOAD DATA
  // ======================================

  const loadData = useCallback(
    async (isActive = () => true) => {
      if (isActive()) {
        setLoading(true);
        setLoadError("");
      }

      try {
        const session =
          await getSession();

        if (!isActive()) return;

        if (
          !session ||
          !["admin", "staff"].includes(
            session.role
          )
        ) {
          setRole("");
          router.replace("/login");
          return;
        }

        setRole(session.role);

        await initializeData();

        const [
          customerList,
          serviceList,
          fees,
        ] = await Promise.all([
          getCustomers(),
          getServices(),
          getPriorityFees(),
        ]);

        if (!isActive()) return;

        setCustomers(customerList);
        setServices(serviceList);
        setPriorityFees(fees);

        // Refresh the selected customer.

        setCustomer((previous) => {
          if (!previous) return null;

          return (
            customerList.find(
              (item) =>
                String(item.id) ===
                String(previous.id)
            ) || null
          );
        });

        // Refresh selected service pricing.

        setService((previous) => {
          if (!previous) return null;

          return (
            serviceList.find(
              (item) =>
                String(item.id) ===
                String(previous.id)
            ) || null
          );
        });

        // Load administrator-configured
        // payment settings separately.

        try {
          const settings =
            await getPaymentSettings();

          if (!isActive()) return;

          setPaymentSettings(settings);
          setPaymentSettingsError("");
          setQrImageError(false);

          if (
            !settings.gcashEnabled ||
            !settings.gcashAccountName ||
            !settings.gcashAccountNumber ||
            !settings.gcashQrUri
          ) {
            setPaymentMethod("Cash");
          }
        } catch (error) {
          if (!isActive()) return;

          setPaymentSettings(
            DEFAULT_PAYMENT_SETTINGS
          );

          setPaymentSettingsError(
            error?.message ||
              "Unable to load GCash settings."
          );

          setPaymentMethod("Cash");
        }
      } catch (error) {
        if (isActive()) {
          setLoadError(
            error?.message ||
              "Unable to load the order form."
          );
        }
      } finally {
        if (isActive()) {
          setLoading(false);
        }
      }
    },
    []
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;

      loadData(() => active);

      return () => {
        active = false;
      };
    }, [loadData])
  );

  // ======================================
  // CUSTOMER SEARCH
  // ======================================

  const matches = customers.filter(
    (item) => {
      const query =
        search.trim().toLowerCase();

      if (!query) return false;

      return (
        String(item.name || "")
          .toLowerCase()
          .includes(query) ||

        String(item.id || "")
          .toLowerCase()
          .includes(query) ||

        String(item.phone || "")
          .toLowerCase()
          .includes(query)
      );
    }
  );

  // ======================================
  // PRICE CALCULATION
  // ======================================

  const unitPrice =
    Number(getServicePrice(service)) || 0;

  const parsedWeight = Number(weight);

  const kilograms =
    Number.isFinite(parsedWeight) &&
    parsedWeight > 0
      ? parsedWeight
      : 0;

  const surchargePerKg =
    Number(priorityFees[queue]) || 0;

  const subtotal = roundMoney(
    unitPrice * kilograms
  );

  const surchargeAmount = roundMoney(
    surchargePerKg * kilograms
  );

  const totalPrice = roundMoney(
    subtotal + surchargeAmount
  );

  // ======================================
  // SPECIAL CARE SELECTION
  // ======================================

  function toggleCare(item) {
    if (busy) return;

    setSpecialCare((current) =>
      current.includes(item)
        ? current.filter(
            (care) => care !== item
          )
        : [...current, item]
    );
  }

  // ======================================
  // INTAKE INSPECTION SELECTION
  // ======================================

  function toggleInspection(item) {
    if (busy) return;

    setInspection((current) =>
      current.includes(item)
        ? current.filter(
            (check) => check !== item
          )
        : [...current, item]
    );
  }

  // ======================================
  // CAPTURE INTAKE PHOTO
  // ======================================

  async function captureIntakePhoto() {
    if (
      cameraLock.current ||
      saveLock.current ||
      busy
    ) {
      return;
    }

    cameraLock.current = true;
    setCapturing(true);

    try {
      const session =
        await getSession();

      if (
        !session ||
        !["admin", "staff"].includes(
          session.role
        )
      ) {
        throw new Error(
          "Your session has expired."
        );
      }

      const permission =
        await ImagePicker.requestCameraPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Camera Permission Required",
          "Allow camera access to document the condition of the laundry."
        );

        return;
      }

      const result =
        await ImagePicker.launchCameraAsync({
          mediaTypes: ["images"],
          allowsEditing: false,
          quality: 0.8,
        });

      if (
        result.canceled ||
        !result.assets?.[0]?.uri
      ) {
        return;
      }

      setIntakePhotoUri(
        result.assets[0].uri
      );

      setIntakePhotoError(false);
    } catch (error) {
      Alert.alert(
        "Camera Error",

        error?.message ||
          "Unable to capture intake photo."
      );
    } finally {
      cameraLock.current = false;
      setCapturing(false);
    }
  }

  // ======================================
  // REMOVE INTAKE PHOTO
  // ======================================

  function removeIntakePhoto() {
    if (busy) return;

    Alert.alert(
      "Remove Intake Photo",
      "Remove the selected intake photo?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => {
            setIntakePhotoUri("");
            setIntakePhotoError(false);
          },
        },
      ]
    );
  }

  // ======================================
  // IMAGE PREVIEW
  // ======================================

  function openPreview(uri, title) {
    if (!uri || busy) return;

    setPreviewError(false);

    setPreview({
      uri,
      title,
    });
  }

  function closePreview() {
    setPreview(null);
    setPreviewError(false);
  }

  // ======================================
  // PICKUP DATE AND TIME
  // ======================================

  function handlePickerChange(
    event,
    selectedDate
  ) {
    const mode = pickerMode;

    if (Platform.OS === "android") {
      setPickerMode(null);
    }

    if (
      event.type === "dismissed" ||
      !selectedDate
    ) {
      return;
    }

    const updated =
      new Date(pickupDate);

    if (mode === "date") {
      updated.setFullYear(
        selectedDate.getFullYear(),
        selectedDate.getMonth(),
        selectedDate.getDate()
      );

      setDateSelected(true);
    } else if (mode === "time") {
      updated.setHours(
        selectedDate.getHours(),
        selectedDate.getMinutes(),
        0,
        0
      );

      setTimeSelected(true);
    }

    setPickupDate(updated);
  }

  // ======================================
  // SELECT PAYMENT METHOD
  // ======================================

  function selectPaymentMethod(method) {
    if (busy) return;

    if (
      method === "GCash" &&
      !gcashAvailable
    ) {
      Alert.alert(
        "GCash Unavailable",
        "Ask the administrator to enable GCash and configure a valid receiving QR code."
      );

      return;
    }

    setPaymentMethod(method);
  }

  // ======================================
  // VALIDATE AND CREATE ORDER
  // ======================================

  async function handleCreate() {
    if (
      saveLock.current ||
      cameraLock.current ||
      busy ||
      loading ||
      loadError
    ) {
      return;
    }

    // CUSTOMER VALIDATION

    if (!customer) {
      Alert.alert(
        "Customer Required",
        "Please select a customer."
      );

      return;
    }

    // SERVICE VALIDATION

    if (!service) {
      Alert.alert(
        "Service Required",
        "Please select a laundry service."
      );

      return;
    }

    // WEIGHT VALIDATION

    if (
      !weight.trim() ||
      !Number.isFinite(Number(weight)) ||
      Number(weight) <= 0
    ) {
      Alert.alert(
        "Invalid Weight",
        "Enter a valid laundry weight greater than zero."
      );

      return;
    }

    // PRICE VALIDATION

    if (
      !Number.isFinite(totalPrice) ||
      totalPrice <= 0
    ) {
      Alert.alert(
        "Invalid Order Total",
        "Please check the selected service price and laundry weight."
      );

      return;
    }

    // PICKUP VALIDATION

    if (
      !dateSelected ||
      !timeSelected
    ) {
      Alert.alert(
        "Pickup Schedule Required",
        "Please select the expected pickup date and time."
      );

      return;
    }

    if (
      pickupDate.getTime() <= Date.now()
    ) {
      Alert.alert(
        "Invalid Pickup Schedule",
        "The expected pickup date and time must be in the future."
      );

      return;
    }

    // INTAKE PHOTO VALIDATION

    if (
      intakePhotoUri &&
      intakePhotoError
    ) {
      Alert.alert(
        "Intake Photo Unavailable",
        "Please retake or remove the unavailable intake photo."
      );

      return;
    }

    // PAYMENT METHOD VALIDATION

    if (
      !["Cash", "GCash"].includes(
        paymentMethod
      )
    ) {
      Alert.alert(
        "Payment Method Required",
        "Select Cash or GCash."
      );

      return;
    }

    if (
      paymentMethod === "GCash" &&
      !gcashAvailable
    ) {
      Alert.alert(
        "GCash Unavailable",
        "Please select Cash or ask the administrator to configure GCash."
      );

      return;
    }

    saveLock.current = true;
    setSaving(true);

    let savedIntakePhotoUri = "";
    let orderWriteStarted = false;

    try {
      // VERIFY STAFF OR ADMIN SESSION

      const session =
        await getSession();

      if (
        !session ||
        !["admin", "staff"].includes(
          session.role
        )
      ) {
        throw new Error(
          "Your session has expired. Please log in again."
        );
      }

      // RECHECK GCASH CONFIGURATION

      if (paymentMethod === "GCash") {
        const latestSettings =
          await getPaymentSettings();

        if (
          !latestSettings.gcashEnabled ||
          !latestSettings.gcashAccountName ||
          !latestSettings.gcashAccountNumber ||
          !latestSettings.gcashQrUri
        ) {
          setPaymentMethod("Cash");

          setPaymentSettings(
            latestSettings
          );

          throw new Error(
            "GCash is no longer available. Cash has been selected instead."
          );
        }

        const qrInfo =
          await FileSystem.getInfoAsync(
            latestSettings.gcashQrUri
          );

        if (!qrInfo.exists) {
          throw new Error(
            "The GCash QR image is missing. Please ask the administrator to upload it again."
          );
        }
      }

      // PERSIST INTAKE PHOTO

      if (intakePhotoUri) {
        savedIntakePhotoUri =
          await persistIntakePhoto(
            intakePhotoUri
          );
      }

      // BUILD ORDER DATA

      const orderData = {
        customerId: customer.id,

        serviceId: service.id,

        weight: kilograms,

        queue,

        priority: queue,

        unitPrice,

        subtotal,

        surchargePerKg,

        surchargeAmount,

        totalPrice,

        expectedPickup,

        pickupDate: expectedPickup,

        specialCare,

        inspection,

        inspectionRemarks:
          inspectionRemarks.trim(),

        intakePhotoUri:
          savedIntakePhotoUri,

        notes: notes.trim(),

        status: "Pending",

        // PAYMENT INFORMATION

        paymentMethod,

        paymentStatus: "Unpaid",

        paymentAmount: 0,

        // CREATION INFORMATION

        createdBy: session.id,

        createdByName: session.name,

        createdByRole: session.role,
      };

      // SAVE ORDER

      orderWriteStarted = true;

      const newOrder =
        await addOrder(orderData);

      Alert.alert(
        "Order Created Successfully",

        `Order #${newOrder.id}\n\n` +
          `Customer: ${customer.name}\n` +
          `Total: ${money(
            newOrder.totalPrice ??
              totalPrice
          )}\n` +
          `Payment Method: ${paymentMethod}\n` +
          `Payment Status: Unpaid`,

        [
          {
            text: "View Orders",
            onPress: () =>
              router.replace(
                "/staff/orders"
              ),
          },
        ],
        {
          cancelable: false,
        }
      );
    } catch (error) {
      // Remove the copied photo only when
      // the order write has not started.
      // This avoids deleting a photo that
      // may already belong to a saved order.

      if (
        savedIntakePhotoUri &&
        !orderWriteStarted
      ) {
        try {
          await FileSystem.deleteAsync(
            savedIntakePhotoUri,
            {
              idempotent: true,
            }
          );
        } catch {
          // Ignore cleanup failure.
        }
      }

      Alert.alert(
        "Unable to Create Order",

        error?.message ||
          "Something went wrong. Please try again."
      );
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  }

  // ======================================
  // LOADING SCREEN
  // ======================================

  if (loading) {
    return (
      <LoadingState
        title="Loading order form..."
        description="Preparing customers, services, and payment settings."
        fullScreen
      />
    );
  }

  // ======================================
  // ERROR SCREEN
  // ======================================

  if (loadError || !role) {
    return (
      <View style={styles.center}>
        <Ionicons
          name="alert-circle-outline"
          size={55}
          color={COLORS.danger}
        />

        <Text style={styles.errorTitle}>
          Unable to Load Order Form
        </Text>

        <Text style={styles.errorDescription}>
          {loadError ||
            "Your session is unavailable."}
        </Text>

        <Pressable
          style={styles.primaryButton}
          onPress={() => loadData()}
        >
          <Text style={styles.primaryButtonText}>
            Try Again
          </Text>
        </Pressable>

        <Pressable
          onPress={() => router.back()}
          style={styles.secondaryButton}
        >
          <Text style={styles.secondaryButtonText}>
            Go Back
          </Text>
        </Pressable>
      </View>
    );
  }

  // ======================================
  // MAIN INTERFACE
  // ======================================

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {/* HEADER */}

        <BackButton />

        <Text style={styles.title}>
          Create Order
        </Text>

        <Text style={styles.subtitle}>
          Register a laundry order, document
          its condition, and select a payment
          method.
        </Text>

        {/* ============================== */}
        {/* CUSTOMER INFORMATION           */}
        {/* ============================== */}

        <Section
          title="Customer Information"
          icon="person-outline"
          description="Select an existing customer."
        >
          {customer ? (
            <View style={styles.selectedCustomer}>
              <View style={styles.customerAvatar}>
                <Text
                  style={styles.customerAvatarText}
                >
                  {(customer.name || "C")
                    .charAt(0)
                    .toUpperCase()}
                </Text>
              </View>

              <View style={styles.flex}>
                <Text style={styles.customerName}>
                  {customer.name}
                </Text>

                <Text style={styles.customerInfo}>
                  ID: {customer.id}
                </Text>

                {!!customer.phone && (
                  <Text
                    style={styles.customerInfo}
                  >
                    {customer.phone}
                  </Text>
                )}
              </View>

              <Pressable
                style={styles.changeButton}
                disabled={busy}
                onPress={() => {
                  setCustomer(null);
                  setSearch("");
                }}
              >
                <Text
                  style={styles.changeButtonText}
                >
                  Change
                </Text>
              </Pressable>
            </View>
          ) : (
            <>
              <View style={styles.searchBox}>
                <Ionicons
                  name="search-outline"
                  size={21}
                  color={COLORS.secondary}
                />

                <TextInput
                  style={styles.searchInput}
                  placeholder="Search name, ID, or phone"
                  accessibilityLabel="Search customers by name, ID, or phone"
                  placeholderTextColor="#94A3B8"
                  value={search}
                  onChangeText={setSearch}
                  editable={!busy}
                />

                {!!search && (
                  <Pressable
                    onPress={() =>
                      setSearch("")
                    }
                    disabled={busy}
                  >
                    <Ionicons
                      name="close-circle"
                      size={21}
                      color={COLORS.secondary}
                    />
                  </Pressable>
                )}
              </View>

              {!!search.trim() && (
                <View style={styles.resultsBox}>
                  {matches.length > 0 ? (
                    matches.map((item) => (
                      <Pressable
                        key={String(item.id)}
                        style={styles.customerResult}
                        disabled={busy}
                        onPress={() => {
                          setCustomer(item);
                          setSearch("");
                        }}
                      >
                        <View
                          style={styles.smallAvatar}
                        >
                          <Ionicons
                            name="person-outline"
                            size={20}
                            color={BLUE}
                          />
                        </View>

                        <View style={styles.flex}>
                          <Text
                            style={styles.resultName}
                          >
                            {item.name}
                          </Text>

                          <Text
                            style={styles.resultDetails}
                          >
                            {item.id}
                            {item.phone
                              ? ` • ${item.phone}`
                              : ""}
                          </Text>
                        </View>

                        <Ionicons
                          name="chevron-forward"
                          size={18}
                          color={COLORS.secondary}
                        />
                      </Pressable>
                    ))
                  ) : (
                    <Text
                      style={styles.emptyMessage}
                    >
                      No matching customer found.
                    </Text>
                  )}
                </View>
              )}

              {!customers.length && (
                <Text style={styles.helperText}>
                  No customers registered yet.
                  Register a customer before
                  creating an order.
                </Text>
              )}
            </>
          )}
        </Section>

        {/* ============================== */}
        {/* LAUNDRY SERVICE                */}
        {/* ============================== */}

        <Section
          title="Laundry Service"
          icon="shirt-outline"
          description="Select a service and enter the laundry weight."
        >
          <Text style={styles.label}>
            Service
          </Text>

          <Pressable
            style={styles.selectInput}
            disabled={busy}
            onPress={() =>
              setShowServices(
                (previous) => !previous
              )
            }
          >
            <View style={styles.flex}>
              <Text
                style={[
                  styles.selectText,

                  !service && {
                    color: "#94A3B8",
                  },
                ]}
              >
                {service
                  ? service.name
                  : "Select laundry service"}
              </Text>

              {service && (
                <Text
                  style={styles.servicePrice}
                >
                  {money(unitPrice)} / kg
                </Text>
              )}
            </View>

            <Ionicons
              name={
                showServices
                  ? "chevron-up"
                  : "chevron-down"
              }
              size={20}
              color={COLORS.secondary}
            />
          </Pressable>

          {showServices && (
            <View style={styles.resultsBox}>
              {services.length > 0 ? (
                services.map((item) => {
                  const selected =
                    String(service?.id) ===
                    String(item.id);

                  return (
                    <Pressable
                      key={String(item.id)}
                      style={[
                        styles.serviceOption,

                        selected &&
                          styles.selectedServiceOption,
                      ]}
                      disabled={busy}
                      onPress={() => {
                        setService(item);
                        setShowServices(false);
                      }}
                    >
                      <View style={styles.flex}>
                        <Text
                          style={styles.resultName}
                        >
                          {item.name}
                        </Text>

                        <Text
                          style={styles.servicePrice}
                        >
                          {money(
                            getServicePrice(item)
                          )}{" "}
                          / kg
                        </Text>
                      </View>

                      {selected && (
                        <Ionicons
                          name="checkmark-circle"
                          size={22}
                          color={BLUE}
                        />
                      )}
                    </Pressable>
                  );
                })
              ) : (
                <Text
                  style={styles.emptyMessage}
                >
                  No laundry services available.
                </Text>
              )}
            </View>
          )}

          <Text style={styles.label}>
            Laundry Weight
          </Text>

          <View style={styles.weightInput}>
            <TextInput
              style={styles.weightTextInput}
              placeholder="0.00"
              accessibilityLabel="Laundry weight in kilograms"
              placeholderTextColor="#94A3B8"
              keyboardType="decimal-pad"
              value={weight}
              editable={!busy}
              onChangeText={(value) => {
                const normalized =
                  value.replace(",", ".");

                if (
                  /^\d*\.?\d*$/.test(
                    normalized
                  )
                ) {
                  setWeight(normalized);
                }
              }}
            />

            <View style={styles.weightUnit}>
              <Text style={styles.weightUnitText}>
                kg
              </Text>
            </View>
          </View>
        </Section>

        {/* ============================== */}
        {/* QUEUE PRIORITY                 */}
        {/* ============================== */}

        <Section
          title="Queue Priority"
          icon="layers-outline"
          description="Choose the processing priority for this order."
        >
          {QUEUES.map((item) => {
            const selected =
              queue === item;

            const fee =
              Number(priorityFees[item]) ||
              0;

            const icon =
              item === "Express"
                ? "flash-outline"
                : item === "Priority"
                ? "time-outline"
                : "list-outline";

            return (
              <Pressable
                key={item}
                style={[
                  styles.queueOption,

                  selected &&
                    styles.selectedQueueOption,
                ]}
                disabled={busy}
                onPress={() =>
                  setQueue(item)
                }
              >
                <View
                  style={[
                    styles.queueIcon,

                    selected &&
                      styles.selectedQueueIcon,
                  ]}
                >
                  <Ionicons
                    name={icon}
                    size={22}
                    color={
                      selected
                        ? COLORS.white
                        : BLUE
                    }
                  />
                </View>

                <View style={styles.flex}>
                  <Text
                    style={[
                      styles.queueName,

                      selected && {
                        color: BLUE,
                      },
                    ]}
                  >
                    {item}
                  </Text>

                  <Text
                    style={styles.queueDescription}
                  >
                    {item === "Normal"
                      ? "Standard processing queue"
                      : item === "Priority"
                      ? "Higher processing priority"
                      : "Expedited processing"}
                  </Text>

                  <Text style={styles.queueFee}>
                    {fee > 0
                      ? `+${money(fee)} / kg`
                      : "No additional charge"}
                  </Text>
                </View>

                <Ionicons
                  name={
                    selected
                      ? "radio-button-on"
                      : "radio-button-off"
                  }
                  size={23}
                  color={
                    selected
                      ? BLUE
                      : "#94A3B8"
                  }
                />
              </Pressable>
            );
          })}
        </Section>

        {/* ============================== */}
        {/* EXPECTED PICKUP                */}
        {/* ============================== */}

        <Section
          title="Expected Pickup"
          icon="calendar-outline"
          description="Set the estimated date and time for customer pickup."
        >
          <Text style={styles.label}>
            Pickup Date
          </Text>

          <Pressable
            style={styles.selectInput}
            disabled={busy}
            onPress={() =>
              setPickerMode("date")
            }
          >
            <Ionicons
              name="calendar-outline"
              size={22}
              color={BLUE}
            />

            <Text
              style={[
                styles.selectText,
                styles.flex,

                !dateSelected && {
                  color: "#94A3B8",
                },
              ]}
            >
              {dateSelected
                ? formatDisplayDate(
                    pickupDate
                  )
                : "Select pickup date"}
            </Text>

            <Ionicons
              name="chevron-down"
              size={19}
              color={COLORS.secondary}
            />
          </Pressable>

          <Text style={styles.label}>
            Pickup Time
          </Text>

          <Pressable
            style={styles.selectInput}
            disabled={busy}
            onPress={() =>
              setPickerMode("time")
            }
          >
            <Ionicons
              name="time-outline"
              size={22}
              color={BLUE}
            />

            <Text
              style={[
                styles.selectText,
                styles.flex,

                !timeSelected && {
                  color: "#94A3B8",
                },
              ]}
            >
              {timeSelected
                ? formatDisplayTime(
                    pickupDate
                  )
                : "Select pickup time"}
            </Text>

            <Ionicons
              name="chevron-down"
              size={19}
              color={COLORS.secondary}
            />
          </Pressable>

          {pickerMode &&
            Platform.OS === "android" && (
              <DateTimePicker
                value={pickupDate}
                mode={pickerMode}
                display="default"
                minimumDate={
                  pickerMode === "date"
                    ? new Date()
                    : undefined
                }
                onChange={
                  handlePickerChange
                }
              />
            )}

          {!!expectedPickup && (
            <View style={styles.infoNotice}>
              <Ionicons
                name="checkmark-circle-outline"
                size={21}
                color={BLUE}
              />

              <View style={styles.flex}>
                <Text style={styles.noticeTitle}>
                  Scheduled Pickup
                </Text>

                <Text style={styles.noticeText}>
                  {formatDisplayDate(
                    pickupDate
                  )}{" "}
                  at{" "}
                  {formatDisplayTime(
                    pickupDate
                  )}
                </Text>
              </View>
            </View>
          )}
        </Section>

        {/* ============================== */}
        {/* SPECIAL CARE                   */}
        {/* ============================== */}

        <Section
          title="Special Care Instructions"
          icon="heart-outline"
          description="Select any special handling requirements."
        >
          {CARE_OPTIONS.map((item) => (
            <CheckOption
              key={item}
              label={item}
              selected={
                specialCare.includes(item)
              }
              disabled={busy}
              onPress={() =>
                toggleCare(item)
              }
            />
          ))}

          {specialCare.includes(
            "Ironing"
          ) && (
            <View style={styles.infoNotice}>
              <Ionicons
                name="information-circle-outline"
                size={21}
                color={BLUE}
              />

              <Text
                style={[
                  styles.noticeText,
                  styles.flex,
                ]}
              >
                Ironing will be included in
                this order's processing
                workflow.
              </Text>
            </View>
          )}
        </Section>

        {/* ============================== */}
        {/* INTAKE INSPECTION              */}
        {/* ============================== */}

        <Section
          title="Intake Inspection"
          icon="clipboard-outline"
          description="Document the condition of the laundry before processing."
        >
          {INSPECTION_OPTIONS.map(
            (item) => (
              <CheckOption
                key={item}
                label={item}
                selected={
                  inspection.includes(item)
                }
                disabled={busy}
                onPress={() =>
                  toggleInspection(item)
                }
              />
            )
          )}

          <Text style={styles.label}>
            Inspection Remarks (Optional)
          </Text>

          <TextInput
            style={styles.textArea}
            placeholder="Describe existing stains, damage, missing items, or other observations..."
            accessibilityLabel="Laundry inspection remarks"
            placeholderTextColor="#94A3B8"
            value={inspectionRemarks}
            onChangeText={
              setInspectionRemarks
            }
            multiline
            textAlignVertical="top"
            maxLength={1000}
            editable={!busy}
          />

          <Text style={styles.characterCount}>
            {inspectionRemarks.length}/1000
          </Text>
        </Section>

        {/* ============================== */}
        {/* INTAKE PHOTO                   */}
        {/* ============================== */}

        <Section
          title="Intake Photo"
          icon="camera-outline"
          description="Optional photo documentation before washing."
        >
          {intakePhotoUri &&
          !intakePhotoError ? (
            <>
              <Pressable
                style={styles.photoPreview}
                disabled={busy}
                onPress={() =>
                  openPreview(
                    intakePhotoUri,
                    "Intake Photo"
                  )
                }
              >
                <Image
                  source={{
                    uri: intakePhotoUri,
                  }}
                  style={styles.intakeImage}
                  resizeMode="contain"
                  onError={() =>
                    setIntakePhotoError(true)
                  }
                />

                <View style={styles.expandBadge}>
                  <Ionicons
                    name="expand-outline"
                    size={17}
                    color={COLORS.white}
                  />

                  <Text
                    style={styles.expandBadgeText}
                  >
                    View Full Photo
                  </Text>
                </View>
              </Pressable>

              <View style={styles.successNotice}>
                <Ionicons
                  name="checkmark-circle"
                  size={21}
                  color={COLORS.green}
                />

                <Text style={styles.successText}>
                  Intake photo captured.
                  It will be saved with
                  this order.
                </Text>
              </View>

              <View style={styles.buttonRow}>
                <Pressable
                  style={[
                    styles.outlineButton,
                    styles.flex,

                    busy &&
                      styles.disabledButton,
                  ]}
                  onPress={
                    captureIntakePhoto
                  }
                  disabled={busy}
                >
                  {capturing ? (
                    <ActivityIndicator
                      color={BLUE}
                    />
                  ) : (
                    <>
                      <Ionicons
                        name="camera-outline"
                        size={20}
                        color={BLUE}
                      />

                      <Text
                        style={styles.outlineButtonText}
                      >
                        Retake
                      </Text>
                    </>
                  )}
                </Pressable>

                <Pressable
                  style={[
                    styles.removeButton,
                    styles.flex,

                    busy &&
                      styles.disabledButton,
                  ]}
                  onPress={
                    removeIntakePhoto
                  }
                  disabled={busy}
                >
                  <Ionicons
                    name="trash-outline"
                    size={20}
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
            <>
              <Pressable
                style={styles.captureArea}
                onPress={
                  captureIntakePhoto
                }
                disabled={busy}
              >
                {capturing ? (
                  <ActivityIndicator
                    size="large"
                    color={BLUE}
                  />
                ) : (
                  <>
                    <View
                      style={styles.captureIcon}
                    >
                      <Ionicons
                        name="camera-outline"
                        size={38}
                        color={BLUE}
                      />
                    </View>

                    <Text
                      style={styles.captureTitle}
                    >
                      {intakePhotoError
                        ? "Retake Intake Photo"
                        : "Capture Intake Photo"}
                    </Text>

                    <Text
                      style={styles.captureDescription}
                    >
                      Document the existing
                      condition of the laundry
                      before processing.
                    </Text>

                    <View
                      style={styles.captureLabel}
                    >
                      <Ionicons
                        name="camera"
                        size={18}
                        color={BLUE}
                      />

                      <Text
                        style={styles.captureLabelText}
                      >
                        Open Camera
                      </Text>
                    </View>
                  </>
                )}
              </Pressable>

              {intakePhotoError && (
                <Pressable
                  style={styles.removeButton}
                  disabled={busy}
                  onPress={
                    removeIntakePhoto
                  }
                >
                  <Text
                    style={styles.removeButtonText}
                  >
                    Remove Unavailable Photo
                  </Text>
                </Pressable>
              )}
            </>
          )}

          <Text style={styles.helperText}>
            The intake photo is optional.
            Once the order is saved, its
            intake photo becomes part of
            the order documentation.
          </Text>
        </Section>

        {/* ============================== */}
        {/* ADDITIONAL NOTES               */}
        {/* ============================== */}

        <Section
          title="Additional Notes"
          icon="document-text-outline"
          description="Record other customer requests or instructions."
        >
          <TextInput
            style={styles.textArea}
            placeholder="Enter additional notes..."
            accessibilityLabel="Additional customer instructions"
            placeholderTextColor="#94A3B8"
            value={notes}
            onChangeText={setNotes}
            multiline
            textAlignVertical="top"
            maxLength={1000}
            editable={!busy}
          />

          <Text style={styles.characterCount}>
            {notes.length}/1000
          </Text>
        </Section>

        {/* ============================== */}
        {/* PAYMENT METHOD                 */}
        {/* NEW PHASE 2 FEATURE            */}
        {/* ============================== */}

        <Section
          title="Payment Method"
          icon="wallet-outline"
          description="Select how the customer intends to pay."
        >
          {/* CASH */}

          <PaymentMethodOption
            title="Cash"
            description="Pay directly to the laundry shop."
            icon="cash-outline"
            selected={
              paymentMethod === "Cash"
            }
            onPress={() =>
              selectPaymentMethod("Cash")
            }
            disabled={busy}
          />

          {/* GCASH */}

          <PaymentMethodOption
            title="GCash"
            description={
              gcashAvailable
                ? "Pay using the shop's GCash QR code."
                : "Currently unavailable."
            }
            icon="qr-code-outline"
            selected={
              paymentMethod === "GCash"
            }
            onPress={() =>
              selectPaymentMethod("GCash")
            }
            disabled={
              busy ||
              !gcashAvailable
            }
          />

          {/* GCASH UNAVAILABLE */}

          {!gcashAvailable && (
            <View style={styles.warningNotice}>
              <Ionicons
                name="information-circle-outline"
                size={21}
                color={COLORS.warning}
              />

              <View style={styles.flex}>
                <Text
                  style={styles.warningTitle}
                >
                  GCash Unavailable
                </Text>

                <Text
                  style={styles.warningText}
                >
                  {paymentSettingsError
                    ? "Payment settings could not be loaded. Cash remains available."
                    : "The administrator must enable GCash and configure the receiving account and QR code."}
                </Text>

                {role === "admin" && (
                  <Pressable
                    style={styles.settingsLink}
                    disabled={busy}
                    onPress={() =>
                      router.push("/settings")
                    }
                  >
                    <Text
                      style={styles.settingsLinkText}
                    >
                      Open Payment Settings
                    </Text>

                    <Ionicons
                      name="arrow-forward"
                      size={15}
                      color={BLUE}
                    />
                  </Pressable>
                )}
              </View>
            </View>
          )}

          {/* CASH PAYMENT INFORMATION */}

          {paymentMethod === "Cash" && (
            <View style={styles.infoNotice}>
              <Ionicons
                name="cash-outline"
                size={23}
                color={BLUE}
              />

              <View style={styles.flex}>
                <Text style={styles.noticeTitle}>
                  Cash Payment Selected
                </Text>

                <Text style={styles.noticeText}>
                  The order will initially
                  be marked as Unpaid.
                  Staff can record the cash
                  payment from the order
                  details screen after
                  receiving the money.
                </Text>
              </View>
            </View>
          )}

          {/* GCASH PAYMENT INFORMATION */}

          {paymentMethod === "GCash" &&
            gcashAvailable && (
              <View style={styles.gcashCard}>
                <View
                  style={styles.gcashHeader}
                >
                  <View
                    style={styles.gcashLogo}
                  >
                    <Text
                      style={styles.gcashLogoText}
                    >
                      GCash
                    </Text>
                  </View>

                  <View
                    style={styles.enabledBadge}
                  >
                    <Text
                      style={styles.enabledBadgeText}
                    >
                      Available
                    </Text>
                  </View>
                </View>

                <Text
                  style={styles.gcashAmountLabel}
                >
                  Total Amount to Pay
                </Text>

                <Text
                  style={styles.gcashAmount}
                >
                  {money(totalPrice)}
                </Text>

                <Pressable
                  style={styles.gcashQrPreview}
                  disabled={busy}
                  onPress={() =>
                    openPreview(
                      paymentSettings.gcashQrUri,
                      "GCash Payment QR Code"
                    )
                  }
                >
                  <Image
                    source={{
                      uri: paymentSettings.gcashQrUri,
                    }}
                    style={styles.gcashQrImage}
                    resizeMode="contain"
                    onError={() => {
                      setQrImageError(true);

                      setPaymentMethod(
                        "Cash"
                      );
                    }}
                  />

                  <View
                    style={styles.expandBadge}
                  >
                    <Ionicons
                      name="expand-outline"
                      size={16}
                      color={COLORS.white}
                    />

                    <Text
                      style={styles.expandBadgeText}
                    >
                      View Full QR
                    </Text>
                  </View>
                </Pressable>

                <View
                  style={styles.gcashAccount}
                >
                  <Text
                    style={styles.gcashAccountLabel}
                  >
                    Receiving Account
                  </Text>

                  <Text
                    style={styles.gcashAccountName}
                  >
                    {
                      paymentSettings.gcashAccountName
                    }
                  </Text>

                  <Text
                    style={styles.gcashAccountNumber}
                  >
                    {
                      paymentSettings.gcashAccountNumber
                    }
                  </Text>
                </View>

                <View
                  style={styles.gcashDivider}
                />

                <Text
                  style={styles.gcashInstructionsTitle}
                >
                  Payment Instructions
                </Text>

                <Text
                  style={styles.gcashInstructions}
                >
                  1. Create and save the
                  laundry order.
                </Text>

                <Text
                  style={styles.gcashInstructions}
                >
                  2. Scan the receiving QR
                  code using the GCash app
                  and enter the exact
                  order amount.
                </Text>

                <Text
                  style={styles.gcashInstructions}
                >
                  3. Record the transaction
                  reference and payment
                  proof in the saved
                  order details.
                </Text>

                <Text
                  style={styles.gcashInstructions}
                >
                  4. Staff verifies receipt
                  of the funds before
                  marking the order as paid.
                </Text>

                <View
                  style={styles.warningNotice}
                >
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={21}
                    color={COLORS.warning}
                  />

                  <Text
                    style={[
                      styles.warningText,
                      styles.flex,
                    ]}
                  >
                    Selecting GCash does
                    not automatically
                    complete or verify a
                    payment.
                  </Text>
                </View>
              </View>
            )}

          {/* INITIAL PAYMENT STATUS */}

          <View style={styles.paymentStatusRow}>
            <View style={styles.flex}>
              <Text
                style={styles.paymentStatusLabel}
              >
                Initial Payment Status
              </Text>

              <Text
                style={styles.paymentStatusDescription}
              >
                Payment has not yet been
                recorded.
              </Text>
            </View>

            <View style={styles.unpaidBadge}>
              <Text style={styles.unpaidBadgeText}>
                Unpaid
              </Text>
            </View>
          </View>
        </Section>

        {/* ============================== */}
        {/* ORDER SUMMARY                  */}
        {/* ============================== */}

        <Section
          title="Order Summary"
          icon="receipt-outline"
          description="Review the order details before saving."
        >
          <SummaryRow
            label="Customer"
            value={
              customer?.name ||
              "Not selected"
            }
          />

          <SummaryRow
            label="Service"
            value={
              service?.name ||
              "Not selected"
            }
          />

          <SummaryRow
            label="Laundry Weight"
            value={`${kilograms} kg`}
          />

          <SummaryRow
            label="Service Rate"
            value={`${money(unitPrice)} / kg`}
          />

          <SummaryRow
            label="Queue Priority"
            value={queue}
          />

          <SummaryRow
            label="Service Subtotal"
            value={money(subtotal)}
          />

          <SummaryRow
            label="Priority Surcharge"
            value={`${money(
              surchargePerKg
            )} / kg`}
          />

          <SummaryRow
            label="Total Surcharge"
            value={money(
              surchargeAmount
            )}
          />

          <View style={styles.summaryDivider} />

          <SummaryRow
            label="Expected Pickup"
            value={
              expectedPickup ||
              "Not scheduled"
            }
          />

          <SummaryRow
            label="Special Care"
            value={
              specialCare.length > 0
                ? `${specialCare.length} selected`
                : "None"
            }
          />

          <SummaryRow
            label="Intake Inspection"
            value={
              inspection.length > 0
                ? `${inspection.length} recorded`
                : "None"
            }
          />

          <SummaryRow
            label="Intake Photo"
            value={
              intakePhotoUri &&
              !intakePhotoError
                ? "Captured"
                : "Not captured"
            }
          />

          <View style={styles.summaryDivider} />

          <SummaryRow
            label="Payment Method"
            value={paymentMethod}
            strong
          />

          <SummaryRow
            label="Payment Status"
            value="Unpaid"
          />

          <SummaryRow
            label="Amount Paid"
            value={money(0)}
          />

          <SummaryRow
            label="Balance Due"
            value={money(totalPrice)}
          />

          <View style={styles.totalCard}>
            <View style={styles.flex}>
              <Text style={styles.totalLabel}>
                Total Order Amount
              </Text>

              <Text
                style={styles.totalDescription}
              >
                Includes priority surcharge
              </Text>
            </View>

            <Text style={styles.totalAmount}>
              {money(totalPrice)}
            </Text>
          </View>
        </Section>

        {/* ============================== */}
        {/* CREATE ORDER BUTTON            */}
        {/* ============================== */}

        <AppButton
          title="Create Order"
          loading={saving}
          loadingText="Creating Order..."
          disabled={busy}
          onPress={handleCreate}
          icon="checkmark-circle-outline"
          iconSize={23}
          variant="primary"
          size="large"
          fullWidth
          accessibilityLabel="Create laundry order"
          accessibilityHint="Save the laundry order using the entered information"
        />

        <Text style={styles.footerNote}>
          The order will be saved with
          Pending laundry status and
          Unpaid payment status.
        </Text>
      </ScrollView>

      {/* ================================ */}
      {/* BOTTOM NAVIGATION                */}
      {/* ================================ */}

      <View style={styles.bottomNav}>
        <TabButton
          title="Home"
          icon="home-outline"
          disabled={busy}
          onPress={() =>
            router.replace(
              role === "admin"
                ? "/admin"
                : "/staff"
            )
          }
        />

        <TabButton
          title="Orders"
          icon="receipt-outline"
          disabled={busy}
          onPress={() =>
            router.replace(
              "/staff/orders"
            )
          }
        />

        <TabButton
          title="Create"
          icon="add-circle"
          active
          disabled={busy}
          onPress={() => {}}
        />

        <TabButton
          title="Settings"
          icon="settings-outline"
          disabled={busy}
          onPress={() =>
            router.push("/settings")
          }
        />
      </View>

      {/* ================================ */}
      {/* IOS DATE AND TIME PICKER         */}
      {/* ================================ */}

      {Platform.OS === "ios" && (
        <Modal
          visible={!!pickerMode}
          transparent
          animationType="slide"
          onRequestClose={() =>
            setPickerMode(null)
          }
        >
          <View style={styles.pickerOverlay}>
            <View style={styles.pickerCard}>
              <View style={styles.pickerHeader}>
                <Text style={styles.pickerTitle}>
                  {pickerMode === "date"
                    ? "Select Pickup Date"
                    : "Select Pickup Time"}
                </Text>

                <Pressable
                  onPress={() =>
                    setPickerMode(null)
                  }
                >
                  <Text
                    style={styles.pickerDone}
                  >
                    Done
                  </Text>
                </Pressable>
              </View>

              {!!pickerMode && (
                <DateTimePicker
                  value={pickupDate}
                  mode={pickerMode}
                  display="spinner"
                  minimumDate={
                    pickerMode === "date"
                      ? new Date()
                      : undefined
                  }
                  onChange={
                    handlePickerChange
                  }
                />
              )}
            </View>
          </View>
        </Modal>
      )}

      {/* ================================ */}
      {/* FULL IMAGE PREVIEW               */}
      {/* ================================ */}

      <Modal
        visible={!!preview}
        animationType="fade"
        onRequestClose={closePreview}
      >
        <View style={styles.fullImageContainer}>
          <View style={styles.fullImageHeader}>
            <View style={styles.flex}>
              <Text
                style={styles.fullImageTitle}
              >
                {preview?.title ||
                  "Photo Preview"}
              </Text>

              <Text
                style={styles.fullImageSubtitle}
              >
                WashTrack Documentation
              </Text>
            </View>

            <Pressable
              style={styles.closePreviewButton}
              onPress={closePreview}
            >
              <Ionicons
                name="close"
                size={28}
                color={COLORS.white}
              />
            </Pressable>
          </View>

          <View style={styles.fullImageArea}>
            {preview?.uri &&
            !previewError ? (
              <Image
                source={{
                  uri: preview.uri,
                }}
                style={styles.fullImage}
                resizeMode="contain"
                onError={() =>
                  setPreviewError(true)
                }
              />
            ) : (
              <View
                style={styles.previewErrorArea}
              >
                <Ionicons
                  name="image-outline"
                  size={55}
                  color="#94A3B8"
                />

                <Text
                  style={styles.fullImageSubtitle}
                >
                  Image unavailable.
                </Text>
              </View>
            )}
          </View>

          {preview?.title ===
            "GCash Payment QR Code" && (
            <View
              style={styles.fullImageFooter}
            >
              <Text
                style={styles.fullImageAccount}
              >
                {
                  paymentSettings.gcashAccountName
                }
              </Text>

              <Text
                style={styles.fullImageSubtitle}
              >
                {
                  paymentSettings.gcashAccountNumber
                }
              </Text>

              <Text
                style={styles.fullImageAmount}
              >
                {money(totalPrice)}
              </Text>

              <Text
                style={styles.fullImageSubtitle}
              >
                Save the order before
                proceeding with payment.
              </Text>
            </View>
          )}
        </View>
      </Modal>

      {/* ================================ */}
      {/* SAVING OVERLAY                   */}
      {/* ================================ */}

      {saving && (
        <View style={styles.savingOverlay}>
          <View style={styles.savingCard}>
            <ActivityIndicator
              size="large"
              color={BLUE}
            />

            <Text style={styles.savingTitle}>
              Creating Order
            </Text>

            <Text
              style={styles.savingDescription}
            >
              Saving order details,
              inspection records, and
              payment information...
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

// ========================================
// STYLES
// ========================================

const styles = StyleSheet.create({
  // GENERAL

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

  errorTitle: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: "800",
    textAlign: "center",
  },

  errorDescription: {
    color: COLORS.secondary,
    fontSize: 13,
    lineHeight: 21,
    textAlign: "center",
  },

  content: {
    padding: 20,
    paddingTop: 55,
    paddingBottom: 35,
  },

  title: {
    fontSize: 28,
    fontWeight: "800",
    color: COLORS.text,
  },

  subtitle: {
    color: COLORS.secondary,
    fontSize: 13,
    lineHeight: 21,
    marginTop: 7,
    marginBottom: 23,
  },

  // SECTIONS

  section: {
    backgroundColor: themeColors.surface,
    borderRadius: themeRadius.lg,
    borderWidth: 1,
    borderColor: themeColors.border,
    padding: 17,
    marginBottom: 17,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 17,
  },

  sectionIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.lightBlue,
    alignItems: "center",
    justifyContent: "center",
  },

  sectionTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
  },

  sectionDescription: {
    color: COLORS.secondary,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 4,
  },

  label: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
    marginTop: 14,
    marginBottom: 8,
  },

  helperText: {
    color: COLORS.secondary,
    fontSize: 11,
    lineHeight: 18,
    marginTop: 12,
  },

  // CUSTOMER

  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.lightGray,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    paddingHorizontal: 12,
    gap: 9,
  },

  searchInput: {
    minHeight: themeSizes.touchTarget,
    flex: 1,
    minWidth: 0,
    color: COLORS.text,
    fontSize: 13,
    paddingVertical: 14,
  },

  resultsBox: {
    borderWidth: 1,
    borderColor: COLORS.gray,
    borderRadius: 11,
    marginTop: 9,
    overflow: "hidden",
  },

  customerResult: {
    flexDirection: "row",
    alignItems: "center",
    padding: 13,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray,
    gap: 10,
  },

  smallAvatar: {
    width: 37,
    height: 37,
    borderRadius: 19,
    backgroundColor: COLORS.lightBlue,
    alignItems: "center",
    justifyContent: "center",
  },

  resultName: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },

  resultDetails: {
    color: COLORS.secondary,
    fontSize: 11,
    marginTop: 4,
    lineHeight: 17,
  },

  emptyMessage: {
    color: COLORS.secondary,
    fontSize: 13,
    textAlign: "center",
    padding: 20,
  },

  selectedCustomer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 13,
    gap: 11,
  },

  customerAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: BLUE,
    alignItems: "center",
    justifyContent: "center",
  },

  customerAvatarText: {
    color: COLORS.white,
    fontSize: 19,
    fontWeight: "800",
  },

  customerName: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
  },

  customerInfo: {
    color: COLORS.secondary,
    fontSize: 11,
    marginTop: 4,
  },

  changeButton: {
    minHeight: themeSizes.touchTarget,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: COLORS.white,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  changeButtonText: {
    color: BLUE,
    fontSize: 11,
    fontWeight: "700",
  },

  // SERVICE AND INPUTS

  selectInput: {
    minHeight: themeSizes.touchTarget,
    backgroundColor: themeColors.surfaceSecondary,
    borderWidth: 1,
    borderColor: themeColors.border,
    borderRadius: themeRadius.md,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },

  selectText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "600",
  },

  servicePrice: {
    color: BLUE,
    fontSize: 12,
    fontWeight: "700",
    marginTop: 5,
  },

  serviceOption: {
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: COLORS.gray,
  },

  selectedServiceOption: {
    backgroundColor: COLORS.background,
  },

  weightInput: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: themeColors.surfaceSecondary,
    borderWidth: 1,
    borderColor: themeColors.border,
    borderRadius: themeRadius.md,
    overflow: "hidden",
  },

  weightTextInput: {
    minHeight: themeSizes.touchTarget,
    flex: 1,
    minWidth: 0,
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "600",
    padding: 14,
  },

  weightUnit: {
    backgroundColor: COLORS.lightBlue,
    alignSelf: "stretch",
    paddingHorizontal: 19,
    alignItems: "center",
    justifyContent: "center",
  },

  weightUnitText: {
    color: BLUE,
    fontSize: 14,
    fontWeight: "700",
  },

  textArea: {
    minHeight: 105,
    backgroundColor: themeColors.surfaceSecondary,
    borderWidth: 1,
    borderColor: themeColors.border,
    borderRadius: themeRadius.md,
    padding: 13,
    color: COLORS.text,
    fontSize: 13,
    lineHeight: 20,
  },

  characterCount: {
    textAlign: "right",
    color: COLORS.secondary,
    fontSize: 10,
    marginTop: 7,
  },

  // QUEUE OPTIONS

  queueOption: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.gray,
    borderRadius: 12,
    padding: 13,
    gap: 11,
    marginBottom: 10,
  },

  selectedQueueOption: {
    backgroundColor: COLORS.background,
    borderColor: BLUE,
  },

  queueIcon: {
    width: 41,
    height: 41,
    borderRadius: 11,
    backgroundColor: COLORS.lightBlue,
    alignItems: "center",
    justifyContent: "center",
  },

  selectedQueueIcon: {
    backgroundColor: BLUE,
  },

  queueName: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
  },

  queueDescription: {
    color: COLORS.secondary,
    fontSize: 11,
    marginTop: 4,
    lineHeight: 17,
  },

  queueFee: {
    color: BLUE,
    fontSize: 11,
    fontWeight: "700",
    marginTop: 5,
  },

  // CHECKBOX OPTIONS

  checkOption: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.gray,
    borderRadius: 10,
    marginBottom: 9,
  },

  selectedCheckOption: {
    backgroundColor: COLORS.background,
    borderColor: COLORS.border,
  },

  checkLabel: {
    color: COLORS.text,
    fontSize: 13,
    flex: 1,
  },

  selectedCheckLabel: {
    color: BLUE,
    fontWeight: "700",
  },

  // NOTICES

  infoNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 13,
    gap: 9,
    marginTop: 13,
  },

  noticeTitle: {
    color: BLUE,
    fontSize: 12,
    fontWeight: "800",
    marginBottom: 5,
  },

  noticeText: {
    color: COLORS.secondary,
    fontSize: 12,
    lineHeight: 19,
  },

  successNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.greenBg,
    padding: 12,
    borderRadius: 10,
    marginTop: 12,
  },

  successText: {
    flex: 1,
    color: COLORS.green,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "600",
  },

  warningNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    backgroundColor: COLORS.warningBg,
    borderWidth: 1,
    borderColor: "#FDE68A",
    borderRadius: 10,
    padding: 12,
    marginTop: 12,
  },

  warningTitle: {
    color: COLORS.warning,
    fontSize: 12,
    fontWeight: "800",
    marginBottom: 5,
  },

  warningText: {
    color: "#92400E",
    fontSize: 12,
    lineHeight: 19,
  },

  // INTAKE PHOTO

  captureArea: {
    minHeight: 215,
    backgroundColor: COLORS.lightGray,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#93C5FD",
    borderRadius: 13,
    padding: 20,
    alignItems: "center",
    justifyContent: "center",
  },

  captureIcon: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: COLORS.lightBlue,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 13,
  },

  captureTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
    textAlign: "center",
  },

  captureDescription: {
    color: COLORS.secondary,
    fontSize: 12,
    lineHeight: 19,
    textAlign: "center",
    marginTop: 7,
  },

  captureLabel: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.lightBlue,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 9,
    gap: 7,
    marginTop: 13,
  },

  captureLabelText: {
    color: BLUE,
    fontSize: 12,
    fontWeight: "700",
  },

  photoPreview: {
    position: "relative",
    borderWidth: 1,
    borderColor: COLORS.gray,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: COLORS.lightGray,
  },

  intakeImage: {
    width: "100%",
    height: 245,
  },

  expandBadge: {
    position: "absolute",
    bottom: 10,
    right: 10,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor:
      "rgba(15,23,42,0.80)",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },

  expandBadgeText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: "700",
  },

  // PAYMENT METHOD

  paymentOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.gray,
    borderRadius: 12,
    marginBottom: 10,
  },

  selectedPaymentOption: {
    backgroundColor: COLORS.background,
    borderColor: BLUE,
  },

  disabledPaymentOption: {
    opacity: 0.5,
    backgroundColor: COLORS.lightGray,
  },

  paymentIcon: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: COLORS.lightBlue,
    alignItems: "center",
    justifyContent: "center",
  },

  selectedPaymentIcon: {
    backgroundColor: BLUE,
  },

  paymentOptionTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
  },

  paymentOptionDescription: {
    color: COLORS.secondary,
    fontSize: 11,
    lineHeight: 18,
    marginTop: 4,
  },

  settingsLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 10,
  },

  settingsLinkText: {
    color: BLUE,
    fontSize: 12,
    fontWeight: "700",
  },

  // GCASH PAYMENT CARD

  gcashCard: {
    borderWidth: 1,
    borderColor: themeColors.border,
    borderRadius: themeRadius.md,
    backgroundColor: COLORS.background,
    padding: 15,
    marginTop: 7,
  },

  gcashHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },

  gcashLogo: {
    backgroundColor: BLUE,
    borderRadius: 9,
    paddingHorizontal: 15,
    paddingVertical: 9,
  },

  gcashLogoText: {
    color: COLORS.white,
    fontSize: 20,
    fontWeight: "800",
  },

  enabledBadge: {
    backgroundColor: COLORS.greenBg,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 15,
  },

  enabledBadgeText: {
    color: COLORS.green,
    fontSize: 11,
    fontWeight: "700",
  },

  gcashAmountLabel: {
    color: COLORS.secondary,
    fontSize: 12,
    textAlign: "center",
  },

  gcashAmount: {
    color: BLUE,
    fontSize: 29,
    fontWeight: "800",
    textAlign: "center",
    marginTop: 6,
    marginBottom: 16,
  },

  gcashQrPreview: {
    position: "relative",
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 12,
    overflow: "hidden",
  },

  gcashQrImage: {
    width: "100%",
    height: 255,
  },

  gcashAccount: {
    alignItems: "center",
    marginTop: 17,
    gap: 6,
  },

  gcashAccountLabel: {
    color: COLORS.secondary,
    fontSize: 11,
  },

  gcashAccountName: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
    textAlign: "center",
  },

  gcashAccountNumber: {
    color: BLUE,
    fontSize: 14,
    fontWeight: "700",
  },

  gcashDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 17,
  },

  gcashInstructionsTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 10,
  },

  gcashInstructions: {
    color: COLORS.secondary,
    fontSize: 12,
    lineHeight: 20,
    marginBottom: 7,
  },

  // PAYMENT STATUS

  paymentStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.lightGray,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.gray,
    padding: 13,
    marginTop: 15,
  },

  paymentStatusLabel: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },

  paymentStatusDescription: {
    color: COLORS.secondary,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 5,
  },

  unpaidBadge: {
    backgroundColor: "#FEF3C7",
    borderRadius: 15,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },

  unpaidBadgeText: {
    color: COLORS.warning,
    fontSize: 11,
    fontWeight: "800",
  },

  // ORDER SUMMARY

  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 13,
  },

  summaryLabel: {
    color: COLORS.secondary,
    fontSize: 12,
    flex: 1,
  },

  summaryValue: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "600",
    textAlign: "right",
    flex: 1,
  },

  bold: {
    color: COLORS.text,
    fontWeight: "800",
  },

  summaryDivider: {
    height: 1,
    backgroundColor: COLORS.gray,
    marginTop: 3,
    marginBottom: 15,
  },

  totalCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: BLUE,
    borderRadius: themeRadius.md,
    padding: 17,
    marginTop: 7,
    gap: 10,
  },

  totalLabel: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "700",
  },

  totalDescription: {
    color: COLORS.lightBlue,
    fontSize: 10,
    lineHeight: 16,
    marginTop: 5,
  },

  totalAmount: {
    color: COLORS.white,
    fontSize: 23,
    fontWeight: "800",
  },

  // BUTTONS

  buttonRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
  },

  primaryButton: {
    backgroundColor: BLUE,
    borderRadius: 12,
    padding: 17,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },

  primaryButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "800",
  },

  secondaryButton: {
    minHeight: themeSizes.touchTarget,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    padding: 14,
  },

  secondaryButtonText: {
    color: BLUE,
    fontSize: 13,
    fontWeight: "700",
  },

  outlineButton: {
    minHeight: themeSizes.touchTarget,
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
    color: BLUE,
    fontSize: 12,
    fontWeight: "700",
  },

  removeButton: {
    minHeight: themeSizes.touchTarget,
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

  disabledButton: {
    opacity: 0.6,
  },

  footerNote: {
    color: COLORS.secondary,
    fontSize: 11,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 12,
  },

  // BOTTOM NAVIGATION

  bottomNav: {
    flexDirection: "row",
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.gray,
    paddingTop: 12,
    paddingBottom: 22,
    paddingHorizontal: 8,
  },

  tabButton: {
    minHeight: themeSizes.touchTarget,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },

  tabText: {
    color: COLORS.secondary,
    fontSize: 10,
    fontWeight: "600",
  },

  activeTabText: {
    color: BLUE,
    fontWeight: "800",
  },

  // IOS PICKER

  pickerOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor:
      "rgba(15,23,42,0.5)",
  },

  pickerCard: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 35,
  },

  pickerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 15,
  },

  pickerTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
  },

  pickerDone: {
    color: BLUE,
    fontSize: 14,
    fontWeight: "800",
  },

  // FULL IMAGE PREVIEW

  fullImageContainer: {
    flex: 1,
    backgroundColor: "#0F172A",
  },

  fullImageHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 12,
  },

  fullImageTitle: {
    color: COLORS.white,
    fontSize: 21,
    fontWeight: "800",
  },

  fullImageSubtitle: {
    color: "#CBD5E1",
    fontSize: 12,
    lineHeight: 19,
    marginTop: 6,
  },

  closePreviewButton: {
    width: 43,
    height: 43,
    borderRadius: 22,
    backgroundColor: "#334155",
    alignItems: "center",
    justifyContent: "center",
  },

  fullImageArea: {
    flex: 1,
    padding: 18,
    justifyContent: "center",
    alignItems: "center",
  },

  fullImage: {
    width: "100%",
    height: "100%",
  },

  previewErrorArea: {
    alignItems: "center",
    gap: 12,
  },

  fullImageFooter: {
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 40,
  },

  fullImageAccount: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: "800",
    textAlign: "center",
  },

  fullImageAmount: {
    color: "#93C5FD",
    fontSize: 29,
    fontWeight: "800",
    marginTop: 13,
    marginBottom: 8,
  },

  // SAVING OVERLAY

  savingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor:
      "rgba(15,23,42,0.5)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 100,
    elevation: 20,
    padding: 25,
  },

  savingCard: {
    width: "100%",
    maxWidth: 300,
    backgroundColor: themeColors.surface,
    borderRadius: themeRadius.lg,
    padding: 25,
    alignItems: "center",
    gap: 13,
  },

  savingTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: "800",
  },

  savingDescription: {
    color: COLORS.secondary,
    fontSize: 12,
    lineHeight: 19,
    textAlign: "center",
  },
});