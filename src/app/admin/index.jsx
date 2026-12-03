
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";

import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import NotificationBell from "../../components/NotificationBell";

import AppCard from "../../components/AppCard";
import LoadingState from "../../components/LoadingState";
import StatusBadge from "../../components/StatusBadge";

import {
  colors as themeColors,
  radius as themeRadius,
  sizes as themeSizes,
} from "../../constants/theme";

import { getSession } from "../../utils/auth";

import {
  formatBusinessDays,
  formatBusinessHours,
  getBusinessSettings,
  getCustomers,
  getOrders,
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
  green: "#16A34A",
  orange: "#EA580C",
  purple: "#7C3AED",
  red: "#DC2626",
  lightBlue: "#DBEAFE",
};

// ========================================
// DEFAULT BUSINESS PROFILE
// ========================================

const DEFAULT_BUSINESS = {
  shopName: "WashTrack Laundry",
  logoUri: "",
  tagline: "",
  address: "",
  contactNumber: "",
  email: "",
  operatingDays: [],
  openingTime: "08:00",
  closingTime: "18:00",
  receiptFooter: "",
};

// ========================================
// DEFAULT STATISTICS
// ========================================

const DEFAULT_STATS = {
  customers: 0,
  orders: 0,
  services: 0,
  pending: 0,
  ongoing: 0,
  ready: 0,
  completed: 0,
};

// ========================================
// BUSINESS OPERATING STATUS
// ========================================

function getOperatingStatus(business, now = new Date()) {
  const days = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];

  const selectedDays = Array.isArray(
    business?.operatingDays
  )
    ? business.operatingDays
    : [];

  const today = days[now.getDay()];
  const yesterday = days[(now.getDay() + 6) % 7];

  const isSelected = (day) =>
    selectedDays.some((item) => {
      const value = String(item)
        .trim()
        .toLowerCase();

      return (
        value === day.toLowerCase() ||
        value === day.slice(0, 3).toLowerCase()
      );
    });

  function toMinutes(value) {
    const match = String(value || "").match(
      /^([01]\d|2[0-3]):([0-5]\d)$/
    );

    if (!match) {
      return null;
    }

    return Number(match[1]) * 60 + Number(match[2]);
  }

  const opening = toMinutes(business?.openingTime);
  const closing = toMinutes(business?.closingTime);

  const current =
    now.getHours() * 60 + now.getMinutes();

  if (
    !selectedDays.length ||
    opening === null ||
    closing === null ||
    opening === closing
  ) {
    return {
      isOpen: false,
      configured: false,
      status: "Schedule Unavailable",
      message: "Please configure your operating schedule.",
    };
  }

  let isOpen = false;

  if (closing > opening) {
    isOpen =
      isSelected(today) &&
      current >= opening &&
      current < closing;
  } else {
    isOpen =
      (isSelected(today) && current >= opening) ||
      (isSelected(yesterday) && current < closing);
  }

  return {
    isOpen,
    configured: true,
    status: isOpen ? "Open Now" : "Closed",
    message: isOpen
      ? "The laundry shop is currently within its operating hours."
      : "The laundry shop is currently outside its operating hours.",
  };
}

// ========================================
// ADMIN DASHBOARD
// ========================================

export default function AdminDashboard() {
  const [loading, setLoading] = useState(true);

  const [authorized, setAuthorized] =
    useState(false);

  const [loadError, setLoadError] =
    useState("");

  const [stats, setStats] =
    useState(DEFAULT_STATS);

  const [business, setBusiness] =
    useState(DEFAULT_BUSINESS);

  const [businessLoaded, setBusinessLoaded] =
    useState(false);

  const [failedLogo, setFailedLogo] =
    useState("");

  const [currentTime, setCurrentTime] =
    useState(new Date());

  const requestVersion = useRef(0);

  // ======================================
  // LOAD DASHBOARD DATA
  // ======================================

  const loadDashboard = useCallback(async () => {
    const version = ++requestVersion.current;

    try {
      setLoading(true);
      setLoadError("");

      const session = await getSession();

      if (version !== requestVersion.current) {
        return;
      }

      if (!session || session.role !== "admin") {
        setAuthorized(false);
        router.replace("/login");
        return;
      }

      setAuthorized(true);

      await initializeData();

      const [
        customers,
        orders,
        services,
        businessSettings,
      ] = await Promise.all([
        getCustomers(),
        getOrders(),
        getServices(),
        getBusinessSettings().catch(() => null),
      ]);

      if (version !== requestVersion.current) {
        return;
      }

      const pending = orders.filter(
        (order) => order.status === "Pending"
      ).length;

      const ongoing = orders.filter((order) =>
        [
          "Ongoing",
          "Washing",
          "Drying",
          "Ironing",
          "Folding",
          "Finishing",
        ].includes(order.status)
      ).length;

      const ready = orders.filter((order) =>
        ["Ready", "Ready for Pickup"].includes(
          order.status
        )
      ).length;

      const completed = orders.filter(
        (order) => order.status === "Completed"
      ).length;

      setStats({
        customers: customers.length,
        orders: orders.length,
        services: services.length,
        pending,
        ongoing,
        ready,
        completed,
      });

      setBusiness({
        ...DEFAULT_BUSINESS,
        ...(businessSettings || {}),
      });

      setBusinessLoaded(Boolean(businessSettings));
      setFailedLogo("");
      setCurrentTime(new Date());
    } catch (error) {
      if (version !== requestVersion.current) {
        return;
      }

      const message =
        error?.message ||
        "Unable to load dashboard.";

      setLoadError(message);

      Alert.alert("Error", message);
    } finally {
      if (version === requestVersion.current) {
        setLoading(false);
      }
    }
  }, []);

  // ======================================
  // REFRESH WHEN SCREEN RECEIVES FOCUS
  // ======================================

  useFocusEffect(
    useCallback(() => {
      loadDashboard();

      const timer = setInterval(() => {
        setCurrentTime(new Date());
      }, 30000);

      return () => {
        requestVersion.current += 1;
        clearInterval(timer);
      };
    }, [loadDashboard])
  );

  // ======================================
  // ADMIN AUTHORIZATION
  // ======================================

  async function requireAdmin() {
    const session = await getSession();

    if (!session || session.role !== "admin") {
      setAuthorized(false);

      Alert.alert(
        "Access Restricted",
        "Please log in as an administrator."
      );

      router.replace("/login");

      return false;
    }

    return true;
  }

  // ======================================
  // OPEN ORDER QR SCANNER
  // ======================================

  async function openQRScanner() {
    try {
      if (!(await requireAdmin())) {
        return;
      }

      router.push("/staff/scan-order");
    } catch (error) {
      Alert.alert(
        "Scanner Unavailable",
        error?.message ||
          "Unable to open the order QR scanner."
      );
    }
  }

  // ======================================
  // OPEN NOTIFICATION CENTER
  // ======================================

  async function openNotifications() {
    try {
      if (!(await requireAdmin())) {
        return;
      }

      router.push("/notifications");
    } catch (error) {
      Alert.alert(
        "Notifications Unavailable",
        error?.message ||
          "Unable to open the notification center."
      );
    }
  }

  // ======================================
  // OPEN CUSTOMER FEEDBACK
  // ======================================

  async function openCustomerFeedback() {
    try {
      if (!(await requireAdmin())) {
        return;
      }

      router.push("/admin/feedback");
    } catch (error) {
      Alert.alert(
        "Customer Feedback Unavailable",
        error?.message ||
          "Unable to open customer feedback."
      );
    }
  }

  // ======================================
  // OPEN BUSINESS SETTINGS
  // ======================================

  async function openBusinessSettings() {
    try {
      if (!(await requireAdmin())) {
        return;
      }

      router.push("/admin/business-settings");
    } catch (error) {
      Alert.alert(
        "Business Settings Unavailable",
        error?.message ||
          "Unable to open business settings."
      );
    }
  }

  // ======================================
  // BUSINESS INFORMATION
  // ======================================

  const operatingStatus = getOperatingStatus(
    business,
    currentTime
  );

  const shopName =
    String(business.shopName || "").trim() ||
    "WashTrack Laundry";

  const tagline =
    String(business.tagline || "").trim() ||
    "Laundry business overview";

  const hasCustomLogo =
    Boolean(business.logoUri) &&
    failedLogo !== business.logoUri;

  const statusColor = !operatingStatus.configured
    ? "#B45309"
    : operatingStatus.isOpen
    ? "#15803D"
    : "#B91C1C";

  const statusBackground =
    !operatingStatus.configured
      ? "#FEF3C7"
      : operatingStatus.isOpen
      ? "#DCFCE7"
      : "#FEE2E2";

  // ======================================
  // LOADING SCREEN
  // ======================================

  if (loading) {
    return (
      <LoadingState
        title="Loading dashboard..."
        description="Retrieving your laundry business information."
        fullScreen
      />
    );
  }

  // ======================================
  // ERROR SCREEN
  // ======================================

  if (loadError) {
    return (
      <View style={styles.center}>
        <Ionicons
          name="alert-circle-outline"
          size={48}
          color={colors.red}
        />

        <Text style={styles.errorTitle}>
          Unable to Load Dashboard
        </Text>

        <Text style={styles.errorMessage}>
          {loadError}
        </Text>

        <Pressable
          style={styles.retryButton}
          onPress={loadDashboard}
        >
          <Ionicons
            name="refresh-outline"
            size={20}
            color={colors.white}
          />

          <Text style={styles.retryText}>
            Try Again
          </Text>
        </Pressable>
      </View>
    );
  }

  // ======================================
  // UNAUTHORIZED SCREEN
  // ======================================

  if (!authorized) {
    return (
      <View style={styles.center}>
        <Ionicons
          name="lock-closed-outline"
          size={45}
          color={colors.red}
        />

        <Text style={styles.errorTitle}>
          Access Restricted
        </Text>

        <Text style={styles.errorMessage}>
          Please log in as an administrator.
        </Text>

        <Pressable
          style={styles.retryButton}
          onPress={() => router.replace("/login")}
        >
          <Text style={styles.retryText}>
            Return to Login
          </Text>
        </Pressable>
      </View>
    );
  }

  // ======================================
  // MAIN DASHBOARD
  // ======================================

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ==================================
            HEADER
        ================================== */}

        <View style={styles.header}>
          <View style={styles.headerTopRow}>
            <View style={styles.brandRow}>
              <Ionicons
                name="water-outline"
                size={15}
                color="#DBEAFE"
              />

              <Text style={styles.brand}>
                WASHTRACK
              </Text>
            </View>

            <NotificationBell
              variant="dark"
              size={23}
              style={styles.notificationBell}
            />
          </View>

          <View style={styles.headerMainRow}>
            <View style={styles.headerText}>
              <Text style={styles.adminLabel}>
                ADMIN DASHBOARD
              </Text>

              <Text style={styles.title}>
                {shopName}
              </Text>

              <Text style={styles.subtitle}>
                {tagline}
              </Text>

              {businessLoaded ? (
                <StatusBadge
                  status={operatingStatus.status}
                  label={operatingStatus.status}
                  tone={
                    !operatingStatus.configured
                      ? "amber"
                      : operatingStatus.isOpen
                        ? "green"
                        : "red"
                  }
                  icon={
                    !operatingStatus.configured
                      ? "alert-circle-outline"
                      : operatingStatus.isOpen
                        ? "checkmark-circle-outline"
                        : "time-outline"
                  }
                  size="small"
                  style={{ marginTop: 12 }}
                />
              ) : null}
            </View>

            <View style={styles.logoContainer}>
              <Image
                source={
                  hasCustomLogo
                    ? { uri: business.logoUri }
                    : require("../../../assets/images/washtrack-logo.png")
                }
                style={styles.logoImage}
                resizeMode="contain"
                onError={() => {
                  if (hasCustomLogo) {
                    setFailedLogo(
                      business.logoUri
                    );
                  }
                }}
              />
            </View>
          </View>
        </View>

        {/* ==================================
            BUSINESS PROFILE
        ================================== */}

        <View style={styles.businessCard}>
          <View style={styles.businessCardHeader}>
            <View style={styles.businessCardIcon}>
              <Ionicons
                name="storefront-outline"
                size={24}
                color={colors.primary}
              />
            </View>

            <View style={styles.actionTextContainer}>
              <Text style={styles.businessCardTitle}>
                Business Profile
              </Text>

              <Text style={styles.businessCardSubtitle}>
                Your laundry shop information
              </Text>
            </View>

            <Pressable
              onPress={openBusinessSettings}
              accessibilityRole="button"
              accessibilityLabel="Edit Business Settings"
              style={({ pressed }) => [
                styles.businessEditButton,
                pressed && styles.pressedAction,
              ]}
            >
              <Ionicons
                name="create-outline"
                size={18}
                color={colors.primary}
              />

              <Text style={styles.businessEditText}>
                Edit
              </Text>
            </Pressable>
          </View>

          <View style={styles.businessDivider} />

          {businessLoaded ? (
            <>
              <BusinessDetail
                icon="storefront-outline"
                label="Laundry Shop"
                value={shopName}
              />

              <BusinessDetail
                icon="location-outline"
                label="Business Address"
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
                value={formatBusinessDays(business)}
              />

              <BusinessDetail
                icon="time-outline"
                label="Operating Hours"
                value={formatBusinessHours(business)}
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
                    { color: statusColor },
                  ]}
                >
                  {operatingStatus.message}
                </Text>
              </View>
            </>
          ) : (
            <View style={styles.businessUnavailable}>
              <Ionicons
                name="information-circle-outline"
                size={23}
                color={colors.primary}
              />

              <Text style={styles.businessUnavailableText}>
                Business information is unavailable.
                Open Business Settings to review
                your configuration.
              </Text>
            </View>
          )}

          <View style={styles.businessDivider} />

          <Text style={styles.poweredBy}>
            Powered by WashTrack
          </Text>
        </View>

        {/* ==================================
            OVERVIEW
        ================================== */}

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>
              Overview
            </Text>

            <Text style={styles.sectionSubtitle}>
              Current laundry activity
            </Text>
          </View>

          <View style={styles.updatedBadge}>
            <View style={styles.updatedDot} />

            <Text style={styles.updatedText}>
              Updated
            </Text>
          </View>
        </View>

        {/* ==================================
            DASHBOARD STATISTICS
        ================================== */}

        <View style={styles.statsGrid}>
          <StatCard
            label="Total Orders"
            value={stats.orders}
            icon="receipt-outline"
            iconColor={colors.primary}
            iconBackground="#DBEAFE"
          />

          <StatCard
            label="Customers"
            value={stats.customers}
            icon="people-outline"
            iconColor={colors.purple}
            iconBackground="#F3E8FF"
          />

          <StatCard
            label="Pending"
            value={stats.pending}
            icon="time-outline"
            iconColor={colors.orange}
            iconBackground="#FFEDD5"
          />

          <StatCard
            label="Ongoing"
            value={stats.ongoing}
            icon="sync-outline"
            iconColor={colors.primary}
            iconBackground="#DBEAFE"
          />

          <StatCard
            label="Ready for Pickup"
            value={stats.ready}
            icon="bag-check-outline"
            iconColor={colors.green}
            iconBackground="#DCFCE7"
          />

          <StatCard
            label="Completed"
            value={stats.completed}
            icon="checkmark-done-outline"
            iconColor={colors.green}
            iconBackground="#DCFCE7"
          />
        </View>

        {/* ==================================
            LAUNDRY SERVICES
        ================================== */}

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>
              Laundry Services
            </Text>

            <Text style={styles.sectionSubtitle}>
              Manage your available services
            </Text>
          </View>
        </View>

        <View style={styles.servicesSummary}>
          <View style={styles.servicesIcon}>
            <Ionicons
              name="shirt-outline"
              size={27}
              color={colors.primary}
            />
          </View>

          <View style={styles.servicesInfo}>
            <Text style={styles.servicesLabel}>
              Available Services
            </Text>

            <Text style={styles.servicesCount}>
              {stats.services}
            </Text>
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.servicesButton,
              pressed && styles.pressedAction,
            ]}
            onPress={() =>
              router.push("/admin/services")
            }
            accessibilityRole="button"
            accessibilityLabel="Manage Laundry Services"
          >
            <Text style={styles.servicesButtonText}>
              Manage
            </Text>

            <Ionicons
              name="chevron-forward"
              size={15}
              color={colors.white}
            />
          </Pressable>
        </View>

        {/* ==================================
            QUICK ACTIONS
        ================================== */}

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>
              Quick Actions
            </Text>

            <Text style={styles.sectionSubtitle}>
              Access management features
            </Text>
          </View>
        </View>

        {/* CREATE NEW ORDER */}

        <ActionCard
          title="Create New Order"
          subtitle="Register a new laundry transaction"
          icon="add"
          variant="primary"
          onPress={() =>
            router.push("/staff/create-order")
          }
        />

        {/* SCAN ORDER QR */}

        <ActionCard
          title="Scan Order QR"
          subtitle="Quickly retrieve a customer's laundry order"
          icon="qr-code-outline"
          variant="outline"
          onPress={openQRScanner}
          accessibilityHint="Open the camera to scan a WashTrack laundry order ticket"
        />

        {/* MANAGE STAFF ACCOUNTS */}

        <ActionCard
          title="Manage Staff Accounts"
          subtitle="Add, edit, and manage employee access"
          icon="people-outline"
          variant="primary"
          onPress={() =>
            router.push("/admin/staff")
          }
        />

        {/* NOTIFICATION CENTER */}

        <ActionCard
          title="Notification Center"
          subtitle="Monitor order, payment, and pickup updates"
          icon="notifications-outline"
          onPress={openNotifications}
          accessibilityHint="View laundry order, payment, and operational notifications"
        />

        {/* CUSTOMER FEEDBACK */}

        <ActionCard
          title="Customer Feedback"
          subtitle="Monitor customer ratings, reviews, and service satisfaction"
          icon="chatbubbles-outline"
          variant="outline"
          onPress={openCustomerFeedback}
          accessibilityHint="View customer feedback and satisfaction analytics"
        />

        {/* BUSINESS SETTINGS */}

        <ActionCard
          title="Business Settings"
          subtitle="Customize shop logo, branding, contact information, and operating hours"
          icon="storefront-outline"
          onPress={openBusinessSettings}
          accessibilityHint="Customize your laundry shop information and branding"
        />

        {/* ==================================
            QR ORDER MANAGEMENT INFORMATION
        ================================== */}

        <View style={styles.qrInfoCard}>
          <View style={styles.qrInfoHeader}>
            <View style={styles.qrInfoIcon}>
              <Ionicons
                name="scan-outline"
                size={23}
                color={colors.primary}
              />
            </View>

            <View style={styles.actionTextContainer}>
              <Text style={styles.qrInfoTitle}>
                Digital Order Management
              </Text>

              <Text style={styles.qrInfoSubtitle}>
                QR-based laundry order identification
              </Text>
            </View>
          </View>

          <View style={styles.qrInfoDivider} />

          <QRFeature
            icon="qr-code-outline"
            title="Digital Order Tickets"
            description="Identify laundry orders using unique WashTrack QR tickets."
          />

          <QRFeature
            icon="search-outline"
            title="Quick Order Lookup"
            description="Retrieve an existing order without manually searching the entire queue."
          />

          <QRFeature
            icon="card-outline"
            title="Payment Verification"
            description="Review the customer's recorded payment status before releasing laundry."
          />

          <QRFeature
            icon="shield-checkmark-outline"
            title="Authorized Order Management"
            description="Order scanning is restricted to authorized staff and administrators."
          />

          <View style={styles.qrNotice}>
            <Ionicons
              name="information-circle-outline"
              size={20}
              color={colors.primary}
            />

            <Text style={styles.qrNoticeText}>
              Order QR tickets are used for
              identification only. Scanning does not
              automatically verify payments, update
              laundry status, or authorize order release.
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* ==================================
          BOTTOM NAVIGATION
      ================================== */}

      <View style={styles.tabBar}>
        <TabButton
          title="Home"
          icon="home"
          active
          onPress={() =>
            router.replace("/admin")
          }
        />

        <TabButton
          title="Orders"
          icon="receipt-outline"
          onPress={() =>
            router.push("/staff/orders")
          }
        />

        <TabButton
          title="New Order"
          icon="add-circle-outline"
          onPress={() =>
            router.push("/staff/create-order")
          }
        />

        <TabButton
          title="Customers"
          icon="people-outline"
          onPress={() =>
            router.push("/staff/customers")
          }
        />

        <TabButton
          title="Services"
          icon="shirt-outline"
          onPress={() =>
            router.push("/admin/services")
          }
        />

        <TabButton
          title="Reports"
          icon="bar-chart-outline"
          onPress={() =>
            router.push("/admin/reports")
          }
        />

        <TabButton
          title="Settings"
          icon="settings-outline"
          onPress={() =>
            router.push("/settings")
          }
        />
      </View>
    </View>
  );
}

// ========================================
// BUSINESS DETAIL COMPONENT
// ========================================

function BusinessDetail({
  icon,
  label,
  value,
}) {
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
          {value || "Not configured"}
        </Text>
      </View>
    </View>
  );
}

// ========================================
// STAT CARD COMPONENT
// ========================================

function StatCard({
  label,
  value,
  icon,
  iconColor,
  iconBackground,
}) {
  return (
    <AppCard
      style={styles.statCard}
      padding={17}
      accessible
      accessibilityLabel={`${label}: ${value}`}
    >
      <View
        style={[
          styles.statIcon,
          { backgroundColor: iconBackground },
        ]}
      >
        <Ionicons
          name={icon}
          size={22}
          color={iconColor}
        />
      </View>

      <Text style={styles.statValue}>
        {value}
      </Text>

      <Text style={styles.statLabel}>
        {label}
      </Text>
    </AppCard>
  );
}

// ========================================
// QUICK ACTION COMPONENT
// ========================================

function ActionCard({
  title,
  subtitle,
  icon,
  onPress,
  variant = "default",
  accessibilityHint,
}) {
  const primary = variant === "primary";
  const outline = variant === "outline";

  return (
    <Pressable
      style={({ pressed }) => [
        styles.actionCard,
        primary && styles.primaryAction,
        outline && styles.outlineAction,
        pressed && styles.pressedAction,
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
    >
      <View
        style={[
          styles.actionIcon,
          primary && styles.primaryActionIcon,
        ]}
      >
        <Ionicons
          name={icon}
          size={25}
          color={colors.primary}
        />
      </View>

      <View style={styles.actionTextContainer}>
        <Text
          style={[
            styles.actionTitle,
            primary && styles.primaryActionTitle,
            outline && styles.outlineActionTitle,
          ]}
        >
          {title}
        </Text>

        <Text
          style={[
            styles.actionSubtitle,
            primary && styles.primaryActionSubtitle,
          ]}
        >
          {subtitle}
        </Text>
      </View>

      <View
        style={
          outline
            ? styles.scanArrow
            : undefined
        }
      >
        <Ionicons
          name="chevron-forward"
          size={21}
          color={
            primary
              ? colors.white
              : colors.primary
          }
        />
      </View>
    </Pressable>
  );
}

// ========================================
// QR FEATURE COMPONENT
// ========================================

function QRFeature({
  icon,
  title,
  description,
}) {
  return (
    <View style={styles.qrFeatureRow}>
      <View style={styles.qrFeatureIcon}>
        <Ionicons
          name={icon}
          size={19}
          color={colors.primary}
        />
      </View>

      <View style={styles.qrFeatureContent}>
        <Text style={styles.qrFeatureTitle}>
          {title}
        </Text>

        <Text style={styles.qrFeatureDescription}>
          {description}
        </Text>
      </View>
    </View>
  );
}

// ========================================
// TAB BUTTON COMPONENT
// ========================================

function TabButton({
  title,
  icon,
  onPress,
  active = false,
}) {
  return (
    <Pressable
      style={styles.tabButton}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{
        selected: active,
      }}
    >
      <Ionicons
        name={icon}
        size={21}
        color={
          active
            ? colors.primary
            : colors.secondary
        }
      />

      <Text
        style={[
          styles.tabText,
          active && styles.activeTabText,
        ]}
        numberOfLines={1}
      >
        {title}
      </Text>
    </Pressable>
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

  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.background,
    padding: 25,
  },

  loadingText: {
    color: colors.secondary,
    marginTop: 12,
    fontSize: 13,
  },

  errorTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: "800",
    textAlign: "center",
    marginTop: 16,
  },

  errorMessage: {
    color: colors.secondary,
    fontSize: 13,
    lineHeight: 21,
    textAlign: "center",
    marginTop: 10,
    marginBottom: 20,
  },

  retryButton: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },

  retryText: {
    color: colors.white,
    fontSize: 13,
    fontWeight: "700",
  },

  content: {
    paddingBottom: 35,
  },

  // ========================================
  // HEADER
  // ========================================

  header: {
    backgroundColor: colors.primary,
    paddingTop: 55,
    paddingBottom: 30,
    paddingHorizontal: 22,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    marginBottom: 25,
  },

  headerTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },

  headerMainRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },

  headerText: {
    flex: 1,
    paddingRight: 10,
  },

  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },

  brand: {
    color: "#DBEAFE",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 2,
  },

  adminLabel: {
    color: "#DBEAFE",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.3,
    marginBottom: 7,
  },

  title: {
    color: colors.white,
    fontSize: 24,
    fontWeight: "800",
  },

  subtitle: {
    color: "#DBEAFE",
    fontSize: 12,
    marginTop: 8,
    lineHeight: 18,
  },

  notificationBell: {
    width: 43,
    height: 43,
    borderRadius: 13,
  },

  logoContainer: {
    width: 72,
    height: 72,
    backgroundColor: colors.white,
    borderRadius: 18,
    padding: 5,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#DBEAFE",
    overflow: "hidden",
  },

  logoImage: {
    width: "100%",
    height: "100%",
  },

  // ========================================
  // BUSINESS OPERATING STATUS
  // ========================================

  businessStatus: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
    marginTop: 12,
  },

  businessStatusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },

  businessStatusText: {
    fontSize: 11,
    fontWeight: "800",
  },

  // ========================================
  // BUSINESS PROFILE CARD
  // ========================================

  businessCard: {
    backgroundColor: themeColors.surface,
    borderRadius: themeRadius.lg,
    borderWidth: 1,
    borderColor: themeColors.border,
    marginHorizontal: 20,
    marginBottom: 25,
    padding: 17,
  },

  businessCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },

  businessCardIcon: {
    width: 46,
    height: 46,
    borderRadius: 13,
    backgroundColor: "#DBEAFE",
    alignItems: "center",
    justifyContent: "center",
  },

  businessCardTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.text,
  },

  businessCardSubtitle: {
    fontSize: 11,
    color: colors.secondary,
    lineHeight: 17,
    marginTop: 4,
  },

  businessEditButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#DBEAFE",
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 10,
    gap: 5,
  },

  businessEditText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "800",
  },

  businessDivider: {
    height: 1,
    backgroundColor: "#E2E8F0",
    marginVertical: 15,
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
    minWidth: 0,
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
    padding: 12,
    borderRadius: 12,
    gap: 9,
    marginTop: 2,
  },

  businessScheduleText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 18,
  },

  businessUnavailable: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 13,
    borderRadius: 12,
    backgroundColor: colors.background,
  },

  businessUnavailableText: {
    flex: 1,
    color: colors.secondary,
    fontSize: 12,
    lineHeight: 19,
  },

  poweredBy: {
    fontSize: 10,
    fontWeight: "600",
    color: colors.secondary,
    textAlign: "center",
  },

  // ========================================
  // SECTION HEADERS
  // ========================================

  sectionHeader: {
    marginHorizontal: 20,
    marginBottom: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  sectionTitle: {
    color: colors.text,
    fontSize: 19,
    fontWeight: "800",
  },

  sectionSubtitle: {
    color: colors.secondary,
    fontSize: 12,
    marginTop: 5,
  },

  updatedBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#DCFCE7",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 20,
    gap: 6,
  },

  updatedDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.green,
  },

  updatedText: {
    color: colors.green,
    fontSize: 11,
    fontWeight: "700",
  },

  // ========================================
  // STATISTICS
  // ========================================

  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    marginBottom: 22,
  },

  statCard: {
    width: "48%",
    backgroundColor: themeColors.surface,
    borderWidth: 1,
    borderColor: themeColors.border,
    borderRadius: themeRadius.lg,
    padding: 17,
    marginBottom: 13,
    minHeight: 145,
  },

  statIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 13,
  },

  statValue: {
    color: colors.text,
    fontSize: 29,
    fontWeight: "900",
  },

  statLabel: {
    color: colors.secondary,
    fontSize: 12,
    fontWeight: "600",
    marginTop: 5,
  },

  // ========================================
  // LAUNDRY SERVICES
  // ========================================

  servicesSummary: {
    backgroundColor: "#DBEAFE",
    borderRadius: 17,
    padding: 17,
    marginHorizontal: 20,
    marginBottom: 26,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  servicesIcon: {
    width: 48,
    height: 48,
    backgroundColor: colors.white,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },

  servicesInfo: {
    flex: 1,
  },

  servicesLabel: {
    color: colors.secondary,
    fontSize: 12,
    fontWeight: "600",
  },

  servicesCount: {
    color: colors.primary,
    fontSize: 27,
    fontWeight: "900",
    marginTop: 3,
  },

  servicesButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },

  servicesButtonText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: "800",
  },

  // ========================================
  // QUICK ACTIONS
  // ========================================

  actionCard: {
    backgroundColor: themeColors.surface,
    borderWidth: 1,
    borderColor: themeColors.border,
    borderRadius: themeRadius.lg,
    padding: 16,
    marginHorizontal: 20,
    marginBottom: 13,
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
  },

  primaryAction: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
    padding: 17,
  },

  outlineAction: {
    borderWidth: 1.5,
    borderColor: colors.primary,
    padding: 17,
  },

  actionIcon: {
    width: 46,
    height: 46,
    borderRadius: 13,
    backgroundColor: "#DBEAFE",
    alignItems: "center",
    justifyContent: "center",
  },

  primaryActionIcon: {
    backgroundColor: colors.white,
  },

  actionTextContainer: {
    flex: 1,
    minWidth: 0,
  },

  actionTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800",
  },

  primaryActionTitle: {
    color: colors.white,
  },

  outlineActionTitle: {
    color: colors.primary,
  },

  actionSubtitle: {
    color: colors.secondary,
    fontSize: 11,
    marginTop: 5,
    lineHeight: 17,
  },

  primaryActionSubtitle: {
    color: "#DBEAFE",
  },

  pressedAction: {
    opacity: 0.82,
  },

  scanArrow: {
    width: 30,
    height: 30,
    backgroundColor: colors.background,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },

  // ========================================
  // QR ORDER MANAGEMENT INFORMATION
  // ========================================

  qrInfoCard: {
    backgroundColor: themeColors.surface,
    borderWidth: 1,
    borderColor: themeColors.border,
    borderRadius: themeRadius.lg,
    marginHorizontal: 20,
    marginTop: 5,
    padding: 17,
  },

  qrInfoHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  qrInfoIcon: {
    width: 45,
    height: 45,
    backgroundColor: "#DBEAFE",
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },

  qrInfoTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800",
  },

  qrInfoSubtitle: {
    color: colors.secondary,
    fontSize: 11,
    marginTop: 5,
    lineHeight: 17,
  },

  qrInfoDivider: {
    height: 1,
    backgroundColor: "#E2E8F0",
    marginVertical: 17,
  },

  qrFeatureRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 11,
    marginBottom: 17,
  },

  qrFeatureIcon: {
    width: 35,
    height: 35,
    backgroundColor: colors.background,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },

  qrFeatureContent: {
    flex: 1,
  },

  qrFeatureTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 4,
  },

  qrFeatureDescription: {
    color: colors.secondary,
    fontSize: 11,
    lineHeight: 18,
  },

  qrNotice: {
    backgroundColor: colors.background,
    borderRadius: 11,
    padding: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    marginTop: 3,
  },

  qrNoticeText: {
    flex: 1,
    color: colors.primary,
    fontSize: 11,
    lineHeight: 18,
  },

  // ========================================
  // BOTTOM NAVIGATION
  // ========================================

  tabBar: {
    flexDirection: "row",
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 12,
    paddingBottom: 15,
    paddingHorizontal: 2,
  },

  tabButton: {
    flex: 1,
    minWidth: 0,
    minHeight: themeSizes.touchTarget,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 1,
  },

  tabText: {
    color: colors.secondary,
    fontSize: 9,
    fontWeight: "600",
    marginTop: 5,
    textAlign: "center",
  },

  activeTabText: {
    color: colors.primary,
    fontWeight: "800",
  },
});
