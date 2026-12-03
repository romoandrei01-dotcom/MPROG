import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import {
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { getSession } from "../../utils/auth";

import LoadingState from "../../components/LoadingState";
import StatusBadge from "../../components/StatusBadge";

import {
  colors as themeColors,
  radius as themeRadius,
  sizes as themeSizes,
} from "../../constants/theme";

import {
  canReleaseOrder,
  getCustomers,
  getEffectivePickup,
  getOrderById,
  getOrderDelayInfo,
  getOrderPayment,
  getOrderReleaseInfo,
  getOrders,
  getOrderTotal,
  getServices,
  initializeData,
  normalizeQueue,
} from "../../utils/storage";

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
  greenLight: "#ECFDF5",
  amber: "#B45309",
  amberLight: "#FFFBEB",
  red: "#DC2626",
  redLight: "#FEF2F2",
  gray: "#E2E8F0",
};

// ========================================
// FILTER OPTIONS
// ========================================

const STATUSES = [
  "All",
  "Pending",
  "Washing",
  "Drying",
  "Ironing",
  "Folding",
  "Ready for Pickup",
  "Completed",
];

const QUEUES = [
  "All",
  "Normal",
  "Priority",
  "Express",
];

const RELEASE_FILTERS = [
  "All",
  "Ready for Release",
  "Awaiting Payment",
  "Released",
  "Completed (Legacy)",
];

// ========================================
// HELPERS
// ========================================

function money(value) {
  const amount = Number(value || 0);

  return `₱${(
    Number.isFinite(amount) ? amount : 0
  ).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function sameId(a, b) {
  return (
    String(a ?? "").trim().toLowerCase() ===
    String(b ?? "").trim().toLowerCase()
  );
}

function displayStatus(status) {
  if (status === "Ready") {
    return "Ready for Pickup";
  }

  if (status === "Ongoing") {
    return "Ready for Pickup";
  }

  return status || "Unknown";
}

function statusColor(status) {
  const normalized = displayStatus(status);

  if (normalized === "Completed") {
    return C.muted;
  }

  if (normalized === "Ready for Pickup") {
    return C.green;
  }

  if (normalized === "Pending") {
    return C.amber;
  }

  return C.blue;
}

function formatDateTime(value) {
  if (!value) return "Not recorded";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not recorded";
  }

  return date.toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function isToday(value) {
  if (!value) return false;

  const date = new Date(value);
  const today = new Date();

  if (Number.isNaN(date.getTime())) {
    return false;
  }

  return (
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate()
  );
}

// ========================================
// RELEASE CLASSIFICATION
// ========================================

function getReleaseClassification(order) {
  const release = getOrderReleaseInfo(order);
  const eligibility = canReleaseOrder(order);
  const payment = getOrderPayment(order);

  const status = displayStatus(order.status);

  if (release.isReleased) {
    return {
      label: "Released",
      color: C.green,
      background: C.greenLight,
      icon: "shield-checkmark-outline",
      release,
      eligibility,
      payment,
    };
  }

  if (
    release.isLegacyCompleted ||
    status === "Completed"
  ) {
    return {
      label: "Completed (Legacy)",
      color: C.muted,
      background: "#F1F5F9",
      icon: "checkmark-done-outline",
      release,
      eligibility,
      payment,
    };
  }

  if (eligibility.canRelease) {
    return {
      label: "Ready for Release",
      color: C.green,
      background: C.greenLight,
      icon: "bag-check-outline",
      release,
      eligibility,
      payment,
    };
  }

  if (
    status === "Ready for Pickup" &&
    !eligibility.isPaid
  ) {
    return {
      label: "Awaiting Payment",
      color: C.amber,
      background: C.amberLight,
      icon: "wallet-outline",
      release,
      eligibility,
      payment,
    };
  }

  if (status === "Ready for Pickup") {
    return {
      label: "Release Unavailable",
      color: C.amber,
      background: C.amberLight,
      icon: "alert-circle-outline",
      release,
      eligibility,
      payment,
    };
  }

  return {
    label: "Not Ready for Release",
    color: C.muted,
    background: "#F1F5F9",
    icon: "time-outline",
    release,
    eligibility,
    payment,
  };
}

// ========================================
// REUSABLE COMPONENTS
// ========================================

function DetailLine({ icon, children }) {
  return (
    <View style={styles.detailLine}>
      <Ionicons
        name={icon}
        size={17}
        color={C.muted}
      />
      <Text style={styles.detailText}>
        {children}
      </Text>
    </View>
  );
}

function SummaryCard({
  label,
  value,
  icon,
  color = C.blue,
  onPress,
  active = false,
}) {
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      style={[
        styles.summaryCard,
        active && {
          borderColor: color,
          borderWidth: 2,
        },
      ]}
    >
      {!!icon && (
        <Ionicons
          name={icon}
          size={20}
          color={color}
        />
      )}

      <Text
        style={[
          styles.summaryValue,
          { color },
        ]}
      >
        {value}
      </Text>

      <Text style={styles.summaryLabel}>
        {label}
      </Text>
    </Pressable>
  );
}

function FilterChips({
  options,
  value,
  onChange,
}) {
  return (
    <FlatList
      horizontal
      data={options}
      keyExtractor={(item) => item}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.filterRow}
      renderItem={({ item }) => (
        <Pressable
          onPress={() => onChange(item)}
          style={[
            styles.filterChip,
            value === item &&
              styles.filterChipActive,
          ]}
        >
          <Text
            style={[
              styles.filterText,
              value === item &&
                styles.filterTextActive,
            ]}
          >
            {item}
          </Text>
        </Pressable>
      )}
    />
  );
}

function PaymentInformation({ payment }) {
  const paid = payment.isPaid;

  const pending = payment.isPending;

  const rejected = payment.isRejected;

  const color = paid
    ? C.green
    : rejected
    ? C.red
    : C.amber;

  const background = paid
    ? C.greenLight
    : rejected
    ? C.redLight
    : C.amberLight;

  const status = paid
    ? "Paid"
    : pending
    ? "Pending Verification"
    : rejected
    ? "Rejected"
    : "Unpaid";

  return (
    <View
      style={[
        styles.paymentBox,
        { backgroundColor: background },
      ]}
    >
      <View style={styles.paymentHeader}>
        <Ionicons
          name={
            paid
              ? "checkmark-circle-outline"
              : "wallet-outline"
          }
          size={20}
          color={color}
        />

        <Text
          style={[
            styles.paymentTitle,
            { color },
          ]}
        >
          Payment: {status}
        </Text>
      </View>

      <View style={styles.paymentRow}>
        <Text style={styles.paymentLabel}>
          Method
        </Text>

        <Text style={styles.paymentValue}>
          {payment.paymentMethod ||
            payment.method ||
            "Not selected"}
        </Text>
      </View>

      <View style={styles.paymentRow}>
        <Text style={styles.paymentLabel}>
          Amount Collected
        </Text>

        <Text style={styles.paymentValue}>
          {money(payment.collectedAmount)}
        </Text>
      </View>

      <View style={styles.paymentRow}>
        <Text style={styles.paymentLabel}>
          Remaining Balance
        </Text>

        <Text
          style={[
            styles.paymentValue,
            { color },
          ]}
        >
          {money(payment.balance)}
        </Text>
      </View>
    </View>
  );
}

function ReleaseInformation({
  classification,
}) {
  const {
    label,
    color,
    background,
    icon,
    release,
    eligibility,
  } = classification;

  return (
    <View
      style={[
        styles.releaseBox,
        { backgroundColor: background },
      ]}
    >
      <View style={styles.releaseHeading}>
        <Ionicons
          name={icon}
          size={21}
          color={color}
        />

        <Text
          style={[
            styles.releaseTitle,
            { color },
          ]}
        >
          {label}
        </Text>
      </View>

      {release.isReleased ? (
        <>
          <View style={styles.releaseDivider} />

          <Text style={styles.releaseText}>
            Collected by:{" "}
            {release.collectorName ||
              "Not recorded"}
          </Text>

          <Text style={styles.releaseText}>
            Collector type:{" "}
            {release.collectorType ||
              "Not recorded"}
          </Text>

          <Text style={styles.releaseText}>
            Released on:{" "}
            {formatDateTime(
              release.releasedAt
            )}
          </Text>

          <Text style={styles.releaseText}>
            Released by:{" "}
            {release.releasedByName ||
              "Staff/Admin"}
          </Text>

          <View style={styles.verificationBadge}>
            <Ionicons
              name={
                release.verificationMethod ===
                "QR Code"
                  ? "qr-code-outline"
                  : "person-check-outline"
              }
              size={17}
              color={C.green}
            />

            <Text style={styles.verificationText}>
              {release.verificationMethod ===
              "QR Code"
                ? "QR Code Verified"
                : release.verificationMethod ===
                  "Manual"
                ? "Manually Verified"
                : "Verification not recorded"}
            </Text>
          </View>
        </>
      ) : label === "Completed (Legacy)" ? (
        <Text style={styles.releaseText}>
          This order was completed before
          release verification was introduced.
        </Text>
      ) : eligibility.canRelease ? (
        <Text style={styles.releaseText}>
          Laundry is ready and payment is
          complete. Open the order to confirm
          physical handover.
        </Text>
      ) : (
        <Text style={styles.releaseText}>
          {eligibility.reason ||
            "Release requirements have not been met."}
        </Text>
      )}
    </View>
  );
}

// ========================================
// STAFF ORDERS SCREEN
// ========================================

export default function StaffOrdersScreen() {
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [services, setServices] = useState([]);

  const [session, setSession] = useState(null);

  const [search, setSearch] = useState("");

  const [statusFilter, setStatusFilter] =
    useState("All");

  const [queueFilter, setQueueFilter] =
    useState("All");

  const [releaseFilter, setReleaseFilter] =
    useState("All");

  const [releasedTodayOnly, setReleasedTodayOnly] =
    useState(false);

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] =
    useState("");

  const [manualModal, setManualModal] =
    useState(false);

  const [manualOrderId, setManualOrderId] =
    useState("");

  const [lookupLoading, setLookupLoading] =
    useState(false);

  const [lookupError, setLookupError] =
    useState("");

  const lookupLock = useRef(false);
  const refreshLock = useRef(false);
  const navigationLock = useRef(false);
  const requestVersion = useRef(0);

  // ======================================
  // LOAD DATA
  // ======================================

  const loadData = useCallback(async () => {
    const version = ++requestVersion.current;

    try {
      setError("");

      const currentSession =
        await getSession();

      if (
        version !== requestVersion.current
      ) {
        return;
      }

      const role = String(
        currentSession?.role || ""
      ).toLowerCase();

      if (
        role !== "admin" &&
        role !== "staff"
      ) {
        setSession(null);
        setOrders([]);
        setCustomers([]);
        setServices([]);

        setError(
          "You are not authorized to access laundry orders."
        );

        return;
      }

      setSession(currentSession);

      await initializeData();

      const [
        orderData,
        customerData,
        serviceData,
      ] = await Promise.all([
        getOrders(),
        getCustomers(),
        getServices(),
      ]);

      if (
        version !== requestVersion.current
      ) {
        return;
      }

      setOrders(
        Array.isArray(orderData)
          ? orderData
          : []
      );

      setCustomers(
        Array.isArray(customerData)
          ? customerData
          : []
      );

      setServices(
        Array.isArray(serviceData)
          ? serviceData
          : []
      );
    } catch (err) {
      if (
        version === requestVersion.current
      ) {
        setError(
          err?.message ||
            "Unable to load orders."
        );
      }
    } finally {
      if (
        version === requestVersion.current
      ) {
        setLoading(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      navigationLock.current = false;

      loadData();

      return () => {
        requestVersion.current += 1;
      };
    }, [loadData])
  );

  async function refresh() {
    if (refreshLock.current) {
      return;
    }

    refreshLock.current = true;
    setRefreshing(true);

    try {
      await loadData();
    } finally {
      refreshLock.current = false;
      setRefreshing(false);
    }
  }

  // ======================================
  // AUTHORIZATION
  // ======================================

  const role = String(
    session?.role || ""
  ).toLowerCase();

  const canAccess =
    role === "admin" ||
    role === "staff";

  // ======================================
  // CUSTOMER AND SERVICE LOOKUP
  // ======================================

  const getCustomer = useCallback(
    (order) =>
      customers.find((item) =>
        sameId(
          item.id,
          order.customerId
        )
      ),
    [customers]
  );

  const getService = useCallback(
    (order) =>
      services.find((item) =>
        sameId(
          item.id,
          order.serviceId
        )
      ),
    [services]
  );

  // ======================================
  // RELEASE CLASSIFICATIONS
  // ======================================

  const classifiedOrders = useMemo(
    () =>
      orders.map((order) => ({
        order,
        classification:
          getReleaseClassification(order),
      })),
    [orders]
  );

  // ======================================
  // SEARCH AND FILTERS
  // ======================================

  const filteredOrders = useMemo(() => {
    const query =
      search.trim().toLowerCase();

    return classifiedOrders
      .filter(({ order, classification }) => {
        const customer =
          getCustomer(order);

        const service =
          getService(order);

        const release =
          classification.release;

        const searchable = [
          order.id,
          `#${order.id}`,
          order.customerId,
          order.customerName,
          customer?.name,
          customer?.phone,
          customer?.contactNumber,
          service?.name,
          order.serviceName,
          displayStatus(order.status),
          classification.label,
          release.collectorName,
          release.collectorType,
          release.releasedByName,
          release.verificationMethod,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        const matchesSearch =
          !query ||
          searchable.includes(query);

        const matchesStatus =
          statusFilter === "All" ||
          displayStatus(order.status) ===
            statusFilter;

        const matchesQueue =
          queueFilter === "All" ||
          normalizeQueue(
            order.priority ?? order.queue
          ) === queueFilter;

        const matchesRelease =
          releaseFilter === "All" ||
          classification.label ===
            releaseFilter;

        const matchesDate =
          !releasedTodayOnly ||
          (
            release.isReleased &&
            isToday(release.releasedAt)
          );

        return (
          matchesSearch &&
          matchesStatus &&
          matchesQueue &&
          matchesRelease &&
          matchesDate
        );
      })
      .sort((a, b) => {
        const aTime = Date.parse(
          a.order.createdAt || ""
        ) || 0;

        const bTime = Date.parse(
          b.order.createdAt || ""
        ) || 0;

        return bTime - aTime;
      })
      .map(({ order }) => order);
  }, [
    classifiedOrders,
    search,
    statusFilter,
    queueFilter,
    releaseFilter,
    releasedTodayOnly,
    getCustomer,
    getService,
  ]);

  // ======================================
  // ORDER SUMMARY
  // ======================================

  const summary = useMemo(() => {
    return {
      total: orders.length,

      pending: orders.filter(
        (item) =>
          displayStatus(item.status) ===
          "Pending"
      ).length,

      processing: orders.filter((item) =>
        [
          "Washing",
          "Drying",
          "Ironing",
          "Folding",
        ].includes(
          displayStatus(item.status)
        )
      ).length,

      ready: orders.filter(
        (item) =>
          displayStatus(item.status) ===
          "Ready for Pickup"
      ).length,

      completed: orders.filter(
        (item) =>
          displayStatus(item.status) ===
          "Completed"
      ).length,

      readyForRelease:
        classifiedOrders.filter(
          ({ classification }) =>
            classification.eligibility
              .canRelease
        ).length,

      awaitingPayment:
        classifiedOrders.filter(
          ({ classification }) =>
            classification.label ===
            "Awaiting Payment"
        ).length,

      released:
        classifiedOrders.filter(
          ({ classification }) =>
            classification.release
              .isReleased
        ).length,

      releasedToday:
        classifiedOrders.filter(
          ({ classification }) =>
            classification.release.isReleased &&
            isToday(
              classification.release.releasedAt
            )
        ).length,

      legacyCompleted:
        classifiedOrders.filter(
          ({ classification }) =>
            classification.label ===
            "Completed (Legacy)"
        ).length,
    };
  }, [orders, classifiedOrders]);

  // ======================================
  // FILTER ACTIONS
  // ======================================

  function clearFilters() {
    setSearch("");
    setStatusFilter("All");
    setQueueFilter("All");
    setReleaseFilter("All");
    setReleasedTodayOnly(false);
  }

  function selectReleaseFilter(value) {
    setStatusFilter("All");
    setReleaseFilter(value);
    setReleasedTodayOnly(false);
  }

  function selectSummaryRelease(
    value,
    todayOnly = false
  ) {
    clearFilters();
    setReleaseFilter(value);
    setReleasedTodayOnly(todayOnly);
  }

  function selectSummaryStatus(value) {
    clearFilters();
    setStatusFilter(value);
  }

  const hasFilters =
    search.trim() !== "" ||
    statusFilter !== "All" ||
    queueFilter !== "All" ||
    releaseFilter !== "All" ||
    releasedTodayOnly;

  // ======================================
  // NAVIGATION
  // ======================================

  function handleBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace(
        role === "admin"
          ? "/admin"
          : "/staff"
      );
    }
  }

  function openOrder(order) {
    if (
      !canAccess ||
      !order?.id ||
      navigationLock.current
    ) {
      return;
    }

    navigationLock.current = true;

    try {
      router.push({
        pathname: "/orders/[id]",
        params: {
          id: String(order.id),
        },
      });
    } catch (err) {
      navigationLock.current = false;

      Alert.alert(
        "Unable to Open Order",
        err?.message ||
          "Please try again."
      );
    }
  }

  // ======================================
  // QR SCANNER
  // ======================================

  function openScanner() {
    if (
      !canAccess ||
      navigationLock.current ||
      lookupLoading
    ) {
      return;
    }

    navigationLock.current = true;

    try {
      router.push("/staff/scan-order");
    } catch (err) {
      navigationLock.current = false;

      Alert.alert(
        "Scanner Unavailable",
        err?.message ||
          "Unable to open the QR scanner."
      );
    }
  }

  // ======================================
  // MANUAL ORDER LOOKUP
  // ======================================

  function openManualLookup() {
    if (
      !canAccess ||
      lookupLoading ||
      navigationLock.current
    ) {
      return;
    }

    setManualOrderId("");
    setLookupError("");
    setManualModal(true);
  }

  function closeManualLookup() {
    if (lookupLock.current) {
      return;
    }

    setManualModal(false);
    setManualOrderId("");
    setLookupError("");
  }

  async function findOrderManually() {
    if (
      lookupLock.current ||
      navigationLock.current
    ) {
      return;
    }

    const cleanId = manualOrderId
      .trim()
      .replace(/^#\s*/, "");

    if (!cleanId) {
      setLookupError(
        "Please enter a valid order ID."
      );
      return;
    }

    lookupLock.current = true;
    setLookupLoading(true);
    setLookupError("");

    try {
      const currentSession =
        await getSession();

      const currentRole = String(
        currentSession?.role || ""
      ).toLowerCase();

      if (
        currentRole !== "admin" &&
        currentRole !== "staff"
      ) {
        throw new Error(
          "You are not authorized to retrieve orders."
        );
      }

      const foundOrder =
        await getOrderById(cleanId);

      if (!foundOrder) {
        throw new Error(
          `Order #${cleanId} was not found on this device. Please check the order ID and try again.`
        );
      }

      setManualModal(false);
      setManualOrderId("");
      setLookupError("");

      openOrder(foundOrder);
    } catch (err) {
      setLookupError(
        err?.message ||
          "Unable to retrieve the order."
      );
    } finally {
      lookupLock.current = false;
      setLookupLoading(false);
    }
  }

  // ======================================
  // RENDER ORDER CARD
  // ======================================

  function renderOrder({ item }) {
    const customer = getCustomer(item);
    const service = getService(item);

    const status =
      displayStatus(item.status);

    const color =
      statusColor(item.status);

    const delay =
      getOrderDelayInfo(item);

    const classification =
      getReleaseClassification(item);

    const {
      release,
      eligibility,
      payment,
    } = classification;

    const isCompleted =
      status === "Completed";

    const isReady =
      status === "Ready for Pickup";

    const hasPhoto =
      isCompleted &&
      Boolean(
        String(
          item.completionPhotoUri || ""
        ).trim()
      );

    const showDelay =
      !isCompleted &&
      !isReady &&
      delay.isDelayed;

    return (
      <View style={styles.orderCard}>
        <Pressable
          onPress={() => openOrder(item)}
          style={({ pressed }) => [
            pressed && { opacity: 0.85 },
          ]}
        >
          <View style={styles.cardHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.orderId}>
                Order #{item.id}
              </Text>

              <Text style={styles.customerName}>
                {customer?.name ||
                  item.customerName ||
                  "Unknown Customer"}
              </Text>

              <Text style={styles.customerId}>
                ID: {item.customerId}
              </Text>
            </View>

            <StatusBadge
              status={status}
              label={status}
              tone={
                status === "Completed"
                  ? "gray"
                  : status === "Ready for Pickup"
                    ? "green"
                    : status === "Pending"
                      ? "amber"
                      : "blue"
              }
              size="small"
              style={{
                flexShrink: 1,
                maxWidth: "50%",
              }}
            />
          </View>

          <View style={styles.divider} />

          <DetailLine icon="shirt-outline">
            {service?.name ||
              item.serviceName ||
              "Unknown Service"}
          </DetailLine>

          <DetailLine icon="scale-outline">
            {item.weight ?? 0} kg
          </DetailLine>

          <DetailLine icon="layers-outline">
            {normalizeQueue(
              item.priority ?? item.queue
            )}{" "}
            Queue
          </DetailLine>

          <DetailLine icon="calendar-outline">
            Pickup:{" "}
            {getEffectivePickup(item) ||
              "Not specified"}
          </DetailLine>
        </Pressable>

        {/* DELAY INFORMATION */}

        {showDelay && (
          <View style={styles.warningBox}>
            <Ionicons
              name="alert-circle-outline"
              size={18}
              color={C.amber}
            />

            <View style={{ flex: 1 }}>
              <Text style={styles.warningTitle}>
                {delay.isOverdue
                  ? "Pickup Overdue"
                  : "Delay Recorded"}
              </Text>

              {!!delay.delayReason && (
                <Text style={styles.warningText}>
                  {delay.delayReason}
                </Text>
              )}
            </View>
          </View>
        )}

        {/* PAYMENT INFORMATION */}

        <PaymentInformation
          payment={payment}
        />

        {/* RELEASE INFORMATION */}

        {(isReady ||
          isCompleted ||
          release.isReleased) && (
          <ReleaseInformation
            classification={classification}
          />
        )}

        {/* COMPLETION PHOTO */}

        {isCompleted && (
          <View style={styles.photoSection}>
            <View style={styles.photoHeading}>
              <Ionicons
                name={
                  hasPhoto
                    ? "images-outline"
                    : "image-outline"
                }
                size={19}
                color={
                  hasPhoto
                    ? C.green
                    : C.muted
                }
              />

              <Text
                style={[
                  styles.photoTitle,
                  {
                    color: hasPhoto
                      ? C.green
                      : C.muted,
                  },
                ]}
              >
                {hasPhoto
                  ? "Completion Photo Uploaded"
                  : "No Completion Photo"}
              </Text>
            </View>

            {hasPhoto ? (
              <>
                <Image
                  source={{
                    uri: item.completionPhotoUri,
                  }}
                  style={styles.photoThumbnail}
                  resizeMode="cover"
                />

                <Text style={styles.photoInfo}>
                  Uploaded by:{" "}
                  {item.completionPhotoUploadedByName ||
                    "Staff/Admin"}
                </Text>
              </>
            ) : (
              <Text style={styles.photoInfo}>
                Open Order Details to upload
                photo proof of completion.
              </Text>
            )}
          </View>
        )}

        {/* ORDER TOTAL */}

        <View style={styles.cardFooter}>
          <View>
            <Text style={styles.totalLabel}>
              Total Amount
            </Text>

            <Text style={styles.totalValue}>
              {money(getOrderTotal(item))}
            </Text>
          </View>

          <Pressable
            style={styles.viewButton}
            onPress={() => openOrder(item)}
          >
            <Text style={styles.viewButtonText}>
              View Details
            </Text>

            <Ionicons
              name="chevron-forward"
              size={17}
              color={C.blue}
            />
          </Pressable>
        </View>

        {/* QUICK RELEASE ACTION */}

        {isReady &&
          !release.isReleased && (
            <>
              <Pressable
                disabled={
                  !eligibility.canRelease
                }
                onPress={() => openOrder(item)}
                style={[
                  styles.releaseButton,
                  !eligibility.canRelease &&
                    styles.releaseButtonDisabled,
                ]}
              >
                <Ionicons
                  name={
                    eligibility.canRelease
                      ? "bag-check-outline"
                      : "lock-closed-outline"
                  }
                  size={21}
                  color={
                    eligibility.canRelease
                      ? C.white
                      : C.muted
                  }
                />

                <Text
                  style={[
                    styles.releaseButtonText,
                    !eligibility.canRelease &&
                      {
                        color: C.muted,
                      },
                  ]}
                >
                  {eligibility.canRelease
                    ? "Release Laundry"
                    : "Release Unavailable"}
                </Text>
              </Pressable>

              {eligibility.canRelease && (
                <Text style={styles.releaseHint}>
                  Opens order details for
                  release confirmation.
                </Text>
              )}

              {!eligibility.canRelease &&
                !eligibility.isPaid && (
                  <Pressable
                    onPress={() =>
                      openOrder(item)
                    }
                    style={
                      styles.paymentAction
                    }
                  >
                    <Ionicons
                      name="wallet-outline"
                      size={18}
                      color={C.blue}
                    />

                    <Text
                      style={
                        styles.paymentActionText
                      }
                    >
                      Review Payment
                    </Text>
                  </Pressable>
                )}
            </>
          )}
      </View>
    );
  }

  // ======================================
  // LOADING SCREEN
  // ======================================

  if (loading) {
    return (
      <LoadingState
        title="Loading laundry orders..."
        description="Retrieving orders and processing updates."
        fullScreen
      />
    );
  }

  // ======================================
  // ACCESS RESTRICTION
  // ======================================

  if (!canAccess) {
    return (
      <View style={styles.center}>
        <Ionicons
          name="lock-closed-outline"
          size={54}
          color={C.red}
        />

        <Text style={styles.accessTitle}>
          Access Restricted
        </Text>

        <Text style={styles.accessDescription}>
          {error ||
            "Only authorized staff and administrators can access laundry orders."}
        </Text>

        <Pressable
          style={styles.accessButton}
          onPress={() =>
            router.replace("/login")
          }
        >
          <Ionicons
            name="log-in-outline"
            size={20}
            color={C.white}
          />

          <Text style={styles.accessButtonText}>
            Return to Login
          </Text>
        </Pressable>
      </View>
    );
  }

  // ======================================
  // MAIN SCREEN
  // ======================================

  return (
    <View style={styles.screen}>
      <FlatList
        data={filteredOrders}
        keyExtractor={(item) =>
          String(item.id)
        }
        renderItem={renderOrder}
        refreshing={refreshing}
        onRefresh={refresh}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <>
            {/* HEADER */}

            <Pressable
              style={styles.backButton}
              onPress={handleBack}
            >
              <Ionicons
                name="arrow-back"
                size={21}
                color={C.blue}
              />

              <Text style={styles.backText}>
                Back
              </Text>
            </Pressable>

            <Text style={styles.brand}>
              WASHTRACK
            </Text>

            <Text style={styles.title}>
              Laundry Orders
            </Text>

            <Text style={styles.subtitle}>
              Manage customer orders,
              payments, processing, and
              laundry releases.
            </Text>

            {/* QUICK ORDER LOOKUP */}

            <View style={styles.quickAccessCard}>
              <View style={styles.quickAccessHeader}>
                <View style={styles.quickAccessIcon}>
                  <Ionicons
                    name="qr-code-outline"
                    size={25}
                    color={C.blue}
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={styles.quickAccessTitle}>
                    Quick Order Lookup
                  </Text>

                  <Text style={styles.quickAccessDescription}>
                    Retrieve laundry orders using
                    a QR ticket or order ID.
                  </Text>
                </View>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Scan Order QR"
                disabled={lookupLoading}
                style={({ pressed }) => [
                  styles.scanButton,
                  pressed && {
                    opacity: 0.85,
                  },
                ]}
                onPress={openScanner}
              >
                <View style={styles.scanButtonIcon}>
                  <Ionicons
                    name="scan-outline"
                    size={27}
                    color={C.white}
                  />
                </View>

                <View style={styles.scanButtonContent}>
                  <Text style={styles.scanButtonTitle}>
                    Scan Order QR
                  </Text>

                  <Text style={styles.scanButtonDescription}>
                    Open camera to scan a
                    WashTrack ticket
                  </Text>
                </View>

                <Ionicons
                  name="chevron-forward"
                  size={22}
                  color={C.white}
                />
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Enter Order ID Manually"
                disabled={lookupLoading}
                style={({ pressed }) => [
                  styles.manualButton,
                  pressed && {
                    backgroundColor:
                      C.blueLight,
                  },
                ]}
                onPress={openManualLookup}
              >
                <Ionicons
                  name="keypad-outline"
                  size={22}
                  color={C.blue}
                />

                <Text style={styles.manualButtonText}>
                  Enter Order ID Manually
                </Text>

                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={C.blue}
                />
              </Pressable>

              <View style={styles.qrNotice}>
                <Ionicons
                  name="information-circle-outline"
                  size={18}
                  color={C.muted}
                />

                <Text style={styles.qrNoticeText}>
                  Use a WashTrack laundry order
                  QR ticket, not a GCash payment
                  QR. Scanning does not
                  automatically release laundry
                  or change payment status.
                </Text>
              </View>
            </View>

            {/* GENERAL ORDER SUMMARY */}

            <Text style={styles.sectionTitle}>
              Order Overview
            </Text>

            <View style={styles.summaryGrid}>
              <SummaryCard
                label="Total Orders"
                value={summary.total}
                icon="receipt-outline"
                onPress={clearFilters}
              />

              <SummaryCard
                label="Pending"
                value={summary.pending}
                icon="time-outline"
                color={C.amber}
                onPress={() =>
                  selectSummaryStatus(
                    "Pending"
                  )
                }
              />

              <SummaryCard
                label="Processing"
                value={summary.processing}
                icon="sync-outline"
              />

              <SummaryCard
                label="Ready for Pickup"
                value={summary.ready}
                icon="bag-outline"
                color={C.green}
                onPress={() =>
                  selectSummaryStatus(
                    "Ready for Pickup"
                  )
                }
              />

              <SummaryCard
                label="Completed"
                value={summary.completed}
                icon="checkmark-done-outline"
                color={C.muted}
                onPress={() =>
                  selectSummaryStatus(
                    "Completed"
                  )
                }
              />
            </View>

            {/* RELEASE SUMMARY */}

            <Text style={styles.sectionTitle}>
              Laundry Release Overview
            </Text>

            <Text style={styles.sectionDescription}>
              Monitor payment eligibility and
              confirmed laundry collections.
            </Text>

            <View style={styles.summaryGrid}>
              <SummaryCard
                label="Ready for Release"
                value={summary.readyForRelease}
                icon="bag-check-outline"
                color={C.green}
                active={
                  releaseFilter ===
                  "Ready for Release"
                }
                onPress={() =>
                  selectSummaryRelease(
                    "Ready for Release"
                  )
                }
              />

              <SummaryCard
                label="Awaiting Payment"
                value={summary.awaitingPayment}
                icon="wallet-outline"
                color={C.amber}
                active={
                  releaseFilter ===
                  "Awaiting Payment"
                }
                onPress={() =>
                  selectSummaryRelease(
                    "Awaiting Payment"
                  )
                }
              />

              <SummaryCard
                label="Released Today"
                value={summary.releasedToday}
                icon="calendar-outline"
                color={C.blue}
                active={releasedTodayOnly}
                onPress={() =>
                  selectSummaryRelease(
                    "Released",
                    true
                  )
                }
              />

              <SummaryCard
                label="Total Released"
                value={summary.released}
                icon="shield-checkmark-outline"
                color={C.green}
                active={
                  releaseFilter ===
                    "Released" &&
                  !releasedTodayOnly
                }
                onPress={() =>
                  selectSummaryRelease(
                    "Released"
                  )
                }
              />
            </View>

            {/* RELEASE POLICY */}

            <View style={styles.policyCard}>
              <Ionicons
                name="shield-checkmark-outline"
                size={24}
                color={C.blue}
              />

              <View style={{ flex: 1 }}>
                <Text style={styles.policyTitle}>
                  Laundry Release Policy
                </Text>

                <Text style={styles.policyText}>
                  Laundry can only be released
                  when the order is ready for
                  pickup, payment is fully
                  settled, and authorized staff
                  confirm physical handover.
                </Text>
              </View>
            </View>

            {/* SEARCH */}

            <View style={styles.searchBox}>
              <Ionicons
                name="search-outline"
                size={20}
                color={C.muted}
              />

              <TextInput
                style={styles.searchInput}
                placeholder="Search orders or customers"
                accessibilityLabel="Search laundry orders or customers"
                placeholderTextColor="#94A3B8"
                value={search}
                onChangeText={setSearch}
                autoCorrect={false}
                autoCapitalize="none"
                returnKeyType="search"
              />

              {!!search && (
                <Pressable
                  onPress={() =>
                    setSearch("")
                  }
                >
                  <Ionicons
                    name="close-circle"
                    size={19}
                    color={C.muted}
                  />
                </Pressable>
              )}
            </View>

            {/* RELEASE FILTER */}

            <Text style={styles.filterLabel}>
              Filter by Release
            </Text>

            <FilterChips
              options={RELEASE_FILTERS}
              value={releaseFilter}
              onChange={selectReleaseFilter}
            />

            {releasedTodayOnly && (
              <View style={styles.activeDateFilter}>
                <Ionicons
                  name="calendar-outline"
                  size={17}
                  color={C.blue}
                />

                <Text style={styles.activeDateText}>
                  Showing releases today
                </Text>

                <Pressable
                  onPress={() =>
                    setReleasedTodayOnly(false)
                  }
                >
                  <Ionicons
                    name="close-circle"
                    size={19}
                    color={C.blue}
                  />
                </Pressable>
              </View>
            )}

            {/* STATUS FILTER */}

            <Text style={styles.filterLabel}>
              Filter by Status
            </Text>

            <FilterChips
              options={STATUSES}
              value={statusFilter}
              onChange={(value) => {
                setStatusFilter(value);
                setReleaseFilter("All");
                setReleasedTodayOnly(false);
              }}
            />

            {/* QUEUE FILTER */}

            <Text style={styles.filterLabel}>
              Filter by Queue
            </Text>

            <View style={styles.queueRow}>
              {QUEUES.map((item) => (
                <Pressable
                  key={item}
                  style={[
                    styles.queueChip,
                    queueFilter === item &&
                      styles.filterChipActive,
                  ]}
                  onPress={() =>
                    setQueueFilter(item)
                  }
                >
                  <Text
                    style={[
                      styles.filterText,
                      queueFilter === item &&
                        styles.filterTextActive,
                    ]}
                  >
                    {item}
                  </Text>
                </Pressable>
              ))}
            </View>

            {/* CLEAR FILTERS */}

            {hasFilters && (
              <Pressable
                style={styles.clearFiltersButton}
                onPress={clearFilters}
              >
                <Ionicons
                  name="close-circle-outline"
                  size={17}
                  color={C.blue}
                />

                <Text style={styles.clearFiltersText}>
                  Clear Search and Filters
                </Text>
              </Pressable>
            )}

            {/* LIST HEADING */}

            <View style={styles.listHeading}>
              <Text style={styles.listTitle}>
                Orders ({filteredOrders.length})
              </Text>

              <Pressable
                onPress={refresh}
                disabled={refreshing}
                style={styles.refreshButton}
              >
                {refreshing ? (
                  <ActivityIndicator
                    size="small"
                    color={C.blue}
                  />
                ) : (
                  <Ionicons
                    name="refresh-outline"
                    size={22}
                    color={C.blue}
                  />
                )}
              </Pressable>
            </View>

            {/* ERROR MESSAGE */}

            {!!error && (
              <Pressable
                style={styles.errorBox}
                onPress={() =>
                  Alert.alert(
                    "Error",
                    error
                  )
                }
              >
                <Ionicons
                  name="alert-circle-outline"
                  size={20}
                  color={C.red}
                />

                <Text style={styles.errorText}>
                  {error}
                </Text>
              </Pressable>
            )}
          </>
        }
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Ionicons
              name="receipt-outline"
              size={42}
              color="#94A3B8"
            />

            <Text style={styles.emptyTitle}>
              No Orders Found
            </Text>

            <Text style={styles.emptyText}>
              Try changing your search or
              filters, or pull down to refresh.
            </Text>

            <Pressable
              style={styles.emptyAction}
              onPress={clearFilters}
            >
              <Text style={styles.emptyActionText}>
                Clear Filters
              </Text>
            </Pressable>
          </View>
        }
        ListFooterComponent={
          <Text style={styles.footer}>
            WashTrack • Order and Queue Management
          </Text>
        }
      />

      {/* MANUAL ORDER LOOKUP MODAL */}

      <Modal
        visible={manualModal}
        transparent
        animationType="fade"
        onRequestClose={closeManualLookup}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={styles.modalIcon}>
                <Ionicons
                  name="keypad-outline"
                  size={27}
                  color={C.blue}
                />
              </View>

              <Pressable
                disabled={lookupLoading}
                onPress={closeManualLookup}
                style={styles.modalClose}
              >
                <Ionicons
                  name="close"
                  size={25}
                  color={C.muted}
                />
              </Pressable>
            </View>

            <Text style={styles.modalTitle}>
              Find Laundry Order
            </Text>

            <Text style={styles.modalDescription}>
              Enter the exact order ID shown
              on the customer's WashTrack
              laundry ticket.
            </Text>

            <Text style={styles.inputLabel}>
              Order ID
            </Text>

            <View
              style={[
                styles.manualInputBox,
                !!lookupError &&
                  styles.manualInputError,
              ]}
            >
              <Text style={styles.hashSymbol}>
                #
              </Text>

              <TextInput
                style={styles.manualInput}
                value={manualOrderId}
                onChangeText={(value) => {
                  setManualOrderId(value);

                  if (lookupError) {
                    setLookupError("");
                  }
                }}
                placeholder="Enter order ID"
                accessibilityLabel="Order ID for manual lookup"
                placeholderTextColor="#94A3B8"
                autoCorrect={false}
                autoCapitalize="none"
                editable={!lookupLoading}
                returnKeyType="search"
                onSubmitEditing={
                  findOrderManually
                }
                maxLength={100}
              />

              {!!manualOrderId &&
                !lookupLoading && (
                  <Pressable
                    onPress={() => {
                      setManualOrderId("");
                      setLookupError("");
                    }}
                  >
                    <Ionicons
                      name="close-circle"
                      size={20}
                      color={C.muted}
                    />
                  </Pressable>
                )}
            </View>

            {!!lookupError && (
              <View style={styles.lookupErrorBox}>
                <Ionicons
                  name="alert-circle-outline"
                  size={19}
                  color={C.red}
                />

                <Text style={styles.lookupErrorText}>
                  {lookupError}
                </Text>
              </View>
            )}

            <View style={styles.manualNotice}>
              <Ionicons
                name="information-circle-outline"
                size={20}
                color={C.blue}
              />

              <Text style={styles.manualNoticeText}>
                The order must already exist
                in WashTrack's local records
                on this device.
              </Text>
            </View>

            <Pressable
              disabled={
                lookupLoading ||
                !manualOrderId.trim()
              }
              style={[
                styles.findOrderButton,
                (lookupLoading ||
                  !manualOrderId.trim()) &&
                  styles.disabledButton,
              ]}
              onPress={findOrderManually}
            >
              {lookupLoading ? (
                <ActivityIndicator
                  size="small"
                  color={C.white}
                />
              ) : (
                <Ionicons
                  name="search-outline"
                  size={21}
                  color={C.white}
                />
              )}

              <Text style={styles.findOrderText}>
                {lookupLoading
                  ? "Finding Order..."
                  : "Find Order"}
              </Text>
            </Pressable>

            <Pressable
              disabled={lookupLoading}
              style={styles.cancelButton}
              onPress={closeManualLookup}
            >
              <Text style={styles.cancelButtonText}>
                Cancel
              </Text>
            </Pressable>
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
  screen: {
    flex: 1,
    backgroundColor: C.bg,
  },

  content: {
    padding: 18,
    paddingTop: 50,
    paddingBottom: 45,
    flexGrow: 1,
  },

  center: {
    flex: 1,
    backgroundColor: C.bg,
    alignItems: "center",
    justifyContent: "center",
    padding: 25,
    gap: 14,
  },

  muted: {
    color: C.muted,
    fontSize: 13,
  },

  accessTitle: {
    color: C.text,
    fontSize: 22,
    fontWeight: "800",
  },

  accessDescription: {
    color: C.muted,
    fontSize: 14,
    textAlign: "center",
    lineHeight: 22,
  },

  accessButton: {
    backgroundColor: C.blue,
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    marginTop: 10,
  },

  accessButtonText: {
    color: C.white,
    fontSize: 14,
    fontWeight: "700",
  },

  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 22,
  },

  backText: {
    color: C.blue,
    fontWeight: "700",
  },

  brand: {
    color: C.blue,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 2,
    marginBottom: 7,
  },

  title: {
    color: C.text,
    fontSize: 27,
    fontWeight: "800",
  },

  subtitle: {
    color: C.muted,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 7,
    marginBottom: 22,
  },

  sectionTitle: {
    color: C.text,
    fontSize: 17,
    fontWeight: "800",
    marginBottom: 12,
  },

  sectionDescription: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 19,
    marginTop: -5,
    marginBottom: 14,
  },

  quickAccessCard: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 18,
    padding: 16,
    marginBottom: 22,
    gap: 12,
  },

  quickAccessHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 3,
  },

  quickAccessIcon: {
    width: 47,
    height: 47,
    backgroundColor: C.blueLight,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },

  quickAccessTitle: {
    color: C.text,
    fontSize: 16,
    fontWeight: "800",
  },

  quickAccessDescription: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 4,
  },

  scanButton: {
    backgroundColor: C.blue,
    borderRadius: 14,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 82,
  },

  scanButtonIcon: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: "#FFFFFF25",
    alignItems: "center",
    justifyContent: "center",
  },

  scanButtonContent: {
    flex: 1,
  },

  scanButtonTitle: {
    color: C.white,
    fontSize: 15,
    fontWeight: "800",
  },

  scanButtonDescription: {
    color: C.blueLight,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 4,
  },

  manualButton: {
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    minHeight: 52,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  manualButtonText: {
    flex: 1,
    color: C.blue,
    fontSize: 13,
    fontWeight: "700",
  },

  qrNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    paddingTop: 3,
  },

  qrNoticeText: {
    flex: 1,
    color: C.muted,
    fontSize: 11,
    lineHeight: 17,
  },

  summaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 22,
  },

  summaryCard: {
    flexGrow: 1,
    flexBasis: "45%",
    minWidth: "40%",
    backgroundColor: themeColors.surface,
    borderWidth: 1,
    borderColor: themeColors.border,
    borderRadius: themeRadius.lg,
    padding: 14,
    gap: 5,
  },

  summaryValue: {
    color: C.blue,
    fontSize: 25,
    fontWeight: "800",
  },

  summaryLabel: {
    color: C.muted,
    fontSize: 11,
    lineHeight: 17,
    fontWeight: "600",
  },

  policyCard: {
    backgroundColor: C.blueLight,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 13,
    padding: 14,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 11,
    marginBottom: 22,
  },

  policyTitle: {
    color: C.blue,
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 5,
  },

  policyText: {
    color: "#1E40AF",
    fontSize: 12,
    lineHeight: 19,
  },

  searchBox: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },

  searchInput: {
    flex: 1,
    minWidth: 0,
    minHeight: themeSizes.touchTarget,
    color: C.text,
    fontSize: 14,
    paddingVertical: 14,
    paddingHorizontal: 10,
  },

  filterLabel: {
    color: C.text,
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 10,
  },

  filterRow: {
    gap: 8,
    paddingBottom: 18,
  },

  filterChip: {
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.white,
    borderRadius: 20,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },

  filterChipActive: {
    backgroundColor: C.blue,
    borderColor: C.blue,
  },

  filterText: {
    color: C.muted,
    fontSize: 12,
    fontWeight: "700",
  },

  filterTextActive: {
    color: C.white,
  },

  queueRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 24,
  },

  queueChip: {
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.white,
    borderRadius: 20,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },

  activeDateFilter: {
    backgroundColor: C.blueLight,
    borderRadius: 10,
    padding: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 18,
  },

  activeDateText: {
    flex: 1,
    color: C.blue,
    fontSize: 12,
    fontWeight: "700",
  },

  clearFiltersButton: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    marginBottom: 18,
  },

  clearFiltersText: {
    color: C.blue,
    fontSize: 12,
    fontWeight: "700",
  },

  listHeading: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
  },

  listTitle: {
    color: C.text,
    fontSize: 18,
    fontWeight: "800",
  },

  refreshButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
  },

  orderCard: {
    backgroundColor: themeColors.surface,
    borderWidth: 1,
    borderColor: themeColors.border,
    borderRadius: themeRadius.lg,
    padding: 17,
    marginBottom: 14,
  },

  cardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },

  orderId: {
    color: C.blue,
    fontSize: 16,
    fontWeight: "800",
  },

  customerName: {
    color: C.text,
    fontSize: 15,
    fontWeight: "700",
    marginTop: 7,
  },

  customerId: {
    color: C.muted,
    fontSize: 12,
    marginTop: 4,
  },

  statusBadge: {
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 7,
    maxWidth: "47%",
  },

  statusBadgeText: {
    fontSize: 11,
    fontWeight: "800",
    textAlign: "center",
  },

  divider: {
    height: 1,
    backgroundColor: C.gray,
    marginVertical: 14,
  },

  detailLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 10,
  },

  detailText: {
    color: C.muted,
    fontSize: 13,
    flex: 1,
  },

  warningBox: {
    backgroundColor: C.amberLight,
    padding: 12,
    borderRadius: 10,
    flexDirection: "row",
    gap: 9,
    marginTop: 8,
  },

  warningTitle: {
    color: C.amber,
    fontWeight: "800",
    fontSize: 12,
  },

  warningText: {
    color: C.amber,
    fontSize: 12,
    marginTop: 4,
    lineHeight: 18,
  },

  paymentBox: {
    borderRadius: 11,
    padding: 13,
    marginTop: 10,
    gap: 9,
  },

  paymentHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 3,
  },

  paymentTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: "800",
  },

  paymentRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },

  paymentLabel: {
    color: C.muted,
    fontSize: 12,
    flex: 1,
  },

  paymentValue: {
    color: C.text,
    fontSize: 12,
    fontWeight: "700",
    textAlign: "right",
    flexShrink: 1,
  },

  releaseBox: {
    borderRadius: 12,
    padding: 13,
    marginTop: 12,
    gap: 7,
  },

  releaseHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },

  releaseTitle: {
    fontSize: 14,
    fontWeight: "800",
    flex: 1,
  },

  releaseText: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 19,
  },

  releaseDivider: {
    height: 1,
    backgroundColor: "#D1D5DB",
    marginVertical: 4,
  },

  verificationBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 7,
    backgroundColor: "#D1FAE5",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 5,
  },

  verificationText: {
    color: C.green,
    fontSize: 11,
    fontWeight: "800",
    flexShrink: 1,
  },

  releaseButton: {
    backgroundColor: C.blue,
    borderRadius: 11,
    paddingVertical: 14,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    marginTop: 15,
  },

  releaseButtonDisabled: {
    backgroundColor: C.gray,
  },

  releaseButtonText: {
    color: C.white,
    fontSize: 13,
    fontWeight: "800",
  },

  releaseHint: {
    color: C.muted,
    fontSize: 11,
    lineHeight: 17,
    textAlign: "center",
    marginTop: 8,
  },

  paymentAction: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingVertical: 11,
    marginTop: 5,
  },

  paymentActionText: {
    color: C.blue,
    fontSize: 12,
    fontWeight: "800",
  },

  photoSection: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: C.gray,
    borderRadius: 11,
    padding: 12,
    marginTop: 13,
  },

  photoHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginBottom: 9,
  },

  photoTitle: {
    fontSize: 13,
    fontWeight: "800",
    flex: 1,
  },

  photoThumbnail: {
    width: "100%",
    height: 155,
    backgroundColor: C.gray,
    borderRadius: 9,
    marginBottom: 10,
  },

  photoInfo: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 19,
  },

  cardFooter: {
    borderTopWidth: 1,
    borderTopColor: C.gray,
    marginTop: 15,
    paddingTop: 14,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 10,
  },

  totalLabel: {
    color: C.muted,
    fontSize: 11,
  },

  totalValue: {
    color: C.text,
    fontSize: 19,
    fontWeight: "800",
    marginTop: 5,
  },

  viewButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingVertical: 5,
  },

  viewButtonText: {
    color: C.blue,
    fontSize: 12,
    fontWeight: "800",
  },

  emptyCard: {
    backgroundColor: themeColors.surface,
    borderWidth: 1,
    borderColor: themeColors.border,
    borderRadius: themeRadius.lg,
    alignItems: "center",
    padding: 30,
  },

  emptyTitle: {
    color: C.text,
    fontSize: 17,
    fontWeight: "800",
    marginTop: 12,
  },

  emptyText: {
    color: C.muted,
    fontSize: 13,
    textAlign: "center",
    lineHeight: 20,
    marginTop: 8,
  },

  emptyAction: {
    marginTop: 16,
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },

  emptyActionText: {
    color: C.blue,
    fontSize: 12,
    fontWeight: "700",
  },

  errorBox: {
    backgroundColor: C.redLight,
    borderRadius: 10,
    padding: 12,
    marginBottom: 15,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },

  errorText: {
    flex: 1,
    color: C.red,
    fontSize: 12,
    lineHeight: 18,
  },

  footer: {
    color: C.muted,
    textAlign: "center",
    fontSize: 11,
    lineHeight: 18,
    marginTop: 15,
    marginBottom: 10,
  },

  modalBackdrop: {
    flex: 1,
    backgroundColor: "#0F172A99",
    justifyContent: "center",
    alignItems: "center",
    padding: 22,
  },

  modalCard: {
    width: "100%",
    maxWidth: 440,
    backgroundColor: C.white,
    borderRadius: 22,
    padding: 22,
    gap: 12,
  },

  modalHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },

  modalIcon: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: C.blueLight,
    alignItems: "center",
    justifyContent: "center",
  },

  modalClose: {
    width: 35,
    height: 35,
    borderRadius: 10,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },

  modalTitle: {
    color: C.text,
    fontSize: 22,
    fontWeight: "800",
    marginTop: 2,
  },

  modalDescription: {
    color: C.muted,
    fontSize: 13,
    lineHeight: 21,
  },

  inputLabel: {
    color: C.text,
    fontSize: 13,
    fontWeight: "700",
    marginTop: 5,
  },

  manualInputBox: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 55,
    gap: 8,
  },

  manualInputError: {
    borderColor: C.red,
    backgroundColor: C.redLight,
  },

  hashSymbol: {
    color: C.blue,
    fontSize: 21,
    fontWeight: "800",
  },

  manualInput: {
    flex: 1,
    color: C.text,
    fontSize: 16,
    fontWeight: "600",
    paddingVertical: 14,
  },

  lookupErrorBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: C.redLight,
    borderRadius: 10,
    padding: 11,
  },

  lookupErrorText: {
    flex: 1,
    color: C.red,
    fontSize: 12,
    lineHeight: 19,
  },

  manualNotice: {
    backgroundColor: C.bg,
    borderRadius: 11,
    padding: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
  },

  manualNoticeText: {
    flex: 1,
    color: C.blue,
    fontSize: 12,
    lineHeight: 18,
  },

  findOrderButton: {
    minHeight: 49,
    backgroundColor: C.blue,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    paddingHorizontal: 15,
    paddingVertical: 13,
    marginTop: 3,
  },

  findOrderText: {
    color: C.white,
    fontSize: 14,
    fontWeight: "800",
  },

  disabledButton: {
    opacity: 0.5,
  },

  cancelButton: {
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.white,
    borderRadius: 12,
    padding: 13,
    alignItems: "center",
    justifyContent: "center",
  },

  cancelButtonText: {
    color: C.muted,
    fontSize: 14,
    fontWeight: "700",
  },
});