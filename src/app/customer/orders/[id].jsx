import Ionicons from "@expo/vector-icons/Ionicons";
import OrderFeedback from "../../../components/OrderFeedback";
import AppCard from "../../../components/AppCard";
import LoadingState from "../../../components/LoadingState";

import {
  colors as themeColors,
  radius as themeRadius,
  sizes as themeSizes,
} from "../../../constants/theme";
import QRCode from "react-native-qrcode-svg";
import * as FileSystem from "expo-file-system/legacy";
import * as ImagePicker from "expo-image-picker";

import {
  router,
  useFocusEffect,
  useLocalSearchParams,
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
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import {
  getBusinessSettings,
  getCustomerById,
  getEffectivePickup,
  getOrderById,
  getOrderDelayInfo,
  getOrderPayment,
  getOrderPricing,
  getOrderQRPayload,
  getOrderReleaseInfo,
  canReleaseOrder,
  getOrderStatuses,
  getOrderTotal,
  getPaymentSettings,
  getServices,
  initializeData,
  normalizeQueue,
  submitGCashPayment,
} from "../../../utils/storage";

// ========================================
// COLORS
// ========================================

const colors = {
  primary: "#2563EB",
  background: "#EFF6FF",
  white: "#FFFFFF",
  text: "#0F172A",
  secondary: "#64748B",
  border: "#BFDBFE",
  warning: "#B45309",
  warningBg: "#FFFBEB",
  green: "#047857",
  greenBg: "#ECFDF5",
  red: "#DC2626",
  redBg: "#FEF2F2",
  gray: "#E2E8F0",
  lightGray: "#F8FAFC",
  blueLight: "#DBEAFE",
};

// ========================================
// LEGACY ORDER STAGES
// ========================================

const legacyStages = [
  "Pending",
  "Ongoing",
  "Ready",
  "Completed",
];

// ========================================
// HELPERS
// ========================================

const money = (value) =>
  `₱${Number(value || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const sameId = (a, b) =>
  String(a ?? "").trim().toLowerCase() ===
  String(b ?? "").trim().toLowerCase();

function formatTimestamp(value) {
  if (!value) return "Not recorded";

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

function displayStatus(status) {
  return status === "Ready"
    ? "Ready for Pickup"
    : status || "Pending";
}

function getStatusDescription(status) {
  switch (status) {
    case "Pending":
      return "Your laundry order has been received and is waiting to be processed.";

    case "Washing":
      return "Your laundry is currently being washed.";

    case "Drying":
      return "Your laundry is currently being dried.";

    case "Ironing":
      return "Your laundry is currently being ironed.";

    case "Folding":
      return "Your laundry is being folded and prepared for pickup.";

    case "Ready":
    case "Ready for Pickup":
      return "Your laundry is ready for pickup.";

    case "Completed":
      return "Your laundry order has been completed.";

    case "Ongoing":
      return "Your laundry is currently being processed.";

    default:
      return "Please contact WashTrack staff for an update on your order.";
  }
}

function getStatusColor(status) {
  return [
    "Completed",
    "Ready",
    "Ready for Pickup",
  ].includes(status)
    ? colors.green
    : colors.primary;
}

function getPaymentAppearance(status) {
  switch (status) {
    case "Paid":
      return {
        color: colors.green,
        background: colors.greenBg,
        icon: "checkmark-circle-outline",
        description:
          "Your payment has been confirmed by the laundry shop.",
      };

    case "Pending Verification":
      return {
        color: colors.warning,
        background: colors.warningBg,
        icon: "time-outline",
        description:
          "Your payment proof has been submitted and is awaiting verification by laundry staff.",
      };

    case "Rejected":
      return {
        color: colors.red,
        background: colors.redBg,
        icon: "close-circle-outline",
        description:
          "Your submitted payment could not be verified. Review the reason before submitting again.",
      };

    default:
      return {
        color: colors.secondary,
        background: colors.lightGray,
        icon: "wallet-outline",
        description:
          "No confirmed payment has been recorded for this order.",
      };
  }
}

// ========================================
// REUSABLE DETAIL ROW
// ========================================

function DetailRow({
  label,
  value,
  emphasized = false,
}) {
  return (
    <View style={styles.detailRow}>
      <Text
        style={[
          styles.detailLabel,
          emphasized && styles.emphasizedLabel,
        ]}
      >
        {label}
      </Text>

      <Text
        style={[
          styles.detailValue,
          emphasized && styles.emphasizedValue,
        ]}
      >
        {String(value ?? "Not available")}
      </Text>
    </View>
  );
}

// ========================================
// REUSABLE SECTION
// ========================================

function Section({ title, icon, children }) {
  return (
    <AppCard style={styles.card} padding={20}>
      <View style={styles.sectionHeader}>
        <Ionicons
          name={icon}
          size={22}
          color={colors.primary}
        />

        <Text style={styles.sectionTitle}>
          {title}
        </Text>
      </View>

      {children}
    </AppCard>
  );
}

// ========================================
// REUSABLE BUTTON
// ========================================

function ActionButton({
  title,
  icon,
  onPress,
  disabled = false,
  loading = false,
  secondary = false,
  danger = false,
}) {
  const foreground = secondary
    ? danger
      ? colors.red
      : colors.primary
    : colors.white;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      disabled={disabled || loading}
      style={[
        styles.actionButton,
        secondary && styles.secondaryButton,
        danger && secondary && styles.dangerButton,
        (disabled || loading) && styles.disabled,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={foreground} />
      ) : (
        <>
          {!!icon && (
            <Ionicons
              name={icon}
              size={19}
              color={foreground}
            />
          )}

          <Text
            style={[
              styles.actionButtonText,
              { color: foreground },
            ]}
          >
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}

// ========================================
// REUSABLE NOTICE
// ========================================

function Notice({
  title,
  message,
  icon = "information-circle-outline",
  type = "info",
}) {
  const appearance = {
    info: {
      color: colors.primary,
      background: colors.background,
      border: colors.border,
    },

    success: {
      color: colors.green,
      background: colors.greenBg,
      border: "#A7F3D0",
    },

    warning: {
      color: colors.warning,
      background: colors.warningBg,
      border: "#FCD34D",
    },

    danger: {
      color: colors.red,
      background: colors.redBg,
      border: "#FECACA",
    },
  }[type];

  return (
    <View
      style={[
        styles.notice,
        {
          backgroundColor: appearance.background,
          borderColor: appearance.border,
        },
      ]}
    >
      <Ionicons
        name={icon}
        size={22}
        color={appearance.color}
      />

      <View style={styles.flex}>
        {!!title && (
          <Text
            style={[
              styles.noticeTitle,
              { color: appearance.color },
            ]}
          >
            {title}
          </Text>
        )}

        <Text
          style={[
            styles.noticeText,
            { color: appearance.color },
          ]}
        >
          {message}
        </Text>
      </View>
    </View>
  );
}

// ========================================
// REUSABLE INFORMATION LIST
// ========================================

function InfoList({
  title,
  icon,
  items,
  emptyMessage,
  remarks,
  showRemarks = false,
  inspection = false,
}) {
  const validItems = Array.isArray(items)
    ? items.filter(
        (item) =>
          typeof item === "string" &&
          item.trim().length > 0
      )
    : [];

  return (
    <Section title={title} icon={icon}>
      {validItems.length === 0 ? (
        <Text style={styles.muted}>
          {emptyMessage}
        </Text>
      ) : (
        validItems.map((item, index) => {
          const isPocketCheck = item
            .toLowerCase()
            .includes("pocket");

          const isCondition =
            inspection && !isPocketCheck;

          const itemColor = isCondition
            ? colors.warning
            : inspection
            ? colors.green
            : colors.primary;

          return (
            <View
              key={`${index}-${item}`}
              style={[
                styles.listRow,
                inspection && styles.inspectionRow,
                inspection && {
                  backgroundColor: isCondition
                    ? colors.warningBg
                    : colors.greenBg,
                },
              ]}
            >
              <Ionicons
                name={
                  isCondition
                    ? "alert-circle-outline"
                    : "checkmark-circle-outline"
                }
                size={20}
                color={itemColor}
              />

              <Text
                style={[
                  styles.listText,
                  inspection && {
                    color: itemColor,
                    fontWeight: "600",
                  },
                ]}
              >
                {item}
              </Text>
            </View>
          );
        })
      )}

      {showRemarks && (
        <>
          <View style={styles.innerDivider} />

          <Text style={styles.remarksLabel}>
            Inspection Remarks
          </Text>

          <View style={styles.remarksBox}>
            <Text style={styles.remarksText}>
              {typeof remarks === "string" &&
              remarks.trim()
                ? remarks.trim()
                : "No additional inspection remarks recorded."}
            </Text>
          </View>
        </>
      )}
    </Section>
  );
}

// ========================================
// REUSABLE PHOTO DOCUMENTATION
// ========================================

function OrderPhoto({
  title,
  description,
  photoUri,
  uploadedAt,
  emptyMessage,
  onView,
  type = "intake",
}) {
  const [imageError, setImageError] =
    useState(false);

  const isIntake = type === "intake";

  const accentColor = isIntake
    ? colors.primary
    : colors.green;

  const accentBackground = isIntake
    ? colors.blueLight
    : colors.greenBg;

  return (
    <View style={styles.photoCard}>
      <View style={styles.photoHeader}>
        <View
          style={[
            styles.photoIcon,
            {
              backgroundColor: accentBackground,
            },
          ]}
        >
          <Ionicons
            name={
              isIntake
                ? "camera-outline"
                : "checkmark-done-outline"
            }
            size={24}
            color={accentColor}
          />
        </View>

        <View style={styles.flex}>
          <Text style={styles.photoTitle}>
            {title}
          </Text>

          <Text style={styles.photoDescription}>
            {description}
          </Text>
        </View>

        {!!photoUri && !imageError && (
          <Ionicons
            name="checkmark-circle"
            size={23}
            color={colors.green}
          />
        )}
      </View>

      {photoUri && !imageError ? (
        <>
          <Pressable
            style={styles.photoPreview}
            onPress={onView}
            accessibilityRole="button"
            accessibilityLabel={`View ${title}`}
          >
            <Image
              source={{ uri: photoUri }}
              style={styles.photoImage}
              resizeMode="cover"
              onError={() => setImageError(true)}
            />

            <View style={styles.photoExpandBadge}>
              <Ionicons
                name="expand-outline"
                size={16}
                color={colors.white}
              />

              <Text style={styles.photoExpandText}>
                Expand
              </Text>
            </View>
          </Pressable>

          {!!uploadedAt && (
            <View style={styles.photoTimestamp}>
              <Ionicons
                name="time-outline"
                size={17}
                color={colors.secondary}
              />

              <Text style={styles.photoTimestampText}>
                Recorded on {formatTimestamp(uploadedAt)}
              </Text>
            </View>
          )}

          <ActionButton
            title="View Full Photo"
            icon="expand-outline"
            onPress={onView}
            secondary
          />
        </>
      ) : (
        <View style={styles.emptyPhoto}>
          <Ionicons
            name="image-outline"
            size={38}
            color="#94A3B8"
          />

          <Text style={styles.emptyPhotoTitle}>
            {imageError
              ? "Photo Unavailable"
              : "No Photo Available"}
          </Text>

          <Text style={styles.emptyPhotoText}>
            {imageError
              ? "This photo could not be loaded from local device storage."
              : emptyMessage}
          </Text>
        </View>
      )}
    </View>
  );
}

// ========================================
// PAYMENT IMAGE PREVIEW
// ========================================

function PaymentImage({
  uri,
  title,
  onPress,
  qr = false,
}) {
  const [imageError, setImageError] =
    useState(false);

  if (!uri) return null;

  if (imageError) {
    return (
      <Notice
        type="warning"
        icon="image-outline"
        title="Image Unavailable"
        message={`${title} could not be loaded from local storage.`}
      />
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`View ${title}`}
      style={[
        styles.paymentImageContainer,
        qr && styles.qrImageContainer,
      ]}
    >
      <Image
        source={{ uri }}
        style={styles.paymentImage}
        resizeMode="contain"
        onError={() => setImageError(true)}
      />

      <View style={styles.photoExpandBadge}>
        <Ionicons
          name="expand-outline"
          size={16}
          color={colors.white}
        />

        <Text style={styles.photoExpandText}>
          Expand
        </Text>
      </View>
    </Pressable>
  );
}

// ========================================
// PAYMENT SUMMARY AND GCASH PAYMENT
// ========================================

function CustomerPayment({
  order,
  trackingId,
  settings,
  settingsError,
  onRefresh,
  onViewPhoto,
  onBusyChange,
  refreshKey,
}) {
  const [reference, setReference] =
    useState("");

  const [proofAsset, setProofAsset] =
    useState(null);

  const [submitting, setSubmitting] =
    useState(false);

  const [pickingImage, setPickingImage] =
    useState(false);

  const paymentLock = useRef(false);

  const payment = getOrderPayment(order);

  const pricing = getOrderPricing(order);

  const totalPrice = getOrderTotal(order);

  const appearance = getPaymentAppearance(
    payment.paymentStatus
  );

  const isGCash =
    payment.paymentMethod === "GCash";

  const gcashAvailable = Boolean(
    settings?.gcashEnabled &&
    settings?.gcashQrUri &&
    settings?.gcashAccountName &&
    settings?.gcashAccountNumber
  );

  const canSubmit =
    isGCash &&
    payment.canSubmitPayment &&
    gcashAvailable &&
    Number(payment.totalAmount) > 0;

  const busy = submitting || pickingImage;

  // ======================================
  // SELECT PAYMENT SCREENSHOT
  // ======================================

  async function choosePaymentProof() {
    if (
      paymentLock.current ||
      busy ||
      !canSubmit
    ) {
      return;
    }

    paymentLock.current = true;
    setPickingImage(true);
    onBusyChange?.(true);

    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Permission Required",
          "Please allow WashTrack to access your photos so you can select your GCash payment screenshot."
        );

        return;
      }

      const result =
        await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          allowsEditing: false,
          quality: 1,
          allowsMultipleSelection: false,
        });

      if (
        !result.canceled &&
        result.assets?.[0]?.uri
      ) {
        setProofAsset(result.assets[0]);
      }
    } catch (error) {
      Alert.alert(
        "Unable to Select Image",
        error?.message ||
          "Please try selecting your screenshot again."
      );
    } finally {
      paymentLock.current = false;
      setPickingImage(false);
      onBusyChange?.(false);
    }
  }

  // ======================================
  // REMOVE SELECTED SCREENSHOT
  // ======================================

  function removePaymentProof() {
    if (busy) return;

    setProofAsset(null);
  }

  // ======================================
  // VALIDATE PAYMENT DETAILS
  // ======================================

  function validatePayment() {
    if (!canSubmit) {
      Alert.alert(
        "Payment Unavailable",
        "This order cannot currently accept a GCash payment submission."
      );

      return null;
    }

    const cleanReference = reference
      .trim()
      .replace(/[\s-]/g, "");

    if (!/^\d{8,20}$/.test(cleanReference)) {
      Alert.alert(
        "Invalid Reference Number",
        "Enter the valid transaction reference number from your GCash receipt."
      );

      return null;
    }

    if (!proofAsset?.uri) {
      Alert.alert(
        "Payment Screenshot Required",
        "Please upload a screenshot of your successful GCash transaction."
      );

      return null;
    }

    return cleanReference;
  }

  // ======================================
  // CONFIRM PAYMENT SUBMISSION
  // ======================================

  function confirmSubmission() {
    if (busy || paymentLock.current) return;

    const cleanReference = validatePayment();

    if (!cleanReference) return;

    Alert.alert(
      "Submit Payment Proof",
      `Amount: ${money(payment.totalAmount)}\n\nReference Number: ${cleanReference}\n\nPlease confirm that you have already transferred the full amount to the laundry shop's GCash account. Your payment will remain pending until verified by staff.`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Submit",
          onPress: () =>
            handleSubmitPayment(cleanReference),
        },
      ]
    );
  }

  // ======================================
  // SAVE PAYMENT SCREENSHOT AND SUBMIT
  // ======================================

  async function handleSubmitPayment(
    cleanReference
  ) {
    if (
      paymentLock.current ||
      !proofAsset?.uri
    ) {
      return;
    }

    paymentLock.current = true;
    setSubmitting(true);
    onBusyChange?.(true);

    let destination = null;
    let paymentCommitted = false;

    try {
      // Recheck ownership and payment status.

      const [
        latestOrder,
        latestCustomer,
        latestSettings,
      ] = await Promise.all([
        getOrderById(order.id),
        getCustomerById(trackingId),
        getPaymentSettings(),
      ]);

      if (
        !latestOrder ||
        !latestCustomer ||
        !sameId(
          latestOrder.customerId,
          latestCustomer.id
        )
      ) {
        throw new Error(
          "This order is unavailable for the provided Customer ID."
        );
      }

      const latestPayment =
        getOrderPayment(latestOrder);

      if (
        latestPayment.paymentMethod !== "GCash" ||
        !latestPayment.canSubmitPayment
      ) {
        throw new Error(
          "This order can no longer accept a payment submission. Please refresh the order."
        );
      }

      if (
        !latestSettings?.gcashEnabled ||
        !latestSettings?.gcashQrUri ||
        !latestSettings?.gcashAccountName ||
        !latestSettings?.gcashAccountNumber
      ) {
        throw new Error(
          "GCash payment is currently unavailable."
        );
      }

      if (
        latestSettings.gcashAccountNumber !==
          settings?.gcashAccountNumber ||
        latestSettings.gcashAccountName !==
          settings?.gcashAccountName ||
        latestSettings.gcashQrUri !==
          settings?.gcashQrUri
      ) {
        throw new Error(
          "The shop's GCash details have changed. Refresh the order and contact the shop if you have already transferred your payment."
        );
      }

      if (
        Number(latestPayment.totalAmount) !==
        Number(payment.totalAmount)
      ) {
        throw new Error(
          "The order amount has changed. Please contact the laundry shop before submitting payment."
        );
      }

      if (!FileSystem.documentDirectory) {
        throw new Error(
          "Local document storage is unavailable."
        );
      }

      // Save the screenshot in persistent storage.

      const directory =
        `${FileSystem.documentDirectory}payment-proofs/`;

      await FileSystem.makeDirectoryAsync(
        directory,
        { intermediates: true }
      );

      const safeOrderId = String(order.id)
        .replace(/[^a-zA-Z0-9_-]/g, "_");

      const originalName =
        proofAsset.fileName ||
        proofAsset.uri ||
        "";

      const extensionMatch =
        originalName.match(
          /\.(jpg|jpeg|png|webp|heic|heif)(?:\?|$)/i
        );

      const extension = extensionMatch
        ? extensionMatch[1].toLowerCase()
        : proofAsset.mimeType === "image/png"
        ? "png"
        : proofAsset.mimeType === "image/webp"
        ? "webp"
        : proofAsset.mimeType === "image/heic"
        ? "heic"
        : "jpg";

      destination =
        `${directory}gcash-${safeOrderId}-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 10)}.${extension}`;

      await FileSystem.copyAsync({
        from: proofAsset.uri,
        to: destination,
      });

      const fileInfo =
        await FileSystem.getInfoAsync(destination);

      if (
        !fileInfo.exists ||
        fileInfo.isDirectory ||
        fileInfo.size === 0
      ) {
        throw new Error(
          "The payment screenshot could not be saved."
        );
      }

      // Submit payment for manual verification.
      // Customers cannot mark payments as Paid.

      await submitGCashPayment(order.id, {
        customerId: trackingId,
        paymentAmount: latestPayment.totalAmount,
        paymentReference: cleanReference,
        paymentProofUri: destination,
      });

      paymentCommitted = true;

      setReference("");
      setProofAsset(null);

      await onRefresh();

      Alert.alert(
        "Payment Submitted",
        "Your GCash payment proof has been submitted successfully. Please wait for laundry staff to verify your transaction."
      );
    } catch (error) {
      // Remove only unused screenshots.
      // Preserve screenshots already saved to orders.

      if (destination && !paymentCommitted) {
        try {
          await FileSystem.deleteAsync(
            destination,
            { idempotent: true }
          );
        } catch {
          // Ignore cleanup failure.
        }
      }

      Alert.alert(
        paymentCommitted
          ? "Payment Submitted"
          : "Submission Failed",
        paymentCommitted
          ? "Your payment was submitted, but the screen could not refresh. Please refresh your order."
          : error?.message ||
              "Unable to submit your payment. Please try again."
      );
    } finally {
      paymentLock.current = false;
      setSubmitting(false);
      onBusyChange?.(false);
    }
  }

  // ======================================
  // PAYMENT INTERFACE
  // ======================================

  return (
    <>
      {/* PAYMENT SUMMARY */}

      <Section
        title="Payment Summary"
        icon="wallet-outline"
      >
        {pricing?.hasBreakdown ? (
          <>
            <DetailRow
              label="Service Rate"
              value={`${money(pricing.unitPrice)}/kg`}
            />

            <DetailRow
              label="Laundry Weight"
              value={`${order.weight ?? 0} kg`}
            />

            <DetailRow
              label="Service Subtotal"
              value={money(pricing.subtotal)}
            />

            <DetailRow
              label="Priority Surcharge"
              value={`${money(pricing.surchargePerKg)}/kg`}
            />

            <DetailRow
              label="Total Surcharge"
              value={money(pricing.surchargeAmount)}
            />

            <View style={styles.innerDivider} />
          </>
        ) : (
          <Notice
            type="warning"
            message="The detailed pricing breakdown is unavailable for this order. The recorded total amount is displayed below."
          />
        )}

        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>
            Total Amount
          </Text>

          <Text style={styles.totalValue}>
            {money(totalPrice)}
          </Text>
        </View>

        <View style={styles.innerDivider} />

        <DetailRow
          label="Payment Method"
          value={payment.paymentMethod}
          emphasized
        />

        <DetailRow
          label="Confirmed Payment"
          value={money(payment.collectedAmount)}
        />

        <DetailRow
          label="Outstanding Balance"
          value={money(payment.balance)}
          emphasized
        />

        <View
          style={[
            styles.paymentStatusBox,
            {
              backgroundColor:
                appearance.background,
            },
          ]}
        >
          <View style={styles.paymentStatusHeader}>
            <Ionicons
              name={appearance.icon}
              size={25}
              color={appearance.color}
            />

            <View style={styles.flex}>
              <Text style={styles.paymentStatusLabel}>
                Payment Status
              </Text>

              <Text
                style={[
                  styles.paymentStatusValue,
                  { color: appearance.color },
                ]}
              >
                {payment.paymentStatus}
              </Text>
            </View>
          </View>

          <Text
            style={[
              styles.paymentStatusDescription,
              { color: appearance.color },
            ]}
          >
            {appearance.description}
          </Text>
        </View>

        {payment.isPaid && (
          <>
            <View style={styles.innerDivider} />

            <DetailRow
              label="Date Paid"
              value={formatTimestamp(payment.paidAt)}
            />

            {payment.paymentMethod === "Cash" && (
              <>
                <DetailRow
                  label="Cash Received"
                  value={money(payment.cashReceived)}
                />

                <DetailRow
                  label="Change"
                  value={money(payment.cashChange)}
                />
              </>
            )}

            <Notice
              type="success"
              icon="shield-checkmark-outline"
              title="Payment Confirmed"
              message="No additional payment is required for this order."
            />
          </>
        )}

        {payment.paymentMethod === "Cash" &&
          !payment.isPaid && (
            <Notice
              icon="cash-outline"
              title="Cash Payment"
              message="Please settle your payment directly with the laundry shop. Laundry staff will record and confirm your cash payment."
            />
          )}

        <Text style={styles.paymentNote}>
          Payment confirmation is separate from
          your laundry processing status.
        </Text>
      </Section>

      {/* EXISTING GCASH TRANSACTION */}

      {isGCash &&
        (payment.paymentReference ||
          payment.paymentProofUri ||
          payment.isPending ||
          payment.isRejected ||
          payment.isPaid) && (
          <Section
            title="GCash Transaction"
            icon="receipt-outline"
          >
            <DetailRow
              label="Submitted Amount"
              value={money(payment.paymentAmount)}
              emphasized
            />

            {!!payment.paymentReference && (
              <DetailRow
                label="Reference Number"
                value={payment.paymentReference}
              />
            )}

            {!!payment.paymentSubmittedAt && (
              <DetailRow
                label="Submitted On"
                value={formatTimestamp(
                  payment.paymentSubmittedAt
                )}
              />
            )}

            {!!payment.paymentVerifiedAt && (
              <DetailRow
                label="Verified On"
                value={formatTimestamp(
                  payment.paymentVerifiedAt
                )}
              />
            )}

            {!!payment.paymentProofUri && (
              <>
                <Text style={styles.remarksLabel}>
                  Submitted Payment Screenshot
                </Text>

                <PaymentImage
                  key={`submitted-${payment.paymentProofUri}-${refreshKey}`}
                  uri={payment.paymentProofUri}
                  title="Payment Screenshot"
                  onPress={() =>
                    onViewPhoto(
                      payment.paymentProofUri,
                      "GCash Payment Screenshot",
                      "Previously submitted payment proof",
                      payment.paymentSubmittedAt
                    )
                  }
                />

                <ActionButton
                  title="View Payment Screenshot"
                  icon="expand-outline"
                  secondary
                  onPress={() =>
                    onViewPhoto(
                      payment.paymentProofUri,
                      "GCash Payment Screenshot",
                      "Previously submitted payment proof",
                      payment.paymentSubmittedAt
                    )
                  }
                />
              </>
            )}

            {payment.isPending && (
              <Notice
                type="warning"
                icon="time-outline"
                title="Awaiting Verification"
                message="Do not send another payment while this transaction is under review. Refresh your order to check for updates."
              />
            )}

            {payment.isRejected && (
              <Notice
                type="danger"
                icon="alert-circle-outline"
                title="Payment Rejected"
                message={
                  payment.paymentRejectionReason ||
                  "Please contact the laundry shop for clarification."
                }
              />
            )}

            {payment.isRejected &&
              !!payment.paymentRejectedAt && (
                <DetailRow
                  label="Rejected On"
                  value={formatTimestamp(
                    payment.paymentRejectedAt
                  )}
                />
              )}
          </Section>
        )}

      {/* GCASH PAYMENT SUBMISSION */}

      {isGCash &&
        payment.canSubmitPayment && (
          <Section
            title={
              payment.isRejected
                ? "Resubmit GCash Payment"
                : "Pay with GCash"
            }
            icon="qr-code-outline"
          >
            {settingsError ? (
              <Notice
                type="warning"
                title="Unable to Load Payment Settings"
                message="Refresh your order or contact the laundry shop before making a payment."
              />
            ) : !gcashAvailable ? (
              <Notice
                type="warning"
                title="GCash Unavailable"
                message="The laundry shop has not enabled GCash payment. Please contact staff for assistance."
              />
            ) : Number(payment.totalAmount) <= 0 ? (
              <Notice
                type="warning"
                title="Payment Amount Unavailable"
                message="Please contact the laundry shop to confirm your order amount."
              />
            ) : (
              <>
                {payment.isRejected && (
                  <Notice
                    type="warning"
                    title="Before Resubmitting"
                    message="If you already transferred the money, do not pay again without confirming with the laundry shop. You may submit corrected proof of your existing transaction."
                  />
                )}

                <View style={styles.gcashHeader}>
                  <View style={styles.gcashLogo}>
                    <Ionicons
                      name="phone-portrait-outline"
                      size={28}
                      color={colors.white}
                    />
                  </View>

                  <View style={styles.flex}>
                    <Text style={styles.gcashTitle}>
                      GCash
                    </Text>

                    <Text style={styles.gcashSubtitle}>
                      QR Code Payment
                    </Text>
                  </View>
                </View>

                <View style={styles.amountDueCard}>
                  <Text style={styles.amountDueLabel}>
                    Amount to Pay
                  </Text>

                  <Text style={styles.amountDueValue}>
                    {money(payment.totalAmount)}
                  </Text>

                  <Text style={styles.amountDueNote}>
                    Full payment required
                  </Text>
                </View>

                {/* GCASH ACCOUNT INFORMATION */}

                <Text style={styles.fieldLabel}>
                  Laundry Shop GCash Account
                </Text>

                <View style={styles.accountCard}>
                  <DetailRow
                    label="Account Name"
                    value={settings.gcashAccountName}
                  />

                  <DetailRow
                    label="GCash Number"
                    value={settings.gcashAccountNumber}
                    emphasized
                  />
                </View>

                {/* QR CODE */}

                <Text style={styles.fieldLabel}>
                  Scan to Pay
                </Text>

                <PaymentImage
                  key={`qr-${settings.gcashQrUri}-${refreshKey}`}
                  uri={settings.gcashQrUri}
                  title="GCash QR Code"
                  qr
                  onPress={() =>
                    onViewPhoto(
                      settings.gcashQrUri,
                      "GCash Payment QR",
                      `${settings.gcashAccountName} • ${settings.gcashAccountNumber}`,
                      null
                    )
                  }
                />

                <ActionButton
                  title="View Full QR Code"
                  icon="expand-outline"
                  secondary
                  onPress={() =>
                    onViewPhoto(
                      settings.gcashQrUri,
                      "GCash Payment QR",
                      `${settings.gcashAccountName} • ${settings.gcashAccountNumber}`,
                      null
                    )
                  }
                />

                {/* PAYMENT INSTRUCTIONS */}

                <View style={styles.instructionsCard}>
                  <Text style={styles.instructionsTitle}>
                    How to Pay
                  </Text>

                  {[
                    "Open your GCash application.",
                    "Scan the QR code using another device, or use the displayed GCash account number.",
                    "Verify the recipient's account details before sending money.",
                    `Transfer exactly ${money(payment.totalAmount)}.`,
                    "Save a screenshot of your successful transaction.",
                    "Enter your reference number and upload your screenshot below.",
                    "Wait for laundry staff to verify your payment.",
                  ].map((instruction, index) => (
                    <View
                      key={index}
                      style={styles.instructionRow}
                    >
                      <View style={styles.stepNumber}>
                        <Text style={styles.stepNumberText}>
                          {index + 1}
                        </Text>
                      </View>

                      <Text style={styles.instructionText}>
                        {instruction}
                      </Text>
                    </View>
                  ))}
                </View>

                <View style={styles.innerDivider} />

                <Text style={styles.formTitle}>
                  Submit Payment Details
                </Text>

                {/* REFERENCE NUMBER */}

                <Text style={styles.fieldLabel}>
                  GCash Reference Number *
                </Text>

                <TextInput
                  style={styles.input}
                  value={reference}
                  onChangeText={(value) =>
                    setReference(
                      value.replace(/[^\d\s-]/g, "")
                    )
                  }
                  placeholder="Enter transaction reference"
                  accessibilityLabel="GCash transaction reference number"
                  placeholderTextColor="#94A3B8"
                  keyboardType="number-pad"
                  autoCorrect={false}
                  maxLength={30}
                  editable={!busy}
                />

                <Text style={styles.fieldHint}>
                  Enter the reference number shown on
                  your successful GCash receipt.
                </Text>

                {/* PAYMENT SCREENSHOT */}

                <Text style={styles.fieldLabel}>
                  Payment Screenshot *
                </Text>

                {proofAsset?.uri ? (
                  <>
                    <PaymentImage
                      key={proofAsset.uri}
                      uri={proofAsset.uri}
                      title="Selected Payment Screenshot"
                      onPress={() =>
                        onViewPhoto(
                          proofAsset.uri,
                          "Payment Screenshot Preview",
                          "Review your screenshot before submitting.",
                          null
                        )
                      }
                    />

                    <View style={styles.selectedFile}>
                      <Ionicons
                        name="checkmark-circle"
                        size={20}
                        color={colors.green}
                      />

                      <Text
                        style={styles.selectedFileText}
                        numberOfLines={2}
                      >
                        {proofAsset.fileName ||
                          "Payment screenshot selected"}
                      </Text>
                    </View>

                    <ActionButton
                      title="Replace Screenshot"
                      icon="images-outline"
                      secondary
                      disabled={busy}
                      loading={pickingImage}
                      onPress={choosePaymentProof}
                    />

                    <ActionButton
                      title="Remove Screenshot"
                      icon="trash-outline"
                      secondary
                      danger
                      disabled={busy}
                      onPress={removePaymentProof}
                    />
                  </>
                ) : (
                  <Pressable
                    style={[
                      styles.uploadBox,
                      busy && styles.disabled,
                    ]}
                    disabled={busy}
                    onPress={choosePaymentProof}
                    accessibilityRole="button"
                    accessibilityLabel="Upload payment screenshot"
                  >
                    {pickingImage ? (
                      <ActivityIndicator
                        color={colors.primary}
                        size="large"
                      />
                    ) : (
                      <>
                        <View style={styles.uploadIcon}>
                          <Ionicons
                            name="cloud-upload-outline"
                            size={30}
                            color={colors.primary}
                          />
                        </View>

                        <Text style={styles.uploadTitle}>
                          Upload Payment Screenshot
                        </Text>

                        <Text style={styles.uploadDescription}>
                          Select your successful GCash
                          transaction receipt from your gallery.
                        </Text>
                      </>
                    )}
                  </Pressable>
                )}

                <Notice
                  icon="shield-checkmark-outline"
                  title="Payment Verification"
                  message="Uploading a screenshot does not automatically confirm payment. Laundry staff must verify that the funds were actually received. Never share your GCash PIN or OTP."
                />

                <ActionButton
                  title={
                    payment.isRejected
                      ? "Resubmit Payment Proof"
                      : "Submit Payment Proof"
                  }
                  icon="send-outline"
                  loading={submitting}
                  disabled={
                    busy ||
                    !reference.trim() ||
                    !proofAsset?.uri
                  }
                  onPress={confirmSubmission}
                />

                <Text style={styles.paymentNote}>
                  WashTrack records your payment
                  information locally. Actual money
                  transfers take place through GCash,
                  outside the WashTrack application.
                </Text>
              </>
            )}
          </Section>
        )}
    </>
  );
}

// ========================================
// MAIN CUSTOMER ORDER DETAILS SCREEN
// ========================================


const DEFAULT_TICKET_BUSINESS = {
  shopName: "WashTrack Laundry",
  logoUri: "",
  tagline: "",
  address: "",
  contactNumber: "",
  email: "",
  receiptFooter: "Thank you for choosing our laundry services!",
};

function CustomerTicketBrand({ business }) {
  const [failedLogo, setFailedLogo] = useState("");

  const profile = {
    ...DEFAULT_TICKET_BUSINESS,
    ...(business || {}),
  };

  const showLogo =
    !!profile.logoUri &&
    failedLogo !== profile.logoUri;

  return (
    <View
      style={{
        alignItems: "center",
        width: "100%",
        paddingVertical: 10,
        paddingHorizontal: 8,
      }}
    >
      <View
        style={{
          width: 68,
          height: 68,
          borderRadius: 34,
          backgroundColor: "#EFF6FF",
          borderWidth: 1,
          borderColor: "#BFDBFE",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
          marginBottom: 10,
        }}
      >
        {showLogo ? (
          <Image
            source={{ uri: profile.logoUri }}
            resizeMode="contain"
            onError={() => setFailedLogo(profile.logoUri)}
            style={{
              width: 58,
              height: 58,
            }}
          />
        ) : (
          <Ionicons
            name="shirt-outline"
            size={32}
            color={colors.primary}
          />
        )}
      </View>

      <Text
        style={{
          color: colors.primary,
          fontSize: 21,
          fontWeight: "800",
          textAlign: "center",
        }}
      >
        {profile.shopName || "WashTrack Laundry"}
      </Text>

      {!!profile.tagline && (
        <Text
          style={{
            fontSize: 12,
            color: colors.secondary,
            textAlign: "center",
            marginTop: 4,
          }}
        >
          {profile.tagline}
        </Text>
      )}

      {!!profile.address && (
        <Text
          style={{
            fontSize: 12,
            color: colors.secondary,
            textAlign: "center",
            marginTop: 6,
          }}
        >
          {profile.address}
        </Text>
      )}

      {!!profile.contactNumber && (
        <Text
          style={{
            fontSize: 12,
            color: colors.secondary,
            textAlign: "center",
            marginTop: 3,
          }}
        >
          {profile.contactNumber}
        </Text>
      )}

      {!!profile.email && (
        <Text
          style={{
            fontSize: 12,
            color: colors.secondary,
            textAlign: "center",
            marginTop: 3,
          }}
        >
          {profile.email}
        </Text>
      )}
    </View>
  );
}

function CustomerTicketFooter({ business }) {
  const footer =
    business?.receiptFooter ??
    DEFAULT_TICKET_BUSINESS.receiptFooter;

  return (
    <View
      style={{
        width: "100%",
        alignItems: "center",
        borderTopWidth: 1,
        borderTopColor: "#E2E8F0",
        paddingTop: 14,
        marginTop: 14,
      }}
    >
      {!!footer && (
        <Text
          style={{
            color: colors.text,
            fontSize: 12,
            textAlign: "center",
            lineHeight: 18,
          }}
        >
          {footer}
        </Text>
      )}

      <Text
        style={{
          color: colors.secondary,
          fontSize: 10,
          fontWeight: "600",
          textAlign: "center",
          marginTop: 8,
        }}
      >
        Powered by WashTrack
      </Text>
    </View>
  );
}

function CustomerOrderQRTicket({ order, business }) {
  const [expanded, setExpanded] = useState(false);

  let payload = "";

  try {
    const result = getOrderQRPayload(order);

    payload =
      typeof result === "string"
        ? result
        : result
        ? JSON.stringify(result)
        : "";
  } catch {
    payload = "";
  }

  if (!payload) {
    return (
      <Section
        title="Order QR Ticket"
        icon="qr-code-outline"
      >
        <Notice
          type="warning"
          title="QR Ticket Unavailable"
          message="Present your Order ID to laundry staff for manual lookup."
        />

        <DetailRow
          label="Order ID"
          value={order.id}
          emphasized
        />
      </Section>
    );
  }

  const status = displayStatus(order.status);
  const payment = getOrderPayment(order);

  return (
    <>
      <Section
        title="Order QR Ticket"
        icon="qr-code-outline"
      >
        <Text style={styles.ticketDescription}>
          Present this digital ticket to laundry staff
          when claiming your laundry order.
        </Text>

        <Pressable
          style={styles.ticketCard}
          onPress={() => setExpanded(true)}
          accessibilityRole="button"
          accessibilityLabel="Expand order QR ticket"
        >
          <CustomerTicketBrand business={business} />

          <Text style={styles.ticketHeading}>
            DIGITAL ORDER TICKET
          </Text>

          <View style={styles.ticketQR}>
            <QRCode
              value={payload}
              size={180}
              color="#0F172A"
              backgroundColor="#FFFFFF"
              quietZone={12}
              ecl="M"
            />
          </View>

          <Text style={styles.ticketOrderLabel}>
            ORDER ID
          </Text>

          <Text
            selectable
            style={styles.ticketOrderId}
          >
            #{order.id}
          </Text>

          <View style={styles.ticketStatus}>
            <Text style={styles.ticketStatusText}>
              {status}
            </Text>
          </View>

          <View style={styles.ticketDivider} />

          <Text style={styles.ticketHint}>
            Tap to enlarge QR code
          </Text>

          <CustomerTicketFooter business={business} />
        </Pressable>

        <DetailRow
          label="Payment Status"
          value={payment.paymentStatus}
        />

        <ActionButton
          title="View Full QR Ticket"
          icon="expand-outline"
          onPress={() => setExpanded(true)}
        />

        <Notice
          icon="information-circle-outline"
          title="For Order Identification Only"
          message="This QR ticket identifies your laundry order. It is not a GCash payment QR and does not confirm payment or authorize order release."
        />

        <Text style={styles.ticketDescription}>
          If the QR code cannot be scanned, provide
          your Order ID to laundry staff for manual lookup.
        </Text>
      </Section>

      <Modal
        visible={expanded}
        animationType="fade"
        presentationStyle="fullScreen"
        onRequestClose={() => setExpanded(false)}
      >
        <View style={styles.ticketModal}>
          <View style={styles.ticketModalHeader}>
            <View style={styles.flex}>
              <Text style={styles.ticketModalTitle}>
                Order QR Ticket
              </Text>

              <Text style={styles.ticketDescription}>
                Show this code to laundry staff
              </Text>
            </View>

            <Pressable
              style={styles.ticketClose}
              onPress={() => setExpanded(false)}
              accessibilityRole="button"
              accessibilityLabel="Close QR ticket"
            >
              <Ionicons
                name="close"
                size={26}
                color={colors.text}
              />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={
              styles.ticketModalContent
            }
          >
            <View style={styles.ticketCard}>
              <CustomerTicketBrand business={business} />

              <Text style={styles.ticketHeading}>
                DIGITAL ORDER TICKET
              </Text>

              <View style={styles.ticketQR}>
                <QRCode
                  value={payload}
                  size={230}
                  color="#0F172A"
                  backgroundColor="#FFFFFF"
                  quietZone={12}
                  ecl="M"
                />
              </View>

              <Text style={styles.ticketOrderLabel}>
                ORDER ID
              </Text>

              <Text
                selectable
                style={styles.ticketOrderId}
              >
                #{order.id}
              </Text>

              <View style={styles.ticketDivider} />

              <DetailRow
                label="Laundry Status"
                value={status}
                emphasized
              />

              <DetailRow
                label="Payment Status"
                value={payment.paymentStatus}
              />

              <DetailRow
                label="Expected Pickup"
                value={
                  getEffectivePickup(order) ||
                  "Not specified"
                }
              />

              <Text style={styles.ticketHint}>
                Order identification only
              </Text>

              <CustomerTicketFooter business={business} />
            </View>

            <ActionButton
              title="Back to Order Details"
              icon="arrow-back-outline"
              onPress={() => setExpanded(false)}
              secondary
            />
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}

function CustomerReleaseRecord({ order }) {
  const release = getOrderReleaseInfo(order);
  const eligibility = canReleaseOrder(order);
  const ready = ["Ready", "Ready for Pickup"].includes(order.status);
  return (
    <Section title="Laundry Release" icon="shield-checkmark-outline">
      <DetailRow label="Release Status" value={release.releaseStatus} emphasized />
      {release.isReleased ? (
        <>
          <Notice type="success" icon="checkmark-done-circle-outline"
            title="Laundry Released" message="The shop has recorded the handover of your laundry." />
          <DetailRow label="Collection Date and Time" value={formatTimestamp(release.releasedAt)} />
          <DetailRow label="Collected By" value={release.collectorName || "Not recorded"} />
          <DetailRow label="Collector Type" value={release.collectorType || "Not recorded"} />
          <DetailRow label="Released By" value={release.releasedByName || "Not recorded"} />
          <DetailRow label="Verification Method" value={release.verificationMethod || "Not recorded"} />
          <DetailRow label="Payment Status at Release" value={release.paymentStatusAtRelease || "Not recorded"} />
          <DetailRow label="Payment Method" value={release.paymentMethodAtRelease || "Not recorded"} />
          <DetailRow label="Amount Collected" value={money(release.paymentAmountAtRelease)} />
          <DetailRow label="Handover Confirmation" value={release.customerConfirmed ? "Confirmed by staff" : "Not recorded"} />
          <DetailRow label="Release Remarks" value={release.remarks || "None recorded"} />
        </>
      ) : release.isLegacyCompleted ? (
        <Notice type="info" icon="information-circle-outline" message="This order was completed without a recorded release verification. Collection details are unavailable." />
      ) : ready ? (
        <Notice type={eligibility.canRelease ? "success" : "warning"} icon="information-circle-outline"
          message={eligibility.canRelease ? "Your laundry is ready for collection. Staff will verify and record the handover." : eligibility.reason || "Please confirm payment and collection arrangements with the shop."} />
      ) : (
        <Notice type="info" icon="time-outline" message="Release information will appear once your laundry has been collected and the handover recorded by staff." />
      )}
      <Text style={styles.scheduleNote}>Release records are read-only and maintained by authorized laundry staff.</Text>
    </Section>
  );
}

export default function CustomerOrderDetailsScreen() {
  const params = useLocalSearchParams();

  const orderId = Array.isArray(params.id)
    ? params.id[0]
    : params.id;

  const trackingId = Array.isArray(
    params.customerId
  )
    ? params.customerId[0]
    : params.customerId;

  // ======================================
  // ORDER STATES
  // ======================================

  const [order, setOrder] = useState(null);

  const [business, setBusiness] = useState(
    DEFAULT_TICKET_BUSINESS
  );

  const [service, setService] = useState(null);

  const [loading, setLoading] = useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [errorMessage, setErrorMessage] =
    useState("");

  // ======================================
  // PAYMENT SETTINGS STATES
  // ======================================

  const [paymentSettings, setPaymentSettings] =
    useState(null);

  const [settingsError, setSettingsError] =
    useState("");

  const [paymentBusy, setPaymentBusy] =
    useState(false);

  // ======================================
  // PHOTO VIEWER STATES
  // ======================================

  const [selectedPhoto, setSelectedPhoto] =
    useState(null);

  const [fullPhotoError, setFullPhotoError] =
    useState(false);

  const [photoRefreshKey, setPhotoRefreshKey] =
    useState(0);

  const refreshLock = useRef(false);

  // ======================================
  // LOAD ORDER DETAILS
  // ======================================

  const loadDetails = useCallback(
    async (isActive = () => true) => {
      try {
        if (isActive()) {
          setErrorMessage("");
          setSettingsError("");
        }

        await initializeData();

        if (!orderId || !trackingId) {
          throw new Error(
            "Order ID or Customer ID is missing."
          );
        }

        const [
          foundOrder,
          foundCustomer,
          services,
        ] = await Promise.all([
          getOrderById(orderId),
          getCustomerById(trackingId),
          getServices(),
        ]);

        if (!isActive()) return false;

        if (
          !foundOrder ||
          !foundCustomer ||
          !sameId(
            foundOrder.customerId,
            foundCustomer.id
          )
        ) {
          throw new Error(
            "This order is unavailable for the provided Customer ID."
          );
        }

        const matchingService =
          services.find((item) =>
            sameId(
              item.id,
              foundOrder.serviceId
            )
          );

        setOrder(foundOrder);
        setService(matchingService || null);

        // Load shop branding independently.
        // Branding errors must not block order tracking.

        try {
          const businessSettings =
            await getBusinessSettings();

          if (isActive()) {
            setBusiness({
              ...DEFAULT_TICKET_BUSINESS,
              ...(businessSettings || {}),
            });
          }
        } catch {
          if (isActive()) {
            setBusiness(DEFAULT_TICKET_BUSINESS);
          }
        }

        // Payment settings are loaded separately
        // so a settings error does not prevent
        // customers from tracking their laundry.

        try {
          const settings =
            await getPaymentSettings();

          if (isActive()) {
            setPaymentSettings(settings);
          }
        } catch (error) {
          if (isActive()) {
            setPaymentSettings(null);

            setSettingsError(
              error?.message ||
                "Unable to load payment settings."
            );
          }
        }

        if (isActive()) {
          setPhotoRefreshKey(
            (previous) => previous + 1
          );
        }

        return true;
      } catch (error) {
        if (isActive()) {
          setOrder(null);
          setService(null);
          setPaymentSettings(null);
          setSelectedPhoto(null);

          setErrorMessage(
            error?.message ||
              "Unable to retrieve order details."
          );
        }

        return false;
      }
    },
    [orderId, trackingId]
  );

  // ======================================
  // LOAD WHEN SCREEN IS FOCUSED
  // ======================================

  useFocusEffect(
    useCallback(() => {
      let active = true;

      setSelectedPhoto(null);

      async function load() {
        setLoading(true);

        try {
          await loadDetails(() => active);
        } finally {
          if (active) {
            setLoading(false);
          }
        }
      }

      load();

      return () => {
        active = false;
      };
    }, [loadDetails])
  );

  // ======================================
  // REFRESH ORDER
  // ======================================

  async function handleRefresh() {
    if (refreshLock.current) return;

    refreshLock.current = true;
    setRefreshing(true);

    try {
      await loadDetails();
    } finally {
      refreshLock.current = false;
      setRefreshing(false);
    }
  }

  // ======================================
  // REFRESH AFTER PAYMENT
  // ======================================

  async function refreshAfterPayment() {
    const success = await loadDetails();

    if (!success) {
      throw new Error(
        "Payment was saved, but order details could not be refreshed."
      );
    }
  }

  // ======================================
  // OPEN FULL-SCREEN PHOTO
  // ======================================

  function openPhoto(
    uri,
    title,
    description,
    uploadedAt
  ) {
    if (!uri || !order) return;

    setFullPhotoError(false);

    setSelectedPhoto({
      uri,
      title,
      description,
      uploadedAt,
    });
  }

  // ======================================
  // CLOSE FULL-SCREEN PHOTO
  // ======================================

  function closePhoto() {
    setSelectedPhoto(null);
    setFullPhotoError(false);
  }

  // ======================================
  // BACK NAVIGATION
  // ======================================

  function handleBack() {
    if (paymentBusy) {
      Alert.alert(
        "Please Wait",
        "A payment operation is currently in progress."
      );

      return;
    }

    router.back();
  }

  // ======================================
  // LOADING SCREEN
  // ======================================

  if (loading) {
    return (
      <LoadingState
        title="Loading laundry details..."
        description="Preparing your order status, payment information, and pickup details."
        fullScreen
      />
    );
  }

  // ======================================
  // ORDER STATUS
  // ======================================

  const currentStatus =
    order?.status || "Pending";

  const isLegacyOrder =
    currentStatus === "Ongoing" ||
    currentStatus === "Ready";

  const stages = isLegacyOrder
    ? legacyStages
    : order
    ? getOrderStatuses(order)
    : [];

  const currentIndex =
    stages.indexOf(currentStatus);

  const isFinished =
    currentStatus === "Completed";

  const isReady =
    currentStatus === "Ready" ||
    currentStatus === "Ready for Pickup";

  const statusColor =
    getStatusColor(currentStatus);

  // ======================================
  // PICKUP INFORMATION
  // ======================================

  const originalPickup =
    order?.expectedPickup || "";

  const updatedPickup =
    order?.updatedPickup ||
    order?.revisedPickup ||
    "";

  const effectivePickup = order
    ? getEffectivePickup(order)
    : "";

  // ======================================
  // DELAY INFORMATION
  // ======================================

  const delayInfo = order
    ? getOrderDelayInfo(order)
    : null;

  const delayReason =
    order?.delayReason || "";

  const isDelayed =
    delayInfo?.isDelayed === true;

  const isOverdue =
    delayInfo?.isOverdue === true;

  const showDelay =
    !isFinished &&
    !isReady &&
    (isDelayed || isOverdue);

  // ======================================
  // QUEUE INFORMATION
  // ======================================

  const priority = order
    ? normalizeQueue(
        order.priority ?? order.queue
      )
    : "Normal";

  // ======================================
  // PHOTO DOCUMENTATION
  // ======================================

  const hasIntakePhoto =
    Boolean(order?.intakePhotoUri);

  const hasCompletionPhoto =
    Boolean(order?.completionPhotoUri);

  const photoCount =
    Number(hasIntakePhoto) +
    Number(hasCompletionPhoto);

  // ======================================
  // MAIN SCREEN
  // ======================================

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {/* BACK BUTTON */}

        <Pressable
          style={styles.backButton}
          onPress={handleBack}
        >
          <Ionicons
            name="arrow-back"
            size={20}
            color={colors.primary}
          />

          <Text style={styles.backText}>
            Back to Tracking
          </Text>
        </Pressable>

        {!order ? (
          <View style={styles.card}>
            <Ionicons
              name="alert-circle-outline"
              size={42}
              color={colors.warning}
            />

            <Text style={styles.title}>
              Order Unavailable
            </Text>

            <Text style={styles.subtitle}>
              {errorMessage ||
                "The requested laundry order could not be found."}
            </Text>

            <ActionButton
              title="Try Again"
              icon="refresh-outline"
              loading={refreshing}
              onPress={handleRefresh}
            />
          </View>
        ) : (
          <>
            {/* HEADER */}

            <Text style={styles.brand}>
              {business?.shopName || "WashTrack Laundry"}
            </Text>

            <Text style={styles.title}>
              Order #{order.id}
            </Text>

            <Text style={styles.subtitle}>
              Track your laundry progress,
              pickup schedule, payment status,
              and photo documentation.
            </Text>

            {/* CURRENT STATUS */}

            <View
              style={[
                styles.statusCard,
                {
                  backgroundColor: statusColor,
                },
              ]}
            >
              <View style={styles.statusHeader}>
                <Ionicons
                  name={
                    isFinished
                      ? "checkmark-done-circle-outline"
                      : isReady
                      ? "checkmark-circle-outline"
                      : "shirt-outline"
                  }
                  size={29}
                  color={colors.white}
                />

                <Text style={styles.statusLabel}>
                  Current Status
                </Text>
              </View>

              <Text style={styles.statusValue}>
                {displayStatus(currentStatus)}
              </Text>

              <Text style={styles.statusDescription}>
                {getStatusDescription(currentStatus)}
              </Text>
            </View>

            <CustomerOrderQRTicket
              key={String(order.id)}
              order={order}
              business={business}
            />

            {/* PICKUP DELAY NOTICE */}

            {showDelay && (
              <View style={styles.delayCard}>
                <View style={styles.noticeHeader}>
                  <Ionicons
                    name="warning-outline"
                    size={24}
                    color={colors.warning}
                  />

                  <Text style={styles.delayTitle}>
                    {isOverdue
                      ? "Pickup Schedule Overdue"
                      : "Order Delay Notice"}
                  </Text>
                </View>

                <Text style={styles.delayText}>
                  {isOverdue
                    ? "Your expected pickup schedule has passed. Please check the latest order status or contact the laundry shop."
                    : "Your laundry order is experiencing a delay. Please review the updated pickup schedule."}
                </Text>

                {!!delayReason && (
                  <Text style={styles.delayReason}>
                    Reason: {delayReason}
                  </Text>
                )}

                {!!updatedPickup && (
                  <Text style={styles.delayReason}>
                    Revised pickup: {updatedPickup}
                  </Text>
                )}

                <Text style={styles.noticeFooter}>
                  We recommend checking your
                  order status before visiting
                  the laundry shop.
                </Text>
              </View>
            )}

            {/* PICKUP SCHEDULE */}

            <Section
              title="Pickup Schedule"
              icon="calendar-outline"
            >
              {isReady && (
                <Notice
                  type="success"
                  icon="checkmark-circle-outline"
                  message="Your laundry is ready for collection."
                />
              )}

              {isFinished && (
                <Notice
                  type="success"
                  icon="checkmark-done-circle-outline"
                  message="This laundry order has been completed."
                />
              )}

              <DetailRow
                label="Original Pickup"
                value={
                  originalPickup ||
                  "Not specified"
                }
              />

              {!!updatedPickup && (
                <DetailRow
                  label="Revised Pickup"
                  value={updatedPickup}
                  emphasized
                />
              )}

              <View style={styles.innerDivider} />

              <View style={styles.pickupHighlight}>
                <Ionicons
                  name="time-outline"
                  size={26}
                  color={colors.primary}
                />

                <View style={styles.flex}>
                  <Text style={styles.pickupLabel}>
                    Expected Pickup
                  </Text>

                  <Text style={styles.pickupValue}>
                    {effectivePickup ||
                      "Not specified"}
                  </Text>
                </View>
              </View>

              <Text style={styles.scheduleNote}>
                Pickup schedules may be updated
                by laundry staff depending on
                processing conditions.
              </Text>
            </Section>

            <CustomerReleaseRecord order={order} />

            {/* CUSTOMER FEEDBACK */}

            <OrderFeedback
              key={`${order.id}:${trackingId}`}
              order={order}
              customerId={trackingId}
            />

            {/* LAUNDRY SHOP INFORMATION */}

            <Section
              title="Laundry Shop Information"
              icon="business-outline"
            >
              <CustomerTicketBrand business={business} />

              <Text style={styles.scheduleNote}>
                Contact the laundry shop directly for
                questions regarding your order,
                payment, or pickup schedule.
              </Text>
            </Section>

            {/* ORDER INFORMATION */}

            <Section
              title="Order Information"
              icon="receipt-outline"
            >
              <DetailRow
                label="Order ID"
                value={`#${order.id}`}
              />

              <DetailRow
                label="Customer ID"
                value={order.customerId}
              />

              <DetailRow
                label="Laundry Service"
                value={
                  service?.name ||
                  order.serviceName ||
                  "Not available"
                }
              />

              <DetailRow
                label="Laundry Weight"
                value={`${order.weight ?? 0} kg`}
              />

              <DetailRow
                label="Queue Priority"
                value={priority}
                emphasized={priority !== "Normal"}
              />

              <DetailRow
                label="Date Received"
                value={formatTimestamp(
                  order.createdAt
                )}
              />

              {!!order.notes && (
                <>
                  <View style={styles.innerDivider} />

                  <Text style={styles.remarksLabel}>
                    Additional Notes
                  </Text>

                  <View style={styles.remarksBox}>
                    <Text style={styles.remarksText}>
                      {order.notes}
                    </Text>
                  </View>
                </>
              )}
            </Section>

            {/* PAYMENT SUMMARY AND GCASH */}

            <CustomerPayment
              key={`${order.id}-${trackingId}`}
              order={order}
              trackingId={trackingId}
              settings={paymentSettings}
              settingsError={settingsError}
              onRefresh={refreshAfterPayment}
              onViewPhoto={openPhoto}
              onBusyChange={setPaymentBusy}
              refreshKey={photoRefreshKey}
            />

            {/* LAUNDRY PROGRESS */}

            <Section
              title="Laundry Progress"
              icon="list-outline"
            >
              {stages.map((status, index) => {
                const reached =
                  currentIndex >= index;

                const current =
                  currentIndex === index &&
                  !isFinished;

                const completed =
                  currentIndex > index ||
                  (
                    isFinished &&
                    currentIndex === index
                  );

                return (
                  <View
                    key={`${status}-${index}`}
                    style={styles.progressRow}
                  >
                    <View style={styles.progressIndicator}>
                      <View
                        style={[
                          styles.progressDot,
                          reached &&
                            styles.progressDotActive,
                          current &&
                            styles.progressDotCurrent,
                        ]}
                      >
                        {completed ? (
                          <Ionicons
                            name="checkmark"
                            size={15}
                            color={colors.white}
                          />
                        ) : current ? (
                          <View style={styles.innerDot} />
                        ) : null}
                      </View>

                      {index < stages.length - 1 && (
                        <View
                          style={[
                            styles.progressLine,
                            completed &&
                              styles.progressLineActive,
                          ]}
                        />
                      )}
                    </View>

                    <View style={styles.progressContent}>
                      <Text
                        style={[
                          styles.progressText,
                          reached &&
                            styles.progressTextActive,
                        ]}
                      >
                        {displayStatus(status)}
                      </Text>

                      {current && (
                        <Text style={styles.currentText}>
                          Current stage
                        </Text>
                      )}

                      {completed && (
                        <Text style={styles.completedText}>
                          Completed stage
                        </Text>
                      )}

                      {!reached && (
                        <Text style={styles.upcomingText}>
                          Upcoming stage
                        </Text>
                      )}
                    </View>
                  </View>
                );
              })}

              {currentIndex < 0 && (
                <Text style={styles.muted}>
                  This order has an unrecognized
                  status. Please contact WashTrack
                  staff.
                </Text>
              )}
            </Section>

            {/* SPECIAL CARE */}

            <InfoList
              title="Special Care Instructions"
              icon="sparkles-outline"
              items={order.specialCare}
              emptyMessage="No special-care instructions recorded."
            />

            {/* INTAKE INSPECTION */}

            <InfoList
              title="Intake Inspection"
              icon="clipboard-outline"
              items={order.inspection}
              emptyMessage="No inspection conditions were recorded for this order."
              remarks={order.inspectionRemarks}
              showRemarks
              inspection
            />

            {/* PHOTO DOCUMENTATION */}

            <Section
              title="Photo Documentation"
              icon="images-outline"
            >
              <Text style={styles.photoSectionDescription}>
                View available photos documenting
                your laundry before processing and
                after order completion.
              </Text>

              {/* PHOTO SUMMARY */}

              <View style={styles.photoSummary}>
                {[
                  {
                    title: "Before",
                    recorded: hasIntakePhoto,
                    icon: "camera-outline",
                  },
                  {
                    title: "After",
                    recorded: hasCompletionPhoto,
                    icon: "image-outline",
                  },
                ].map((item, index) => (
                  <View
                    key={item.title}
                    style={[
                      styles.photoSummaryItem,
                      index === 1 &&
                        styles.photoSummarySecond,
                    ]}
                  >
                    <View
                      style={[
                        styles.summaryIcon,
                        {
                          backgroundColor:
                            item.recorded
                              ? colors.greenBg
                              : colors.gray,
                        },
                      ]}
                    >
                      <Ionicons
                        name={
                          item.recorded
                            ? "checkmark-circle"
                            : item.icon
                        }
                        size={23}
                        color={
                          item.recorded
                            ? colors.green
                            : colors.secondary
                        }
                      />
                    </View>

                    <Text style={styles.summaryTitle}>
                      {item.title}
                    </Text>

                    <Text
                      style={[
                        styles.summaryStatus,
                        item.recorded &&
                          styles.summaryRecorded,
                      ]}
                    >
                      {item.recorded
                        ? "Recorded"
                        : "Not recorded"}
                    </Text>
                  </View>
                ))}
              </View>

              {/* PHOTO DOCUMENTATION PROGRESS */}

              <View style={styles.photoProgressContainer}>
                <View style={styles.photoProgressTrack}>
                  <View
                    style={[
                      styles.photoProgressFill,
                      {
                        width: `${(photoCount / 2) * 100}%`,
                      },
                    ]}
                  />
                </View>

                <Text style={styles.photoProgressText}>
                  {photoCount} of 2 photos recorded
                </Text>
              </View>

              {/* BEFORE - INTAKE PHOTO */}

              <OrderPhoto
                key={`intake-${order.intakePhotoUri || "empty"}-${photoRefreshKey}`}
                type="intake"
                title="Before — Intake Photo"
                description="Laundry condition upon receipt"
                photoUri={order.intakePhotoUri}
                uploadedAt={order.intakePhotoUploadedAt}
                emptyMessage="No intake photo was captured when your laundry order was received."
                onView={() =>
                  openPhoto(
                    order.intakePhotoUri,
                    "Intake Photo",
                    "Laundry condition before processing",
                    order.intakePhotoUploadedAt
                  )
                }
              />

              {/* AFTER - COMPLETION PHOTO */}

              <OrderPhoto
                key={`completion-${order.completionPhotoUri || "empty"}-${photoRefreshKey}`}
                type="completion"
                title="After — Completion Photo"
                description="Laundry condition after completion"
                photoUri={order.completionPhotoUri}
                uploadedAt={order.completionPhotoUploadedAt}
                emptyMessage={
                  isFinished
                    ? "No completion photo has been recorded for this order."
                    : "A completion photo may be added by laundry staff after your order is completed."
                }
                onView={() =>
                  openPhoto(
                    order.completionPhotoUri,
                    "Completion Photo",
                    "Laundry condition after order completion",
                    order.completionPhotoUploadedAt
                  )
                }
              />

              <Notice
                icon="shield-checkmark-outline"
                title="Laundry Documentation"
                message="Photos are recorded by authorized laundry staff for visual documentation and reference. Customers can view but cannot edit these photos."
              />

              <View style={styles.localStorageNotice}>
                <Ionicons
                  name="information-circle-outline"
                  size={17}
                  color={colors.secondary}
                />

                <Text style={styles.localStorageText}>
                  Photos are stored locally on
                  this device. Photo availability
                  depends on the records saved here.
                </Text>
              </View>
            </Section>

            {/* REFRESH BUTTON */}

            <ActionButton
              title="Refresh Order Status"
              icon="refresh-outline"
              loading={refreshing}
              disabled={paymentBusy}
              onPress={handleRefresh}
            />

            {/* FOOTER */}

            <Text style={styles.note}>
              Order status, payment verification,
              delay information, pickup schedules,
              and laundry photo documentation are
              updated by your laundry shop staff.
            </Text>

            <View style={styles.footerBrand}>
              <Ionicons
                name="shirt-outline"
                size={16}
                color={colors.secondary}
              />

              <Text style={styles.footerBrandText}>
                Powered by WashTrack
              </Text>
            </View>
          </>
        )}
      </ScrollView>

      {/* FULL-SCREEN PHOTO VIEWER */}

      <Modal
        visible={Boolean(selectedPhoto && order)}
        animationType="fade"
        transparent={false}
        statusBarTranslucent
        onRequestClose={closePhoto}
      >
        <View style={styles.fullPhotoContainer}>
          <View style={styles.fullPhotoHeader}>
            <View style={styles.flex}>
              <Text style={styles.fullPhotoTitle}>
                {selectedPhoto?.title ||
                  "Order Photo"}
              </Text>

              <Text style={styles.fullPhotoSubtitle}>
                Order #{order?.id}
              </Text>
            </View>

            <Pressable
              style={styles.closePhotoButton}
              onPress={closePhoto}
              accessibilityRole="button"
              accessibilityLabel="Close photo viewer"
            >
              <Ionicons
                name="close"
                size={28}
                color={colors.white}
              />
            </Pressable>
          </View>

          <View style={styles.fullPhotoArea}>
            {selectedPhoto?.uri &&
            !fullPhotoError ? (
              <Image
                key={selectedPhoto.uri}
                source={{
                  uri: selectedPhoto.uri,
                }}
                style={styles.fullPhotoImage}
                resizeMode="contain"
                onError={() =>
                  setFullPhotoError(true)
                }
              />
            ) : (
              <View style={styles.fullPhotoError}>
                <Ionicons
                  name="image-outline"
                  size={56}
                  color="#94A3B8"
                />

                <Text style={styles.fullPhotoErrorTitle}>
                  Photo Unavailable
                </Text>

                <Text style={styles.fullPhotoErrorText}>
                  This photo could not be loaded
                  from local device storage.
                </Text>

                <Pressable
                  style={styles.fullPhotoBackButton}
                  onPress={closePhoto}
                >
                  <Text style={styles.fullPhotoBackText}>
                    Back to Order Details
                  </Text>
                </Pressable>
              </View>
            )}
          </View>

          <View style={styles.fullPhotoFooter}>
            <Text style={styles.fullPhotoFooterText}>
              {selectedPhoto?.description ||
                "Laundry Photo Documentation"}
            </Text>

            {!!selectedPhoto?.uploadedAt && (
              <View style={styles.fullPhotoTimestamp}>
                <Ionicons
                  name="time-outline"
                  size={16}
                  color="#94A3B8"
                />

                <Text style={styles.fullPhotoTimestampText}>
                  {formatTimestamp(
                    selectedPhoto.uploadedAt
                  )}
                </Text>
              </View>
            )}

            <View style={styles.fullPhotoReadOnly}>
              <Ionicons
                name="lock-closed-outline"
                size={13}
                color="#94A3B8"
              />

              <Text style={styles.fullPhotoReadOnlyText}>
                Image preview
              </Text>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ========================================
// STYLES
// ========================================

const styles = StyleSheet.create({

  ticketDescription: {
    color: colors.secondary,
    fontSize: 13,
    lineHeight: 21,
    marginBottom: 14,
  },

  ticketCard: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 18,
    alignItems: "center",
    marginBottom: 18,
    width: "100%",
  },

  ticketBrand: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 3,
    marginBottom: 6,
  },

  ticketHeading: {
    color: colors.secondary,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 2,
  },

  ticketQR: {
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 20,
    padding: 4,
    borderRadius: 12,
  },

  ticketOrderLabel: {
    color: colors.secondary,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
    marginBottom: 6,
  },

  ticketOrderId: {
    color: colors.text,
    fontSize: 25,
    fontWeight: "900",
    textAlign: "center",
  },

  ticketStatus: {
    backgroundColor: colors.blueLight,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginTop: 12,
  },

  ticketStatusText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "800",
  },

  ticketDivider: {
    width: "100%",
    borderTopWidth: 1,
    borderStyle: "dashed",
    borderColor: "#CBD5E1",
    marginVertical: 18,
  },

  ticketHint: {
    color: colors.secondary,
    fontSize: 11,
    lineHeight: 18,
    textAlign: "center",
  },

  ticketModal: {
    flex: 1,
    backgroundColor: colors.background,
  },

  ticketModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 15,
    gap: 12,
  },

  ticketModalTitle: {
    color: colors.text,
    fontSize: 23,
    fontWeight: "800",
    marginBottom: 5,
  },

  ticketClose: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },

  ticketModalContent: {
    flexGrow: 1,
    padding: 20,
    paddingBottom: 40,
    justifyContent: "center",
  },


  // ======================================
  // GENERAL
  // ======================================

  container: {
    flex: 1,
    backgroundColor: colors.background,
  },

  flex: {
    flex: 1,
  },

  center: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },

  loadingText: {
    color: colors.secondary,
    marginTop: 14,
    fontSize: 13,
  },

  content: {
    padding: 20,
    paddingTop: 55,
    paddingBottom: 50,
  },

  disabled: {
    opacity: 0.6,
  },

  muted: {
    color: colors.secondary,
    fontSize: 14,
    lineHeight: 20,
  },

  // ======================================
  // HEADER
  // ======================================

  backButton: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 9,
    marginBottom: 25,
  },

  backText: {
    color: colors.primary,
    fontWeight: "700",
    fontSize: 14,
  },

  brand: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 2,
    marginBottom: 7,
  },

  title: {
    color: colors.text,
    fontSize: 28,
    fontWeight: "800",
    marginTop: 10,
  },

  subtitle: {
    color: colors.secondary,
    fontSize: 14,
    marginTop: 8,
    marginBottom: 24,
    lineHeight: 21,
  },

  // ======================================
  // STATUS CARD
  // ======================================

  statusCard: {
    padding: 22,
    borderRadius: 16,
    marginBottom: 18,
  },

  statusHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  statusLabel: {
    color: "#DBEAFE",
    fontSize: 14,
    fontWeight: "600",
  },

  statusValue: {
    color: colors.white,
    fontSize: 27,
    fontWeight: "800",
    marginTop: 12,
  },

  statusDescription: {
    color: "#EFF6FF",
    fontSize: 13,
    marginTop: 8,
    lineHeight: 20,
  },

  // ======================================
  // DELAY CARD
  // ======================================

  delayCard: {
    backgroundColor: colors.warningBg,
    borderWidth: 1,
    borderColor: "#FCD34D",
    borderRadius: 14,
    padding: 17,
    marginBottom: 18,
  },

  noticeHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginBottom: 10,
  },

  delayTitle: {
    color: colors.warning,
    fontSize: 16,
    fontWeight: "800",
    flex: 1,
  },

  delayText: {
    color: "#92400E",
    fontSize: 14,
    lineHeight: 21,
  },

  delayReason: {
    color: "#92400E",
    fontSize: 13,
    fontWeight: "600",
    marginTop: 10,
    lineHeight: 20,
  },

  noticeFooter: {
    color: "#92400E",
    fontSize: 12,
    marginTop: 12,
    lineHeight: 18,
  },

  // ======================================
  // SECTION CARDS
  // ======================================

  card: {
    backgroundColor: themeColors.surface,
    borderWidth: 1,
    borderColor: themeColors.border,
    borderRadius: themeRadius.lg,
    padding: 20,
    marginBottom: 18,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginBottom: 20,
  },

  sectionTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "800",
    flex: 1,
  },

  // ======================================
  // DETAIL ROWS
  // ======================================

  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 15,
    marginBottom: 15,
  },

  detailLabel: {
    color: colors.secondary,
    fontSize: 14,
    flex: 1,
    lineHeight: 20,
  },

  detailValue: {
    minWidth: 0,
    color: colors.text,
    fontSize: 14,
    fontWeight: "600",
    textAlign: "right",
    flex: 1,
    lineHeight: 20,
  },

  emphasizedLabel: {
    color: colors.text,
    fontWeight: "800",
  },

  emphasizedValue: {
    color: colors.primary,
    fontWeight: "800",
  },

  innerDivider: {
    height: 1,
    backgroundColor: colors.gray,
    marginVertical: 13,
  },

  // ======================================
  // NOTICE
  // ======================================

  notice: {
    borderWidth: 1,
    borderRadius: 11,
    padding: 13,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginVertical: 10,
  },

  noticeTitle: {
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 5,
  },

  noticeText: {
    fontSize: 12,
    lineHeight: 19,
  },

  // ======================================
  // PICKUP SCHEDULE
  // ======================================

  pickupHighlight: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 15,
    gap: 12,
    marginBottom: 12,
  },

  pickupLabel: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 5,
  },

  pickupValue: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800",
    lineHeight: 21,
  },

  scheduleNote: {
    color: colors.secondary,
    fontSize: 12,
    marginTop: 5,
    lineHeight: 18,
  },

  // ======================================
  // PAYMENT SUMMARY
  // ======================================

  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    marginTop: 6,
  },

  totalLabel: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "800",
    flex: 1,
  },

  totalValue: {
    color: colors.primary,
    fontSize: 24,
    fontWeight: "800",
  },

  paymentNote: {
    color: colors.secondary,
    fontSize: 12,
    lineHeight: 19,
    marginTop: 17,
  },

  paymentStatusBox: {
    borderRadius: 12,
    padding: 15,
    marginTop: 8,
    marginBottom: 8,
  },

  paymentStatusHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },

  paymentStatusLabel: {
    color: colors.secondary,
    fontSize: 11,
    fontWeight: "600",
    marginBottom: 4,
  },

  paymentStatusValue: {
    fontSize: 17,
    fontWeight: "800",
  },

  paymentStatusDescription: {
    fontSize: 12,
    lineHeight: 19,
    marginTop: 11,
  },

  // ======================================
  // GCASH PAYMENT
  // ======================================

  gcashHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.background,
    borderRadius: 12,
    padding: 14,
    marginBottom: 17,
  },

  gcashLogo: {
    width: 49,
    height: 49,
    borderRadius: 13,
    backgroundColor: "#007DFE",
    alignItems: "center",
    justifyContent: "center",
  },

  gcashTitle: {
    color: "#007DFE",
    fontSize: 22,
    fontWeight: "800",
  },

  gcashSubtitle: {
    color: colors.secondary,
    fontSize: 12,
    marginTop: 3,
  },

  amountDueCard: {
    backgroundColor: colors.primary,
    borderRadius: 14,
    padding: 22,
    alignItems: "center",
    marginBottom: 20,
  },

  amountDueLabel: {
    color: "#DBEAFE",
    fontSize: 13,
    fontWeight: "600",
  },

  amountDueValue: {
    color: colors.white,
    fontSize: 32,
    fontWeight: "800",
    marginVertical: 9,
  },

  amountDueNote: {
    color: "#DBEAFE",
    fontSize: 12,
  },

  accountCard: {
    backgroundColor: colors.lightGray,
    borderWidth: 1,
    borderColor: colors.gray,
    borderRadius: 11,
    padding: 15,
    paddingBottom: 0,
    marginBottom: 18,
  },

  paymentImageContainer: {
    height: 240,
    borderWidth: 1,
    borderColor: colors.gray,
    borderRadius: 12,
    backgroundColor: colors.lightGray,
    overflow: "hidden",
    position: "relative",
    marginBottom: 8,
  },

  qrImageContainer: {
    height: 280,
    backgroundColor: colors.white,
    padding: 15,
  },

  paymentImage: {
    width: "100%",
    height: "100%",
  },

  // ======================================
  // PAYMENT INSTRUCTIONS
  // ======================================

  instructionsCard: {
    backgroundColor: colors.lightGray,
    borderWidth: 1,
    borderColor: colors.gray,
    borderRadius: 12,
    padding: 15,
    marginTop: 17,
    marginBottom: 8,
  },

  instructionsTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800",
    marginBottom: 15,
  },

  instructionRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 13,
  },

  stepNumber: {
    width: 23,
    height: 23,
    borderRadius: 12,
    backgroundColor: colors.blueLight,
    alignItems: "center",
    justifyContent: "center",
  },

  stepNumberText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: "800",
  },

  instructionText: {
    flex: 1,
    color: colors.secondary,
    fontSize: 12,
    lineHeight: 20,
  },

  // ======================================
  // PAYMENT FORM
  // ======================================

  formTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: "800",
    marginBottom: 17,
  },

  fieldLabel: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 10,
    marginTop: 8,
  },

  input: {
    borderWidth: 1,
    borderColor: themeColors.border,
    borderRadius: themeRadius.md,
    backgroundColor: themeColors.surface,
    paddingHorizontal: 14,
    paddingVertical: 14,
    color: colors.text,
    fontSize: 14,
    minHeight: themeSizes.inputHeight,
  },

  fieldHint: {
    color: colors.secondary,
    fontSize: 11,
    lineHeight: 18,
    marginTop: 7,
    marginBottom: 15,
  },

  uploadBox: {
    backgroundColor: colors.background,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#93C5FD",
    borderRadius: 13,
    minHeight: 180,
    padding: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
    gap: 10,
  },

  uploadIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.blueLight,
    alignItems: "center",
    justifyContent: "center",
  },

  uploadTitle: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: "800",
    textAlign: "center",
  },

  uploadDescription: {
    color: colors.secondary,
    fontSize: 12,
    lineHeight: 19,
    textAlign: "center",
  },

  selectedFile: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    backgroundColor: colors.greenBg,
    padding: 11,
    borderRadius: 9,
    marginVertical: 9,
  },

  selectedFileText: {
    color: colors.green,
    fontSize: 12,
    fontWeight: "600",
    flex: 1,
  },

  // ======================================
  // ACTION BUTTONS
  // ======================================

  actionButton: {
    backgroundColor: themeColors.primary,
    borderRadius: themeRadius.md,
    padding: 15,
    minHeight: themeSizes.buttonHeight,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    marginTop: 10,
  },

  actionButtonText: {
    fontSize: 14,
    fontWeight: "800",
    textAlign: "center",
    flexShrink: 1,
  },

  secondaryButton: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },

  dangerButton: {
    backgroundColor: colors.redBg,
    borderColor: "#FECACA",
  },

  // ======================================
  // LAUNDRY PROGRESS
  // ======================================

  progressRow: {
    flexDirection: "row",
    minHeight: 63,
  },

  progressIndicator: {
    alignItems: "center",
    width: 28,
    marginRight: 14,
  },

  progressDot: {
    width: 25,
    height: 25,
    borderRadius: 13,
    backgroundColor: "#CBD5E1",
    alignItems: "center",
    justifyContent: "center",
  },

  progressDotActive: {
    backgroundColor: colors.primary,
  },

  progressDotCurrent: {
    borderWidth: 3,
    borderColor: "#93C5FD",
  },

  innerDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.white,
  },

  progressLine: {
    width: 3,
    flex: 1,
    backgroundColor: colors.gray,
    marginVertical: 4,
  },

  progressLineActive: {
    backgroundColor: colors.primary,
  },

  progressContent: {
    flex: 1,
    paddingTop: 3,
    paddingBottom: 13,
  },

  progressText: {
    color: colors.secondary,
    fontSize: 15,
    fontWeight: "600",
  },

  progressTextActive: {
    color: colors.primary,
    fontWeight: "800",
  },

  currentText: {
    color: colors.primary,
    fontSize: 12,
    marginTop: 4,
  },

  completedText: {
    color: colors.secondary,
    fontSize: 11,
    marginTop: 4,
  },

  upcomingText: {
    color: "#94A3B8",
    fontSize: 11,
    marginTop: 4,
  },

  // ======================================
  // SPECIAL CARE AND INSPECTION
  // ======================================

  listRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 11,
    marginBottom: 12,
  },

  listText: {
    color: colors.text,
    fontSize: 14,
    flex: 1,
    lineHeight: 20,
  },

  inspectionRow: {
    borderRadius: 9,
    padding: 12,
    alignItems: "center",
  },

  remarksLabel: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 9,
  },

  remarksBox: {
    backgroundColor: colors.lightGray,
    borderWidth: 1,
    borderColor: colors.gray,
    borderRadius: 10,
    padding: 13,
  },

  remarksText: {
    color: colors.secondary,
    fontSize: 13,
    lineHeight: 21,
  },

  // ======================================
  // PHOTO DOCUMENTATION
  // ======================================

  photoSectionDescription: {
    color: colors.secondary,
    fontSize: 13,
    lineHeight: 21,
    marginBottom: 17,
  },

  photoSummary: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.lightGray,
    borderWidth: 1,
    borderColor: colors.gray,
    borderRadius: 13,
    paddingVertical: 17,
    marginBottom: 15,
  },

  photoSummaryItem: {
    flex: 1,
    alignItems: "center",
    gap: 7,
  },

  photoSummarySecond: {
    borderLeftWidth: 1,
    borderLeftColor: colors.gray,
  },

  summaryIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },

  summaryTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "800",
  },

  summaryStatus: {
    color: colors.secondary,
    fontSize: 11,
    fontWeight: "600",
  },

  summaryRecorded: {
    color: colors.green,
  },

  photoProgressContainer: {
    marginBottom: 18,
  },

  photoProgressTrack: {
    height: 7,
    backgroundColor: colors.gray,
    borderRadius: 5,
    overflow: "hidden",
  },

  photoProgressFill: {
    height: "100%",
    backgroundColor: colors.primary,
    borderRadius: 5,
  },

  photoProgressText: {
    color: colors.secondary,
    fontSize: 11,
    marginTop: 7,
    textAlign: "right",
  },

  // ======================================
  // INDIVIDUAL PHOTO CARDS
  // ======================================

  photoCard: {
    backgroundColor: themeColors.surface,
    borderWidth: 1,
    borderColor: themeColors.borderLight,
    borderRadius: themeRadius.md,
    padding: 13,
    marginBottom: 16,
  },

  photoHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 14,
  },

  photoIcon: {
    width: 43,
    height: 43,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },

  photoTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 20,
  },

  photoDescription: {
    color: colors.secondary,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 3,
  },

  photoPreview: {
    height: 210,
    backgroundColor: colors.gray,
    borderRadius: 11,
    overflow: "hidden",
    position: "relative",
  },

  photoImage: {
    width: "100%",
    height: "100%",
  },

  photoExpandBadge: {
    position: "absolute",
    right: 10,
    bottom: 10,
    backgroundColor: "rgba(15,23,42,0.80)",
    borderRadius: 8,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 5,
  },

  photoExpandText: {
    color: colors.white,
    fontSize: 11,
    fontWeight: "700",
  },

  photoTimestamp: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 12,
    marginBottom: 3,
  },

  photoTimestampText: {
    color: colors.secondary,
    fontSize: 11,
    lineHeight: 17,
    flex: 1,
  },

  // ======================================
  // EMPTY PHOTO STATE
  // ======================================

  emptyPhoto: {
    minHeight: 165,
    backgroundColor: colors.lightGray,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderStyle: "dashed",
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    gap: 9,
  },

  emptyPhotoTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
  },

  emptyPhotoText: {
    color: colors.secondary,
    fontSize: 12,
    lineHeight: 19,
    textAlign: "center",
  },

  localStorageNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 7,
    marginTop: 13,
  },

  localStorageText: {
    flex: 1,
    color: colors.secondary,
    fontSize: 11,
    lineHeight: 18,
  },

  // ======================================
  // FOOTER
  // ======================================

  note: {
    color: colors.secondary,
    textAlign: "center",
    fontSize: 12,
    lineHeight: 19,
    marginTop: 17,
    marginBottom: 10,
  },

  footerBrand: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 12,
  },

  footerBrandText: {
    color: colors.secondary,
    fontSize: 11,
    fontWeight: "600",
  },

  // ======================================
  // FULL-SCREEN PHOTO VIEWER
  // ======================================

  fullPhotoContainer: {
    flex: 1,
    backgroundColor: "#000000",
  },

  fullPhotoHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 60,
    paddingBottom: 20,
    paddingHorizontal: 20,
    gap: 15,
  },

  fullPhotoTitle: {
    color: colors.white,
    fontSize: 22,
    fontWeight: "800",
  },

  fullPhotoSubtitle: {
    color: "#CBD5E1",
    fontSize: 13,
    marginTop: 5,
  },

  closePhotoButton: {
    width: 45,
    height: 45,
    borderRadius: 23,
    backgroundColor: "#1E293B",
    alignItems: "center",
    justifyContent: "center",
  },

  fullPhotoArea: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  fullPhotoImage: {
    width: "100%",
    height: "100%",
  },

  fullPhotoFooter: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 35,
    alignItems: "center",
  },

  fullPhotoFooterText: {
    color: "#E2E8F0",
    fontSize: 13,
    lineHeight: 20,
    textAlign: "center",
  },

  fullPhotoTimestamp: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    marginTop: 10,
  },

  fullPhotoTimestampText: {
    color: "#94A3B8",
    fontSize: 12,
  },

  fullPhotoReadOnly: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 15,
  },

  fullPhotoReadOnlyText: {
    color: "#94A3B8",
    fontSize: 11,
  },

  // ======================================
  // FULL PHOTO ERROR STATE
  // ======================================

  fullPhotoError: {
    padding: 25,
    alignItems: "center",
    justifyContent: "center",
    gap: 13,
  },

  fullPhotoErrorTitle: {
    color: colors.white,
    fontSize: 20,
    fontWeight: "800",
  },

  fullPhotoErrorText: {
    color: "#CBD5E1",
    fontSize: 13,
    lineHeight: 21,
    textAlign: "center",
  },

  fullPhotoBackButton: {
    backgroundColor: "#1E293B",
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 13,
    marginTop: 10,
  },

  fullPhotoBackText: {
    color: colors.white,
    fontSize: 13,
    fontWeight: "700",
  },
});