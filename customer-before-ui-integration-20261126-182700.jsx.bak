import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";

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

import NotificationBell from "../../components/NotificationBell";

import {
  formatBusinessDays,
  formatBusinessHours,
  getBusinessOperatingStatus,
  getBusinessSettings,
  getCustomerById,
  getEffectivePickup,
  getOrderDelayInfo,
  getOrdersByCustomer,
  getOrderTotal,
  getServices,
  initializeData,
} from "../../utils/storage";

// ========================================
// COLORS
// ========================================

const colors = {
  primary: "#2563EB",
  primaryDark: "#1D4ED8",
  background: "#EFF6FF",
  white: "#FFFFFF",
  text: "#0F172A",
  secondary: "#64748B",
  border: "#BFDBFE",
  green: "#047857",
  greenBg: "#D1FAE5",
  amber: "#B45309",
  amberBg: "#FEF3C7",
  red: "#DC2626",
  redBg: "#FEE2E2",
  lightBlue: "#DBEAFE",
};

// ========================================
// DEFAULT BUSINESS PROFILE
// ========================================

const DEFAULT_BUSINESS = {
  shopName: "WashTrack Laundry",
  logoUri: "",
  tagline: "Fresh clothes, hassle-free service.",
  address: "",
  contactNumber: "",
  email: "",
  operatingDays: [],
  openingTime: "08:00",
  closingTime: "18:00",
  receiptFooter: "",
};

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

const cleanText = (value) =>
  String(value ?? "").trim();

// ========================================
// ORDER STATUS
// ========================================

function getStatusStyle(status) {
  switch (status) {
    case "Completed":
      return {
        backgroundColor: "#E2E8F0",
        color: "#475569",
      };

    case "Ready":
    case "Ready for Pickup":
      return {
        backgroundColor: colors.greenBg,
        color: colors.green,
      };

    case "Pending":
      return {
        backgroundColor: colors.amberBg,
        color: colors.amber,
      };

    default:
      return {
        backgroundColor: colors.lightBlue,
        color: colors.primary,
      };
  }
}

function getStatusDescription(status) {
  switch (status) {
    case "Pending":
      return "Waiting to be processed";

    case "Washing":
      return "Your laundry is being washed";

    case "Drying":
      return "Your laundry is being dried";

    case "Ironing":
      return "Your laundry is being ironed";

    case "Folding":
      return "Your laundry is being folded";

    case "Finishing":
      return "Your laundry is being prepared";

    case "Ongoing":
      return "Your laundry is being processed";

    case "Ready":
    case "Ready for Pickup":
      return "Your laundry is ready for pickup";

    case "Completed":
      return "Laundry order completed";

    default:
      return "Contact staff for an update";
  }
}

// ========================================
// BUSINESS DETAIL COMPONENT
// ========================================

function BusinessDetail({ icon, label, value }) {
  if (!cleanText(value)) {
    return null;
  }

  return (
    <View style={styles.businessDetailRow}>
      <View style={styles.businessDetailIcon}>
        <Ionicons
          name={icon}
          size={19}
          color={colors.primary}
        />
      </View>

      <View style={styles.businessDetailContent}>
        <Text style={styles.businessDetailLabel}>
          {label}
        </Text>

        <Text style={styles.businessDetailValue}>
          {value}
        </Text>
      </View>
    </View>
  );
}

// ========================================
// SUMMARY CARD
// ========================================

function SummaryCard({
  label,
  value,
  color = colors.primary,
}) {
  return (
    <View style={styles.summaryCard}>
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
    </View>
  );
}

// ========================================
// ORDER DETAIL ROW
// ========================================

function OrderDetail({ icon, children }) {
  return (
    <View style={styles.detailRow}>
      <Ionicons
        name={icon}
        size={17}
        color={colors.secondary}
      />

      <Text style={styles.orderDetail}>
        {children}
      </Text>
    </View>
  );
}

// ========================================
// CUSTOMER TRACKING SCREEN
// ========================================

export default function CustomerTrackingScreen() {
  const [customerId, setCustomerId] =
    useState("");

  const [customer, setCustomer] =
    useState(null);

  const [orders, setOrders] =
    useState([]);

  const [services, setServices] =
    useState([]);

  const [loading, setLoading] =
    useState(false);

  const [refreshing, setRefreshing] =
    useState(false);

  const [searched, setSearched] =
    useState(false);

  const [errorMessage, setErrorMessage] =
    useState("");

  // ========================================
  // BUSINESS SETTINGS STATE
  // ========================================

  const [business, setBusiness] =
    useState(DEFAULT_BUSINESS);

  const [businessLoaded, setBusinessLoaded] =
    useState(false);

  const [businessLoading, setBusinessLoading] =
    useState(true);

  const [businessError, setBusinessError] =
    useState("");

  const [businessExpanded, setBusinessExpanded] =
    useState(false);

  const [failedLogo, setFailedLogo] =
    useState("");

  const [currentTime, setCurrentTime] =
    useState(new Date());

  // ========================================
  // PHOTO PREVIEW STATE
  // ========================================

  const [previewPhoto, setPreviewPhoto] =
    useState(null);

  const [previewOrderId, setPreviewOrderId] =
    useState(null);

  // ========================================
  // NOTIFICATION STATE
  // ========================================

  const [
    notificationVersion,
    setNotificationVersion,
  ] = useState(0);

  const requestVersion = useRef(0);

  const businessRequestVersion = useRef(0);

  // ========================================
  // LOAD BUSINESS SETTINGS
  // ========================================

  const loadBusiness = useCallback(async () => {
    const version =
      ++businessRequestVersion.current;

    try {
      setBusinessLoading(true);
      setBusinessError("");

      const settings =
        await getBusinessSettings();

      if (
        version !==
        businessRequestVersion.current
      ) {
        return;
      }

      setBusiness({
        ...DEFAULT_BUSINESS,
        ...settings,
      });

      setBusinessLoaded(true);
      setFailedLogo("");
      setCurrentTime(new Date());
    } catch (error) {
      if (
        version !==
        businessRequestVersion.current
      ) {
        return;
      }

      setBusinessLoaded(false);

      setBusinessError(
        error?.message ||
          "Business information is currently unavailable."
      );
    } finally {
      if (
        version ===
        businessRequestVersion.current
      ) {
        setBusinessLoading(false);
      }
    }
  }, []);

  // ========================================
  // REFRESH BUSINESS SETTINGS ON FOCUS
  // ========================================

  useFocusEffect(
    useCallback(() => {
      loadBusiness();

      const timer = setInterval(() => {
        setCurrentTime(new Date());
      }, 30000);

      return () => {
        businessRequestVersion.current += 1;
        clearInterval(timer);
      };
    }, [loadBusiness])
  );

  // ========================================
  // BUSINESS PROFILE
  // ========================================

  const shopName =
    cleanText(business.shopName) ||
    "WashTrack Laundry";

  const tagline =
    cleanText(business.tagline) ||
    "Fresh clothes, hassle-free service.";

  const hasCustomLogo =
    Boolean(cleanText(business.logoUri)) &&
    failedLogo !== business.logoUri;

  const operatingStatus = businessLoaded
    ? getBusinessOperatingStatus(
        business,
        currentTime
      )
    : {
        isOpen: false,
        status: "Unavailable",
        message:
          "Operating hours are currently unavailable.",
      };

  const formattedDays = businessLoaded
    ? formatBusinessDays(business)
    : "Unavailable";

  const formattedHours = businessLoaded
    ? formatBusinessHours(business)
    : "Unavailable";

  const scheduleUnavailable =
    !businessLoaded ||
    operatingStatus.status === "Unavailable";

  const statusColor = scheduleUnavailable
    ? colors.amber
    : operatingStatus.isOpen
    ? colors.green
    : colors.red;

  const statusBackground = scheduleUnavailable
    ? colors.amberBg
    : operatingStatus.isOpen
    ? colors.greenBg
    : colors.redBg;

  // ========================================
  // PHOTO PREVIEW
  // ========================================

  const openPhotoPreview = (order) => {
    const uri = cleanText(
      order?.completionPhotoUri
    );

    if (!uri) {
      Alert.alert(
        "Photo Unavailable",
        "No completion photo is available for this order."
      );

      return;
    }

    setPreviewOrderId(order.id);
    setPreviewPhoto(uri);
  };

  const closePhotoPreview = () => {
    setPreviewPhoto(null);
    setPreviewOrderId(null);
  };

  // ========================================
  // LOAD CUSTOMER ORDERS
  // ========================================

  const loadCustomerOrders = useCallback(
    async (id, showAlert = true) => {
      const normalizedId = cleanText(id)
        .toUpperCase();

      const currentRequest =
        ++requestVersion.current;

      if (!normalizedId) {
        if (showAlert) {
          Alert.alert(
            "Missing ID",
            "Please enter your Customer ID."
          );
        }

        return;
      }

      try {
        setErrorMessage("");

        await initializeData();

        const foundCustomer =
          await getCustomerById(normalizedId);

        if (
          currentRequest !==
          requestVersion.current
        ) {
          return;
        }

        if (!foundCustomer) {
          setCustomer(null);
          setOrders([]);
          setServices([]);
          setSearched(false);

          setErrorMessage(
            "Customer ID does not exist. Please check your ID and try again."
          );

          if (showAlert) {
            Alert.alert(
              "Customer Not Found",
              "The Customer ID you entered does not exist."
            );
          }

          return;
        }

        const [
          customerOrders,
          serviceData,
        ] = await Promise.all([
          getOrdersByCustomer(foundCustomer.id),
          getServices(),
        ]);

        if (
          currentRequest !==
          requestVersion.current
        ) {
          return;
        }

        const sortedOrders =
          [...customerOrders].sort((a, b) => {
            const aTime = new Date(
              a.createdAt || 0
            ).getTime();

            const bTime = new Date(
              b.createdAt || 0
            ).getTime();

            return (
              (Number.isFinite(bTime)
                ? bTime
                : 0) -
              (Number.isFinite(aTime)
                ? aTime
                : 0)
            );
          });

        setCustomer(foundCustomer);
        setOrders(sortedOrders);
        setServices(serviceData);
        setSearched(true);

        setNotificationVersion(
          (previous) => previous + 1
        );
      } catch (error) {
        if (
          currentRequest !==
          requestVersion.current
        ) {
          return;
        }

        const message =
          error?.message ||
          "Unable to retrieve laundry orders.";

        setErrorMessage(message);

        if (showAlert) {
          Alert.alert("Error", message);
        }
      }
    },
    []
  );

  // ========================================
  // TRACK ORDERS
  // ========================================

  const handleTrack = async () => {
    if (loading) {
      return;
    }

    setLoading(true);

    try {
      await loadCustomerOrders(customerId);
    } finally {
      setLoading(false);
    }
  };

  // ========================================
  // REFRESH ORDERS AND BUSINESS SETTINGS
  // ========================================

  const handleRefresh = async () => {
    if (refreshing || loading) {
      return;
    }

    setRefreshing(true);

    try {
      await Promise.all([
        loadBusiness(),
        customer?.id
          ? loadCustomerOrders(
              customer.id,
              false
            )
          : Promise.resolve(),
      ]);
    } finally {
      setRefreshing(false);
    }
  };

  // ========================================
  // CUSTOMER ID CHANGE
  // ========================================

  const handleIdChange = (value) => {
    requestVersion.current += 1;

    setCustomerId(value.toUpperCase());
    setCustomer(null);
    setOrders([]);
    setServices([]);
    setSearched(false);
    setErrorMessage("");

    closePhotoPreview();
  };

  // ========================================
  // RELOAD CUSTOMER ORDERS ON FOCUS
  // ========================================

  useFocusEffect(
    useCallback(() => {
      if (customer?.id) {
        loadCustomerOrders(
          customer.id,
          false
        );
      }

      return () => {
        requestVersion.current += 1;
      };
    }, [
      customer?.id,
      loadCustomerOrders,
    ])
  );

  // ========================================
  // CUSTOMER VERIFICATION
  // ========================================

  const hasVerifiedCustomer =
    searched &&
    Boolean(customer?.id) &&
    sameId(customerId, customer?.id);

  // ========================================
  // OPEN CUSTOMER NOTIFICATIONS
  // ========================================

  const openNotifications = () => {
    const verifiedCustomerId =
      cleanText(customer?.id);

    if (
      !hasVerifiedCustomer ||
      !verifiedCustomerId
    ) {
      Alert.alert(
        "Customer ID Required",
        "Please enter a valid Customer ID and track your laundry first."
      );

      return;
    }

    router.push({
      pathname: "/notifications",
      params: {
        customerId: verifiedCustomerId,
      },
    });
  };

  // ========================================
  // ORDER SUMMARY
  // ========================================

  const totalOrders = orders.length;

  const pendingOrders = orders.filter(
    (order) =>
      order.status === "Pending"
  ).length;

  const processingOrders = orders.filter(
    (order) =>
      [
        "Washing",
        "Drying",
        "Ironing",
        "Folding",
        "Finishing",
        "Ongoing",
      ].includes(order.status)
  ).length;

  const readyOrders = orders.filter(
    (order) =>
      [
        "Ready",
        "Ready for Pickup",
      ].includes(order.status)
  ).length;

  const completedOrders = orders.filter(
    (order) =>
      order.status === "Completed"
  ).length;

  // ========================================
  // OPEN ORDER DETAILS
  // ========================================

  const openOrderDetails = (order) => {
    if (!hasVerifiedCustomer) {
      return;
    }

    router.push({
      pathname: "/customer/orders/[id]",
      params: {
        id: String(order.id),
        customerId: String(customer.id),
      },
    });
  };

  // ========================================
  // RENDER ORDER CARD
  // ========================================

  const renderOrder = ({ item }) => {
    const service = services.find(
      (entry) =>
        sameId(
          entry.id,
          item.serviceId
        )
    );

    const statusStyle =
      getStatusStyle(item.status);

    const delayInfo =
      getOrderDelayInfo(item);

    const pickupSchedule =
      getEffectivePickup(item);

    const isReady = [
      "Ready",
      "Ready for Pickup",
    ].includes(item.status);

    const isCompleted =
      item.status === "Completed";

    const hasCompletionPhoto =
      isCompleted &&
      Boolean(
        cleanText(
          item.completionPhotoUri
        )
      );

    const showDelay =
      !isReady &&
      !isCompleted &&
      (
        delayInfo.isDelayed ||
        delayInfo.isOverdue
      );

    return (
      <View style={styles.orderCard}>
        <Pressable
          onPress={() =>
            openOrderDetails(item)
          }
          accessibilityRole="button"
          accessibilityLabel={`View order ${item.id}`}
        >
          {/* ORDER HEADER */}

          <View style={styles.orderHeader}>
            <Text style={styles.orderNumber}>
              Order #{item.id}
            </Text>

            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor:
                    statusStyle.backgroundColor,
                },
              ]}
            >
              <Text
                style={[
                  styles.statusText,
                  {
                    color: statusStyle.color,
                  },
                ]}
              >
                {item.status}
              </Text>
            </View>
          </View>

          <Text style={styles.statusDescription}>
            {getStatusDescription(item.status)}
          </Text>

          <View style={styles.innerDivider} />

          {/* SERVICE */}

          <OrderDetail icon="shirt-outline">
            Service:{" "}
            {service?.name || "Unknown Service"}
          </OrderDetail>

          {/* WEIGHT */}

          <OrderDetail icon="scale-outline">
            Weight: {item.weight ?? 0} kg
          </OrderDetail>

          {/* QUEUE */}

          <OrderDetail icon="layers-outline">
            Queue: {item.queue || "Normal"}
          </OrderDetail>

          {/* PICKUP SCHEDULE */}

          <OrderDetail icon="calendar-outline">
            Pickup:{" "}
            {pickupSchedule || "Not specified"}
          </OrderDetail>

          {/* READY NOTICE */}

          {isReady && (
            <View style={styles.readyNotice}>
              <Ionicons
                name="checkmark-circle"
                size={19}
                color={colors.green}
              />

              <Text style={styles.readyText}>
                Your laundry is ready for pickup!
              </Text>
            </View>
          )}

          {/* DELAY NOTICE */}

          {showDelay && (
            <View style={styles.delayNotice}>
              <Ionicons
                name="alert-circle-outline"
                size={19}
                color={colors.amber}
              />

              <Text style={styles.delayText}>
                {delayInfo.isOverdue
                  ? "Pickup schedule overdue"
                  : "Pickup delay recorded"}
              </Text>
            </View>
          )}
        </Pressable>

        {/* COMPLETION PHOTO */}

        {isCompleted && (
          <View style={styles.photoProofBox}>
            <View style={styles.photoProofHeader}>
              <Ionicons
                name={
                  hasCompletionPhoto
                    ? "images-outline"
                    : "image-outline"
                }
                size={20}
                color={
                  hasCompletionPhoto
                    ? colors.green
                    : colors.secondary
                }
              />

              <Text
                style={[
                  styles.photoProofTitle,
                  {
                    color: hasCompletionPhoto
                      ? colors.green
                      : colors.secondary,
                  },
                ]}
              >
                {hasCompletionPhoto
                  ? "Photo Proof Available"
                  : "No Completion Photo Uploaded"}
              </Text>
            </View>

            {hasCompletionPhoto ? (
              <>
                <Pressable
                  onPress={() =>
                    openPhotoPreview(item)
                  }
                  accessibilityRole="button"
                  accessibilityLabel="View full completion photo"
                >
                  <Image
                    source={{
                      uri: item.completionPhotoUri,
                    }}
                    style={styles.photoProofImage}
                    resizeMode="cover"
                  />
                </Pressable>

                <Text
                  style={styles.photoProofDescription}
                >
                  Staff has uploaded a completion
                  photo for this laundry order.
                </Text>

                <Pressable
                  style={styles.photoProofAction}
                  onPress={() =>
                    openPhotoPreview(item)
                  }
                  accessibilityRole="button"
                  accessibilityLabel="View full photo"
                >
                  <Ionicons
                    name="expand-outline"
                    size={17}
                    color={colors.primary}
                  />

                  <Text
                    style={styles.photoProofActionText}
                  >
                    View Full Photo
                  </Text>

                  <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={colors.primary}
                  />
                </Pressable>
              </>
            ) : (
              <Text
                style={styles.photoProofDescription}
              >
                This order is completed, but no
                completion photo has been uploaded
                by staff.
              </Text>
            )}
          </View>
        )}

        {/* ORDER FOOTER */}

        <View style={styles.orderFooter}>
          <View>
            <Text style={styles.priceLabel}>
              Total Order Value
            </Text>

            <Text style={styles.price}>
              {money(getOrderTotal(item))}
            </Text>
          </View>

          <Pressable
            style={styles.viewDetailsRow}
            onPress={() =>
              openOrderDetails(item)
            }
            accessibilityRole="button"
          >
            <Text style={styles.viewDetails}>
              View Details
            </Text>

            <Ionicons
              name="chevron-forward"
              size={17}
              color={colors.primary}
            />
          </Pressable>
        </View>
      </View>
    );
  };

  // ========================================
  // MAIN SCREEN
  // ========================================

  return (
    <View style={styles.container}>
      <FlatList
        data={
          hasVerifiedCustomer
            ? orders
            : []
        }
        keyExtractor={(item) =>
          String(item.id)
        }
        renderItem={renderOrder}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <>
            {/* TOP NAVIGATION */}

            <View style={styles.topNavigation}>
              <Pressable
                style={styles.backButton}
                onPress={() =>
                  router.replace("/login")
                }
                accessibilityRole="button"
                accessibilityLabel="Back to Login"
              >
                <Ionicons
                  name="arrow-back"
                  size={20}
                  color={colors.primary}
                />

                <Text style={styles.backText}>
                  Back to Login
                </Text>
              </Pressable>

              <View
                style={styles.navigationActions}
              >
                {/* HELP */}

                <Pressable
                  style={({ pressed }) => [
                    styles.helpButton,
                    pressed &&
                      styles.helpButtonPressed,
                  ]}
                  onPress={() =>
                    router.push("/manual")
                  }
                  accessibilityRole="button"
                  accessibilityLabel="Help and User Manual"
                >
                  <Ionicons
                    name="help-circle-outline"
                    size={21}
                    color={colors.primary}
                  />

                  <Text
                    style={styles.helpButtonText}
                  >
                    Help
                  </Text>
                </Pressable>

                {/* NOTIFICATION BELL */}

                {hasVerifiedCustomer && (
                  <NotificationBell
                    key={`${customer.id}-${notificationVersion}`}
                    customerId={String(customer.id)}
                    variant="light"
                    size={23}
                    style={styles.notificationBell}
                  />
                )}
              </View>
            </View>

            {/* ======================================
                CUSTOM BUSINESS BRANDING
            ====================================== */}

            <View style={styles.brandingCard}>
              <View style={styles.brandingTopRow}>
                <View style={styles.brandingLabel}>
                  <Ionicons
                    name="water-outline"
                    size={15}
                    color="#DBEAFE"
                  />

                  <Text style={styles.brand}>
                    WASHTRACK
                  </Text>
                </View>

                <Text style={styles.portalLabel}>
                  CUSTOMER PORTAL
                </Text>
              </View>

              <View style={styles.brandingMainRow}>
                <View style={styles.logoContainer}>
                  {hasCustomLogo ? (
                    <Image
                      source={{
                        uri: business.logoUri,
                      }}
                      style={styles.businessLogo}
                      resizeMode="contain"
                      onError={() =>
                        setFailedLogo(
                          business.logoUri
                        )
                      }
                    />
                  ) : (
                    <Ionicons
                      name="water-outline"
                      size={38}
                      color={colors.primary}
                    />
                  )}
                </View>

                <View style={styles.brandingContent}>
                  <Text style={styles.shopName}>
                    {shopName}
                  </Text>

                  <Text style={styles.shopTagline}>
                    {tagline}
                  </Text>
                </View>
              </View>

              <View style={styles.brandingDivider} />

              <View style={styles.brandingStatusRow}>
                {businessLoading ? (
                  <View style={styles.scheduleLoading}>
                    <ActivityIndicator
                      size="small"
                      color={colors.white}
                    />

                    <Text style={styles.scheduleLoadingText}>
                      Loading shop information...
                    </Text>
                  </View>
                ) : (
                  <>
                    <View
                      style={[
                        styles.operatingStatusBadge,
                        {
                          backgroundColor:
                            statusBackground,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.operatingStatusDot,
                          {
                            backgroundColor:
                              statusColor,
                          },
                        ]}
                      />

                      <Text
                        style={[
                          styles.operatingStatusText,
                          {
                            color: statusColor,
                          },
                        ]}
                      >
                        {scheduleUnavailable
                          ? "Schedule Unavailable"
                          : operatingStatus.status}
                      </Text>
                    </View>

                    {!scheduleUnavailable && (
                      <View style={styles.headerHours}>
                        <Ionicons
                          name="time-outline"
                          size={15}
                          color="#DBEAFE"
                        />

                        <Text style={styles.headerHoursText}>
                          {formattedHours}
                        </Text>
                      </View>
                    )}
                  </>
                )}
              </View>
            </View>

            {/* ======================================
                SHOP INFORMATION
            ====================================== */}

            <View style={styles.businessCard}>
              <Pressable
                style={styles.businessCardHeader}
                onPress={() =>
                  setBusinessExpanded(
                    (previous) => !previous
                  )
                }
                accessibilityRole="button"
                accessibilityLabel="Shop information"
                accessibilityState={{
                  expanded: businessExpanded,
                }}
              >
                <View style={styles.businessCardIcon}>
                  <Ionicons
                    name="storefront-outline"
                    size={23}
                    color={colors.primary}
                  />
                </View>

                <View style={styles.businessCardHeading}>
                  <Text style={styles.businessCardTitle}>
                    Shop Information
                  </Text>

                  <Text style={styles.businessCardSubtitle}>
                    Contact details and operating hours
                  </Text>
                </View>

                <Ionicons
                  name={
                    businessExpanded
                      ? "chevron-up"
                      : "chevron-down"
                  }
                  size={21}
                  color={colors.primary}
                />
              </Pressable>

              {businessExpanded && (
                <>
                  <View style={styles.innerDivider} />

                  {businessLoading ? (
                    <View style={styles.businessLoadingBox}>
                      <ActivityIndicator
                        color={colors.primary}
                      />

                      <Text style={styles.businessLoadingText}>
                        Loading business information...
                      </Text>
                    </View>
                  ) : businessError ? (
                    <View style={styles.businessErrorBox}>
                      <Ionicons
                        name="alert-circle-outline"
                        size={22}
                        color={colors.amber}
                      />

                      <Text style={styles.businessErrorText}>
                        Business information is currently
                        unavailable.
                      </Text>

                      <Pressable
                        onPress={loadBusiness}
                        style={styles.businessRetryButton}
                      >
                        <Text style={styles.businessRetryText}>
                          Retry
                        </Text>
                      </Pressable>
                    </View>
                  ) : (
                    <>
                      <BusinessDetail
                        icon="storefront-outline"
                        label="Laundry Shop"
                        value={shopName}
                      />

                      <BusinessDetail
                        icon="location-outline"
                        label="Address"
                        value={business.address}
                      />

                      <BusinessDetail
                        icon="call-outline"
                        label="Contact Number"
                        value={business.contactNumber}
                      />

                      <BusinessDetail
                        icon="mail-outline"
                        label="Email Address"
                        value={business.email}
                      />

                      <BusinessDetail
                        icon="calendar-outline"
                        label="Operating Days"
                        value={formattedDays}
                      />

                      <BusinessDetail
                        icon="time-outline"
                        label="Operating Hours"
                        value={formattedHours}
                      />

                      <View
                        style={[
                          styles.businessScheduleNotice,
                          {
                            backgroundColor:
                              statusBackground,
                          },
                        ]}
                      >
                        <Ionicons
                          name="information-circle-outline"
                          size={21}
                          color={statusColor}
                        />

                        <Text
                          style={[
                            styles.businessScheduleText,
                            {
                              color: statusColor,
                            },
                          ]}
                        >
                          {operatingStatus.message}
                        </Text>
                      </View>
                    </>
                  )}
                </>
              )}
            </View>

            {/* TRACKING HEADER */}

            <Text style={styles.title}>
              Track Your Laundry
            </Text>

            <Text style={styles.subtitle}>
              Enter your Customer ID to check
              your laundry status, pickup schedule,
              and order notifications.
            </Text>

            {/* ======================================
                TRACKING FORM
            ====================================== */}

            <View style={styles.card}>
              <View style={styles.formHeader}>
                <Ionicons
                  name="search-outline"
                  size={23}
                  color={colors.primary}
                />

                <Text style={styles.formTitle}>
                  Find Your Orders
                </Text>
              </View>

              <Text style={styles.label}>
                Customer ID
              </Text>

              <TextInput
                style={styles.input}
                placeholder="Example: C001"
                placeholderTextColor="#94A3B8"
                autoCapitalize="characters"
                autoCorrect={false}
                returnKeyType="search"
                value={customerId}
                onChangeText={handleIdChange}
                onSubmitEditing={handleTrack}
                editable={!loading}
              />

              <Pressable
                style={[
                  styles.button,
                  loading && styles.disabled,
                ]}
                onPress={handleTrack}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator
                    color={colors.white}
                  />
                ) : (
                  <>
                    <Ionicons
                      name="search"
                      size={19}
                      color={colors.white}
                    />

                    <Text style={styles.buttonText}>
                      Track Laundry
                    </Text>
                  </>
                )}
              </Pressable>

              {!!errorMessage && (
                <View style={styles.errorBox}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={19}
                    color={colors.red}
                  />

                  <Text style={styles.errorText}>
                    {errorMessage}
                  </Text>
                </View>
              )}
            </View>

            {/* ======================================
                CUSTOMER INFORMATION
            ====================================== */}

            {hasVerifiedCustomer && (
              <View style={styles.customerCard}>
                <View style={styles.customerHeader}>
                  <View style={styles.customerAvatar}>
                    <Ionicons
                      name="person"
                      size={23}
                      color={colors.primary}
                    />
                  </View>

                  <View style={styles.customerInfo}>
                    <Text style={styles.customerLabel}>
                      Welcome
                    </Text>

                    <Text style={styles.customerName}>
                      {customer.name}
                    </Text>

                    <Text style={styles.customerId}>
                      Customer ID: {customer.id}
                    </Text>
                  </View>
                </View>
              </View>
            )}

            {/* ======================================
                CUSTOMER NOTIFICATION CENTER
            ====================================== */}

            {hasVerifiedCustomer && (
              <Pressable
                style={({ pressed }) => [
                  styles.notificationCard,
                  pressed &&
                    styles.notificationPressed,
                ]}
                onPress={openNotifications}
                accessibilityRole="button"
                accessibilityLabel="Open My Notifications"
              >
                <View style={styles.notificationIcon}>
                  <Ionicons
                    name="notifications-outline"
                    size={25}
                    color={colors.primary}
                  />
                </View>

                <View style={styles.notificationContent}>
                  <Text style={styles.notificationTitle}>
                    My Notifications
                  </Text>

                  <Text style={styles.notificationSubtitle}>
                    View laundry status, payment,
                    and pickup updates.
                  </Text>
                </View>

                <Ionicons
                  name="chevron-forward"
                  size={21}
                  color={colors.primary}
                />
              </Pressable>
            )}

            {/* ======================================
                READY FOR PICKUP SUMMARY
            ====================================== */}

            {hasVerifiedCustomer &&
              readyOrders > 0 && (
                <View style={styles.pickupSummary}>
                  <View style={styles.pickupSummaryIcon}>
                    <Ionicons
                      name="bag-check-outline"
                      size={24}
                      color={colors.green}
                    />
                  </View>

                  <View style={styles.pickupSummaryContent}>
                    <Text style={styles.pickupSummaryTitle}>
                      Ready for Pickup
                    </Text>

                    <Text style={styles.pickupSummaryText}>
                      {readyOrders === 1
                        ? "You have 1 laundry order ready for pickup."
                        : `You have ${readyOrders} laundry orders ready for pickup.`}
                    </Text>

                    {businessLoaded &&
                      !scheduleUnavailable &&
                      !operatingStatus.isOpen && (
                        <Text style={styles.pickupClosedText}>
                          The shop is currently closed.
                          Please check the operating
                          schedule before visiting.
                        </Text>
                      )}

                    {businessLoaded &&
                      !scheduleUnavailable && (
                        <Text style={styles.pickupHoursText}>
                          Shop hours: {formattedHours}
                        </Text>
                      )}
                  </View>
                </View>
              )}

            {/* ======================================
                LAUNDRY OVERVIEW
            ====================================== */}

            {hasVerifiedCustomer && (
              <>
                <Text style={styles.sectionTitle}>
                  Laundry Overview
                </Text>

                <View style={styles.summaryGrid}>
                  <SummaryCard
                    label="Total Orders"
                    value={totalOrders}
                  />

                  <SummaryCard
                    label="Pending"
                    value={pendingOrders}
                  />

                  <SummaryCard
                    label="Processing"
                    value={processingOrders}
                  />

                  <SummaryCard
                    label="Ready for Pickup"
                    value={readyOrders}
                    color={colors.green}
                  />
                </View>

                {/* COMPLETED ORDERS */}

                <View style={styles.completedCard}>
                  <View style={styles.completedInfo}>
                    <Text
                      style={[
                        styles.summaryValue,
                        { color: colors.green },
                      ]}
                    >
                      {completedOrders}
                    </Text>

                    <Text style={styles.summaryLabel}>
                      Completed Orders
                    </Text>
                  </View>

                  <View style={styles.completedIcon}>
                    <Ionicons
                      name="checkmark-circle-outline"
                      size={27}
                      color={colors.green}
                    />
                  </View>
                </View>

                {/* ORDERS HEADER */}

                <View style={styles.ordersHeader}>
                  <Text style={styles.ordersTitle}>
                    Your Laundry Orders ({orders.length})
                  </Text>

                  <Pressable
                    onPress={handleRefresh}
                    disabled={refreshing}
                    accessibilityRole="button"
                    accessibilityLabel="Refresh laundry orders"
                  >
                    {refreshing ? (
                      <ActivityIndicator
                        size="small"
                        color={colors.primary}
                      />
                    ) : (
                      <Ionicons
                        name="refresh-outline"
                        size={22}
                        color={colors.primary}
                      />
                    )}
                  </Pressable>
                </View>
              </>
            )}
          </>
        }
        ListEmptyComponent={
          hasVerifiedCustomer ? (
            <View style={styles.emptyCard}>
              <Ionicons
                name="receipt-outline"
                size={42}
                color="#94A3B8"
              />

              <Text style={styles.emptyTitle}>
                No Laundry Orders
              </Text>

              <Text style={styles.emptyText}>
                No laundry orders were found
                for this customer.
              </Text>
            </View>
          ) : null
        }
        ListFooterComponent={
          <View style={styles.footerContainer}>
            {hasVerifiedCustomer && (
              <>
                <View style={styles.notificationNotice}>
                  <Ionicons
                    name="information-circle-outline"
                    size={20}
                    color={colors.primary}
                  />

                  <Text
                    style={styles.notificationNoticeText}
                  >
                    Notifications reflect updates
                    recorded in this WashTrack
                    installation. Open My Notifications
                    or refresh your orders to check
                    for the latest changes.
                  </Text>
                </View>

                <Text style={styles.footerNote}>
                  Laundry status, pickup schedules,
                  and completion photos are updated
                  by {shopName} staff. Pull down to
                  refresh your orders.
                </Text>
              </>
            )}

            {/* CUSTOM BUSINESS FOOTER */}

            <View style={styles.brandingFooter}>
              <View style={styles.footerLogo}>
                {hasCustomLogo ? (
                  <Image
                    source={{
                      uri: business.logoUri,
                    }}
                    style={styles.footerLogoImage}
                    resizeMode="contain"
                    onError={() =>
                      setFailedLogo(
                        business.logoUri
                      )
                    }
                  />
                ) : (
                  <Ionicons
                    name="water-outline"
                    size={25}
                    color={colors.primary}
                  />
                )}
              </View>

              <Text style={styles.footerShopName}>
                {shopName}
              </Text>

              <Text style={styles.footerTagline}>
                {tagline}
              </Text>

              <View style={styles.footerDivider} />

              <Text style={styles.poweredBy}>
                Powered by WashTrack
              </Text>

              <Text style={styles.footerDescription}>
                Laundry Order and Queue
                Management System
              </Text>
            </View>
          </View>
        }
      />

      {/* ======================================
          FULL-SCREEN PHOTO PREVIEW MODAL
      ====================================== */}

      <Modal
        visible={Boolean(previewPhoto)}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={closePhotoPreview}
      >
        <View style={styles.photoModalContainer}>
          <View style={styles.photoModalHeader}>
            <View style={styles.photoModalTitleGroup}>
              <Text style={styles.photoModalTitle}>
                Completion Photo
              </Text>

              <Text style={styles.photoModalSubtitle}>
                Order #{previewOrderId}
              </Text>
            </View>

            <Pressable
              style={styles.photoModalClose}
              onPress={closePhotoPreview}
              accessibilityRole="button"
              accessibilityLabel="Close photo preview"
            >
              <Ionicons
                name="close"
                size={25}
                color={colors.white}
              />
            </Pressable>
          </View>

          <View style={styles.photoModalBody}>
            {previewPhoto && (
              <Image
                source={{ uri: previewPhoto }}
                style={styles.fullPhoto}
                resizeMode="contain"
              />
            )}
          </View>

          <View style={styles.photoModalFooter}>
            <Ionicons
              name="checkmark-circle-outline"
              size={19}
              color="#86EFAC"
            />

            <Text style={styles.photoModalFooterText}>
              Photo Proof of Completion
            </Text>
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
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },

  content: {
    padding: 20,
    paddingTop: 55,
    paddingBottom: 50,
    flexGrow: 1,
  },

  // ========================================
  // TOP NAVIGATION
  // ========================================

  topNavigation: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
    gap: 10,
  },

  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    minHeight: 44,
  },

  backText: {
    color: colors.primary,
    fontWeight: "700",
    fontSize: 14,
  },

  navigationActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },

  helpButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 11,
    paddingHorizontal: 12,
    minHeight: 44,
    gap: 6,
  },

  helpButtonPressed: {
    backgroundColor: colors.lightBlue,
    opacity: 0.8,
  },

  helpButtonText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: "700",
  },

  notificationBell: {
    width: 44,
    height: 44,
    borderRadius: 11,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },

  // ========================================
  // CUSTOM BUSINESS BRANDING
  // ========================================

  brandingCard: {
    backgroundColor: colors.primary,
    borderRadius: 21,
    padding: 19,
    marginBottom: 15,
  },

  brandingTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 20,
  },

  brandingLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },

  brand: {
    color: "#DBEAFE",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.7,
  },

  portalLabel: {
    color: "#DBEAFE",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.8,
  },

  brandingMainRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },

  logoContainer: {
    width: 72,
    height: 72,
    borderRadius: 17,
    backgroundColor: colors.white,
    borderWidth: 2,
    borderColor: colors.lightBlue,
    alignItems: "center",
    justifyContent: "center",
    padding: 6,
    overflow: "hidden",
  },

  businessLogo: {
    width: "100%",
    height: "100%",
  },

  brandingContent: {
    flex: 1,
  },

  shopName: {
    color: colors.white,
    fontSize: 22,
    fontWeight: "800",
    lineHeight: 28,
  },

  shopTagline: {
    color: "#DBEAFE",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 6,
  },

  brandingDivider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.2)",
    marginVertical: 17,
  },

  brandingStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
  },

  operatingStatusBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 20,
    gap: 6,
  },

  operatingStatusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },

  operatingStatusText: {
    fontSize: 11,
    fontWeight: "800",
  },

  headerHours: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    flexShrink: 1,
  },

  headerHoursText: {
    color: "#DBEAFE",
    fontSize: 11,
    fontWeight: "600",
    flexShrink: 1,
  },

  scheduleLoading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  scheduleLoadingText: {
    color: "#DBEAFE",
    fontSize: 11,
  },

  // ========================================
  // SHOP INFORMATION
  // ========================================

  businessCard: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 15,
    marginBottom: 26,
  },

  businessCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  businessCardIcon: {
    width: 45,
    height: 45,
    borderRadius: 12,
    backgroundColor: colors.lightBlue,
    alignItems: "center",
    justifyContent: "center",
  },

  businessCardHeading: {
    flex: 1,
  },

  businessCardTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800",
  },

  businessCardSubtitle: {
    color: colors.secondary,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 4,
  },

  businessDetailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 15,
  },

  businessDetailIcon: {
    width: 37,
    height: 37,
    borderRadius: 10,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
  },

  businessDetailContent: {
    flex: 1,
    paddingTop: 2,
  },

  businessDetailLabel: {
    color: colors.secondary,
    fontSize: 11,
    fontWeight: "600",
    marginBottom: 4,
  },

  businessDetailValue: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19,
  },

  businessScheduleNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    padding: 12,
    borderRadius: 10,
    marginTop: 3,
  },

  businessScheduleText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 18,
  },

  businessLoadingBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 15,
  },

  businessLoadingText: {
    color: colors.secondary,
    fontSize: 12,
    flex: 1,
  },

  businessErrorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    backgroundColor: "#FFFBEB",
    borderRadius: 10,
    padding: 12,
  },

  businessErrorText: {
    flex: 1,
    color: colors.amber,
    fontSize: 12,
    lineHeight: 18,
  },

  businessRetryButton: {
    padding: 8,
  },

  businessRetryText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "800",
  },

  // ========================================
  // TRACKING HEADER
  // ========================================

  title: {
    fontSize: 28,
    fontWeight: "800",
    color: colors.text,
  },

  subtitle: {
    fontSize: 14,
    color: colors.secondary,
    marginTop: 8,
    marginBottom: 25,
    lineHeight: 21,
  },

  // ========================================
  // TRACKING FORM
  // ========================================

  card: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
  },

  formHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 20,
  },

  formTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: "800",
  },

  label: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.text,
    marginBottom: 10,
  },

  input: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    color: colors.text,
    marginBottom: 18,
  },

  button: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    padding: 15,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 9,
  },

  buttonText: {
    color: colors.white,
    fontWeight: "700",
    fontSize: 15,
  },

  disabled: {
    opacity: 0.6,
  },

  // ========================================
  // ERROR MESSAGE
  // ========================================

  errorBox: {
    backgroundColor: "#FEF2F2",
    borderRadius: 10,
    padding: 12,
    marginTop: 15,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },

  errorText: {
    color: colors.red,
    fontSize: 12,
    flex: 1,
    lineHeight: 18,
  },

  // ========================================
  // CUSTOMER INFORMATION
  // ========================================

  customerCard: {
    backgroundColor: colors.lightBlue,
    padding: 18,
    borderRadius: 14,
    marginBottom: 15,
  },

  customerHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
  },

  customerAvatar: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },

  customerInfo: {
    flex: 1,
  },

  customerLabel: {
    color: colors.secondary,
    fontSize: 12,
  },

  customerName: {
    color: colors.text,
    fontSize: 20,
    fontWeight: "800",
    marginTop: 4,
  },

  customerId: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: "600",
    marginTop: 5,
  },

  // ========================================
  // NOTIFICATION CENTER
  // ========================================

  notificationCard: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 15,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 20,
  },

  notificationPressed: {
    opacity: 0.8,
    backgroundColor: "#F8FAFC",
  },

  notificationIcon: {
    width: 46,
    height: 46,
    backgroundColor: colors.lightBlue,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },

  notificationContent: {
    flex: 1,
  },

  notificationTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800",
  },

  notificationSubtitle: {
    color: colors.secondary,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 5,
  },

  // ========================================
  // READY FOR PICKUP SUMMARY
  // ========================================

  pickupSummary: {
    backgroundColor: "#ECFDF5",
    borderWidth: 1,
    borderColor: "#A7F3D0",
    borderRadius: 14,
    padding: 15,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 22,
  },

  pickupSummaryIcon: {
    width: 43,
    height: 43,
    backgroundColor: colors.greenBg,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },

  pickupSummaryContent: {
    flex: 1,
  },

  pickupSummaryTitle: {
    color: colors.green,
    fontSize: 14,
    fontWeight: "800",
  },

  pickupSummaryText: {
    color: colors.green,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 4,
  },

  pickupClosedText: {
    color: colors.amber,
    backgroundColor: colors.amberBg,
    padding: 9,
    borderRadius: 8,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 10,
    fontWeight: "600",
  },

  pickupHoursText: {
    color: colors.secondary,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 8,
  },

  // ========================================
  // LAUNDRY OVERVIEW
  // ========================================

  sectionTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 15,
  },

  summaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },

  summaryCard: {
    width: "48%",
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 13,
    padding: 17,
    marginBottom: 12,
  },

  summaryValue: {
    color: colors.primary,
    fontSize: 27,
    fontWeight: "800",
  },

  summaryLabel: {
    color: colors.secondary,
    fontSize: 12,
    marginTop: 6,
  },

  completedCard: {
    width: "100%",
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 13,
    padding: 17,
    marginBottom: 25,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  completedInfo: {
    flex: 1,
  },

  completedIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.greenBg,
    alignItems: "center",
    justifyContent: "center",
  },

  ordersHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
    gap: 10,
  },

  ordersTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "800",
    flex: 1,
  },

  // ========================================
  // ORDER CARD
  // ========================================

  orderCard: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 17,
    marginBottom: 13,
  },

  orderHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
  },

  orderNumber: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: "800",
    flexShrink: 1,
  },

  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    maxWidth: "58%",
  },

  statusText: {
    fontSize: 11,
    fontWeight: "800",
    textAlign: "center",
  },

  statusDescription: {
    color: colors.secondary,
    fontSize: 13,
    marginBottom: 10,
  },

  innerDivider: {
    height: 1,
    backgroundColor: "#E2E8F0",
    marginVertical: 12,
  },

  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 9,
  },

  orderDetail: {
    color: colors.secondary,
    fontSize: 13,
    flex: 1,
  },

  // ========================================
  // READY AND DELAY NOTICES
  // ========================================

  readyNotice: {
    backgroundColor: "#ECFDF5",
    borderRadius: 9,
    padding: 11,
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  readyText: {
    color: colors.green,
    fontSize: 12,
    fontWeight: "700",
    flex: 1,
  },

  delayNotice: {
    backgroundColor: "#FFFBEB",
    borderRadius: 9,
    padding: 11,
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  delayText: {
    color: colors.amber,
    fontSize: 12,
    fontWeight: "700",
    flex: 1,
  },

  // ========================================
  // PHOTO PROOF
  // ========================================

  photoProofBox: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    padding: 13,
    marginTop: 12,
  },

  photoProofHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },

  photoProofTitle: {
    fontSize: 13,
    fontWeight: "800",
    flex: 1,
  },

  photoProofImage: {
    width: "100%",
    height: 155,
    borderRadius: 9,
    marginTop: 6,
    marginBottom: 10,
    backgroundColor: "#E2E8F0",
  },

  photoProofDescription: {
    color: colors.secondary,
    fontSize: 12,
    lineHeight: 19,
  },

  photoProofAction: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 5,
    marginTop: 12,
    paddingVertical: 8,
  },

  photoProofActionText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "800",
  },

  // ========================================
  // ORDER FOOTER
  // ========================================

  orderFooter: {
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    paddingTop: 13,
    marginTop: 14,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 10,
  },

  priceLabel: {
    color: colors.secondary,
    fontSize: 11,
  },

  price: {
    color: colors.text,
    fontSize: 19,
    fontWeight: "800",
    marginTop: 5,
  },

  viewDetailsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingVertical: 8,
  },

  viewDetails: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "700",
  },

  // ========================================
  // EMPTY STATE
  // ========================================

  emptyCard: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 30,
    alignItems: "center",
  },

  emptyTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: "800",
    marginTop: 12,
  },

  emptyText: {
    color: colors.secondary,
    textAlign: "center",
    fontSize: 13,
    marginTop: 8,
    lineHeight: 20,
  },

  // ========================================
  // NOTIFICATION NOTICE
  // ========================================

  footerContainer: {
    marginTop: 8,
  },

  notificationNotice: {
    backgroundColor: colors.lightBlue,
    borderRadius: 12,
    padding: 13,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
  },

  notificationNoticeText: {
    flex: 1,
    color: colors.primary,
    fontSize: 12,
    lineHeight: 19,
  },

  footerNote: {
    color: colors.secondary,
    fontSize: 12,
    textAlign: "center",
    lineHeight: 19,
    marginTop: 18,
  },

  // ========================================
  // CUSTOM BUSINESS FOOTER
  // ========================================

  brandingFooter: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 22,
    marginTop: 20,
  },

  footerLogo: {
    width: 49,
    height: 49,
    borderRadius: 13,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    padding: 5,
    overflow: "hidden",
    marginBottom: 12,
  },

  footerLogoImage: {
    width: "100%",
    height: "100%",
  },

  footerShopName: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800",
    textAlign: "center",
  },

  footerTagline: {
    color: colors.secondary,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 5,
    textAlign: "center",
  },

  footerDivider: {
    height: 1,
    width: 45,
    backgroundColor: colors.border,
    marginVertical: 14,
  },

  poweredBy: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "800",
  },

  footerDescription: {
    color: colors.secondary,
    fontSize: 10,
    lineHeight: 17,
    marginTop: 5,
    textAlign: "center",
  },

  // ========================================
  // FULL-SCREEN PHOTO MODAL
  // ========================================

  photoModalContainer: {
    flex: 1,
    backgroundColor: "#020617",
  },

  photoModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 55,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#1E293B",
  },

  photoModalTitleGroup: {
    flex: 1,
  },

  photoModalTitle: {
    color: colors.white,
    fontSize: 19,
    fontWeight: "800",
  },

  photoModalSubtitle: {
    color: "#94A3B8",
    fontSize: 13,
    marginTop: 5,
  },

  photoModalClose: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#1E293B",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 12,
  },

  photoModalBody: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 8,
  },

  fullPhoto: {
    width: "100%",
    height: "100%",
  },

  photoModalFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    paddingVertical: 24,
    paddingHorizontal: 20,
    borderTopWidth: 1,
    borderTopColor: "#1E293B",
  },

  photoModalFooterText: {
    color: "#E2E8F0",
    fontSize: 13,
    fontWeight: "700",
  },
});