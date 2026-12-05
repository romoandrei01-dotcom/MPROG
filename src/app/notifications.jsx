
import Ionicons from "@expo/vector-icons/Ionicons";

import {
    router,
    useFocusEffect,
    useLocalSearchParams,
} from "expo-router";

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
    Modal,
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";

import { getSession } from "../utils/auth";

import {
    getCustomers,
    getOrderById,
} from "../utils/storage";

import {
    clearAllNotifications,
    deleteNotification,
    deleteReadNotifications,
    formatNotificationTime,
    getNotificationAppearance,
    getNotifications,
    markAllNotificationsAsRead,
    markNotificationAsRead,
    markNotificationAsUnread,
} from "../utils/notifications";

// ========================================
// COLORS
// ========================================

const COLORS = {
  primary: "#2563EB",
  primaryDark: "#1D4ED8",
  background: "#EFF6FF",
  white: "#FFFFFF",
  text: "#0F172A",
  secondary: "#64748B",
  muted: "#94A3B8",
  border: "#BFDBFE",
  lightBlue: "#DBEAFE",
  gray: "#E2E8F0",
  lightGray: "#F8FAFC",
  green: "#15803D",
  greenBg: "#DCFCE7",
  orange: "#EA580C",
  orangeBg: "#FFEDD5",
  red: "#DC2626",
  redBg: "#FEE2E2",
};

// ========================================
// FILTERS
// ========================================

const FILTERS = [
  "All",
  "Unread",
  "Orders",
  "Payments",
  "Alerts",
  "Pickup",
];

const REFRESH_INTERVAL = 5000;

// ========================================
// HELPERS
// ========================================

function cleanText(value) {
  return String(value ?? "").trim();
}

function sameId(a, b) {
  return (
    cleanText(a).toLowerCase() ===
    cleanText(b).toLowerCase()
  );
}

function getRoleLabel(role) {
  switch (role) {
    case "admin":
      return "Administrator";

    case "staff":
      return "Staff";

    case "customer":
      return "Customer";

    default:
      return "User";
  }
}

// ========================================
// NOTIFICATION SCREEN
// ========================================

export default function NotificationsScreen() {
  const params = useLocalSearchParams();

  const customerId = cleanText(
    Array.isArray(params.customerId)
      ? params.customerId[0]
      : params.customerId
  );

  // ======================================
  // STATE
  // ======================================

  const [user, setUser] = useState(null);

  const [notifications, setNotifications] =
    useState([]);

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");

  const [selectedFilter, setSelectedFilter] =
    useState("All");

  const [menuVisible, setMenuVisible] =
    useState(false);

  const [selectedNotification, setSelectedNotification] =
    useState(null);

  const [detailVisible, setDetailVisible] =
    useState(false);

  // ======================================
  // REFERENCES
  // ======================================

  const activeRef = useRef(false);

  const loadingRef = useRef(false);

  const mutationRef = useRef(false);

  const navigationRef = useRef(false);

  const requestVersion = useRef(0);

  // ======================================
  // VERIFY USER ACCESS
  // ======================================

  const resolveUser = useCallback(
    async () => {
      if (customerId) {
        const customers =
          await getCustomers();

        const customer = customers.find(
          (item) =>
            sameId(item.id, customerId)
        );

        if (!customer) {
          throw new Error(
            "Customer record not found."
          );
        }

        return {
          id: cleanText(customer.id),
          name:
            customer.name || "Customer",
          role: "customer",
        };
      }

      const session = await getSession();

      if (
        !session ||
        !["admin", "staff"].includes(
          session.role
        )
      ) {
        throw new Error(
          "Please log in to access notifications."
        );
      }

      return {
        id: cleanText(
          session.id || session.email
        ),

        name:
          session.name ||
          session.email ||
          "User",

        role: session.role,
      };
    },
    [customerId]
  );

  // ======================================
  // LOAD NOTIFICATIONS
  // ======================================

  const loadNotifications = useCallback(
    async (mode = "silent") => {
      if (
        !activeRef.current ||
        loadingRef.current ||
        mutationRef.current
      ) {
        return;
      }

      loadingRef.current = true;

      const version =
        ++requestVersion.current;

      if (mode === "initial") {
        setLoading(true);
      }

      if (mode === "refresh") {
        setRefreshing(true);
      }

      try {
        const currentUser =
          await resolveUser();

        const records =
          await getNotifications(
            customerId
          );

        if (
          !activeRef.current ||
          version !== requestVersion.current
        ) {
          return;
        }

        setUser(currentUser);

        setNotifications(
          Array.isArray(records)
            ? records
            : []
        );

        setError("");
      } catch (err) {
        if (
          activeRef.current &&
          version === requestVersion.current
        ) {
          setError(
            err?.message ||
              "Unable to load notifications."
          );

          if (mode === "initial") {
            setUser(null);
            setNotifications([]);
          }
        }
      } finally {
        if (
          version === requestVersion.current
        ) {
          loadingRef.current = false;

          if (activeRef.current) {
            setLoading(false);
            setRefreshing(false);
          }
        }
      }
    },
    [customerId, resolveUser]
  );

  // ======================================
  // SCREEN FOCUS
  // ======================================

  useFocusEffect(
    useCallback(() => {
      activeRef.current = true;

      loadingRef.current = false;

      navigationRef.current = false;

      requestVersion.current += 1;

      setUser(null);
      setNotifications([]);
      setSelectedFilter("All");
      setSelectedNotification(null);
      setDetailVisible(false);
      setMenuVisible(false);
      setError("");

      loadNotifications("initial");

      const interval = setInterval(
        () => {
          loadNotifications("silent");
        },
        REFRESH_INTERVAL
      );

      return () => {
        activeRef.current = false;

        requestVersion.current += 1;

        loadingRef.current = false;

        clearInterval(interval);
      };
    }, [loadNotifications])
  );

  // ======================================
  // NOTIFICATION SUMMARY
  // ======================================

  const summary = useMemo(() => {
    const total = notifications.length;

    const unread = notifications.filter(
      (item) => !item.isRead
    ).length;

    return {
      total,
      unread,
      read: total - unread,
    };
  }, [notifications]);

  // ======================================
  // FILTER NOTIFICATIONS
  // ======================================

  const filteredNotifications =
    useMemo(() => {
      if (selectedFilter === "All") {
        return notifications;
      }

      if (selectedFilter === "Unread") {
        return notifications.filter(
          (item) => !item.isRead
        );
      }

      return notifications.filter(
        (item) =>
          getNotificationAppearance(
            item.type
          ).category === selectedFilter
      );
    }, [
      notifications,
      selectedFilter,
    ]);

  // ======================================
  // FILTER COUNT
  // ======================================

  const getFilterCount = (filter) => {
    if (filter === "All") {
      return summary.total;
    }

    if (filter === "Unread") {
      return summary.unread;
    }

    return notifications.filter(
      (item) =>
        getNotificationAppearance(
          item.type
        ).category === filter
    ).length;
  };

  // ======================================
  // BACK NAVIGATION
  // ======================================

  const handleBack = () => {
    if (
      busy ||
      navigationRef.current
    ) {
      return;
    }

    navigationRef.current = true;

    if (router.canGoBack()) {
      router.back();
      return;
    }

    if (customerId) {
      router.replace("/customer");
      return;
    }

    if (user?.role === "admin") {
      router.replace("/admin");
      return;
    }

    if (user?.role === "staff") {
      router.replace("/staff");
      return;
    }

    router.replace("/login");
  };

  // ======================================
  // NOTIFICATION MUTATION
  // ======================================

  const runMutation = async (
    operation
  ) => {
    if (
      mutationRef.current ||
      !activeRef.current ||
      !user
    ) {
      return false;
    }

    mutationRef.current = true;

    // Invalidate any older load request.

    requestVersion.current += 1;

    loadingRef.current = false;

    setBusy(true);

    setRefreshing(false);

    try {
      await resolveUser();

      await operation();

      const updated =
        await getNotifications(
          customerId
        );

      if (activeRef.current) {
        setNotifications(
          Array.isArray(updated)
            ? updated
            : []
        );

        setError("");
      }

      return true;
    } catch (err) {
      if (activeRef.current) {
        Alert.alert(
          "Notification Error",
          err?.message ||
            "Unable to update notifications."
        );
      }

      return false;
    } finally {
      mutationRef.current = false;

      if (activeRef.current) {
        setBusy(false);
      }
    }
  };

  // ======================================
  // MARK AS READ OR UNREAD
  // ======================================

  const handleToggleRead = async (
    notification
  ) => {
    const success = await runMutation(
      async () => {
        if (notification.isRead) {
          await markNotificationAsUnread(
            notification.id,
            customerId
          );
        } else {
          await markNotificationAsRead(
            notification.id,
            customerId
          );
        }
      }
    );

    if (
      success &&
      activeRef.current
    ) {
      setSelectedNotification(
        (current) =>
          current?.id === notification.id
            ? {
                ...current,
                isRead:
                  !notification.isRead,
              }
            : current
      );
    }
  };

  // ======================================
  // MARK ALL AS READ
  // ======================================

  const handleMarkAllRead = async () => {
    if (
      busy ||
      summary.unread === 0
    ) {
      return;
    }

    setMenuVisible(false);

    const success = await runMutation(
      () =>
        markAllNotificationsAsRead(
          customerId
        )
    );

    if (
      success &&
      activeRef.current
    ) {
      setSelectedNotification(
        (current) =>
          current
            ? {
                ...current,
                isRead: true,
              }
            : null
      );
    }
  };

  // ======================================
  // DELETE SINGLE NOTIFICATION
  // ======================================

  const handleDelete = (
    notification
  ) => {
    if (busy) {
      return;
    }

    Alert.alert(
      "Delete Notification",
      "Remove this notification? Your laundry order and its activity history will not be deleted.",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete",
          style: "destructive",

          onPress: async () => {
            const success =
              await runMutation(
                () =>
                  deleteNotification(
                    notification.id,
                    customerId
                  )
              );

            if (
              success &&
              activeRef.current &&
              selectedNotification?.id ===
                notification.id
            ) {
              setDetailVisible(false);
              setSelectedNotification(null);
            }
          },
        },
      ]
    );
  };

  // ======================================
  // DELETE READ NOTIFICATIONS
  // ======================================

  const handleDeleteRead = () => {
    setMenuVisible(false);

    if (summary.read === 0) {
      Alert.alert(
        "No Read Notifications",
        "There are no read notifications to delete."
      );

      return;
    }

    Alert.alert(
      "Delete Read Notifications",
      "Remove all notifications that have already been read?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete",
          style: "destructive",

          onPress: async () => {
            const success =
              await runMutation(
                () =>
                  deleteReadNotifications(
                    customerId
                  )
              );

            if (
              success &&
              activeRef.current
            ) {
              setDetailVisible(false);
              setSelectedNotification(null);
            }
          },
        },
      ]
    );
  };

  // ======================================
  // CLEAR ALL NOTIFICATIONS
  // ======================================

  const handleClearAll = () => {
    setMenuVisible(false);

    if (summary.total === 0) {
      Alert.alert(
        "No Notifications",
        "Your notification center is already empty."
      );

      return;
    }

    Alert.alert(
      "Clear All Notifications",
      "This will remove all current notifications from your notification center. Your orders and activity records will remain unchanged.",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Clear All",
          style: "destructive",

          onPress: async () => {
            const success =
              await runMutation(
                () =>
                  clearAllNotifications(
                    customerId
                  )
              );

            if (
              success &&
              activeRef.current
            ) {
              setDetailVisible(false);
              setSelectedNotification(null);
              setSelectedFilter("All");
            }
          },
        },
      ]
    );
  };

  // ======================================
  // OPEN NOTIFICATION DETAILS
  // ======================================

  const handleOpenNotification =
    async (notification) => {
      if (busy) {
        return;
      }

      let record = notification;

      if (!notification.isRead) {
        const success =
          await runMutation(
            () =>
              markNotificationAsRead(
                notification.id,
                customerId
              )
          );

        if (!success) {
          return;
        }

        record = {
          ...notification,
          isRead: true,
        };
      }

      if (!activeRef.current) {
        return;
      }

      setSelectedNotification(record);

      setDetailVisible(true);
    };

  // ======================================
  // CLOSE NOTIFICATION DETAILS
  // ======================================

  const closeDetails = () => {
    if (busy) {
      return;
    }

    setDetailVisible(false);

    setSelectedNotification(null);
  };

  // ======================================
  // OPEN RELATED ORDER
  // ======================================

  const handleViewOrder = async (
    notification
  ) => {
    if (
      busy ||
      mutationRef.current ||
      navigationRef.current
    ) {
      return;
    }

    if (!notification?.orderId) {
      Alert.alert(
        "Order Unavailable",
        "This notification does not have an associated order."
      );

      return;
    }

    navigationRef.current = true;

    mutationRef.current = true;

    requestVersion.current += 1;

    loadingRef.current = false;

    setBusy(true);

    let navigated = false;

    try {
      const currentUser =
        await resolveUser();

      const order =
        await getOrderById(
          notification.orderId
        );

      if (!order) {
        throw new Error(
          "The associated order could not be found."
        );
      }

      // Prevent opening a reused order ID.

      if (
        notification.orderCreatedAt &&
        order.createdAt &&
        notification.orderCreatedAt !==
          cleanText(order.createdAt)
      ) {
        throw new Error(
          "The original order is no longer available."
        );
      }

      // Customer can only access
      // their associated order records.

      if (
        currentUser.role === "customer" &&
        !sameId(
          order.customerId,
          currentUser.id
        )
      ) {
        throw new Error(
          "You do not have access to this order."
        );
      }

      if (!notification.isRead) {
        await markNotificationAsRead(
          notification.id,
          customerId
        );
      }

      if (!activeRef.current) {
        return;
      }

      setDetailVisible(false);

      setSelectedNotification(null);

      if (
        currentUser.role === "customer"
      ) {
        router.push({
          pathname:
            "/customer/orders/[id]",

          params: {
            id: String(order.id),

            customerId:
              currentUser.id,

            trackingId:
              currentUser.id,
          },
        });
      } else {
        router.push({
          pathname: "/orders/[id]",

          params: {
            id: String(order.id),
          },
        });
      }

      navigated = true;
    } catch (err) {
      if (activeRef.current) {
        Alert.alert(
          "Unable to Open Order",
          err?.message ||
            "Please try again."
        );
      }
    } finally {
      mutationRef.current = false;

      if (!navigated) {
        navigationRef.current = false;
      }

      if (activeRef.current) {
        setBusy(false);
      }
    }
  };

  // ======================================
  // PULL TO REFRESH
  // ======================================

  const handleRefresh = () => {
    if (!busy) {
      loadNotifications("refresh");
    }
  };

  // ======================================
  // RENDER NOTIFICATION CARD
  // ======================================

  const renderNotification = ({
    item,
  }) => {
    const appearance =
      getNotificationAppearance(
        item.type
      );

    return (
      <View
        style={[
          styles.notificationCard,

          !item.isRead &&
            styles.unreadCard,
        ]}
      >
        <Pressable
          style={styles.notificationMain}
          onPress={() =>
            handleOpenNotification(item)
          }
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={
            `${item.title}. ${item.message}. ${
              item.isRead
                ? "Read"
                : "Unread"
            }`
          }
        >
          <View
            style={[
              styles.notificationIcon,

              {
                backgroundColor:
                  appearance.background,
              },
            ]}
          >
            <Ionicons
              name={appearance.icon}
              size={23}
              color={appearance.color}
            />
          </View>

          <View
            style={
              styles.notificationContent
            }
          >
            <View
              style={
                styles.notificationTitleRow
              }
            >
              <Text
                style={[
                  styles.notificationTitle,

                  !item.isRead &&
                    styles.unreadTitle,
                ]}
              >
                {item.title}
              </Text>

              {!item.isRead && (
                <View
                  style={styles.unreadDot}
                />
              )}
            </View>

            <Text
              style={
                styles.notificationMessage
              }
              numberOfLines={3}
            >
              {item.message}
            </Text>

            <View
              style={styles.metadataRow}
            >
              <Ionicons
                name="time-outline"
                size={13}
                color={COLORS.muted}
              />

              <Text
                style={
                  styles.notificationTime
                }
              >
                {formatNotificationTime(
                  item.createdAt
                )}
              </Text>
            </View>

            <View
              style={[
                styles.categoryBadge,

                {
                  backgroundColor:
                    appearance.background,
                },
              ]}
            >
              <Text
                style={[
                  styles.categoryBadgeText,

                  {
                    color:
                      appearance.color,
                  },
                ]}
              >
                {appearance.category}
              </Text>
            </View>
          </View>
        </Pressable>

        <View
          style={styles.cardDivider}
        />

        <View
          style={styles.cardActions}
        >
          <Pressable
            style={styles.viewOrderButton}
            onPress={() =>
              handleViewOrder(item)
            }
            disabled={busy}
            accessibilityRole="button"
          >
            <Ionicons
              name="receipt-outline"
              size={16}
              color={COLORS.primary}
            />

            <Text
              style={styles.viewOrderText}
            >
              View Order
            </Text>

            <Ionicons
              name="chevron-forward"
              size={13}
              color={COLORS.primary}
            />
          </Pressable>

          <View
            style={styles.rightActions}
          >
            <Pressable
              style={styles.iconAction}
              disabled={busy}
              onPress={() =>
                handleToggleRead(item)
              }
              accessibilityRole="button"
              accessibilityLabel={
                item.isRead
                  ? "Mark as unread"
                  : "Mark as read"
              }
            >
              <Ionicons
                name={
                  item.isRead
                    ? "mail-unread-outline"
                    : "checkmark-done-outline"
                }
                size={20}
                color={COLORS.secondary}
              />
            </Pressable>

            <Pressable
              style={[
                styles.iconAction,
                styles.deleteAction,
              ]}
              disabled={busy}
              onPress={() =>
                handleDelete(item)
              }
              accessibilityRole="button"
              accessibilityLabel={
                "Delete notification"
              }
            >
              <Ionicons
                name="trash-outline"
                size={18}
                color={COLORS.red}
              />
            </Pressable>
          </View>
        </View>
      </View>
    );
  };

  // ======================================
  // RENDER SUMMARY AND FILTERS
  // ======================================

  const renderListHeader = () => (
    <View>
      {/* NOTIFICATION OVERVIEW */}

      <View style={styles.summaryCard}>
        <View style={styles.summaryHeader}>
          <View
            style={styles.summaryIcon}
          >
            <Ionicons
              name="notifications-outline"
              size={24}
              color={COLORS.white}
            />
          </View>

          <View style={styles.flex}>
            <Text
              style={styles.summaryTitle}
            >
              Notification Overview
            </Text>

            <Text
              style={styles.summarySubtitle}
            >
              {getRoleLabel(user?.role)}{" "}
              notifications
            </Text>
          </View>
        </View>

        <View style={styles.summaryGrid}>
          <SummaryItem
            label="Total"
            value={summary.total}
          />

          <View
            style={styles.summaryDivider}
          />

          <SummaryItem
            label="Unread"
            value={summary.unread}
          />

          <View
            style={styles.summaryDivider}
          />

          <SummaryItem
            label="Read"
            value={summary.read}
          />
        </View>
      </View>

      {/* USER INFORMATION */}

      <View style={styles.accountCard}>
        <View
          style={styles.accountIcon}
        >
          <Ionicons
            name={
              user?.role === "customer"
                ? "person-outline"
                : "shield-checkmark-outline"
            }
            size={22}
            color={COLORS.primary}
          />
        </View>

        <View style={styles.flex}>
          <Text style={styles.accountName}>
            {user?.name || "User"}
          </Text>

          <Text style={styles.accountRole}>
            {getRoleLabel(user?.role)}
          </Text>
        </View>

        <View style={styles.localBadge}>
          <Ionicons
            name="phone-portrait-outline"
            size={12}
            color={COLORS.green}
          />

          <Text
            style={styles.localBadgeText}
          >
            Local
          </Text>
        </View>
      </View>

      {/* ERROR MESSAGE */}

      {Boolean(error) && (
        <View style={styles.errorCard}>
          <Ionicons
            name="alert-circle-outline"
            size={22}
            color={COLORS.red}
          />

          <View style={styles.flex}>
            <Text style={styles.errorTitle}>
              Unable to refresh
            </Text>

            <Text style={styles.errorText}>
              {error}
            </Text>
          </View>

          <Pressable
            onPress={handleRefresh}
            disabled={busy}
          >
            <Ionicons
              name="refresh-outline"
              size={23}
              color={COLORS.red}
            />
          </Pressable>
        </View>
      )}

      {/* NOTIFICATION ACTIONS */}

      <View style={styles.sectionHeader}>
        <View style={styles.flex}>
          <Text style={styles.sectionTitle}>
            Your Notifications
          </Text>

          <Text
            style={styles.sectionSubtitle}
          >
            {summary.unread} unread{" "}
            {summary.unread === 1
              ? "notification"
              : "notifications"}
          </Text>
        </View>

        <Pressable
          onPress={handleMarkAllRead}
          disabled={
            busy ||
            summary.unread === 0
          }
          style={[
            styles.markAllButton,

            (busy ||
              summary.unread === 0) &&
              styles.disabled,
          ]}
        >
          <Ionicons
            name="checkmark-done-outline"
            size={18}
            color={COLORS.primary}
          />

          <Text style={styles.markAllText}>
            Mark all as read
          </Text>
        </Pressable>
      </View>

      {/* FILTER TABS */}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={
          false
        }
        contentContainerStyle={
          styles.filterContainer
        }
      >
        {FILTERS.map((filter) => {
          const active =
            selectedFilter === filter;

          const count =
            getFilterCount(filter);

          return (
            <Pressable
              key={filter}
              disabled={busy}
              onPress={() =>
                setSelectedFilter(filter)
              }
              style={[
                styles.filterButton,

                active &&
                  styles.activeFilter,
              ]}
            >
              <Text
                style={[
                  styles.filterText,

                  active &&
                    styles.activeFilterText,
                ]}
              >
                {filter}
              </Text>

              <View
                style={[
                  styles.filterCount,

                  active &&
                    styles.activeFilterCount,
                ]}
              >
                <Text
                  style={[
                    styles.filterCountText,

                    active &&
                      styles.activeFilterCountText,
                  ]}
                >
                  {count}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>

      <View
        style={styles.resultsHeader}
      >
        <Text style={styles.resultsText}>
          {selectedFilter === "All"
            ? "RECENT NOTIFICATIONS"
            : selectedFilter.toUpperCase()}
        </Text>

        <Text style={styles.resultsCount}>
          {filteredNotifications.length}{" "}
          {filteredNotifications.length === 1
            ? "result"
            : "results"}
        </Text>
      </View>
    </View>
  );

  // ======================================
  // EMPTY NOTIFICATIONS
  // ======================================

  const renderEmpty = () => (
    <View style={styles.emptyCard}>
      <View style={styles.emptyIcon}>
        <Ionicons
          name={
            selectedFilter === "Unread"
              ? "checkmark-done-circle-outline"
              : "notifications-off-outline"
          }
          size={46}
          color={COLORS.primary}
        />
      </View>

      <Text style={styles.emptyTitle}>
        {selectedFilter === "Unread"
          ? "You're All Caught Up!"
          : selectedFilter === "All"
          ? "No Notifications Yet"
          : "No Matching Notifications"}
      </Text>

      <Text style={styles.emptyText}>
        {selectedFilter === "Unread"
          ? "You have no unread notifications at the moment."
          : selectedFilter === "All"
          ? "Order updates, payment confirmations, and pickup alerts will appear here."
          : `There are currently no notifications under ${selectedFilter}.`}
      </Text>

      {selectedFilter !== "All" ? (
        <Pressable
          style={styles.emptyButton}
          onPress={() =>
            setSelectedFilter("All")
          }
        >
          <Ionicons
            name="list-outline"
            size={18}
            color={COLORS.white}
          />

          <Text style={styles.emptyButtonText}>
            View All Notifications
          </Text>
        </Pressable>
      ) : (
        <Pressable
          style={styles.emptyButton}
          onPress={handleRefresh}
          disabled={busy}
        >
          <Ionicons
            name="refresh-outline"
            size={18}
            color={COLORS.white}
          />

          <Text style={styles.emptyButtonText}>
            Refresh Notifications
          </Text>
        </Pressable>
      )}
    </View>
  );

  // ======================================
  // LIST FOOTER
  // ======================================

  const renderFooter = () => (
    <View style={styles.footer}>
      <View style={styles.localNotice}>
        <Ionicons
          name="information-circle-outline"
          size={21}
          color={COLORS.primary}
        />

        <View style={styles.flex}>
          <Text
            style={styles.localNoticeTitle}
          >
            Local Notification System
          </Text>

          <Text
            style={styles.localNoticeText}
          >
            Notifications are generated
            from WashTrack activity records
            and stored locally on this
            device.
          </Text>
        </View>
      </View>

      <Text style={styles.footerText}>
        WashTrack Notification Center
      </Text>
    </View>
  );

  // ======================================
  // DETAIL MODAL APPEARANCE
  // ======================================

  const detailAppearance =
    selectedNotification
      ? getNotificationAppearance(
          selectedNotification.type
        )
      : null;

  // ======================================
  // MAIN RENDER
  // ======================================

  return (
    <View style={styles.container}>
      {/* HEADER */}

      <View style={styles.header}>
        <Pressable
          style={styles.backButton}
          onPress={handleBack}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons
            name="arrow-back"
            size={24}
            color={COLORS.primary}
          />
        </Pressable>

        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>
            Notifications
          </Text>

          <Text
            style={styles.headerSubtitle}
          >
            Stay updated with WashTrack
          </Text>
        </View>

        <Pressable
          style={[
            styles.menuButton,

            (!user || busy) &&
              styles.disabled,
          ]}
          onPress={() =>
            setMenuVisible(true)
          }
          disabled={!user || busy}
          accessibilityRole="button"
          accessibilityLabel={
            "Notification options"
          }
        >
          <Ionicons
            name="ellipsis-vertical"
            size={23}
            color={COLORS.primary}
          />
        </Pressable>
      </View>

      {/* LOADING STATE */}

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator
            size="large"
            color={COLORS.primary}
          />

          <Text style={styles.loadingText}>
            Loading notifications...
          </Text>
        </View>
      ) : !user ? (
        /* ACCESS OR LOADING ERROR */

        <View style={styles.centerState}>
          <View style={styles.errorStateIcon}>
            <Ionicons
              name="alert-circle-outline"
              size={46}
              color={COLORS.red}
            />
          </View>

          <Text style={styles.emptyTitle}>
            Notifications Unavailable
          </Text>

          <Text style={styles.emptyText}>
            {error ||
              "Unable to access notifications."}
          </Text>

          <Pressable
            style={styles.primaryButton}
            onPress={() =>
              loadNotifications("initial")
            }
          >
            <Ionicons
              name="refresh-outline"
              size={19}
              color={COLORS.white}
            />

            <Text
              style={styles.primaryButtonText}
            >
              Try Again
            </Text>
          </Pressable>

          <Pressable
            style={styles.secondaryButton}
            onPress={handleBack}
          >
            <Text
              style={styles.secondaryButtonText}
            >
              Go Back
            </Text>
          </Pressable>
        </View>
      ) : (
        /* NOTIFICATION LIST */

        <FlatList
          data={filteredNotifications}
          keyExtractor={(item) =>
            String(item.id)
          }
          renderItem={renderNotification}
          ListHeaderComponent={
            renderListHeader()
          }
          ListEmptyComponent={
            renderEmpty
          }
          ListFooterComponent={
            renderFooter
          }
          showsVerticalScrollIndicator={
            false
          }
          contentContainerStyle={
            styles.listContent
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={[COLORS.primary]}
              tintColor={COLORS.primary}
            />
          }
        />
      )}

      {/* NOTIFICATION OPTIONS MODAL */}

      <Modal
        visible={menuVisible}
        transparent
        animationType="fade"
        onRequestClose={() =>
          setMenuVisible(false)
        }
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={() =>
              setMenuVisible(false)
            }
          />

          <View style={styles.menuModal}>
            <View style={styles.modalHeader}>
              <View style={styles.flex}>
                <Text style={styles.modalTitle}>
                  Notification Options
                </Text>

                <Text
                  style={styles.modalSubtitle}
                >
                  Manage your notifications
                </Text>
              </View>

              <Pressable
                style={styles.closeButton}
                onPress={() =>
                  setMenuVisible(false)
                }
              >
                <Ionicons
                  name="close"
                  size={23}
                  color={COLORS.secondary}
                />
              </Pressable>
            </View>

            <MenuItem
              icon="refresh-outline"
              title="Refresh Notifications"
              subtitle="Check for new updates"
              color={COLORS.primary}
              background={COLORS.lightBlue}
              onPress={() => {
                setMenuVisible(false);
                handleRefresh();
              }}
            />

            <MenuItem
              icon="checkmark-done-outline"
              title="Mark All as Read"
              subtitle={`${summary.unread} unread notifications`}
              color={COLORS.green}
              background={COLORS.greenBg}
              disabled={
                summary.unread === 0
              }
              onPress={handleMarkAllRead}
            />

            <MenuItem
              icon="trash-outline"
              title="Delete Read Notifications"
              subtitle={`${summary.read} read notifications`}
              color={COLORS.orange}
              background={COLORS.orangeBg}
              disabled={summary.read === 0}
              onPress={handleDeleteRead}
            />

            <MenuItem
              icon="trash-bin-outline"
              title="Clear All Notifications"
              subtitle="Remove all current notifications"
              color={COLORS.red}
              background={COLORS.redBg}
              disabled={summary.total === 0}
              onPress={handleClearAll}
            />

            <Pressable
              style={styles.cancelButton}
              onPress={() =>
                setMenuVisible(false)
              }
            >
              <Text style={styles.cancelText}>
                Cancel
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* NOTIFICATION DETAILS MODAL */}

      <Modal
        visible={
          detailVisible &&
          Boolean(selectedNotification)
        }
        transparent
        animationType="slide"
        onRequestClose={closeDetails}
      >
        <View
          style={styles.detailModalOverlay}
        >
          <Pressable
            style={styles.modalBackdrop}
            onPress={closeDetails}
          />

          {selectedNotification &&
            detailAppearance && (
              <View style={styles.detailModal}>
                <View
                  style={styles.modalHandle}
                />

                <View
                  style={styles.modalHeader}
                >
                  <View style={styles.flex}>
                    <Text
                      style={styles.modalTitle}
                    >
                      Notification Details
                    </Text>

                    <Text
                      style={styles.modalSubtitle}
                    >
                      View the complete update
                    </Text>
                  </View>

                  <Pressable
                    style={styles.closeButton}
                    onPress={closeDetails}
                    disabled={busy}
                  >
                    <Ionicons
                      name="close"
                      size={24}
                      color={COLORS.secondary}
                    />
                  </Pressable>
                </View>

                <ScrollView
                  showsVerticalScrollIndicator={
                    false
                  }
                  contentContainerStyle={
                    styles.detailScrollContent
                  }
                >
                  <View
                    style={[
                      styles.detailHero,

                      {
                        backgroundColor:
                          detailAppearance.background,
                      },
                    ]}
                  >
                    <View
                      style={
                        styles.detailHeroIcon
                      }
                    >
                      <Ionicons
                        name={
                          detailAppearance.icon
                        }
                        size={35}
                        color={
                          detailAppearance.color
                        }
                      />
                    </View>

                    <Text
                      style={[
                        styles.detailHeroTitle,

                        {
                          color:
                            detailAppearance.color,
                        },
                      ]}
                    >
                      {
                        selectedNotification.title
                      }
                    </Text>

                    <Text
                      style={[
                        styles.detailHeroCategory,

                        {
                          color:
                            detailAppearance.color,
                        },
                      ]}
                    >
                      {
                        detailAppearance.category
                      }
                    </Text>
                  </View>

                  <View
                    style={styles.detailMessageCard}
                  >
                    <Text
                      style={styles.detailLabel}
                    >
                      Message
                    </Text>

                    <Text
                      style={styles.detailMessage}
                    >
                      {
                        selectedNotification.message
                      }
                    </Text>
                  </View>

                  <View
                    style={styles.detailInfoCard}
                  >
                    <DetailRow
                      icon="receipt-outline"
                      label="Order ID"
                      value={`#${
                        selectedNotification.orderId
                      }`}
                    />

                    <View
                      style={styles.detailDivider}
                    />

                    <DetailRow
                      icon="time-outline"
                      label="Received"
                      value={formatNotificationTime(
                        selectedNotification.createdAt
                      )}
                    />

                    <View
                      style={styles.detailDivider}
                    />

                    <DetailRow
                      icon="calendar-outline"
                      label="Date and Time"
                      value={formatFullDate(
                        selectedNotification.createdAt
                      )}
                    />

                    <View
                      style={styles.detailDivider}
                    />

                    <DetailRow
                      icon={
                        selectedNotification.isRead
                          ? "checkmark-done-outline"
                          : "mail-unread-outline"
                      }
                      label="Read Status"
                      value={
                        selectedNotification.isRead
                          ? "Read"
                          : "Unread"
                      }
                    />

                    {user?.role !== "customer" &&
                      Boolean(
                        selectedNotification.actorName
                      ) && (
                        <>
                          <View
                            style={
                              styles.detailDivider
                            }
                          />

                          <DetailRow
                            icon="person-outline"
                            label="Performed By"
                            value={
                              selectedNotification.actorName
                            }
                          />
                        </>
                      )}
                  </View>

                  <Pressable
                    style={[
                      styles.primaryButton,

                      busy &&
                        styles.disabled,
                    ]}
                    disabled={busy}
                    onPress={() =>
                      handleViewOrder(
                        selectedNotification
                      )
                    }
                  >
                    {busy ? (
                      <ActivityIndicator
                        color={COLORS.white}
                      />
                    ) : (
                      <>
                        <Ionicons
                          name="receipt-outline"
                          size={20}
                          color={COLORS.white}
                        />

                        <Text
                          style={
                            styles.primaryButtonText
                          }
                        >
                          View Order Details
                        </Text>

                        <Ionicons
                          name="arrow-forward"
                          size={18}
                          color={COLORS.white}
                        />
                      </>
                    )}
                  </Pressable>

                  <Pressable
                    style={[
                      styles.secondaryButton,

                      busy &&
                        styles.disabled,
                    ]}
                    disabled={busy}
                    onPress={() =>
                      handleToggleRead(
                        selectedNotification
                      )
                    }
                  >
                    <Ionicons
                      name={
                        selectedNotification.isRead
                          ? "mail-unread-outline"
                          : "checkmark-done-outline"
                      }
                      size={20}
                      color={COLORS.primary}
                    />

                    <Text
                      style={
                        styles.secondaryButtonText
                      }
                    >
                      {selectedNotification.isRead
                        ? "Mark as Unread"
                        : "Mark as Read"}
                    </Text>
                  </Pressable>

                  <Pressable
                    style={[
                      styles.dangerButton,

                      busy &&
                        styles.disabled,
                    ]}
                    disabled={busy}
                    onPress={() =>
                      handleDelete(
                        selectedNotification
                      )
                    }
                  >
                    <Ionicons
                      name="trash-outline"
                      size={19}
                      color={COLORS.red}
                    />

                    <Text
                      style={styles.dangerButtonText}
                    >
                      Delete Notification
                    </Text>
                  </Pressable>
                </ScrollView>
              </View>
            )}
        </View>
      </Modal>

      {/* MUTATION INDICATOR */}

      {busy && !detailVisible && (
        <View
          style={styles.busyOverlay}
          pointerEvents="auto"
        >
          <View style={styles.busyCard}>
            <ActivityIndicator
              size="small"
              color={COLORS.primary}
            />

            <Text style={styles.busyText}>
              Please wait...
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

// ========================================
// SUMMARY ITEM
// ========================================

function SummaryItem({
  label,
  value,
}) {
  return (
    <View style={styles.summaryItem}>
      <Text style={styles.summaryValue}>
        {value}
      </Text>

      <Text style={styles.summaryLabel}>
        {label}
      </Text>
    </View>
  );
}

// ========================================
// MENU ITEM
// ========================================

function MenuItem({
  icon,
  title,
  subtitle,
  color,
  background,
  onPress,
  disabled = false,
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.menuItem,

        disabled &&
          styles.disabled,
      ]}
      accessibilityRole="button"
    >
      <View
        style={[
          styles.menuItemIcon,

          {
            backgroundColor: background,
          },
        ]}
      >
        <Ionicons
          name={icon}
          size={22}
          color={color}
        />
      </View>

      <View style={styles.flex}>
        <Text
          style={[
            styles.menuItemTitle,
            { color },
          ]}
        >
          {title}
        </Text>

        <Text
          style={styles.menuItemSubtitle}
        >
          {subtitle}
        </Text>
      </View>

      <Ionicons
        name="chevron-forward"
        size={18}
        color={COLORS.muted}
      />
    </Pressable>
  );
}

// ========================================
// DETAIL ROW
// ========================================

function DetailRow({
  icon,
  label,
  value,
}) {
  return (
    <View style={styles.detailRow}>
      <View style={styles.detailRowIcon}>
        <Ionicons
          name={icon}
          size={19}
          color={COLORS.primary}
        />
      </View>

      <View style={styles.flex}>
        <Text style={styles.detailRowLabel}>
          {label}
        </Text>

        <Text style={styles.detailRowValue}>
          {value || "Not available"}
        </Text>
      </View>
    </View>
  );
}

// ========================================
// FORMAT FULL DATE
// ========================================

function formatFullDate(value) {
  if (!value) {
    return "Not available";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return date.toLocaleString(
    "en-PH",
    {
      month: "long",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }
  );
}

// ========================================
// STYLES
// ========================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  flex: {
    flex: 1,
  },

  disabled: {
    opacity: 0.45,
  },

  // ======================================
  // HEADER
  // ======================================

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingTop: 50,
    paddingBottom: 17,
    backgroundColor: COLORS.background,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 12,
  },

  backButton: {
    width: 43,
    height: 43,
    borderRadius: 13,
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  headerContent: {
    flex: 1,
  },

  headerTitle: {
    fontSize: 23,
    fontWeight: "800",
    color: COLORS.text,
  },

  headerSubtitle: {
    fontSize: 12,
    color: COLORS.secondary,
    marginTop: 3,
  },

  menuButton: {
    width: 43,
    height: 43,
    borderRadius: 13,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },

  // ======================================
  // LIST
  // ======================================

  listContent: {
    padding: 18,
    paddingBottom: 35,
    flexGrow: 1,
  },

  // ======================================
  // SUMMARY CARD
  // ======================================

  summaryCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 21,
    padding: 19,
    marginBottom: 14,
    elevation: 3,
    shadowColor: COLORS.primaryDark,
    shadowOpacity: 0.16,
    shadowRadius: 8,
    shadowOffset: {
      width: 0,
      height: 4,
    },
  },

  summaryHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 23,
  },

  summaryIcon: {
    width: 45,
    height: 45,
    borderRadius: 14,
    backgroundColor:
      "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },

  summaryTitle: {
    color: COLORS.white,
    fontSize: 17,
    fontWeight: "800",
  },

  summarySubtitle: {
    color: COLORS.lightBlue,
    fontSize: 12,
    marginTop: 4,
  },

  summaryGrid: {
    flexDirection: "row",
    alignItems: "center",
  },

  summaryItem: {
    flex: 1,
    alignItems: "center",
  },

  summaryValue: {
    color: COLORS.white,
    fontSize: 29,
    fontWeight: "800",
  },

  summaryLabel: {
    color: COLORS.lightBlue,
    fontSize: 12,
    fontWeight: "600",
    marginTop: 4,
  },

  summaryDivider: {
    width: 1,
    height: 43,
    backgroundColor:
      "rgba(255,255,255,0.25)",
  },

  // ======================================
  // ACCOUNT CARD
  // ======================================

  accountCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 13,
    gap: 11,
    marginBottom: 21,
  },

  accountIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: COLORS.lightBlue,
    alignItems: "center",
    justifyContent: "center",
  },

  accountName: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
  },

  accountRole: {
    color: COLORS.secondary,
    fontSize: 12,
    marginTop: 3,
  },

  localBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.greenBg,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 20,
  },

  localBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.green,
  },

  // ======================================
  // SECTION HEADER
  // ======================================

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 15,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.text,
  },

  sectionSubtitle: {
    fontSize: 12,
    color: COLORS.secondary,
    marginTop: 4,
  },

  markAllButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 8,
  },

  markAllText: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: "700",
  },

  // ======================================
  // FILTERS
  // ======================================

  filterContainer: {
    gap: 8,
    paddingBottom: 17,
    paddingRight: 4,
  },

  filterButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 22,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  activeFilter: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },

  filterText: {
    color: COLORS.secondary,
    fontSize: 12,
    fontWeight: "600",
  },

  activeFilterText: {
    color: COLORS.white,
    fontWeight: "700",
  },

  filterCount: {
    minWidth: 19,
    paddingHorizontal: 5,
    height: 19,
    borderRadius: 10,
    backgroundColor: COLORS.lightBlue,
    alignItems: "center",
    justifyContent: "center",
  },

  activeFilterCount: {
    backgroundColor:
      "rgba(255,255,255,0.22)",
  },

  filterCountText: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: "700",
  },

  activeFilterCountText: {
    color: COLORS.white,
  },

  resultsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 11,
  },

  resultsText: {
    color: COLORS.secondary,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
  },

  resultsCount: {
    color: COLORS.muted,
    fontSize: 11,
  },

  // ======================================
  // NOTIFICATION CARD
  // ======================================

  notificationCard: {
    backgroundColor: COLORS.white,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: COLORS.gray,
    marginBottom: 12,
    overflow: "hidden",
  },

  unreadCard: {
    borderColor: "#93C5FD",
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
  },

  notificationMain: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 15,
    gap: 12,
  },

  notificationIcon: {
    width: 45,
    height: 45,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },

  notificationContent: {
    flex: 1,
  },

  notificationTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginBottom: 5,
  },

  notificationTitle: {
    flex: 1,
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
  },

  unreadTitle: {
    fontWeight: "800",
  },

  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
  },

  notificationMessage: {
    color: COLORS.secondary,
    fontSize: 13,
    lineHeight: 19,
  },

  metadataRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 9,
  },

  notificationTime: {
    color: COLORS.muted,
    fontSize: 11,
  },

  categoryBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 7,
    marginTop: 9,
  },

  categoryBadgeText: {
    fontSize: 10,
    fontWeight: "700",
  },

  cardDivider: {
    height: 1,
    backgroundColor: COLORS.gray,
    marginHorizontal: 15,
  },

  cardActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 10,
  },

  viewOrderButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 7,
  },

  viewOrderText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "700",
  },

  rightActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  iconAction: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.lightGray,
    alignItems: "center",
    justifyContent: "center",
  },

  deleteAction: {
    backgroundColor: COLORS.redBg,
  },

  // ======================================
  // EMPTY STATE
  // ======================================

  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    paddingHorizontal: 23,
    paddingVertical: 35,
    marginBottom: 15,
  },

  emptyIcon: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: COLORS.lightBlue,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },

  emptyTitle: {
    color: COLORS.text,
    fontSize: 19,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: 9,
  },

  emptyText: {
    color: COLORS.secondary,
    fontSize: 13,
    lineHeight: 21,
    textAlign: "center",
    marginBottom: 20,
  },

  emptyButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingHorizontal: 17,
    paddingVertical: 13,
  },

  emptyButtonText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "700",
  },

  // ======================================
  // LOADING AND ERROR
  // ======================================

  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 30,
  },

  loadingText: {
    color: COLORS.secondary,
    fontSize: 14,
    marginTop: 15,
  },

  errorStateIcon: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: COLORS.redBg,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },

  errorCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.redBg,
    borderRadius: 13,
    padding: 13,
    marginBottom: 16,
  },

  errorTitle: {
    color: COLORS.red,
    fontSize: 13,
    fontWeight: "700",
  },

  errorText: {
    color: COLORS.red,
    fontSize: 12,
    marginTop: 4,
    lineHeight: 17,
  },

  // ======================================
  // FOOTER
  // ======================================

  footer: {
    paddingTop: 10,
    paddingBottom: 12,
  },

  localNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: COLORS.lightBlue,
    borderRadius: 15,
    padding: 14,
  },

  localNoticeTitle: {
    color: COLORS.primaryDark,
    fontSize: 12,
    fontWeight: "800",
    marginBottom: 4,
  },

  localNoticeText: {
    color: COLORS.primaryDark,
    fontSize: 11,
    lineHeight: 18,
  },

  footerText: {
    textAlign: "center",
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 22,
  },

  // ======================================
  // MODAL
  // ======================================

  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    padding: 20,
    backgroundColor:
      "rgba(15,23,42,0.55)",
  },

  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },

  menuModal: {
    backgroundColor: COLORS.white,
    borderRadius: 23,
    padding: 19,
  },

  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 20,
  },

  modalTitle: {
    color: COLORS.text,
    fontSize: 19,
    fontWeight: "800",
  },

  modalSubtitle: {
    color: COLORS.secondary,
    fontSize: 12,
    marginTop: 4,
  },

  closeButton: {
    width: 35,
    height: 35,
    borderRadius: 11,
    backgroundColor: COLORS.lightGray,
    alignItems: "center",
    justifyContent: "center",
  },

  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.gray,
    borderRadius: 15,
    padding: 12,
    marginBottom: 10,
  },

  menuItemIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },

  menuItemTitle: {
    fontSize: 13,
    fontWeight: "700",
  },

  menuItemSubtitle: {
    color: COLORS.secondary,
    fontSize: 11,
    marginTop: 4,
    lineHeight: 16,
  },

  cancelButton: {
    backgroundColor: COLORS.lightGray,
    borderRadius: 12,
    alignItems: "center",
    padding: 14,
    marginTop: 5,
  },

  cancelText: {
    color: COLORS.secondary,
    fontSize: 14,
    fontWeight: "700",
  },

  // ======================================
  // DETAIL MODAL
  // ======================================

  detailModalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor:
      "rgba(15,23,42,0.55)",
  },

  detailModal: {
    maxHeight: "90%",
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 27,
    borderTopRightRadius: 27,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 15,
  },

  modalHandle: {
    width: 43,
    height: 5,
    borderRadius: 3,
    backgroundColor: COLORS.muted,
    alignSelf: "center",
    marginBottom: 20,
  },

  detailScrollContent: {
    paddingBottom: 25,
  },

  detailHero: {
    alignItems: "center",
    borderRadius: 19,
    padding: 22,
    marginBottom: 15,
  },

  detailHeroIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor:
      "rgba(255,255,255,0.75)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 13,
  },

  detailHeroTitle: {
    fontSize: 21,
    fontWeight: "800",
    textAlign: "center",
  },

  detailHeroCategory: {
    fontSize: 12,
    fontWeight: "600",
    marginTop: 5,
  },

  detailMessageCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 13,
  },

  detailLabel: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
    marginBottom: 8,
  },

  detailMessage: {
    color: COLORS.secondary,
    fontSize: 14,
    lineHeight: 22,
  },

  detailInfoCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 15,
    marginBottom: 18,
  },

  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 13,
  },

  detailRowIcon: {
    width: 37,
    height: 37,
    borderRadius: 11,
    backgroundColor: COLORS.lightBlue,
    alignItems: "center",
    justifyContent: "center",
  },

  detailRowLabel: {
    color: COLORS.secondary,
    fontSize: 11,
    marginBottom: 4,
  },

  detailRowValue: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },

  detailDivider: {
    height: 1,
    backgroundColor: COLORS.gray,
  },

  // ======================================
  // BUTTONS
  // ======================================

  primaryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    backgroundColor: COLORS.primary,
    borderRadius: 13,
    paddingHorizontal: 18,
    minHeight: 50,
    marginBottom: 10,
  },

  primaryButtonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "700",
  },

  secondaryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 13,
    paddingHorizontal: 18,
    minHeight: 48,
    marginBottom: 10,
  },

  secondaryButtonText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: "700",
  },

  dangerButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.redBg,
    borderRadius: 13,
    paddingHorizontal: 18,
    minHeight: 48,
  },

  dangerButtonText: {
    color: COLORS.red,
    fontSize: 13,
    fontWeight: "700",
  },

  // ======================================
  // BUSY OVERLAY
  // ======================================

  busyOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor:
      "rgba(15,23,42,0.20)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 100,
    elevation: 10,
  },

  busyCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.white,
    borderRadius: 15,
    paddingHorizontal: 23,
    paddingVertical: 18,
    elevation: 5,
  },

  busyText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "600",
  },
});
