import Ionicons from "@expo/vector-icons/Ionicons";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as FileSystem from "expo-file-system/legacy";
import * as ImagePicker from "expo-image-picker";
import QRCode from "react-native-qrcode-svg";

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
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";

import { getSession } from "../../utils/auth";

import {
  canReleaseOrder,
  clearOrderDelay,
  getBusinessProfile,
  getCustomers,
  getEffectivePickup,
  getOrderById,
  getOrderDelayInfo,
  getOrderPayment,
  getOrderPricing,
  getOrderQRPayload,
  getOrderReleaseInfo,
  getOrderStatuses,
  getOrderTotal,
  getPaymentSettings,
  getServices,
  normalizeQueue,
  parseOrderQRPayload,
  parsePickupDate,
  recordCashPayment,
  recordOrderDelay,
  rejectGCashPayment,
  releaseOrder,
  saveOrderCompletionPhoto,
  setOrderPaymentMethod,
  submitGCashPayment,
  updateOrderPickup,
  updateOrderStatus,
  verifyGCashPayment,
} from "../../utils/storage";

import AppCard from "../../components/AppCard";
import LoadingState from "../../components/LoadingState";
import SharedStatusBadge from "../../components/StatusBadge";

import {
  colors as themeColors,
  radius as themeRadius,
  sizes as themeSizes,
} from "../../constants/theme";

// ========================================
// THEME
// ========================================

const C = {
  blue: "#2563EB",
  blueLight: "#DBEAFE",
  bg: "#EFF6FF",
  white: "#FFFFFF",
  text: "#0F172A",
  muted: "#64748B",
  border: "#BFDBFE",
  green: "#047857",
  greenLight: "#D1FAE5",
  amber: "#B45309",
  amberLight: "#FEF3C7",
  red: "#DC2626",
  redLight: "#FEE2E2",
  gray: "#E2E8F0",
};

// ========================================
// HELPERS
// ========================================

const money = (value) =>
  `₱${Number(value || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const pad = (value) =>
  String(value).padStart(2, "0");

const sameId = (a, b) =>
  String(a ?? "").trim().toLowerCase() ===
  String(b ?? "").trim().toLowerCase();

function formatPickup(date) {
  return (
    `${date.getFullYear()}-` +
    `${pad(date.getMonth() + 1)}-` +
    `${pad(date.getDate())} ` +
    `${pad(date.getHours())}:` +
    `${pad(date.getMinutes())}`
  );
}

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

function statusColor(status) {
  switch (status) {
    case "Completed":
    case "Ready":
    case "Ready for Pickup":
      return C.green;

    case "Pending":
      return C.amber;

    default:
      return C.blue;
  }
}

function paymentColor(status) {
  switch (status) {
    case "Paid":
      return C.green;

    case "Pending Verification":
      return C.amber;

    case "Rejected":
      return C.red;

    default:
      return C.muted;
  }
}

function activityTitle(action) {
  const titles = {
    ORDER_CREATED: "Order Created",
    STATUS_UPDATED: "Status Updated",
    PICKUP_UPDATED: "Pickup Schedule Updated",
    PICKUP_SCHEDULE_UPDATED: "Pickup Schedule Updated",
    DELAY_RECORDED: "Delay Recorded",
    DELAY_UPDATED: "Delay Updated",
    DELAY_CLEARED: "Delay Cleared",
    INTAKE_PHOTO_ADDED: "Intake Photo Captured",
    COMPLETION_PHOTO_ADDED: "Completion Photo Captured",
    COMPLETION_PHOTO_REPLACED: "Completion Photo Replaced",
    PAYMENT_METHOD_UPDATED: "Payment Method Updated",
    CASH_PAYMENT_RECORDED: "Cash Payment Recorded",
    GCASH_PAYMENT_SUBMITTED: "GCash Payment Submitted",
    GCASH_PAYMENT_VERIFIED: "GCash Payment Verified",
    GCASH_PAYMENT_REJECTED: "GCash Payment Rejected",
  };

  return (
    titles[action] ||
    String(action || "Activity")
      .replace(/_/g, " ")
      .toLowerCase()
      .replace(/\b\w/g, (letter) => letter.toUpperCase())
  );
}

function activityIcon(action) {
  if (/PAYMENT|GCASH/.test(action || "")) {
    return "wallet-outline";
  }

  if (/PHOTO/.test(action || "")) {
    return "camera-outline";
  }

  if (/DELAY/.test(action || "")) {
    return "warning-outline";
  }

  if (/PICKUP/.test(action || "")) {
    return "calendar-outline";
  }

  if (/STATUS/.test(action || "")) {
    return "swap-horizontal-outline";
  }

  return "time-outline";
}

function formatActivityDetails(details) {
  if (!details) return "";

  if (typeof details === "string") {
    return details;
  }

  if (details.message) {
    return String(details.message);
  }

  return Object.entries(details)
    .filter(
      ([key, value]) =>
        value !== null &&
        value !== undefined &&
        value !== "" &&
        !/uri|photoPath/i.test(key)
    )
    .map(([key, value]) => {
      const label = key
        .replace(/([A-Z])/g, " $1")
        .replace(/^./, (letter) => letter.toUpperCase());

      return `${label}: ${
        typeof value === "object"
          ? JSON.stringify(value)
          : String(value)
      }`;
    })
    .join("\n");
}

async function persistImage(uri, folder, orderId) {
  if (!uri) {
    throw new Error("No image was selected.");
  }

  if (!FileSystem.documentDirectory) {
    throw new Error("Local file storage is unavailable.");
  }

  const directory =
    FileSystem.documentDirectory + folder + "/";

  await FileSystem.makeDirectoryAsync(directory, {
    intermediates: true,
  });

  const safeId = String(orderId)
    .replace(/[^a-zA-Z0-9_-]/g, "_");

  const extension =
    uri.match(/\.(jpg|jpeg|png|webp|heic)(?:\?|$)/i)?.[1] ||
    "jpg";

  const destination =
    directory +
    safeId +
    "_" +
    Date.now() +
    "_" +
    Math.random().toString(36).slice(2, 8) +
    "." +
    extension;

  await FileSystem.copyAsync({
    from: uri,
    to: destination,
  });

  return destination;
}

// ========================================
// REUSABLE COMPONENTS
// ========================================

function DetailRow({ icon, label, value }) {
  return (
    <View style={styles.detailRow}>
      {icon && (
        <Ionicons name={icon} size={19} color={C.muted} />
      )}

      <View style={styles.detailContent}>
        <Text style={styles.detailLabel}>{label}</Text>

        <Text style={styles.detailValue}>
          {String(value ?? "—")}
        </Text>
      </View>
    </View>
  );
}

function Section({ title, icon, children }) {
  return (
    <AppCard style={styles.card} padding={16}>
      <View style={styles.sectionHeader}>
        {icon && (
          <Ionicons name={icon} size={21} color={C.blue} />
        )}

        <Text style={styles.sectionTitle}>{title}</Text>
      </View>

      {children}
    </AppCard>
  );
}

function ActionButton({
  title,
  icon,
  onPress,
  disabled = false,
  secondary = false,
  danger = false,
  success = false,
}) {
  const color = danger
    ? C.red
    : success
    ? C.green
    : C.blue;

  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      style={[
        styles.actionButton,
        {
          backgroundColor: secondary ? C.white : color,
          borderColor: color,
          opacity: disabled ? 0.5 : 1,
        },
      ]}
    >
      {icon && (
        <Ionicons
          name={icon}
          size={19}
          color={secondary ? color : C.white}
        />
      )}

      <Text
        style={[
          styles.actionText,
          { color: secondary ? color : C.white },
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

function StatusBadge({ value, color }) {
  const tone =
    color === C.green
      ? "green"
      : color === C.amber
        ? "amber"
        : color === C.red
          ? "red"
          : color === C.blue
            ? "blue"
            : undefined;

  return (
    <SharedStatusBadge
      status={value}
      label={value || "Unknown"}
      tone={tone}
      size="small"
      accessibilityLabel={`Status: ${value || "Unknown"}`}
    />
  );
}

function Notice({ text, type = "info" }) {
  const color =
    type === "danger"
      ? C.red
      : type === "warning"
      ? C.amber
      : type === "success"
      ? C.green
      : C.blue;

  return (
    <View
      style={[
        styles.notice,
        {
          backgroundColor: color + "10",
          borderColor: color + "30",
        },
      ]}
    >
      <Ionicons
        name={
          type === "danger" || type === "warning"
            ? "warning-outline"
            : type === "success"
            ? "checkmark-circle-outline"
            : "information-circle-outline"
        }
        size={20}
        color={color}
      />

      <Text style={[styles.noticeText, { color }]}>
        {text}
      </Text>
    </View>
  );
}

function SummaryRow({ label, value, total = false, color }) {
  return (
    <View style={styles.summaryRow}>
      <Text
        style={total ? styles.totalLabel : styles.summaryLabel}
      >
        {label}
      </Text>

      <Text
        style={[
          total ? styles.totalValue : styles.summaryValue,
          color ? { color } : null,
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

// ========================================
// PHASE 3: ORDER QR TICKET
// ========================================

function OrderQRTicket({
  order,
  customer,
  service,
  businessProfile,
}) {
  const [visible, setVisible] = useState(false);

  const { width } = useWindowDimensions();

  const compactSize = Math.max(
    100,
    Math.min(180, width - 140)
  );

  const fullSize = Math.max(
    100,
    Math.min(250, width - 112)
  );

  const shopName =
    businessProfile?.shopName || "WashTrack Laundry";

  const logoUri =
    businessProfile?.logoUri || "";

  const tagline =
    businessProfile?.tagline || "";

  const address =
    businessProfile?.address || "";

  const contactNumber =
    businessProfile?.contactNumber || "";

  const email =
    businessProfile?.email || "";

  const receiptFooter =
    businessProfile?.receiptFooter ||
    "Thank you for choosing our laundry services!";

  const [failedLogoUri, setFailedLogoUri] = useState("");

  if (!order?.id) {
    return null;
  }

  let payload = "";
  let payloadError = "";

  try {
    payload = getOrderQRPayload(order);
  } catch (error) {
    payloadError =
      error.message ||
      "Unable to generate the order QR code.";
  }

  const customerName =
    customer?.name ||
    order.customerName ||
    "Customer";

  const serviceName =
    service?.name ||
    order.serviceName ||
    "Laundry Service";

  const pickup =
    getEffectivePickup(order) || "Not scheduled";

  const currentStatus = displayStatus(order.status);

  const payment = getOrderPayment(order);

  const pricing = getOrderPricing(order);

  const totalAmount = getOrderTotal(order);

  const formatAmount = (value) => {
    const amount = Number(value || 0);

    return `₱${(
      Number.isFinite(amount) ? amount : 0
    ).toFixed(2)}`;
  };

  function TicketContent({ full = false }) {
    return (
      <View style={styles.orderTicket}>

        {/* BUSINESS LOGO */}

        <View
          style={[
            styles.ticketLogo,
            {
              width: full ? 88 : 68,
              height: full ? 88 : 68,
              overflow: "hidden",
            },
          ]}
        >
          {logoUri && failedLogoUri !== logoUri ? (
            <Image
              source={{ uri: logoUri }}
              resizeMode="contain"
              style={{
                width: "100%",
                height: "100%",
              }}
              onError={() =>
                setFailedLogoUri(logoUri)
              }
            />
          ) : (
            <Ionicons
              name="shirt-outline"
              size={full ? 38 : 30}
              color={C.blue}
            />
          )}
        </View>

        {/* BUSINESS NAME */}

        <Text
          style={[
            styles.ticketBrand,
            {
              textAlign: "center",
            },
            full && { fontSize: 30 },
          ]}
        >
          {shopName}
        </Text>

        {!!tagline && (
          <Text
            style={{
              fontSize: 12,
              color: C.muted,
              textAlign: "center",
              fontStyle: "italic",
            }}
          >
            {tagline}
          </Text>
        )}

        {/* BUSINESS CONTACT INFORMATION */}

        {!!(address || contactNumber || email) && (
          <View
            style={{
              alignItems: "center",
              width: "100%",
              gap: 4,
            }}
          >
            {!!address && (
              <Text
                style={{
                  fontSize: 12,
                  color: C.muted,
                  textAlign: "center",
                }}
              >
                {address}
              </Text>
            )}

            {!!contactNumber && (
              <Text
                style={{
                  fontSize: 12,
                  color: C.muted,
                  textAlign: "center",
                }}
              >
                Contact: {contactNumber}
              </Text>
            )}

            {!!email && (
              <Text
                style={{
                  fontSize: 12,
                  color: C.muted,
                  textAlign: "center",
                }}
              >
                {email}
              </Text>
            )}
          </View>
        )}

        <View style={styles.ticketSeparator} />

        <Text style={styles.ticketCaption}>
          LAUNDRY ORDER RECEIPT
        </Text>

        {/* ORDER QR CODE */}

        {payload ? (
          <View style={styles.ticketQR}>
            <QRCode
              value={payload}
              size={full ? fullSize : compactSize}
              color="#000000"
              backgroundColor="#FFFFFF"
              quietZone={16}
              ecl="M"
            />
          </View>
        ) : (
          <Notice
            type="warning"
            text={
              payloadError ||
              "QR code unavailable."
            }
          />
        )}

        <Text
          selectable
          style={styles.ticketOrderId}
        >
          Order #{String(order.id)}
        </Text>

        {/* ORDER AND PAYMENT STATUS */}

        <View style={styles.ticketBadges}>
          <StatusBadge
            value={currentStatus}
            color={statusColor(currentStatus)}
          />

          <StatusBadge
            value={
              payment.paymentStatus || "Unpaid"
            }
            color={paymentColor(
              payment.paymentStatus
            )}
          />
        </View>

        <View style={styles.ticketSeparator} />

        {/* ORDER DETAILS */}

        <View style={styles.ticketDetails}>
          <SummaryRow
            label="Customer"
            value={customerName}
          />

          <SummaryRow
            label="Service"
            value={serviceName}
          />

          <SummaryRow
            label="Weight"
            value={`${order.weight || 0} kg`}
          />

          <SummaryRow
            label="Queue"
            value={normalizeQueue(
              order.queue || order.priority
            )}
          />

          <SummaryRow
            label="Pickup Schedule"
            value={String(pickup)}
          />
        </View>

        <View style={styles.ticketSeparator} />

        {/* PRICING BREAKDOWN */}

        <View style={styles.ticketDetails}>

          <Text
            style={{
              color: C.text,
              fontSize: 14,
              fontWeight: "800",
              marginBottom: 8,
            }}
          >
            Payment Summary
          </Text>

          {pricing?.hasBreakdown && (
            <>
              <SummaryRow
                label="Service Rate"
                value={`${formatAmount(
                  pricing.unitPrice
                )} / kg`}
              />

              <SummaryRow
                label="Subtotal"
                value={formatAmount(
                  pricing.subtotal
                )}
              />

              <SummaryRow
                label="Queue Surcharge"
                value={formatAmount(
                  pricing.surchargeAmount
                )}
              />
            </>
          )}

          <SummaryRow
            label="Payment Method"
            value={
              payment.paymentMethod ||
              "Not selected"
            }
          />

          <SummaryRow
            label="Payment Status"
            value={
              payment.paymentStatus ||
              "Unpaid"
            }
          />

          <SummaryRow
            label="Amount Paid"
            value={formatAmount(
              payment.collectedAmount
            )}
          />

          <SummaryRow
            label="Remaining Balance"
            value={formatAmount(
              payment.balance
            )}
          />

          <View
            style={{
              backgroundColor: C.blueLight,
              borderRadius: 12,
              padding: 14,
              marginTop: 12,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Text
              style={{
                fontSize: 13,
                fontWeight: "700",
                color: C.blue,
              }}
            >
              TOTAL AMOUNT
            </Text>

            <Text
              style={{
                fontSize: 23,
                fontWeight: "800",
                color: C.blue,
              }}
            >
              {formatAmount(totalAmount)}
            </Text>
          </View>
        </View>

        <View style={styles.ticketSeparator} />

        {/* PICKUP INSTRUCTIONS */}

        <Text style={styles.ticketInstruction}>
          Present this QR ticket to laundry staff
          for quick order identification and
          pickup verification.
        </Text>

        <Text style={styles.ticketDisclaimer}>
          ORDER IDENTIFICATION ONLY
        </Text>

        <View style={styles.ticketSeparator} />

        {/* CUSTOM RECEIPT FOOTER */}

        <Text
          style={{
            fontSize: 13,
            fontWeight: "600",
            color: C.text,
            textAlign: "center",
            lineHeight: 20,
          }}
        >
          {receiptFooter}
        </Text>

        {/* APPLICATION BRANDING */}

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 5,
            marginTop: 8,
          }}
        >
          <Ionicons
            name="shirt-outline"
            size={15}
            color={C.blue}
          />

          <Text
            style={{
              fontSize: 11,
              fontWeight: "700",
              color: C.muted,
            }}
          >
            Powered by WashTrack
          </Text>
        </View>

        <Text
          style={{
            fontSize: 10,
            color: C.muted,
            textAlign: "center",
          }}
        >
          Order and Queue Management System
        </Text>
      </View>
    );
  }

  return (
    <Section
      title="Order Receipt & QR Ticket"
      icon="receipt-outline"
    >
      <Text style={styles.description}>
        View the laundry order receipt,
        payment summary, and unique QR ticket
        for order identification.
      </Text>

      <TicketContent />

      <ActionButton
        title="View Full Receipt & QR Ticket"
        icon="expand-outline"
        disabled={!payload}
        onPress={() => setVisible(true)}
      />

      <Notice
        text={
          `If scanning is unavailable, use Order #${order.id} ` +
          "for manual identification. This QR code is separate " +
          "from the GCash payment QR code."
        }
      />

      <Modal
        visible={visible}
        animationType="fade"
        presentationStyle="fullScreen"
        onRequestClose={() => setVisible(false)}
      >
        <View style={styles.ticketModal}>

          {/* MODAL HEADER */}

          <View style={styles.topBar}>
            <View style={{ flex: 1 }}>
              <Text style={styles.topBarTitle}>
                Order Receipt
              </Text>

              <Text style={styles.smallText}>
                {shopName}
              </Text>
            </View>

            <Pressable
              style={styles.iconButton}
              accessibilityLabel="Close receipt"
              onPress={() => setVisible(false)}
            >
              <Ionicons
                name="close"
                size={26}
                color={C.text}
              />
            </Pressable>
          </View>

          {/* FULL RECEIPT */}

          <ScrollView
            contentContainerStyle={
              styles.ticketModalContent
            }
            showsVerticalScrollIndicator={false}
          >
            <TicketContent full />

            <Notice
              text={
                "This QR ticket identifies a saved order. " +
                "It does not independently confirm payment, " +
                "authorize collection, or automatically " +
                "change the laundry status."
              }
            />

            <ActionButton
              title="Close Receipt"
              icon="close-circle-outline"
              onPress={() => setVisible(false)}
            />
          </ScrollView>
        </View>
      </Modal>
    </Section>
  );
}

// ========================================
// PHOTO DOCUMENTATION
// ========================================

function PhotoDocumentation({
  title,
  description,
  uri,
  uploadedAt,
  uploadedBy,
  onViewPhoto,
  onCapture,
  canCapture,
  busy,
}) {
  const [imageError, setImageError] = useState(false);

  return (
    <View style={styles.photoCard}>
      <View style={styles.photoHeader}>
        <Ionicons
          name="camera-outline"
          size={21}
          color={C.blue}
        />

        <Text style={styles.photoTitle}>{title}</Text>
      </View>

      <Text style={styles.description}>{description}</Text>

      {uri ? (
        <>
          {!imageError ? (
            <Pressable
              onPress={() => onViewPhoto(uri, title)}
            >
              <Image
                source={{ uri }}
                style={styles.photo}
                resizeMode="cover"
                onError={() => setImageError(true)}
              />
            </Pressable>
          ) : (
            <Notice
              type="warning"
              text="The saved image is unavailable on this device."
            />
          )}

          <DetailRow
            icon="calendar-outline"
            label="Recorded At"
            value={formatTimestamp(uploadedAt)}
          />

          {!!uploadedBy && (
            <DetailRow
              icon="person-outline"
              label="Recorded By"
              value={uploadedBy}
            />
          )}

          <ActionButton
            title="View Full Photo"
            icon="expand-outline"
            secondary
            onPress={() => onViewPhoto(uri, title)}
          />
        </>
      ) : (
        <View style={styles.emptyPhoto}>
          <Ionicons
            name="image-outline"
            size={38}
            color={C.muted}
          />

          <Text style={styles.emptyPhotoText}>
            No photo recorded
          </Text>
        </View>
      )}

      {canCapture && (
        <ActionButton
          title={
            uri
              ? "Replace Completion Photo"
              : "Capture Completion Photo"
          }
          icon="camera-outline"
          onPress={onCapture}
          disabled={busy}
        />
      )}
    </View>
  );
}

// ========================================
// PAYMENT MANAGEMENT
// ========================================

function PaymentManagement({
  order,
  busy,
  canEdit,
  runMutation,
  onViewPhoto,
}) {
  const [settings, setSettings] = useState(null);
  const [settingsError, setSettingsError] = useState("");
  const [cashAmount, setCashAmount] = useState("");
  const [reference, setReference] = useState("");
  const [proofUri, setProofUri] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [showReject, setShowReject] = useState(false);
  const [localBusy, setLocalBusy] = useState(false);

  const paymentLock = useRef(false);

  const payment = getOrderPayment(order);

  const total = Number(
    payment.totalAmount ?? getOrderTotal(order)
  );

  const method = payment.paymentMethod || "Cash";
  const status = payment.paymentStatus || "Unpaid";

  const disabled = busy || localBusy || !canEdit;

  const received = Number(cashAmount);

  const change = Number.isFinite(received)
    ? Math.max(0, received - total)
    : 0;

  const history = Array.isArray(payment.paymentHistory)
    ? [...payment.paymentHistory].reverse()
    : [];

  const latestSubmission = history.find(
    (item) => item.action === "GCASH_PAYMENT_SUBMITTED"
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function loadSettings() {
        try {
          const data = await getPaymentSettings();

          if (active) {
            setSettings(data);
            setSettingsError("");
          }
        } catch (error) {
          if (active) {
            setSettingsError(
              error.message || "Unable to load payment settings."
            );
          }
        }
      }

      loadSettings();

      return () => {
        active = false;
      };
    }, [])
  );

  async function changeMethod(nextMethod) {
    if (
      disabled ||
      payment.isPaid ||
      payment.isPending ||
      nextMethod === method
    ) {
      return;
    }

    const success = await runMutation(() =>
      setOrderPaymentMethod(order.id, nextMethod)
    );

    if (success) {
      setCashAmount("");
      setReference("");
      setProofUri("");
      setRejectReason("");
      setShowReject(false);
    }
  }

  function confirmCashPayment() {
    if (disabled) return;

    if (
      !cashAmount.trim() ||
      !Number.isFinite(received) ||
      received < total
    ) {
      Alert.alert(
        "Invalid Cash Amount",
        "The cash received must be equal to or greater than the total amount due."
      );

      return;
    }

    Alert.alert(
      "Confirm Cash Payment",
      `Total: ${money(total)}\n` +
        `Cash received: ${money(received)}\n` +
        `Change: ${money(change)}\n\n` +
        "Confirm only after receiving the cash.",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Confirm Payment",
          onPress: async () => {
            const success = await runMutation(() =>
              recordCashPayment(order.id, received)
            );

            if (success) {
              setCashAmount("");

              Alert.alert(
                "Payment Recorded",
                "The cash payment has been successfully recorded."
              );
            }
          },
        },
      ]
    );
  }

  async function selectProof() {
    if (disabled || paymentLock.current) return;

    paymentLock.current = true;
    setLocalBusy(true);

    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Permission Required",
          "Allow access to your photos to upload a payment screenshot."
        );

        return;
      }

      const result =
        await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          allowsEditing: false,
          quality: 0.9,
        });

      if (!result.canceled && result.assets?.[0]?.uri) {
        setProofUri(result.assets[0].uri);
      }
    } catch (error) {
      Alert.alert(
        "Unable to Select Image",
        error.message
      );
    } finally {
      paymentLock.current = false;
      setLocalBusy(false);
    }
  }

  async function submitPayment() {
    if (
      disabled ||
      paymentLock.current ||
      payment.isPaid ||
      payment.isPending
    ) {
      return;
    }

    const cleanReference = reference.replace(/[\s-]/g, "");

    if (!/^\d{8,20}$/.test(cleanReference)) {
      Alert.alert(
        "Invalid Reference Number",
        "Enter a valid GCash reference number containing 8 to 20 digits."
      );

      return;
    }

    if (!proofUri) {
      Alert.alert(
        "Payment Proof Required",
        "Please upload a screenshot of the GCash transaction."
      );

      return;
    }

    if (!settings?.gcashEnabled || !settings?.gcashQrUri) {
      Alert.alert(
        "GCash Unavailable",
        "The administrator must configure GCash payment settings first."
      );

      return;
    }

    paymentLock.current = true;
    setLocalBusy(true);

    let savedUri = "";
    let committed = false;

    try {
      savedUri = await persistImage(
        proofUri,
        "payment-proofs",
        order.id
      );

      const success = await runMutation(async () => {
        await submitGCashPayment(order.id, {
          paymentAmount: total,
          paymentReference: cleanReference,
          paymentProofUri: savedUri,
        });

        committed = true;
      });

      if (success || committed) {
        setReference("");
        setProofUri("");

        Alert.alert(
          "Payment Submitted",
          "The payment is pending manual verification."
        );
      }
    } catch (error) {
      Alert.alert(
        "Submission Failed",
        error.message || "Unable to submit payment."
      );
    } finally {
      if (savedUri && !committed) {
        await FileSystem.deleteAsync(savedUri, {
          idempotent: true,
        }).catch(() => {});
      }

      paymentLock.current = false;
      setLocalBusy(false);
    }
  }

  function confirmVerification() {
    if (disabled || !payment.canVerifyPayment) return;

    Alert.alert(
      "Verify GCash Payment",
      `Amount: ${money(total)}\n` +
        `Reference: ${payment.paymentReference}\n\n` +
        "Confirm only after checking the receiving GCash account and verifying that the actual funds have been received.",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Verify Payment",
          onPress: async () => {
            const success = await runMutation(() =>
              verifyGCashPayment(order.id)
            );

            if (success) {
              setShowReject(false);
              setRejectReason("");

              Alert.alert(
                "Payment Verified",
                "The order is now marked as paid."
              );
            }
          },
        },
      ]
    );
  }

  function confirmRejection() {
    if (disabled) return;

    if (!rejectReason.trim()) {
      Alert.alert(
        "Reason Required",
        "Enter the reason for rejecting this payment."
      );

      return;
    }

    Alert.alert(
      "Reject Payment",
      "The payment will be rejected and may be resubmitted.",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Reject",
          style: "destructive",
          onPress: async () => {
            const success = await runMutation(() =>
              rejectGCashPayment(
                order.id,
                rejectReason.trim()
              )
            );

            if (success) {
              setShowReject(false);
              setRejectReason("");

              Alert.alert(
                "Payment Rejected",
                "A new payment submission is now allowed."
              );
            }
          },
        },
      ]
    );
  }

  return (
    <Section
      title="Payment Management"
      icon="wallet-outline"
    >
      <View style={styles.paymentHeader}>
        <View>
          <Text style={styles.detailLabel}>
            Payment Status
          </Text>

          <Text style={styles.paymentMethod}>
            {method}
          </Text>
        </View>

        <StatusBadge
          value={status}
          color={paymentColor(status)}
        />
      </View>

      <View style={styles.paymentSummary}>
        <SummaryRow
          label="Total Amount"
          value={money(total)}
        />

        <SummaryRow
          label="Confirmed Payment"
          value={money(payment.collectedAmount)}
          color={C.green}
        />

        <View style={styles.divider} />

        <SummaryRow
          label="Balance Due"
          value={money(payment.balance)}
          total
        />
      </View>

      {!!settingsError && (
        <Notice type="warning" text={settingsError} />
      )}

      {!payment.isPaid &&
        !payment.isPending &&
        canEdit && (
          <>
            <Text style={styles.inputLabel}>
              Select Payment Method
            </Text>

            <View style={styles.methodRow}>
              {["Cash", "GCash"].map((item) => {
                const selected = method === item;

                const unavailable =
                  item === "GCash" &&
                  (!settings?.gcashEnabled ||
                    !settings?.gcashQrUri);

                return (
                  <Pressable
                    key={item}
                    disabled={disabled || unavailable}
                    onPress={() => changeMethod(item)}
                    style={[
                      styles.methodOption,
                      selected && styles.methodSelected,
                      unavailable && { opacity: 0.45 },
                    ]}
                  >
                    <Ionicons
                      name={
                        item === "Cash"
                          ? "cash-outline"
                          : "qr-code-outline"
                      }
                      size={25}
                      color={selected ? C.blue : C.muted}
                    />

                    <Text
                      style={[
                        styles.methodText,
                        selected && { color: C.blue },
                      ]}
                    >
                      {item}
                    </Text>

                    {selected && (
                      <Ionicons
                        name="checkmark-circle"
                        size={17}
                        color={C.blue}
                      />
                    )}
                  </Pressable>
                );
              })}
            </View>

            {!settings?.gcashEnabled && (
              <Text style={styles.smallText}>
                GCash is currently unavailable. An
                administrator can enable it in Settings.
              </Text>
            )}
          </>
        )}

      {payment.isRejected && (
        <Notice
          type="danger"
          text={
            "Payment rejected: " +
            (payment.paymentRejectionReason ||
              "No reason recorded.")
          }
        />
      )}

      {method === "Cash" &&
        payment.canSubmitPayment &&
        canEdit && (
          <View style={styles.paymentForm}>
            <Text style={styles.subheading}>
              Record Cash Payment
            </Text>

            <Text style={styles.description}>
              Enter the actual amount received from the customer.
            </Text>

            <Text style={styles.inputLabel}>
              Cash Received (PHP)
            </Text>

            <TextInput
              style={styles.input}
              value={cashAmount}
              onChangeText={setCashAmount}
              keyboardType="decimal-pad"
              placeholder="0.00" accessibilityLabel="Cash received in Philippine pesos"
              placeholderTextColor={C.muted}
              editable={!disabled}
            />

            <View style={styles.changeBox}>
              <Text style={styles.changeLabel}>Change</Text>

              <Text style={styles.changeValue}>
                {money(change)}
              </Text>
            </View>

            {cashAmount !== "" && received < total && (
              <Text style={styles.errorText}>
                Insufficient cash received.
              </Text>
            )}

            <ActionButton
              title="Confirm Cash Payment"
              icon="checkmark-circle-outline"
              success
              disabled={
                disabled ||
                !cashAmount.trim() ||
                !Number.isFinite(received) ||
                received < total
              }
              onPress={confirmCashPayment}
            />
          </View>
        )}

      {method === "GCash" &&
        payment.canSubmitPayment &&
        canEdit && (
          <View style={styles.paymentForm}>
            <Text style={styles.subheading}>
              GCash QR Payment
            </Text>

            {settings?.gcashEnabled &&
            settings?.gcashQrUri ? (
              <>
                <Text style={styles.description}>
                  Scan the QR code using the GCash application
                  and send the exact amount due.
                </Text>

                <View style={styles.qrContainer}>
                  <Pressable
                    onPress={() =>
                      onViewPhoto(
                        settings.gcashQrUri,
                        "GCash Payment QR"
                      )
                    }
                  >
                    <Image
                      source={{ uri: settings.gcashQrUri }}
                      style={styles.qrImage}
                      resizeMode="contain"
                    />
                  </Pressable>

                  <Text style={styles.qrAccount}>
                    {settings.gcashAccountName}
                  </Text>

                  <Text style={styles.qrNumber}>
                    {settings.gcashAccountNumber}
                  </Text>

                  <Text style={styles.qrAmount}>
                    {money(total)}
                  </Text>

                  <ActionButton
                    title="View Full Payment QR Code"
                    icon="expand-outline"
                    secondary
                    onPress={() =>
                      onViewPhoto(
                        settings.gcashQrUri,
                        "GCash Payment QR"
                      )
                    }
                  />
                </View>

                <Notice
                  text="GCash transactions are manually verified. Uploading a screenshot does not automatically mark an order as paid."
                />

                <Text style={styles.inputLabel}>
                  Transaction Reference Number
                </Text>

                <TextInput
                  style={styles.input}
                  value={reference}
                  onChangeText={setReference}
                  placeholder="Enter GCash reference number" accessibilityLabel="GCash transaction reference number"
                  placeholderTextColor={C.muted}
                  keyboardType="number-pad"
                  editable={!disabled}
                  maxLength={25}
                />

                <Text style={styles.inputLabel}>
                  Payment Screenshot
                </Text>

                {proofUri ? (
                  <>
                    <Pressable
                      onPress={() =>
                        onViewPhoto(
                          proofUri,
                          "Payment Screenshot"
                        )
                      }
                    >
                      <Image
                        source={{ uri: proofUri }}
                        style={styles.proofImage}
                        resizeMode="contain"
                      />
                    </Pressable>

                    <ActionButton
                      title="Replace Screenshot"
                      icon="images-outline"
                      secondary
                      disabled={disabled}
                      onPress={selectProof}
                    />

                    <ActionButton
                      title="Remove Screenshot"
                      icon="trash-outline"
                      secondary
                      danger
                      disabled={disabled}
                      onPress={() => setProofUri("")}
                    />
                  </>
                ) : (
                  <Pressable
                    disabled={disabled}
                    onPress={selectProof}
                    style={styles.uploadBox}
                  >
                    <Ionicons
                      name="cloud-upload-outline"
                      size={35}
                      color={C.blue}
                    />

                    <Text style={styles.uploadTitle}>
                      Upload Payment Screenshot
                    </Text>

                    <Text style={styles.smallText}>
                      Select an image from the gallery
                    </Text>
                  </Pressable>
                )}

                <ActionButton
                  title={
                    localBusy
                      ? "Please Wait..."
                      : "Submit for Verification"
                  }
                  icon="send-outline"
                  disabled={
                    disabled ||
                    !reference.trim() ||
                    !proofUri
                  }
                  onPress={submitPayment}
                />
              </>
            ) : (
              <Notice
                type="warning"
                text="GCash payment is unavailable. Contact the administrator or select Cash."
              />
            )}
          </View>
        )}

      {method === "GCash" &&
        !!payment.paymentReference && (
          <View style={styles.paymentForm}>
            <Text style={styles.subheading}>
              Submitted Transaction
            </Text>

            <DetailRow
              icon="receipt-outline"
              label="Reference Number"
              value={payment.paymentReference}
            />

            <DetailRow
              icon="wallet-outline"
              label="Submitted Amount"
              value={money(payment.paymentAmount)}
            />

            <DetailRow
              icon="calendar-outline"
              label="Submitted At"
              value={formatTimestamp(payment.paymentSubmittedAt)}
            />

            <DetailRow
              icon="person-outline"
              label="Submitted By"
              value={
                payment.paymentSubmittedByName ||
                payment.paymentSubmittedBy ||
                "—"
              }
            />

            {!!latestSubmission?.gcashAccountName && (
              <DetailRow
                icon="person-circle-outline"
                label="Receiving Account"
                value={latestSubmission.gcashAccountName}
              />
            )}

            {!!latestSubmission?.gcashAccountNumber && (
              <DetailRow
                icon="phone-portrait-outline"
                label="Receiving Account Number"
                value={latestSubmission.gcashAccountNumber}
              />
            )}

            {!!payment.paymentProofUri && (
              <>
                <Pressable
                  onPress={() =>
                    onViewPhoto(
                      payment.paymentProofUri,
                      "GCash Payment Proof"
                    )
                  }
                >
                  <Image
                    source={{ uri: payment.paymentProofUri }}
                    style={styles.proofImage}
                    resizeMode="contain"
                  />
                </Pressable>

                <ActionButton
                  title="View Payment Proof"
                  icon="expand-outline"
                  secondary
                  onPress={() =>
                    onViewPhoto(
                      payment.paymentProofUri,
                      "GCash Payment Proof"
                    )
                  }
                />
              </>
            )}
          </View>
        )}

      {payment.isPending && canEdit && (
        <View style={styles.paymentForm}>
          <Notice
            type="warning"
            text="Verify the actual transaction in the receiving GCash account before confirming payment. Do not rely solely on the uploaded screenshot."
          />

          <ActionButton
            title="Verify and Confirm Payment"
            icon="checkmark-circle-outline"
            success
            disabled={disabled}
            onPress={confirmVerification}
          />

          <ActionButton
            title={
              showReject
                ? "Cancel Rejection"
                : "Reject Payment"
            }
            icon="close-circle-outline"
            secondary
            danger
            disabled={disabled}
            onPress={() => setShowReject(!showReject)}
          />

          {showReject && (
            <>
              <Text style={styles.inputLabel}>
                Reason for Rejection
              </Text>

              <TextInput
                style={[styles.input, styles.multiline]}
                value={rejectReason}
                onChangeText={setRejectReason}
                placeholder="Explain why the payment is being rejected..." accessibilityLabel="Reason for payment rejection"
                placeholderTextColor={C.muted}
                multiline
                editable={!disabled}
              />

              <ActionButton
                title="Confirm Rejection"
                icon="close-circle-outline"
                danger
                disabled={disabled || !rejectReason.trim()}
                onPress={confirmRejection}
              />
            </>
          )}
        </View>
      )}

      {payment.isPaid && (
        <View style={styles.paymentForm}>
          <View style={styles.paidBanner}>
            <Ionicons
              name="checkmark-circle"
              size={35}
              color={C.green}
            />

            <View style={{ flex: 1 }}>
              <Text style={styles.paidTitle}>
                Payment Completed
              </Text>

              <Text style={styles.paidDescription}>
                This order has been fully paid.
              </Text>
            </View>
          </View>

          {method === "Cash" && (
            <>
              <DetailRow
                icon="cash-outline"
                label="Cash Received"
                value={money(payment.cashReceived)}
              />

              <DetailRow
                icon="wallet-outline"
                label="Change Given"
                value={money(payment.cashChange)}
              />
            </>
          )}

          <DetailRow
            icon="calendar-outline"
            label="Payment Date"
            value={formatTimestamp(
              payment.paidAt || payment.paymentVerifiedAt
            )}
          />

          <DetailRow
            icon="person-outline"
            label="Confirmed By"
            value={
              payment.paymentVerifiedByName ||
              payment.paymentVerifiedBy ||
              "—"
            }
          />
        </View>
      )}

      {history.length > 0 && (
        <View style={styles.paymentForm}>
          <Text style={styles.subheading}>
            Payment History
          </Text>

          {history.map((item, index) => (
            <View
              key={`${item.performedAt}-${index}`}
              style={styles.historyItem}
            >
              <View style={styles.historyIcon}>
                <Ionicons
                  name={activityIcon(item.action)}
                  size={19}
                  color={C.blue}
                />
              </View>

              <View style={styles.historyContent}>
                <Text style={styles.historyTitle}>
                  {activityTitle(item.action)}
                </Text>

                <Text style={styles.historyMeta}>
                  {formatTimestamp(item.performedAt)}
                </Text>

                <Text style={styles.historyMeta}>
                  {item.performedByName ||
                    item.performedBy ||
                    "Unknown user"}

                  {item.performedByRole
                    ? ` • ${item.performedByRole}`
                    : ""}
                </Text>

                {item.paymentAmount !== undefined && (
                  <Text style={styles.historyDetails}>
                    Amount: {money(item.paymentAmount)}
                  </Text>
                )}

                {!!item.paymentReference && (
                  <Text style={styles.historyDetails}>
                    Reference: {item.paymentReference}
                  </Text>
                )}

                {!!item.paymentMethod && (
                  <Text style={styles.historyDetails}>
                    Method: {item.paymentMethod}
                  </Text>
                )}

                {!!item.rejectionReason && (
                  <Text style={styles.errorText}>
                    Reason: {item.rejectionReason}
                  </Text>
                )}

                {!!item.paymentProofUri && (
                  <Pressable
                    onPress={() =>
                      onViewPhoto(
                        item.paymentProofUri,
                        "Historical Payment Proof"
                      )
                    }
                  >
                    <Text style={styles.linkText}>
                      View Payment Proof
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>
          ))}
        </View>
      )}
    </Section>
  );
}

// ========================================
// MAIN ORDER DETAILS SCREEN
// ========================================

export default function OrderDetailsScreen() {
  const params = useLocalSearchParams();

  const id = Array.isArray(params.id)
    ? params.id[0]
    : params.id;

  const qrPayload = Array.isArray(params.qrPayload) ? params.qrPayload[0] : params.qrPayload;
  const [order, setOrder] = useState(null);
  let parsedTicket = null;
  if (qrPayload) {
    try { parsedTicket = parseOrderQRPayload(qrPayload); } catch { parsedTicket = null; }
  }
  const qrVerified = Boolean(order && parsedTicket && String(parsedTicket.id) === String(order.id) && parsedTicket.createdAt === String(order.createdAt));
  const [verificationMethod, setVerificationMethod] = useState("Manual");
  const [customer, setCustomer] = useState(null);
  const [businessProfile, setBusinessProfile] = useState(null);
  const [service, setService] = useState(null);
  const [session, setSession] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [releaseModal, setReleaseModal] = useState(false);
  const [collectorType, setCollectorType] = useState("Customer");
  const [collectorName, setCollectorName] = useState("");
  const [releaseRemarks, setReleaseRemarks] = useState("");
  const [handoverConfirmed, setHandoverConfirmed] = useState(false);
  const [photoModal, setPhotoModal] = useState(null);
  const [fullPhotoError, setFullPhotoError] = useState(false);
  const [capturingPhoto, setCapturingPhoto] = useState(false);

  const [pickupModal, setPickupModal] = useState(false);
  const [pickupDate, setPickupDate] = useState(new Date());
  const [pickerMode, setPickerMode] = useState(null);

  const [delayModal, setDelayModal] = useState(false);
  const [delayReason, setDelayReason] = useState("");
  const [delayPickup, setDelayPickup] = useState(new Date());
  const [delayPickerMode, setDelayPickerMode] = useState(null);

  const mutationLock = useRef(false);
  const cameraLock = useRef(false);

  // ========================================
  // LOAD ORDER
  // ========================================

  const loadOrder = useCallback(
    async (showLoading = true) => {
      if (showLoading) {
        setLoading(true);
      }

      try {
        const currentSession = await getSession();

        const role = String(
          currentSession?.role || ""
        ).toLowerCase();

        if (role !== "admin" && role !== "staff") {
          setSession(null);
          setOrder(null);
          setCustomer(null);
          setService(null);

          setError(
            "You are not authorized to access this order."
          );

          return false;
        }

        if (!id) {
          throw new Error("No order ID was provided.");
        }

        const [foundOrder, customers, services, business] =
  await Promise.all([
    getOrderById(id),
    getCustomers(),
    getServices(),
    getBusinessProfile().catch(() => null),
  ]);

setBusinessProfile(business);

        if (!foundOrder) {
          throw new Error("Order not found.");
        }

        const foundCustomer = customers.find((item) =>
          sameId(item.id, foundOrder.customerId)
        );

        const foundService = services.find((item) =>
          sameId(item.id, foundOrder.serviceId)
        );

        setSession(currentSession);
        setOrder(foundOrder);
        setCustomer(foundCustomer || null);
        setService(foundService || null);
        setError("");

        return true;
      } catch (err) {
        setError(
          err.message || "Unable to load order details."
        );

        return false;
      } finally {
        setLoading(false);
      }
    },
    [id]
  );

  useFocusEffect(
    useCallback(() => {
      loadOrder();
    }, [loadOrder])
  );

  // ========================================
  // SAVE MUTATIONS
  // ========================================

  const runMutation = useCallback(
    async (mutation) => {
      if (mutationLock.current) {
        return false;
      }

      mutationLock.current = true;
      setSaving(true);

      try {
        const currentSession = await getSession();

        const role = String(
          currentSession?.role || ""
        ).toLowerCase();

        if (role !== "admin" && role !== "staff") {
          throw new Error(
            "You are not authorized to modify this order."
          );
        }

        await mutation();

        const refreshed = await loadOrder(false);

        if (!refreshed) {
          Alert.alert(
            "Refresh Required",
            "The change was saved, but the order could not be refreshed. Reopen the order to view the latest information."
          );
        }

        return true;
      } catch (err) {
        Alert.alert(
          "Unable to Save",
          err.message || "An unexpected error occurred."
        );

        return false;
      } finally {
        mutationLock.current = false;
        setSaving(false);
      }
    },
    [loadOrder]
  );

  const role = String(
    session?.role || ""
  ).toLowerCase();

  const canEdit =
    role === "admin" || role === "staff";

  const busy = saving || capturingPhoto;

  // ========================================
  // PHOTO PREVIEW
  // ========================================

  function openPhotoPreview(uri, title) {
    if (!uri) return;

    setFullPhotoError(false);

    setPhotoModal({
      uri,
      title: title || "Photo Preview",
    });
  }

  function closePhotoPreview() {
    setPhotoModal(null);
    setFullPhotoError(false);
  }

  // ========================================
  // STATUS MANAGEMENT
  // ========================================

  function openReleaseModal() {
    if (!canEdit || busy || !order) return;
    const eligibility = canReleaseOrder(order);
    if (!eligibility.canRelease) {
      Alert.alert("Cannot Release", eligibility.reason);
      return;
    }
    setVerificationMethod(qrVerified ? "QR Code" : "Manual");
    setCollectorType("Customer");
    setCollectorName("");
    setReleaseRemarks("");
    setHandoverConfirmed(false);
    setReleaseModal(true);
  }

  async function confirmRelease() {
    if (!canEdit || busy || !handoverConfirmed) return;
    if (collectorType !== "Customer" && !collectorName.trim()) {
      Alert.alert("Collector Required", "Enter the representative's name.");
      return;
    }
    if (verificationMethod === "QR Code" && !qrVerified) {
      Alert.alert("Invalid QR Ticket", "Scan the matching order ticket again or select manual verification.");
      return;
    }
    const ok = await runMutation(() => releaseOrder(order.id, {
      orderCreatedAt: order.createdAt,
      collectorType,
      collectorName,
      remarks: releaseRemarks,
      verificationMethod,
      ...(verificationMethod === "QR Code" ? { qrPayload } : {}),
      customerConfirmed: handoverConfirmed,
    }));
    if (ok) {
      setReleaseModal(false);
      Alert.alert("Laundry Released", "The order has been completed.");
    }
  }

  function confirmNextStatus(nextStatus) {
    if (!canEdit || busy || !order) return;

    if (nextStatus === "Completed") { openReleaseModal(); return; }

    Alert.alert(
      "Update Laundry Status",
      `Change the order status to ${displayStatus(nextStatus)}?`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Confirm",
          onPress: async () => {
            await runMutation(() =>
              updateOrderStatus(order.id, nextStatus)
            );
          },
        },
      ]
    );
  }

  // ========================================
  // PICKUP SCHEDULE
  // ========================================

  function openPickupModal() {
    if (!order || busy) return;

    const current = parsePickupDate(
      getEffectivePickup(order)
    );

    setPickupDate(
      current instanceof Date &&
        !Number.isNaN(current.getTime())
        ? current
        : new Date()
    );

    setPickerMode(null);
    setPickupModal(true);
  }

  function onPickupPickerChange(event, date) {
    if (Platform.OS === "android") {
      setPickerMode(null);
    }

    if (event.type === "dismissed" || !date) return;

    setPickupDate((previous) => {
      const next = new Date(previous);

      if (pickerMode === "date") {
        next.setFullYear(
          date.getFullYear(),
          date.getMonth(),
          date.getDate()
        );
      } else {
        next.setHours(
          date.getHours(),
          date.getMinutes(),
          0,
          0
        );
      }

      return next;
    });
  }

  async function savePickup() {
    if (
      !pickupDate ||
      Number.isNaN(pickupDate.getTime()) ||
      pickupDate.getTime() <= Date.now()
    ) {
      Alert.alert(
        "Invalid Pickup Schedule",
        "Select a future pickup date and time."
      );

      return;
    }

    const success = await runMutation(() =>
      updateOrderPickup(
        order.id,
        formatPickup(pickupDate)
      )
    );

    if (success) {
      setPickupModal(false);
      setPickerMode(null);
    }
  }

  // ========================================
  // DELAY MANAGEMENT
  // ========================================

  function openDelayModal() {
    if (!order || busy) return;

    const current = parsePickupDate(
      getEffectivePickup(order)
    );

    const initialDate =
      current instanceof Date &&
      current.getTime() > Date.now()
        ? current
        : new Date(Date.now() + 60 * 60 * 1000);

    setDelayPickup(initialDate);
    setDelayReason(order.delayReason || "");
    setDelayPickerMode(null);
    setDelayModal(true);
  }

  function onDelayPickerChange(event, date) {
    if (Platform.OS === "android") {
      setDelayPickerMode(null);
    }

    if (event.type === "dismissed" || !date) return;

    setDelayPickup((previous) => {
      const next = new Date(previous);

      if (delayPickerMode === "date") {
        next.setFullYear(
          date.getFullYear(),
          date.getMonth(),
          date.getDate()
        );
      } else {
        next.setHours(
          date.getHours(),
          date.getMinutes(),
          0,
          0
        );
      }

      return next;
    });
  }

  async function saveDelay() {
    if (!delayReason.trim()) {
      Alert.alert(
        "Delay Reason Required",
        "Please enter the reason for the delay."
      );

      return;
    }

    if (
      !delayPickup ||
      Number.isNaN(delayPickup.getTime()) ||
      delayPickup.getTime() <= Date.now()
    ) {
      Alert.alert(
        "Invalid Pickup Schedule",
        "Select a future revised pickup date and time."
      );

      return;
    }

    const success = await runMutation(() =>
      recordOrderDelay(
        order.id,
        delayReason.trim(),
        formatPickup(delayPickup)
      )
    );

    if (success) {
      setDelayModal(false);
      setDelayPickerMode(null);
      setDelayReason("");
    }
  }

  function confirmClearDelay() {
    if (!order || busy) return;

    Alert.alert(
      "Clear Delay",
      "Remove the current delay flag from this order?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Clear Delay",
          onPress: async () => {
            await runMutation(() =>
              clearOrderDelay(order.id)
            );
          },
        },
      ]
    );
  }

  // ========================================
  // COMPLETION PHOTO
  // ========================================

  async function captureCompletionPhoto() {
    if (
      !order ||
      !canEdit ||
      busy ||
      cameraLock.current
    ) {
      return;
    }

    cameraLock.current = true;
    setCapturingPhoto(true);

    let destination = "";
    let committed = false;

    try {
      const permission =
        await ImagePicker.requestCameraPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Camera Permission Required",
          "Allow camera access to capture completion photos."
        );

        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        allowsEditing: false,
        quality: 0.85,
      });

      if (result.canceled || !result.assets?.[0]?.uri) {
        return;
      }

      destination = await persistImage(
        result.assets[0].uri,
        "completion-photos",
        order.id
      );

      const success = await runMutation(async () => {
        await saveOrderCompletionPhoto(
          order.id,
          destination
        );

        committed = true;
      });

      if (success) {
        Alert.alert(
          "Photo Saved",
          "The completion photo has been recorded."
        );
      }
    } catch (err) {
      Alert.alert(
        "Unable to Capture Photo",
        err.message
      );
    } finally {
      if (destination && !committed) {
        await FileSystem.deleteAsync(destination, {
          idempotent: true,
        }).catch(() => {});
      }

      cameraLock.current = false;
      setCapturingPhoto(false);
    }
  }

  function confirmCompletionPhoto() {
    if (order?.completionPhotoUri) {
      Alert.alert(
        "Replace Completion Photo",
        "Capture a new completion photo for this order?",
        [
          {
            text: "Cancel",
            style: "cancel",
          },
          {
            text: "Capture",
            onPress: captureCompletionPhoto,
          },
        ]
      );
    } else {
      captureCompletionPhoto();
    }
  }

  // ========================================
  // NAVIGATION
  // ========================================

  function handleBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace(
        role === "admin"
          ? "/admin"
          : "/staff/orders"
      );
    }
  }

  // ========================================
  // LOADING STATE
  // ========================================

  if (loading) {
    return (
      <LoadingState
        title="Loading order details..."
        description="Preparing order information, payment records, and activity history."
        fullScreen
      />
    );
  }

  // ========================================
  // ERROR STATE
  // ========================================

  if (error || !order) {
    return (
      <View style={styles.screen}>
        <View style={styles.topBar}>
          <Pressable
            style={styles.iconButton}
            onPress={handleBack}
          >
            <Ionicons
              name="arrow-back"
              size={24}
              color={C.text}
            />
          </Pressable>

          <Text style={styles.topBarTitle}>
            Order Details
          </Text>
        </View>

        <View style={styles.centerScreen}>
          <Ionicons
            name="alert-circle-outline"
            size={50}
            color={C.red}
          />

          <Text style={styles.errorTitle}>
            Order Unavailable
          </Text>

          <Text style={styles.centerText}>
            {error || "Order not found."}
          </Text>

          <ActionButton
            title="Try Again"
            icon="refresh-outline"
            onPress={() => loadOrder()}
          />

          <ActionButton
            title="Go Back"
            icon="arrow-back-outline"
            secondary
            onPress={handleBack}
          />
        </View>
      </View>
    );
  }

  // ========================================
  // DERIVED ORDER INFORMATION
  // ========================================

  const pricing = getOrderPricing(order);
  const payment = getOrderPayment(order);
  const delayInfo = getOrderDelayInfo(order);
  const total = getOrderTotal(order);

  const currentStatus = displayStatus(order.status);

  const stages = getOrderStatuses(order);
  const releaseInfo = getOrderReleaseInfo(order);
  const releaseEligibility = canReleaseOrder(order);

  const currentIndex = stages.findIndex(
    (item) => displayStatus(item) === currentStatus
  );

  const nextStatus =
    currentIndex >= 0 &&
    currentIndex < stages.length - 1
      ? stages[currentIndex + 1]
      : null;

  const isCompleted = currentStatus === "Completed";

  const isReady = currentStatus === "Ready for Pickup";

  const effectivePickup = getEffectivePickup(order);

  const queue = normalizeQueue(
    order.queue || order.priority
  );

  const originalPickup =
    order.originalPickup ||
    order.expectedPickup ||
    order.pickupDate ||
    "";

  const specialCare = Array.isArray(order.specialCare)
    ? order.specialCare
    : order.specialCare
    ? [order.specialCare]
    : [];

  const inspection = Array.isArray(order.inspection)
    ? order.inspection
    : order.inspection
    ? [order.inspection]
    : [];

  const activities = Array.isArray(order.activityLog)
    ? [...order.activityLog].reverse()
    : Array.isArray(order.activityHistory)
    ? [...order.activityHistory].reverse()
    : Array.isArray(order.activities)
    ? [...order.activities].reverse()
    : [];

  const photoCount =
    Number(Boolean(order.intakePhotoUri)) +
    Number(Boolean(order.completionPhotoUri));

  // ========================================
  // MAIN INTERFACE
  // ========================================

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable
          style={styles.iconButton}
          onPress={handleBack}
        >
          <Ionicons
            name="arrow-back"
            size={24}
            color={C.text}
          />
        </Pressable>

        <Text style={styles.topBarTitle}>
          Order Details
        </Text>

        <Pressable
          style={styles.iconButton}
          disabled={busy}
          onPress={() => loadOrder()}
        >
          <Ionicons
            name="refresh-outline"
            size={24}
            color={C.blue}
          />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        {/* ORDER SUMMARY */}

        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <View style={styles.heroIcon}>
              <Ionicons
                name="shirt-outline"
                size={30}
                color={C.white}
              />
            </View>

            <View style={styles.heroText}>
              <Text style={styles.heroLabel}>
                Laundry Order
              </Text>

              <Text style={styles.heroId}>
                #{order.id}
              </Text>
            </View>
          </View>

          <Text style={styles.heroCustomer}>
            {customer?.name ||
              order.customerName ||
              "Customer"}
          </Text>

          <View style={styles.heroBadges}>
            <StatusBadge
              value={currentStatus}
              color={statusColor(currentStatus)}
            />

            <StatusBadge
              value={payment.paymentStatus}
              color={paymentColor(payment.paymentStatus)}
            />
          </View>

          <View style={styles.heroBottom}>
            <View>
              <Text style={styles.heroLabel}>
                Total Amount
              </Text>

              <Text style={styles.heroAmount}>
                {money(total)}
              </Text>
            </View>

            <View>
              <Text style={styles.heroLabel}>Queue</Text>

              <Text style={styles.heroQueue}>{queue}</Text>
            </View>
          </View>
        </View>

        {saving && (
          <View style={styles.savingBanner}>
            <ActivityIndicator size="small" color={C.blue} />

            <Text style={styles.savingText}>
              Saving changes...
            </Text>
          </View>
        )}

        {delayInfo?.isDelayed && (
          <Notice
            type="warning"
            text={
              "This order is delayed. " +
              (order.delayReason || delayInfo.reason || "")
            }
          />
        )}

        {delayInfo?.isOverdue && !isCompleted && (
          <Notice
            type="danger"
            text="The expected pickup schedule has already passed."
          />
        )}

        {/* LAUNDRY PROGRESS */}

        <Section
          title="Laundry Progress"
          icon="layers-outline"
        >
          <View style={styles.progressList}>
            {stages.map((stage, index) => {
              const completed = index < currentIndex;
              const active = index === currentIndex;

              return (
                <View
                  key={`${stage}-${index}`}
                  style={styles.progressRow}
                >
                  <View style={styles.progressRail}>
                    <View
                      style={[
                        styles.progressCircle,
                        completed && styles.progressCompleted,
                        active && styles.progressActive,
                      ]}
                    >
                      {completed ? (
                        <Ionicons
                          name="checkmark"
                          size={17}
                          color={C.white}
                        />
                      ) : (
                        <Text
                          style={[
                            styles.progressNumber,
                            active && { color: C.white },
                          ]}
                        >
                          {index + 1}
                        </Text>
                      )}
                    </View>

                    {index < stages.length - 1 && (
                      <View
                        style={[
                          styles.progressLine,
                          completed && {
                            backgroundColor: C.green,
                          },
                        ]}
                      />
                    )}
                  </View>

                  <View style={styles.progressContent}>
                    <Text
                      style={[
                        styles.progressTitle,
                        active && { color: C.blue },
                        completed && { color: C.green },
                      ]}
                    >
                      {displayStatus(stage)}
                    </Text>

                    <Text style={styles.smallText}>
                      {completed
                        ? "Completed"
                        : active
                        ? "Current stage"
                        : "Upcoming"}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>

          {nextStatus && canEdit && (
            <ActionButton
              title={nextStatus === "Completed" ? "Release Laundry" : `Mark as ${displayStatus(nextStatus)}`} 
              icon="arrow-forward-circle-outline"
              disabled={busy || (nextStatus === "Completed" && !releaseEligibility.canRelease)}
              onPress={() => confirmNextStatus(nextStatus)}
            />
          )}

          {isCompleted && (
            <Notice
              type="success"
              text={releaseInfo.isReleased ? "Laundry has been released to the collector." : "Completed order (no recorded release verification)."}
            />
          )}

          {!payment.isPaid && (isReady || isCompleted) && (
            <Notice
              type="warning"
              text="Laundry processing and payment are tracked separately. This order still has an outstanding payment."
            />
          )}
        </Section>

        {isReady && !releaseEligibility.canRelease && (
          <Notice type="warning" text={releaseEligibility.reason} />
        )}
        {releaseInfo.isReleased && (
          <Section title="Release Information" icon="checkmark-circle-outline">
            {[
              ["Collector", releaseInfo.collectorName],
              ["Collector type", releaseInfo.collectorType],
              ["Released by", releaseInfo.releasedByName],
              ["Released at", new Date(releaseInfo.releasedAt).toLocaleString()],
              ["Verification", releaseInfo.verificationMethod],
              ["Payment", `${releaseInfo.paymentStatusAtRelease} / ${releaseInfo.paymentMethodAtRelease}`],
              ["Amount collected", `PHP ${releaseInfo.paymentAmountAtRelease.toFixed(2)}`],
              ["Remarks", releaseInfo.remarks || "None"],
            ].map(([label, value]) => (
              <Text key={label} style={styles.description}>{label}: {value}</Text>
            ))}
          </Section>
        )}
        {/* CUSTOMER INFORMATION */}

        <Section
          title="Customer Information"
          icon="person-outline"
        >
          <DetailRow
            icon="person-circle-outline"
            label="Customer Name"
            value={
              customer?.name ||
              order.customerName ||
              "Unknown customer"
            }
          />

          <DetailRow
            icon="id-card-outline"
            label="Customer ID"
            value={order.customerId}
          />

          <DetailRow
            icon="call-outline"
            label="Contact Number"
            value={
              customer?.phone ||
              customer?.contactNumber ||
              "Not provided"
            }
          />

          {!!customer?.email && (
            <DetailRow
              icon="mail-outline"
              label="Email Address"
              value={customer.email}
            />
          )}
        </Section>

        {/* ORDER INFORMATION */}

        <Section
          title="Order Information"
          icon="receipt-outline"
        >
          <DetailRow
            icon="barcode-outline"
            label="Order ID"
            value={order.id}
          />

          <DetailRow
            icon="shirt-outline"
            label="Laundry Service"
            value={
              service?.name ||
              order.serviceName ||
              "Unknown service"
            }
          />

          <DetailRow
            icon="scale-outline"
            label="Laundry Weight"
            value={`${order.weight || 0} kg`}
          />

          <DetailRow
            icon="flash-outline"
            label="Queue Type"
            value={queue}
          />

          <DetailRow
            icon="calendar-outline"
            label="Date Received"
            value={formatTimestamp(
              order.createdAt || order.date
            )}
          />

          <DetailRow
            icon="person-outline"
            label="Created By"
            value={
              order.createdByName ||
              order.createdBy ||
              "Not recorded"
            }
          />
        </Section>

        {/* PHASE 3: ORDER QR TICKET */}

        <OrderQRTicket
  key={`qr-${String(order.id)}`}
  order={order}
  customer={customer}
  service={service}
  businessProfile={businessProfile}
/>

        {/* ORDER PRICING */}

        <Section
          title="Order Pricing"
          icon="calculator-outline"
        >
          {pricing?.hasBreakdown ? (
            <>
              <SummaryRow
                label="Service Rate"
                value={`${money(
                  pricing.unitPrice ?? order.unitPrice
                )} / kg`}
              />

              <SummaryRow
                label="Weight"
                value={`${order.weight || 0} kg`}
              />

              <SummaryRow
                label="Service Subtotal"
                value={money(
                  pricing.subtotal ?? order.subtotal
                )}
              />

              <SummaryRow
                label="Priority Surcharge"
                value={money(
                  pricing.surchargeAmount ??
                    order.surchargeAmount
                )}
              />
            </>
          ) : (
            <Text style={styles.description}>
              This order uses its original saved total amount.
            </Text>
          )}

          <View style={styles.divider} />

          <SummaryRow
            label="Total Amount"
            value={money(total)}
            total
          />
        </Section>

        {/* PAYMENT MANAGEMENT */}

        <PaymentManagement
          key={`payment-${String(order.id)}`}
          order={order}
          busy={busy}
          canEdit={canEdit}
          runMutation={runMutation}
          onViewPhoto={openPhotoPreview}
        />

        {/* PICKUP SCHEDULE */}

        <Section
          title="Pickup Schedule"
          icon="calendar-outline"
        >
          <DetailRow
            icon="calendar-outline"
            label="Original Pickup"
            value={originalPickup || "Not scheduled"}
          />

          <DetailRow
            icon="time-outline"
            label="Current Expected Pickup"
            value={effectivePickup || "Not scheduled"}
          />

          {canEdit && !isCompleted && (
            <ActionButton
              title="Update Pickup Schedule"
              icon="calendar-outline"
              secondary
              disabled={busy}
              onPress={openPickupModal}
            />
          )}
        </Section>

        {/* DELAY MANAGEMENT */}

        <Section
          title="Delay Management"
          icon="warning-outline"
        >
          {delayInfo?.isDelayed ? (
            <>
              <StatusBadge
                value="Delayed"
                color={C.amber}
              />

              <DetailRow
                icon="alert-circle-outline"
                label="Delay Reason"
                value={
                  order.delayReason ||
                  delayInfo.reason ||
                  "Not specified"
                }
              />

              <DetailRow
                icon="calendar-outline"
                label="Revised Pickup"
                value={effectivePickup || "Not scheduled"}
              />

              {!!order.delayRecordedAt && (
                <DetailRow
                  icon="time-outline"
                  label="Recorded At"
                  value={formatTimestamp(order.delayRecordedAt)}
                />
              )}
            </>
          ) : (
            <Notice
              type="success"
              text="No active delay has been recorded."
            />
          )}

          {canEdit && !isCompleted && (
            <>
              <ActionButton
                title={
                  delayInfo?.isDelayed
                    ? "Update Delay"
                    : "Record Delay"
                }
                icon="warning-outline"
                secondary
                disabled={busy}
                onPress={openDelayModal}
              />

              {delayInfo?.isDelayed && (
                <ActionButton
                  title="Clear Delay"
                  icon="checkmark-circle-outline"
                  success
                  disabled={busy}
                  onPress={confirmClearDelay}
                />
              )}
            </>
          )}
        </Section>

        {/* SPECIAL CARE */}

        <Section
          title="Special Care Instructions"
          icon="heart-outline"
        >
          {specialCare.length > 0 ? (
            specialCare.map((item, index) => (
              <View
                key={`${item}-${index}`}
                style={styles.listRow}
              >
                <Ionicons
                  name="checkmark-circle"
                  size={19}
                  color={C.blue}
                />

                <Text style={styles.listText}>
                  {String(item)}
                </Text>
              </View>
            ))
          ) : (
            <Text style={styles.description}>
              No special care instructions.
            </Text>
          )}
        </Section>

        {/* INTAKE INSPECTION */}

        <Section
          title="Intake Inspection"
          icon="clipboard-outline"
        >
          {inspection.length > 0 ? (
            inspection.map((item, index) => {
              const pocketsChecked = String(item)
                .toLowerCase()
                .includes("pocket");

              return (
                <View
                  key={`${item}-${index}`}
                  style={styles.listRow}
                >
                  <Ionicons
                    name={
                      pocketsChecked
                        ? "checkmark-circle"
                        : "alert-circle-outline"
                    }
                    size={19}
                    color={pocketsChecked ? C.green : C.amber}
                  />

                  <Text style={styles.listText}>
                    {String(item)}
                  </Text>
                </View>
              );
            })
          ) : (
            <Text style={styles.description}>
              No inspection items recorded.
            </Text>
          )}

          <Text style={styles.inputLabel}>
            Inspection Remarks
          </Text>

          <View style={styles.readOnlyBox}>
            <Text style={styles.listText}>
              {order.inspectionRemarks ||
                "No additional inspection remarks."}
            </Text>
          </View>
        </Section>

        {/* PHOTO DOCUMENTATION */}

        <Section
          title="Photo Documentation"
          icon="images-outline"
        >
          <View style={styles.photoSummary}>
            <Text style={styles.summaryLabel}>
              Recorded Photos
            </Text>

            <Text style={styles.summaryValue}>
              {photoCount} of 2
            </Text>
          </View>

          <View style={styles.photoProgress}>
            <View
              style={[
                styles.photoProgressFill,
                { width: `${photoCount * 50}%` },
              ]}
            />
          </View>

          <PhotoDocumentation
            key={`intake-${order.intakePhotoUri}`}
            title="Before Laundry — Intake Photo"
            description="Photo recorded when the laundry was received."
            uri={order.intakePhotoUri}
            uploadedAt={order.intakePhotoUploadedAt}
            uploadedBy={
              order.intakePhotoUploadedByName ||
              order.intakePhotoUploadedBy
            }
            onViewPhoto={openPhotoPreview}
            canCapture={false}
            busy={busy}
          />

          <PhotoDocumentation
            key={`completion-${order.completionPhotoUri}`}
            title="After Laundry — Completion Photo"
            description="Photo documentation of the finished laundry."
            uri={order.completionPhotoUri}
            uploadedAt={order.completionPhotoUploadedAt}
            uploadedBy={
              order.completionPhotoUploadedByName ||
              order.completionPhotoUploadedBy
            }
            onViewPhoto={openPhotoPreview}
            onCapture={confirmCompletionPhoto}
            canCapture={
              canEdit && (isCompleted || isReady)
            }
            busy={busy}
          />

          {!isCompleted && !isReady && (
            <Text style={styles.smallText}>
              Completion photos can be captured once the
              order is ready for pickup or completed.
            </Text>
          )}

          <Notice
            text="Photos are stored locally on this device and are not synchronized to other devices."
          />
        </Section>

        {/* ADDITIONAL NOTES */}

        <Section
          title="Additional Notes"
          icon="document-text-outline"
        >
          <Text style={styles.listText}>
            {order.notes || "No additional notes."}
          </Text>
        </Section>

        {/* ACTIVITY HISTORY */}

        <Section
          title="Activity History"
          icon="time-outline"
        >
          {activities.length > 0 ? (
            activities.map((item, index) => (
              <View
                key={`${item.performedAt}-${index}`}
                style={styles.historyItem}
              >
                <View style={styles.historyIcon}>
                  <Ionicons
                    name={activityIcon(item.action)}
                    size={19}
                    color={C.blue}
                  />
                </View>

                <View style={styles.historyContent}>
                  <Text style={styles.historyTitle}>
                    {activityTitle(item.action)}
                  </Text>

                  <Text style={styles.historyMeta}>
                    {formatTimestamp(
                      item.performedAt || item.timestamp
                    )}
                  </Text>

                  <Text style={styles.historyMeta}>
                    {item.performedByName ||
                      item.performedBy ||
                      "Unknown user"}

                    {item.performedByRole
                      ? ` • ${item.performedByRole}`
                      : ""}
                  </Text>

                  {!!item.details && (
                    <Text style={styles.historyDetails}>
                      {formatActivityDetails(item.details)}
                    </Text>
                  )}
                </View>
              </View>
            ))
          ) : (
            <Text style={styles.description}>
              No activity history recorded.
            </Text>
          )}
        </Section>

        <ActionButton
          title="Refresh Order Details"
          icon="refresh-outline"
          secondary
          disabled={busy}
          onPress={() => loadOrder()}
        />

        <Text style={styles.footer}>
          WashTrack • Order and Queue Management
        </Text>
      </ScrollView>

      <Modal visible={releaseModal} transparent animationType="fade"
        onRequestClose={() => { if (!saving) setReleaseModal(false); }}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Release Laundry</Text>
            <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ gap: 12 }}>
              <Text style={styles.description}>Order #{order.id} • {customer?.name || order.customerId}</Text>
              <Text style={styles.description}>Customer ID: {order.customerId}</Text>
              <Text style={styles.description}>Service: {service?.name || order.serviceId}</Text>
              <Notice type="success" text={`Payment confirmed: PHP ${payment.collectedAmount.toFixed(2)} (${payment.paymentMethod})`} />
              <Text style={styles.description}>Who is collecting the laundry?</Text>
              {["Customer", "Authorized Representative"].map(type => (
                <ActionButton key={type} title={type} secondary={collectorType !== type}
                  icon={collectorType === type ? "radio-button-on" : "radio-button-off"}
                  disabled={saving} onPress={() => { setCollectorType(type); setHandoverConfirmed(false); }} />
              ))}
              {collectorType === "Customer" ? (
                <Text style={styles.description}>Collector: {customer?.name || "Registered customer"}</Text>
              ) : (
                <TextInput style={styles.input} placeholder="Representative's full name" accessibilityLabel="Authorized representative full name" value={collectorName}
                  maxLength={150} editable={!saving} onChangeText={value => { setCollectorName(value); setHandoverConfirmed(false); }} />
              )}
              {qrVerified ? (
                <Notice type="success" text="QR Ticket Verified: the scanned ticket matches this order." />
              ) : qrPayload ? (
                <Text style={styles.description}>QR ticket does not match. Manual verification is required.</Text>
              ) : null}
              <Text style={styles.description}>Verification Method</Text>
              { (qrVerified ? ["QR Code", "Manual"] : ["Manual"]).map(method => (
                <ActionButton key={method} title={method} secondary={verificationMethod !== method}
                  icon={verificationMethod === method ? "radio-button-on" : "radio-button-off"}
                  disabled={saving} onPress={() => { setVerificationMethod(method); setHandoverConfirmed(false); }} />
              ))}
              <Text style={styles.description}>Confirm the collector in person. A QR ticket identifies the order, not the collector.</Text>
              <TextInput style={styles.input} placeholder="Remarks (optional)" accessibilityLabel="Optional laundry release remarks" value={releaseRemarks}
                onChangeText={setReleaseRemarks} maxLength={500} multiline editable={!saving} />
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: handoverConfirmed }}
                disabled={saving} onPress={() => setHandoverConfirmed(v => !v)}
                style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Ionicons name={handoverConfirmed ? "checkbox" : "square-outline"} size={25} color={C.blue} />
                <Text style={[styles.description, { flex: 1 }]}>I confirm the correct laundry has been handed over to the verified collector.</Text>
              </Pressable>
              <ActionButton title={saving ? "Saving..." : "Confirm Release"} icon="checkmark-circle-outline" success
                disabled={saving || !handoverConfirmed || !releaseEligibility.canRelease || (collectorType !== "Customer" && !collectorName.trim())}
                onPress={confirmRelease} />
              <ActionButton title="Cancel" secondary disabled={saving} onPress={() => setReleaseModal(false)} />
            </ScrollView>
          </View>
        </View>
      </Modal>
      {/* PICKUP SCHEDULE MODAL */}

      <Modal
        visible={pickupModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!saving) {
            setPickupModal(false);
            setPickerMode(null);
          }
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Update Pickup Schedule
              </Text>

              <Pressable
                disabled={saving}
                onPress={() => {
                  setPickupModal(false);
                  setPickerMode(null);
                }}
              >
                <Ionicons
                  name="close"
                  size={25}
                  color={C.muted}
                />
              </Pressable>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: 10 }}
            >
              <Text style={styles.description}>
                Select the new expected pickup date and time.
              </Text>

              <Text style={styles.inputLabel}>
                Pickup Date
              </Text>

              <Pressable
                style={styles.dateButton}
                disabled={saving}
                onPress={() => setPickerMode("date")}
              >
                <Ionicons
                  name="calendar-outline"
                  size={21}
                  color={C.blue}
                />

                <Text style={styles.dateText}>
                  {pickupDate.toLocaleDateString("en-PH", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })}
                </Text>
              </Pressable>

              <Text style={styles.inputLabel}>
                Pickup Time
              </Text>

              <Pressable
                style={styles.dateButton}
                disabled={saving}
                onPress={() => setPickerMode("time")}
              >
                <Ionicons
                  name="time-outline"
                  size={21}
                  color={C.blue}
                />

                <Text style={styles.dateText}>
                  {pickupDate.toLocaleTimeString("en-PH", {
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </Text>
              </Pressable>

              {!!pickerMode && (
                <>
                  <DateTimePicker
                    value={pickupDate}
                    mode={pickerMode}
                    display={
                      Platform.OS === "ios"
                        ? "spinner"
                        : "default"
                    }
                    minimumDate={
                      pickerMode === "date"
                        ? new Date()
                        : undefined
                    }
                    onChange={onPickupPickerChange}
                  />

                  {Platform.OS === "ios" && (
                    <ActionButton
                      title="Done"
                      secondary
                      onPress={() => setPickerMode(null)}
                    />
                  )}
                </>
              )}

              <ActionButton
                title={
                  saving
                    ? "Saving..."
                    : "Save Pickup Schedule"
                }
                icon="checkmark-circle-outline"
                disabled={saving}
                onPress={savePickup}
              />

              <ActionButton
                title="Cancel"
                secondary
                disabled={saving}
                onPress={() => {
                  setPickupModal(false);
                  setPickerMode(null);
                }}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* DELAY MANAGEMENT MODAL */}

      <Modal
        visible={delayModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!saving) {
            setDelayModal(false);
            setDelayPickerMode(null);
          }
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Record Laundry Delay
              </Text>

              <Pressable
                disabled={saving}
                onPress={() => {
                  setDelayModal(false);
                  setDelayPickerMode(null);
                }}
              >
                <Ionicons
                  name="close"
                  size={25}
                  color={C.muted}
                />
              </Pressable>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: 10 }}
            >
              <Text style={styles.description}>
                Provide the reason for the delay and a
                revised pickup schedule.
              </Text>

              <Text style={styles.inputLabel}>
                Delay Reason
              </Text>

              <TextInput
                style={[styles.input, styles.multiline]}
                value={delayReason}
                onChangeText={setDelayReason}
                placeholder="Enter reason for the delay..." accessibilityLabel="Reason for laundry processing delay"
                placeholderTextColor={C.muted}
                multiline
                editable={!saving}
              />

              <Text style={styles.inputLabel}>
                Revised Pickup Date
              </Text>

              <Pressable
                style={styles.dateButton}
                disabled={saving}
                onPress={() => setDelayPickerMode("date")}
              >
                <Ionicons
                  name="calendar-outline"
                  size={21}
                  color={C.blue}
                />

                <Text style={styles.dateText}>
                  {delayPickup.toLocaleDateString("en-PH", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })}
                </Text>
              </Pressable>

              <Text style={styles.inputLabel}>
                Revised Pickup Time
              </Text>

              <Pressable
                style={styles.dateButton}
                disabled={saving}
                onPress={() => setDelayPickerMode("time")}
              >
                <Ionicons
                  name="time-outline"
                  size={21}
                  color={C.blue}
                />

                <Text style={styles.dateText}>
                  {delayPickup.toLocaleTimeString("en-PH", {
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </Text>
              </Pressable>

              {!!delayPickerMode && (
                <>
                  <DateTimePicker
                    value={delayPickup}
                    mode={delayPickerMode}
                    display={
                      Platform.OS === "ios"
                        ? "spinner"
                        : "default"
                    }
                    minimumDate={
                      delayPickerMode === "date"
                        ? new Date()
                        : undefined
                    }
                    onChange={onDelayPickerChange}
                  />

                  {Platform.OS === "ios" && (
                    <ActionButton
                      title="Done"
                      secondary
                      onPress={() => setDelayPickerMode(null)}
                    />
                  )}
                </>
              )}

              <ActionButton
                title={
                  saving
                    ? "Saving..."
                    : "Save Delay Information"
                }
                icon="checkmark-circle-outline"
                disabled={saving || !delayReason.trim()}
                onPress={saveDelay}
              />

              <ActionButton
                title="Cancel"
                secondary
                disabled={saving}
                onPress={() => {
                  setDelayModal(false);
                  setDelayPickerMode(null);
                }}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* FULL PHOTO PREVIEW MODAL */}

      <Modal
        visible={Boolean(photoModal)}
        animationType="fade"
        presentationStyle="fullScreen"
        onRequestClose={closePhotoPreview}
      >
        <View style={styles.fullPhotoScreen}>
          <View style={styles.fullPhotoHeader}>
            <Text
              style={styles.fullPhotoTitle}
              numberOfLines={2}
            >
              {photoModal?.title || "Photo Preview"}
            </Text>

            <Pressable
              style={styles.fullPhotoClose}
              onPress={closePhotoPreview}
            >
              <Ionicons
                name="close"
                size={28}
                color={C.white}
              />
            </Pressable>
          </View>

          {fullPhotoError ? (
            <View style={styles.fullPhotoEmpty}>
              <Ionicons
                name="image-outline"
                size={55}
                color="#94A3B8"
              />

              <Text style={styles.fullPhotoError}>
                Unable to load this image.
              </Text>

              <Text style={styles.fullPhotoError}>
                The file may no longer be available on
                this device.
              </Text>
            </View>
          ) : (
            !!photoModal?.uri && (
              <Image
                source={{ uri: photoModal.uri }}
                style={styles.fullPhotoImage}
                resizeMode="contain"
                onError={() => setFullPhotoError(true)}
              />
            )
          )}
        </View>
      </Modal>
    </View>
  );
}

// ========================================
// STYLES
// ========================================

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: C.bg,
  },

  centerScreen: {
    flex: 1,
    backgroundColor: C.bg,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    gap: 14,
  },

  loadingText: {
    fontSize: 14,
    color: C.muted,
  },

  centerText: {
    color: C.muted,
    textAlign: "center",
    fontSize: 14,
    lineHeight: 21,
  },

  errorTitle: {
    fontSize: 21,
    fontWeight: "800",
    color: C.text,
  },

  topBar: {
    backgroundColor: C.white,
    paddingHorizontal: 16,
    paddingTop: Platform.OS === "ios" ? 55 : 42,
    paddingBottom: 14,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    gap: 12,
  },

  topBarTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: "800",
    color: C.text,
  },

  iconButton: {
    width: themeSizes.touchTarget,
    height: themeSizes.touchTarget,
    borderRadius: themeRadius.md,
    backgroundColor: themeColors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },

  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 16,
  },

  hero: {
    backgroundColor: C.blue,
    borderRadius: 22,
    padding: 20,
    gap: 15,
  },

  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  heroIcon: {
    width: 54,
    height: 54,
    borderRadius: 17,
    backgroundColor: "#FFFFFF25",
    alignItems: "center",
    justifyContent: "center",
  },

  heroText: {
    flex: 1,
  },

  heroLabel: {
    color: "#DBEAFE",
    fontSize: 12,
    fontWeight: "600",
  },

  heroId: {
    color: C.white,
    fontSize: 21,
    fontWeight: "800",
    marginTop: 4,
  },

  heroCustomer: {
    color: C.white,
    fontSize: 18,
    fontWeight: "700",
  },

  heroBadges: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    backgroundColor: C.white,
    borderRadius: 12,
    padding: 10,
  },

  heroBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: "#FFFFFF40",
  },

  heroAmount: {
    fontSize: 27,
    fontWeight: "800",
    color: C.white,
    marginTop: 4,
  },

  heroQueue: {
    fontSize: 18,
    fontWeight: "700",
    color: C.white,
    marginTop: 4,
  },

  card: {
    backgroundColor: themeColors.surface,
    borderWidth: 1,
    borderColor: themeColors.border,
    borderRadius: themeRadius.lg,
    padding: 16,
    gap: 12,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginBottom: 3,
  },

  sectionTitle: {
    flex: 1,
    color: C.text,
    fontSize: 17,
    fontWeight: "800",
  },

  subheading: {
    fontSize: 15,
    fontWeight: "800",
    color: C.text,
  },

  detailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 7,
  },

  detailContent: {
    minWidth: 0,
    flex: 1,
    gap: 4,
  },

  detailLabel: {
    color: C.muted,
    fontSize: 12,
    fontWeight: "500",
  },

  detailValue: {
    color: C.text,
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
  },

  description: {
    color: C.muted,
    fontSize: 13,
    lineHeight: 20,
  },

  smallText: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 18,
  },

  actionButton: {
    minHeight: 46,
    borderRadius: themeRadius.md,
    borderWidth: 1,
    paddingHorizontal: 15,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },

  actionText: {
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center",
    flexShrink: 1,
  },

  badge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 20,
  },

  badgeDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },

  badgeText: {
    fontSize: 12,
    fontWeight: "700",
  },

  notice: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 9,
  },

  noticeText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 19,
    fontWeight: "500",
  },

  divider: {
    height: 1,
    backgroundColor: C.gray,
    marginVertical: 4,
  },

  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 5,
  },

  summaryLabel: {
    flex: 1,
    color: C.muted,
    fontSize: 13,
    fontWeight: "500",
  },

  summaryValue: {
    flexShrink: 1,
    textAlign: "right",
    color: C.text,
    fontSize: 14,
    fontWeight: "700",
  },

  totalLabel: {
    color: C.text,
    fontSize: 16,
    fontWeight: "800",
  },

  totalValue: {
    color: C.blue,
    fontSize: 23,
    fontWeight: "800",
  },

  inputLabel: {
    color: C.text,
    fontSize: 13,
    fontWeight: "700",
    marginTop: 4,
  },

  input: {
    minHeight: themeSizes.inputHeight,
    borderRadius: themeRadius.md,
    borderWidth: 1,
    borderColor: themeColors.border,
    paddingHorizontal: 13,
    paddingVertical: 12,
    color: C.text,
    backgroundColor: themeColors.primarySoft,
    fontSize: 14,
  },

  multiline: {
    minHeight: 100,
    textAlignVertical: "top",
  },

  readOnlyBox: {
    backgroundColor: C.bg,
    padding: 13,
    borderRadius: 12,
  },

  errorText: {
    color: C.red,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "500",
  },

  // ========================================
  // ORDER QR TICKET STYLES
  // ========================================

  orderTicket: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: C.gray,
    borderRadius: 18,
    padding: 16,
    alignItems: "center",
    gap: 10,
  },

  ticketLogo: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: C.blueLight,
    alignItems: "center",
    justifyContent: "center",
  },

  ticketBrand: {
    color: C.blue,
    fontSize: 25,
    fontWeight: "800",
  },

  ticketCaption: {
    fontSize: 10,
    fontWeight: "700",
    color: C.muted,
    letterSpacing: 1.5,
    textAlign: "center",
  },

  ticketQR: {
    backgroundColor: C.white,
    borderRadius: 12,
    padding: 4,
    marginVertical: 10,
    alignItems: "center",
    justifyContent: "center",
  },

  ticketOrderId: {
    color: C.text,
    fontSize: 23,
    fontWeight: "800",
    textAlign: "center",
  },

  ticketBadges: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 7,
  },

  ticketSeparator: {
    width: "100%",
    borderBottomWidth: 1,
    borderColor: "#CBD5E1",
    borderStyle: "dashed",
    marginVertical: 8,
  },

  ticketDetails: {
    width: "100%",
    gap: 5,
  },

  ticketInstruction: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 19,
    textAlign: "center",
  },

  ticketDisclaimer: {
    color: C.blue,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    textAlign: "center",
    marginTop: 5,
  },

  ticketModal: {
    flex: 1,
    backgroundColor: C.bg,
  },

  ticketModalContent: {
    padding: 20,
    paddingBottom: 40,
    flexGrow: 1,
    justifyContent: "center",
    gap: 16,
  },

  // ========================================
  // PAYMENT STYLES
  // ========================================

  paymentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },

  paymentMethod: {
    fontSize: 20,
    fontWeight: "800",
    color: C.text,
    marginTop: 5,
  },

  paymentSummary: {
    backgroundColor: C.bg,
    borderRadius: 14,
    padding: 14,
    gap: 5,
  },

  methodRow: {
    flexDirection: "row",
    gap: 10,
  },

  methodOption: {
    flex: 1,
    minHeight: 90,
    borderWidth: 1,
    borderColor: C.gray,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.white,
    padding: 12,
    gap: 6,
  },

  methodSelected: {
    backgroundColor: C.bg,
    borderColor: C.blue,
    borderWidth: 2,
  },

  methodText: {
    color: C.muted,
    fontSize: 14,
    fontWeight: "700",
  },

  paymentForm: {
    borderTopWidth: 1,
    borderTopColor: C.gray,
    paddingTop: 16,
    marginTop: 4,
    gap: 12,
  },

  changeBox: {
    backgroundColor: C.greenLight,
    borderRadius: 12,
    padding: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  changeLabel: {
    color: C.green,
    fontSize: 14,
    fontWeight: "700",
  },

  changeValue: {
    color: C.green,
    fontSize: 23,
    fontWeight: "800",
  },

  qrContainer: {
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.white,
    borderRadius: 16,
    padding: 15,
    alignItems: "center",
    gap: 9,
  },

  qrImage: {
    width: 220,
    height: 220,
    maxWidth: "100%",
    backgroundColor: C.white,
  },

  qrAccount: {
    color: C.text,
    fontSize: 17,
    fontWeight: "800",
    textAlign: "center",
  },

  qrNumber: {
    color: C.muted,
    fontSize: 15,
    fontWeight: "600",
  },

  qrAmount: {
    color: C.blue,
    fontSize: 27,
    fontWeight: "800",
    marginVertical: 5,
  },

  uploadBox: {
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: C.blue,
    borderRadius: 14,
    backgroundColor: C.bg,
    minHeight: 140,
    padding: 20,
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },

  uploadTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: C.blue,
    textAlign: "center",
  },

  proofImage: {
    width: "100%",
    height: 260,
    borderRadius: 12,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: C.gray,
  },

  paidBanner: {
    backgroundColor: C.greenLight,
    padding: 14,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  paidTitle: {
    color: C.green,
    fontSize: 16,
    fontWeight: "800",
  },

  paidDescription: {
    color: C.green,
    fontSize: 12,
    marginTop: 4,
    lineHeight: 18,
  },

  // ========================================
  // HISTORY STYLES
  // ========================================

  historyItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 11,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.gray,
  },

  historyIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: C.blueLight,
    justifyContent: "center",
    alignItems: "center",
  },

  historyContent: {
    flex: 1,
    gap: 5,
  },

  historyTitle: {
    fontSize: 14,
    color: C.text,
    fontWeight: "700",
  },

  historyMeta: {
    color: C.muted,
    fontSize: 11,
    lineHeight: 16,
  },

  historyDetails: {
    color: C.text,
    fontSize: 12,
    lineHeight: 19,
  },

  linkText: {
    color: C.blue,
    fontSize: 13,
    fontWeight: "700",
    marginTop: 5,
  },

  // ========================================
  // LAUNDRY PROGRESS STYLES
  // ========================================

  progressList: {
    paddingTop: 8,
  },

  progressRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 13,
  },

  progressRail: {
    width: 32,
    alignItems: "center",
  },

  progressCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: C.gray,
    justifyContent: "center",
    alignItems: "center",
  },

  progressCompleted: {
    backgroundColor: C.green,
  },

  progressActive: {
    backgroundColor: C.blue,
  },

  progressNumber: {
    color: C.muted,
    fontSize: 12,
    fontWeight: "700",
  },

  progressLine: {
    width: 3,
    height: 32,
    backgroundColor: C.gray,
  },

  progressContent: {
    flex: 1,
    paddingTop: 2,
    paddingBottom: 14,
    gap: 4,
  },

  progressTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: C.muted,
  },

  listRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingVertical: 5,
  },

  listText: {
    flexShrink: 1,
    fontSize: 14,
    lineHeight: 21,
    color: C.text,
  },

  // ========================================
  // PHOTO DOCUMENTATION STYLES
  // ========================================

  photoSummary: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  photoProgress: {
    height: 7,
    borderRadius: 8,
    backgroundColor: C.gray,
    overflow: "hidden",
    marginBottom: 5,
  },

  photoProgressFill: {
    height: "100%",
    backgroundColor: C.blue,
    borderRadius: 8,
  },

  photoCard: {
    borderWidth: 1,
    borderColor: themeColors.border,
    borderRadius: 14,
    padding: 13,
    gap: 10,
  },

  photoHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  photoTitle: {
    flex: 1,
    color: C.text,
    fontSize: 14,
    fontWeight: "700",
  },

  photo: {
    width: "100%",
    height: 210,
    borderRadius: 12,
    backgroundColor: C.bg,
  },

  emptyPhoto: {
    height: 125,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: C.border,
    backgroundColor: C.bg,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },

  emptyPhotoText: {
    color: C.muted,
    fontSize: 12,
    fontWeight: "500",
  },

  savingBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    backgroundColor: C.blueLight,
    borderRadius: 12,
  },

  savingText: {
    color: C.blue,
    fontSize: 13,
    fontWeight: "600",
  },

  footer: {
    color: C.muted,
    textAlign: "center",
    fontSize: 11,
    marginTop: 5,
    marginBottom: 15,
  },

  // ========================================
  // MODAL STYLES
  // ========================================

  modalBackdrop: {
    flex: 1,
    backgroundColor: "#0F172A99",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },

  modalCard: {
    width: "100%",
    maxWidth: 450,
    maxHeight: "90%",
    backgroundColor: themeColors.surface,
    borderRadius: 22,
    padding: 20,
    gap: 12,
  },

  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    marginBottom: 8,
  },

  modalTitle: {
    flex: 1,
    color: C.text,
    fontSize: 19,
    fontWeight: "800",
  },

  dateButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    backgroundColor: themeColors.primarySoft,
    borderWidth: 1,
    borderColor: themeColors.border,
    borderRadius: themeRadius.md,
    marginVertical: 6,
  },

  dateText: {
    flex: 1,
    color: C.text,
    fontSize: 14,
    fontWeight: "600",
  },

  // ========================================
  // FULL PHOTO PREVIEW STYLES
  // ========================================

  fullPhotoScreen: {
    flex: 1,
    backgroundColor: "#000000",
  },

  fullPhotoHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingTop: Platform.OS === "ios" ? 60 : 40,
    paddingBottom: 15,
    backgroundColor: "#111827",
    gap: 12,
  },

  fullPhotoTitle: {
    flex: 1,
    color: C.white,
    fontSize: 16,
    fontWeight: "700",
  },

  fullPhotoClose: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#FFFFFF20",
    alignItems: "center",
    justifyContent: "center",
  },

  fullPhotoImage: {
    flex: 1,
    width: "100%",
  },

  fullPhotoEmpty: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 25,
    gap: 12,
  },

  fullPhotoError: {
    color: "#CBD5E1",
    fontSize: 14,
    textAlign: "center",
    lineHeight: 21,
  },
});