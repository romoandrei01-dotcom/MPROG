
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
  getBusinessSettings,
  getCustomers,
  getOrders,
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
// DEFAULT BUSINESS INFORMATION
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

const DEFAULT_STATS = {
  customers: 0,
  orders: 0,
  pending: 0,
  ongoing: 0,
  ready: 0,
  completed: 0,
};

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

// ========================================
// BUSINESS HELPERS
// ========================================

function cleanText(value) {
  return String(value ?? "").trim();
}

function normalizeOperatingDays(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  return WEEKDAYS.filter((day) =>
    value.some((item) => {
      const normalized = cleanText(item).toLowerCase();

      return (
        normalized === day.toLowerCase() ||
        normalized === day.slice(0, 3).toLowerCase()
      );
    })
  );
}

function toMinutes(value) {
  const match = cleanText(value).match(
    /^([01]\d|2[0-3]):([0-5]\d)$/
  );

  if (!match) {
    return null;
  }

  return Number(match[1]) * 60 + Number(match[2]);
}

function formatTime(value) {
  const minutes = toMinutes(value);

  if (minutes === null) {
    return "Not configured";
  }

  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;

  const period = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;

  return `${displayHour}:${String(minute).padStart(
    2,
    "0"
  )} ${period}`;
}

function formatBusinessDays(business) {
  const selected = normalizeOperatingDays(
    business?.operatingDays
  );

  if (!selected.length) {
    return "Not configured";
  }

  if (selected.length === 7) {
    return "Monday – Sunday";
  }

  const mondayFirst = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ];

  const ordered = mondayFirst.filter((day) =>
    selected.includes(day)
  );

  const indexes = ordered.map((day) =>
    mondayFirst.indexOf(day)
  );

  const consecutive = indexes.every(
    (value, index) =>
      index === 0 ||
      value === indexes[index - 1] + 1
  );

  if (ordered.length > 2 && consecutive) {
    return `${ordered[0]} – ${
      ordered[ordered.length - 1]
    }`;
  }

  return ordered.join(", ");
}

function formatBusinessHours(business) {
  const opening = toMinutes(business?.openingTime);
  const closing = toMinutes(business?.closingTime);

  if (
    opening === null ||
    closing === null ||
    opening === closing
  ) {
    return "Not configured";
  }

  return `${formatTime(
    business.openingTime
  )} – ${formatTime(business.closingTime)}${
    closing < opening ? " (next day)" : ""
  }`;
}

function getOperatingStatus(
  business,
  now = new Date()
) {
  const selectedDays = normalizeOperatingDays(
    business?.operatingDays
  );

  const opening = toMinutes(business?.openingTime);
  const closing = toMinutes(business?.closingTime);

  const today = WEEKDAYS[now.getDay()];

  const yesterday =
    WEEKDAYS[(now.getDay() + 6) % 7];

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
      message:
        "The administrator has not configured the operating schedule.",
    };
  }

  let isOpen = false;

  if (closing > opening) {
    isOpen =
      selectedDays.includes(today) &&
      current >= opening &&
      current < closing;
  } else {
    isOpen =
      (selectedDays.includes(today) &&
        current >= opening) ||
      (selectedDays.includes(yesterday) &&
        current < closing);
  }

  if (isOpen) {
    return {
      isOpen: true,
      configured: true,
      status: "Open Now",
      message: `The laundry shop is open until ${formatTime(
        business.closingTime
      )}.`,
    };
  }

  return {
    isOpen: false,
    configured: true,
    status: "Closed",
    message:
      "The laundry shop is currently outside its operating hours.",
  };
}

// ========================================
// STAFF DASHBOARD
// ========================================

export default function StaffDashboard() {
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

  // ========================================
  // LOAD DASHBOARD
  // ========================================

  const loadDashboard = useCallback(async () => {
    const version = ++requestVersion.current;

    try {
      setLoading(true);
      setLoadError("");

      const session = await getSession();

      if (version !== requestVersion.current) {
        return;
      }

      if (!session || session.role !== "staff") {
        setAuthorized(false);
        router.replace("/login");
        return;
      }

      setAuthorized(true);

      await initializeData();

      const [
        customers,
        orders,
        businessSettings,
      ] = await Promise.all([
        getCustomers(),
        getOrders(),
        Promise.resolve()
          .then(() => getBusinessSettings())
          .catch(() => null),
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

  // ========================================
  // REFRESH DASHBOARD AND BUSINESS STATUS
  // ========================================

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

  // ========================================
  // STAFF AUTHORIZATION
  // ========================================

  async function requireStaff() {
    const session = await getSession();

    if (!session || session.role !== "staff") {
      setAuthorized(false);

      Alert.alert(
        "Access Restricted",
        "Please log in as an authorized staff member."
      );

      router.replace("/login");

      return false;
    }

    return true;
  }

  // ========================================
  // OPEN ORDER QR SCANNER
  // ========================================

  async function openQRScanner() {
    try {
      if (!(await requireStaff())) {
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

  // ========================================
  // OPEN NOTIFICATION CENTER
  // ========================================

  async function openNotifications() {
    try {
      if (!(await requireStaff())) {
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

  // ========================================
  // BUSINESS INFORMATION
  // ========================================

  const shopName =
    cleanText(business.shopName) ||
    "WashTrack Laundry";

  const tagline =
    cleanText(business.tagline) ||
    "Manage daily laundry operations";

  const operatingStatus = getOperatingStatus(
    business,
    currentTime
  );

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

  // ========================================
  // LOADING SCREEN
  // ========================================

  if (loading) {
    return (
      <LoadingState
        title="Loading dashboard..."
        description="Retrieving daily laundry operations."
        fullScreen
      />
    );
  }

  // ========================================
  // ERROR SCREEN
  // ========================================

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

  // ========================================
  // UNAUTHORIZED SCREEN
  // ========================================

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
          Please log in as an authorized staff member.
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

  // ========================================
  // MAIN DASHBOARD
  // ========================================

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ======================================
            HEADER
        ====================================== */}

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
              <Text style={styles.staffLabel}>
                STAFF DASHBOARD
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
                    setFailedLogo(business.logoUri);
                  }
                }}
              />
            </View>
          </View>
        </View>

        {/* ======================================
            BUSINESS PROFILE
        ====================================== */}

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
                Shop Information
              </Text>

              <Text style={styles.businessCardSubtitle}>
                Business details and operating schedule
              </Text>
            </View>

            <View style={styles.readOnlyBadge}>
              <Ionicons
                name="lock-closed-outline"
                size={12}
                color={colors.secondary}
              />

              <Text style={styles.readOnlyText}>
                View Only
              </Text>
            </View>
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
                value={
                  business.contactNumber ||
                  business.phone
                }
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
                Business information is currently
                unavailable. Please contact your
                administrator.
              </Text>
            </View>
          )}

          <View style={styles.businessDivider} />

          <View style={styles.businessPermissionNote}>
            <Ionicons
              name="shield-checkmark-outline"
              size={16}
              color={colors.secondary}
            />

            <Text style={styles.businessPermissionText}>
              Business information is managed by the
              administrator.
            </Text>
          </View>
        </View>

        {/* ======================================
            OVERVIEW
        ====================================== */}

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>
              Overview
            </Text>

            <Text style={styles.sectionSubtitle}>
              Current laundry activity
            </Text>
          </View>

          <View style={styles.liveBadge}>
            <View style={styles.liveDot} />

            <Text style={styles.liveText}>
              Updated
            </Text>
          </View>
        </View>

        {/* ======================================
            DASHBOARD STATISTICS
        ====================================== */}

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

        {/* ======================================
            QUICK ACTIONS
        ====================================== */}

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>
              Quick Actions
            </Text>

            <Text style={styles.sectionSubtitle}>
              Access frequently used features
            </Text>
          </View>
        </View>

        {/* CREATE NEW ORDER */}

        <Pressable
          style={({ pressed }) => [
            styles.primaryAction,
            pressed && styles.pressedAction,
          ]}
          onPress={() =>
            router.push("/staff/create-order")
          }
          accessibilityRole="button"
          accessibilityLabel="Create New Order"
        >
          <View style={styles.primaryActionIcon}>
            <Ionicons
              name="add"
              size={25}
              color={colors.primary}
            />
          </View>

          <View style={styles.actionTextContainer}>
            <Text style={styles.primaryActionTitle}>
              Create New Order
            </Text>

            <Text style={styles.primaryActionSubtitle}>
              Register a new laundry transaction
            </Text>
          </View>

          <Ionicons
            name="chevron-forward"
            size={21}
            color={colors.white}
          />
        </Pressable>

        {/* ======================================
            SCAN ORDER QR
        ====================================== */}

        <Pressable
          style={({ pressed }) => [
            styles.scanAction,
            pressed && styles.pressedAction,
          ]}
          onPress={openQRScanner}
          accessibilityRole="button"
          accessibilityLabel="Scan Order QR"
          accessibilityHint="Opens the camera to scan a WashTrack laundry order ticket"
        >
          <View style={styles.scanActionIcon}>
            <Ionicons
              name="qr-code-outline"
              size={26}
              color={colors.primary}
            />
          </View>

          <View style={styles.actionTextContainer}>
            <Text style={styles.scanActionTitle}>
              Scan Order QR
            </Text>

            <Text style={styles.scanActionSubtitle}>
              Retrieve a customer's laundry order
            </Text>
          </View>

          <View style={styles.scanArrow}>
            <Ionicons
              name="chevron-forward"
              size={21}
              color={colors.primary}
            />
          </View>
        </Pressable>

        {/* ORDERS AND CUSTOMERS */}

        <View style={styles.actionGrid}>
          <QuickAction
            title="View Orders"
            subtitle="Manage queue"
            icon="receipt-outline"
            onPress={() =>
              router.push("/staff/orders")
            }
          />

          <QuickAction
            title="Customers"
            subtitle="View records"
            icon="people-outline"
            onPress={() =>
              router.push("/staff/customers")
            }
          />
        </View>

        {/* ======================================
            NOTIFICATION CENTER
        ====================================== */}

        <Pressable
          style={({ pressed }) => [
            styles.notificationAction,
            pressed && styles.pressedAction,
          ]}
          onPress={openNotifications}
          accessibilityRole="button"
          accessibilityLabel="Open Notification Center"
        >
          <View style={styles.notificationActionIcon}>
            <Ionicons
              name="notifications-outline"
              size={25}
              color={colors.primary}
            />
          </View>

          <View style={styles.actionTextContainer}>
            <Text style={styles.notificationActionTitle}>
              Notification Center
            </Text>

            <Text style={styles.notificationActionSubtitle}>
              View order, payment, and pickup updates
            </Text>
          </View>

          <Ionicons
            name="chevron-forward"
            size={20}
            color={colors.primary}
          />
        </Pressable>

        {/* ======================================
            QR SCANNER INFORMATION
        ====================================== */}

        <View style={styles.qrInfoCard}>
          <View style={styles.qrInfoHeader}>
            <View style={styles.qrInfoIcon}>
              <Ionicons
                name="scan-outline"
                size={21}
                color={colors.primary}
              />
            </View>

            <View style={styles.actionTextContainer}>
              <Text style={styles.qrInfoTitle}>
                Digital Order Tickets
              </Text>

              <Text style={styles.qrInfoSubtitle}>
                Faster order identification
              </Text>
            </View>
          </View>

          <View style={styles.qrInfoDivider} />

          <QRInstruction
            number="1"
            description="Ask the customer to present their WashTrack order QR ticket."
          />

          <QRInstruction
            number="2"
            description="Open the QR scanner and scan the customer's ticket."
          />

          <QRInstruction
            number="3"
            description="Review the order details, laundry status, and payment status."
          />

          <QRInstruction
            number="4"
            description="Confirm payment and complete the laundry release verification before handing over the order."
          />

          <View style={styles.qrNotice}>
            <Ionicons
              name="information-circle-outline"
              size={19}
              color={colors.primary}
            />

            <Text style={styles.qrNoticeText}>
              Scanning an order ticket does not
              automatically confirm payment or
              complete a laundry order.
            </Text>
          </View>
        </View>

        {/* ======================================
            FOOTER BRANDING
        ====================================== */}

        <View style={styles.footer}>
          <Ionicons
            name="water-outline"
            size={19}
            color={colors.primary}
          />

          <Text style={styles.footerShopName}>
            {shopName}
          </Text>

          <Text style={styles.footerText}>
            Powered by WashTrack
          </Text>

          <Text style={styles.footerDescription}>
            Laundry Order and Queue Management System
          </Text>
        </View>
      </ScrollView>

      {/* ======================================
          BOTTOM NAVIGATION
      ====================================== */}

      <View style={styles.tabBar}>
        <TabButton
          title="Home"
          icon="home"
          active
          onPress={() =>
            router.replace("/staff")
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
          {cleanText(value) || "Not configured"}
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

function QuickAction({
  title,
  subtitle,
  icon,
  onPress,
}) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.quickAction,
        pressed && styles.pressedAction,
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      <View style={styles.quickActionIcon}>
        <Ionicons
          name={icon}
          size={23}
          color={colors.primary}
        />
      </View>

      <Text style={styles.quickActionTitle}>
        {title}
      </Text>

      <Text style={styles.quickActionSubtitle}>
        {subtitle}
      </Text>
    </Pressable>
  );
}

// ========================================
// QR INSTRUCTION COMPONENT
// ========================================

function QRInstruction({
  number,
  description,
}) {
  return (
    <View style={styles.qrInstructionRow}>
      <View style={styles.qrStepNumber}>
        <Text style={styles.qrStepText}>
          {number}
        </Text>
      </View>

      <Text style={styles.qrInstructionText}>
        {description}
      </Text>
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

  staffLabel: {
    color: "#DBEAFE",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.3,
    marginBottom: 7,
  },

  title: {
    color: colors.white,
    fontSize: 23,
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
  // BUSINESS PROFILE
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
    gap: 10,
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

  readOnlyBadge: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 8,
    gap: 4,
  },

  readOnlyText: {
    color: colors.secondary,
    fontSize: 9,
    fontWeight: "700",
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

  businessPermissionNote: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },

  businessPermissionText: {
    flex: 1,
    fontSize: 10,
    color: colors.secondary,
    lineHeight: 16,
    fontWeight: "500",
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

  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#DCFCE7",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 20,
    gap: 6,
  },

  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.green,
  },

  liveText: {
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
  // PRIMARY ACTION
  // ========================================

  primaryAction: {
    backgroundColor: colors.primary,
    borderRadius: 17,
    padding: 17,
    marginHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    marginBottom: 13,
  },

  primaryActionIcon: {
    width: 46,
    height: 46,
    backgroundColor: colors.white,
    borderRadius: 13,
    justifyContent: "center",
    alignItems: "center",
  },

  actionTextContainer: {
    flex: 1,
    minWidth: 0,
  },

  primaryActionTitle: {
    color: colors.white,
    fontSize: 15,
    fontWeight: "800",
  },

  primaryActionSubtitle: {
    color: "#DBEAFE",
    fontSize: 11,
    marginTop: 5,
    lineHeight: 17,
  },

  pressedAction: {
    opacity: 0.82,
  },

  // ========================================
  // SCAN ORDER QR ACTION
  // ========================================

  scanAction: {
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderRadius: 17,
    padding: 17,
    marginHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    marginBottom: 13,
  },

  scanActionIcon: {
    width: 46,
    height: 46,
    backgroundColor: "#DBEAFE",
    borderRadius: 13,
    justifyContent: "center",
    alignItems: "center",
  },

  scanActionTitle: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: "800",
  },

  scanActionSubtitle: {
    color: colors.secondary,
    fontSize: 11,
    marginTop: 5,
    lineHeight: 17,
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
  // QUICK ACTIONS
  // ========================================

  actionGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginHorizontal: 20,
    gap: 12,
    marginBottom: 12,
  },

  quickAction: {
    flex: 1,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 16,
    minHeight: 125,
  },

  quickActionIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#DBEAFE",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },

  quickActionTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "800",
  },

  quickActionSubtitle: {
    color: colors.secondary,
    fontSize: 11,
    marginTop: 5,
  },

  // ========================================
  // NOTIFICATION CENTER ACTION
  // ========================================

  notificationAction: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 17,
    padding: 16,
    marginHorizontal: 20,
    marginBottom: 13,
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
  },

  notificationActionIcon: {
    width: 46,
    height: 46,
    borderRadius: 13,
    backgroundColor: "#DBEAFE",
    alignItems: "center",
    justifyContent: "center",
  },

  notificationActionTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800",
  },

  notificationActionSubtitle: {
    color: colors.secondary,
    fontSize: 11,
    marginTop: 5,
    lineHeight: 17,
  },

  // ========================================
  // QR SCANNER INFORMATION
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
    width: 42,
    height: 42,
    backgroundColor: "#DBEAFE",
    borderRadius: 12,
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
  },

  qrInfoDivider: {
    height: 1,
    backgroundColor: "#E2E8F0",
    marginVertical: 16,
  },

  qrInstructionRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 14,
  },

  qrStepNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#DBEAFE",
    alignItems: "center",
    justifyContent: "center",
  },

  qrStepText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: "800",
  },

  qrInstructionText: {
    flex: 1,
    color: colors.secondary,
    fontSize: 12,
    lineHeight: 19,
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
  // FOOTER BRANDING
  // ========================================

  footer: {
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 20,
    marginTop: 28,
    paddingVertical: 15,
    gap: 5,
  },

  footerShopName: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "800",
    textAlign: "center",
  },

  footerText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: "700",
  },

  footerDescription: {
    color: colors.secondary,
    fontSize: 10,
    textAlign: "center",
    lineHeight: 16,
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
    paddingHorizontal: 4,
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
