import AsyncStorage from "@react-native-async-storage/async-storage";

import { getSession } from "./auth";

import {
    getCustomers,
    getEffectivePickup,
    getOrderReleaseInfo,
    getOrders,
    isOrderOverdue,
} from "./storage";

// ========================================
// NOTIFICATION CONFIGURATION
// ========================================

const NOTIFICATION_KEY =
  "washtrack_notification_preferences_v1";

export const NOTIFICATION_TYPES = {
  ORDER_CREATED: "ORDER_CREATED",
  STATUS_UPDATED: "STATUS_UPDATED",
  READY_FOR_PICKUP: "READY_FOR_PICKUP",
  ORDER_COMPLETED: "ORDER_COMPLETED",
  ORDER_RELEASED: "ORDER_RELEASED",
  PICKUP_UPDATED: "PICKUP_UPDATED",
  DELAY_RECORDED: "DELAY_RECORDED",
  DELAY_CLEARED: "DELAY_CLEARED",
  ORDER_OVERDUE: "ORDER_OVERDUE",
  CASH_PAYMENT_RECORDED: "CASH_PAYMENT_RECORDED",
  GCASH_PAYMENT_SUBMITTED: "GCASH_PAYMENT_SUBMITTED",
  GCASH_PAYMENT_VERIFIED: "GCASH_PAYMENT_VERIFIED",
  GCASH_PAYMENT_REJECTED: "GCASH_PAYMENT_REJECTED",
};

// ========================================
// GENERAL HELPERS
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

function normalizeId(value) {
  return cleanText(value).toLowerCase();
}

function formatMoney(value) {
  const amount = Number(value);

  return `₱${
    Number.isFinite(amount)
      ? amount.toFixed(2)
      : "0.00"
  }`;
}

function getOrderLabel(order) {
  return `Order #${order.id}`;
}

// ========================================
// RESOLVE NOTIFICATION USER
// ========================================

async function resolveNotificationUser(
  customerId = ""
) {
  const requestedCustomerId =
    cleanText(customerId);

  if (requestedCustomerId) {
    const customers = await getCustomers();

    const customer = customers.find(
      (item) =>
        sameId(item.id, requestedCustomerId)
    );

    if (!customer) {
      throw new Error(
        "Customer record not found."
      );
    }

    return {
      id: cleanText(customer.id),
      name: customer.name || "Customer",
      role: "customer",
      key: `customer:${normalizeId(customer.id)}`,
    };
  }

  const session = await getSession();

  if (
    !session ||
    !["admin", "staff"].includes(session.role)
  ) {
    throw new Error(
      "Please log in to view notifications."
    );
  }

  const id = cleanText(
    session.id || session.email
  );

  if (!id) {
    throw new Error(
      "Invalid notification account."
    );
  }

  return {
    id,
    name:
      session.name ||
      session.email ||
      "User",
    role: session.role,
    key: `${session.role}:${normalizeId(id)}`,
  };
}

// ========================================
// NOTIFICATION PREFERENCES
// ========================================

async function readPreferences(userKey) {
  const storageKey =
    `${NOTIFICATION_KEY}:${userKey}`;

  const raw = await AsyncStorage.getItem(
    storageKey
  );

  if (raw === null) {
    return {
      readIds: [],
      deletedIds: [],
    };
  }

  let parsed;

  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(
      "Saved notification preferences could not be read."
    );
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    Array.isArray(parsed)
  ) {
    throw new Error(
      "Invalid notification preferences."
    );
  }

  return {
    readIds: Array.isArray(parsed.readIds)
      ? parsed.readIds
      : [],

    deletedIds: Array.isArray(
      parsed.deletedIds
    )
      ? parsed.deletedIds
      : [],
  };
}

async function writePreferences(
  userKey,
  preferences
) {
  const storageKey =
    `${NOTIFICATION_KEY}:${userKey}`;

  await AsyncStorage.setItem(
    storageKey,
    JSON.stringify({
      readIds: [
        ...new Set(preferences.readIds),
      ],

      deletedIds: [
        ...new Set(preferences.deletedIds),
      ],
    })
  );
}

// ========================================
// NOTIFICATION WRITE QUEUE
// ========================================

let notificationWriteQueue =
  Promise.resolve();

function withNotificationWrite(operation) {
  const result =
    notificationWriteQueue.then(
      operation,
      operation
    );

  notificationWriteQueue =
    result.catch(() => {});

  return result;
}

// ========================================
// NOTIFICATION APPEARANCE
// ========================================

export function getNotificationAppearance(
  type
) {
  switch (type) {
    case "ORDER_CREATED":
      return {
        icon: "receipt-outline",
        color: "#2563EB",
        background: "#DBEAFE",
        category: "Orders",
      };

    case "STATUS_UPDATED":
      return {
        icon: "sync-outline",
        color: "#2563EB",
        background: "#DBEAFE",
        category: "Orders",
      };

    case "READY_FOR_PICKUP":
      return {
        icon: "bag-check-outline",
        color: "#15803D",
        background: "#DCFCE7",
        category: "Orders",
      };

    case "ORDER_RELEASED":
    case "ORDER_COMPLETED":
      return {
        icon: "checkmark-done-circle-outline",
        color: "#15803D",
        background: "#DCFCE7",
        category: "Orders",
      };

    case "PICKUP_UPDATED":
      return {
        icon: "calendar-outline",
        color: "#2563EB",
        background: "#DBEAFE",
        category: "Pickup",
      };

    case "DELAY_RECORDED":
    case "ORDER_OVERDUE":
      return {
        icon: "alert-circle-outline",
        color: "#EA580C",
        background: "#FFEDD5",
        category: "Alerts",
      };

    case "DELAY_CLEARED":
      return {
        icon: "checkmark-circle-outline",
        color: "#15803D",
        background: "#DCFCE7",
        category: "Alerts",
      };

    case "CASH_PAYMENT_RECORDED":
    case "GCASH_PAYMENT_VERIFIED":
      return {
        icon: "wallet-outline",
        color: "#15803D",
        background: "#DCFCE7",
        category: "Payments",
      };

    case "GCASH_PAYMENT_SUBMITTED":
      return {
        icon: "time-outline",
        color: "#B45309",
        background: "#FEF3C7",
        category: "Payments",
      };

    case "GCASH_PAYMENT_REJECTED":
      return {
        icon: "close-circle-outline",
        color: "#DC2626",
        background: "#FEE2E2",
        category: "Payments",
      };

    default:
      return {
        icon: "notifications-outline",
        color: "#64748B",
        background: "#F1F5F9",
        category: "General",
      };
  }
}

// ========================================
// CREATE NOTIFICATION OBJECT
// ========================================

function createNotification({
  id,
  type,
  title,
  message,
  order,
  createdAt,
  actorName = "",
  actorRole = "",
}) {
  return {
    id: String(id),
    type,
    title,
    message,

    orderId: String(order.id),

    customerId: cleanText(
      order.customerId
    ),

    orderCreatedAt: cleanText(
      order.createdAt
    ),

    createdAt,
    actorName,
    actorRole,

    isRead: false,
  };
}

// ========================================
// ACTIVITY NOTIFICATION GENERATOR
// ========================================

function activityToNotification(
  order,
  activity,
  index,
  user
) {
  const action = cleanText(
    activity?.action
  );

  const details = cleanText(
    activity?.details
  );

  const orderLabel =
    getOrderLabel(order);

  const isCustomer =
    user.role === "customer";

  const createdAt =
    activity?.performedAt ||
    order.createdAt ||
    "";

  const notificationId = JSON.stringify([
    String(order.id),
    cleanText(order.createdAt),
    action,
    createdAt,
    index,
  ]);

  let type = action;
  let title = "";
  let message = "";

  switch (action) {
    // ------------------------------------
    // NEW ORDER
    // ------------------------------------

    case "ORDER_CREATED":
      title = "Order Received";

      message = isCustomer
        ? `${orderLabel} has been successfully registered.`
        : `A new laundry order has been created: ${orderLabel}.`;

      break;

    // ------------------------------------
    // ORDER STATUS
    // ------------------------------------

    case "STATUS_UPDATED": {
      const match = details.match(
        /Changed status from (.+?) to (.+)$/i
      );

      const status = match
        ? match[2].trim()
        : "";

      if (
        status === "Ready for Pickup" ||
        status === "Ready"
      ) {
        type = "READY_FOR_PICKUP";

        title = "Ready for Pickup";

        message = isCustomer
          ? `Your laundry for ${orderLabel} is ready for collection.`
          : `${orderLabel} is ready for customer pickup.`;
      } else if (
        status === "Completed"
      ) {
        type = "ORDER_COMPLETED";

        title = "Order Completed";

        message =
          `${orderLabel} has been marked as completed.`;
      } else {
        title = "Order Status Updated";

        message = status
          ? `${orderLabel} is now ${status}.`
          : `${orderLabel} has a new status update.`;
      }

      break;
    }

    // ------------------------------------
    // LAUNDRY RELEASE
    // ------------------------------------

    case "ORDER_RELEASED": {
      const release =
        getOrderReleaseInfo(order);

      if (!release.isReleased) {
        return null;
      }

      title = "Laundry Released";

      const releaseDate = new Date(
        release.releasedAt
      );

      const when = Number.isNaN(
        releaseDate.getTime()
      )
        ? ""
        : ` on ${releaseDate.toLocaleString(
            "en-PH"
          )}`;

      const collectorName =
        cleanText(release.collectorName);

      const collectorType =
        cleanText(release.collectorType);

      const verificationMethod =
        cleanText(
          release.verificationMethod
        );

      const paymentMethod =
        cleanText(
          release.paymentMethodAtRelease
        );

      const payment =
        cleanText(
          release.paymentStatusAtRelease
        ).toLowerCase() === "paid"
          ? ` Full payment confirmed (${formatMoney(
              release.paymentAmountAtRelease
            )}${
              paymentMethod
                ? ` via ${paymentMethod}`
                : ""
            }).`
          : "";

      if (isCustomer) {
        message =
          `Your laundry for ${orderLabel} has been collected${when}.`;

        if (
          collectorType ===
          "Authorized Representative"
        ) {
          message +=
            " Your laundry was collected by an authorized representative.";
        }

        message += payment;
      } else {
        message =
          `${orderLabel} was released${when} to ${
            collectorName ||
            "the collector"
          }${
            collectorType
              ? ` (${collectorType})`
              : ""
          }${
            verificationMethod
              ? ` using ${verificationMethod} verification`
              : ""
          }.${payment}`;
      }

      break;
    }

    // ------------------------------------
    // PICKUP SCHEDULE
    // ------------------------------------

    case "PICKUP_UPDATED": {
      const match = details.match(
        /Updated pickup schedule to (.+)$/i
      );

      const pickup = match
        ? match[1].trim()
        : "";

      title = "Pickup Schedule Updated";

      message = pickup
        ? `${orderLabel} has a new pickup schedule: ${pickup}.`
        : `The pickup schedule for ${orderLabel} has changed.`;

      break;
    }

    // ------------------------------------
    // ORDER DELAY
    // ------------------------------------

    case "DELAY_RECORDED": {
      title = "Order Delayed";

      const reason = details.replace(
        /^Recorded delay:\s*/i,
        ""
      );

      message = isCustomer
        ? `${orderLabel} is experiencing a delay. Please check your order details for updates.`
        : `${orderLabel} has been delayed.${
            reason
              ? ` Reason: ${reason}`
              : ""
          }`;

      break;
    }

    // ------------------------------------
    // DELAY RESOLVED
    // ------------------------------------

    case "DELAY_CLEARED":
      title = "Delay Resolved";

      message =
        `The recorded delay for ${orderLabel} has been cleared.`;

      break;

    // ------------------------------------
    // CASH PAYMENT
    // ------------------------------------

    case "CASH_PAYMENT_RECORDED":
      title = "Cash Payment Confirmed";

      message =
        `${orderLabel}: ${
          details ||
          "Cash payment has been confirmed."
        }`;

      break;

    // ------------------------------------
    // GCASH SUBMISSION
    // ------------------------------------

    case "GCASH_PAYMENT_SUBMITTED":
      title = isCustomer
        ? "Payment Submitted"
        : "Payment Requires Verification";

      message = isCustomer
        ? `Your GCash payment for ${orderLabel} has been submitted and is awaiting verification.`
        : `${orderLabel} has a submitted GCash payment requiring verification.`;

      break;

    // ------------------------------------
    // GCASH VERIFIED
    // ------------------------------------

    case "GCASH_PAYMENT_VERIFIED":
      title = "GCash Payment Verified";

      message =
        `${orderLabel}: ${
          details ||
          "GCash payment has been verified."
        }`;

      break;

    // ------------------------------------
    // GCASH REJECTED
    // ------------------------------------

    case "GCASH_PAYMENT_REJECTED":
      title = "GCash Payment Rejected";

      message = isCustomer
        ? `Your GCash payment for ${orderLabel} was rejected. Please review your payment details.`
        : `${orderLabel}: ${
            details ||
            "GCash payment was rejected."
          }`;

      break;

    // ------------------------------------
    // IGNORE INTERNAL ACTIVITIES
    // ------------------------------------

    default:
      return null;
  }

  return createNotification({
    id: notificationId,
    type,
    title,
    message,
    order,
    createdAt,

    actorName:
      activity?.performedByName || "",

    actorRole:
      activity?.performedByRole || "",
  });
}

// ========================================
// OVERDUE ORDER NOTIFICATIONS
// ========================================

function createOverdueNotification(
  order,
  user
) {
  if (user.role === "customer") {
    return null;
  }

  if (!isOrderOverdue(order)) {
    return null;
  }

  const pickup =
    getEffectivePickup(order);

  const pickupTimestamp =
    new Date(
      pickup.replace(" ", "T")
    ).getTime();

  const createdAt =
    Number.isFinite(pickupTimestamp)
      ? new Date(
          pickupTimestamp
        ).toISOString()
      : order.createdAt || "";

  return createNotification({
    id: JSON.stringify([
      "OVERDUE",
      String(order.id),
      cleanText(order.createdAt),
      pickup,
    ]),

    type: "ORDER_OVERDUE",

    title: "Overdue Laundry Order",

    message:
      `${getOrderLabel(order)} has exceeded its scheduled pickup time.`,

    order,
    createdAt,
  });
}

// ========================================
// GENERATE USER NOTIFICATIONS
// ========================================

async function generateNotifications(user) {
  const allOrders = await getOrders();

  const orders =
    user.role === "customer"
      ? allOrders.filter((order) =>
          sameId(
            order.customerId,
            user.id
          )
        )
      : allOrders;

  const notifications = [];

  for (const order of orders) {
    const activities = Array.isArray(
      order.activityLog
    )
      ? order.activityLog
      : Array.isArray(order.activities)
      ? order.activities
      : [];

    // ------------------------------------
    // RELEASE EVENT DETECTION
    // ------------------------------------

    const release =
      getOrderReleaseInfo(order);

    const releaseEvent =
      release.isReleased &&
      activities.some(
        (activity) =>
          cleanText(activity?.action) ===
            "ORDER_RELEASED" &&
          cleanText(activity?.performedAt) ===
            cleanText(release.releasedAt)
      );

    // ------------------------------------
    // GENERATE ACTIVITY NOTIFICATIONS
    // ------------------------------------

    activities.forEach(
      (activity, index) => {
        // A successful laundry release records
        // both ORDER_RELEASED and STATUS_UPDATED.
        //
        // Suppress the matching completion
        // notification to avoid duplicates.
        //
        // Legacy completed orders without a
        // release record remain supported.

        if (
          releaseEvent &&
          cleanText(activity?.action) ===
            "STATUS_UPDATED" &&
          cleanText(activity?.performedAt) ===
            cleanText(release.releasedAt) &&
          /Changed status from (.+?) to Completed$/i.test(
            cleanText(activity?.details)
          )
        ) {
          return;
        }

        const notification =
          activityToNotification(
            order,
            activity,
            index,
            user
          );

        if (notification) {
          notifications.push(
            notification
          );
        }
      }
    );

    // ------------------------------------
    // OVERDUE NOTIFICATIONS
    // ------------------------------------

    const overdue =
      createOverdueNotification(
        order,
        user
      );

    if (overdue) {
      notifications.push(overdue);
    }
  }

  // Prevent duplicate notification IDs.

  const uniqueNotifications =
    Array.from(
      new Map(
        notifications.map(
          (notification) => [
            notification.id,
            notification,
          ]
        )
      ).values()
    );

  // Most recent notifications first.

  return uniqueNotifications.sort(
    (a, b) => {
      const dateA =
        Date.parse(a.createdAt) || 0;

      const dateB =
        Date.parse(b.createdAt) || 0;

      return dateB - dateA;
    }
  );
}

// ========================================
// GET ALL NOTIFICATIONS
// ========================================

export async function getNotifications(
  customerId = ""
) {
  const user =
    await resolveNotificationUser(
      customerId
    );

  const preferences =
    await readPreferences(user.key);

  const notifications =
    await generateNotifications(user);

  const readIds = new Set(
    preferences.readIds
  );

  const deletedIds = new Set(
    preferences.deletedIds
  );

  return notifications
    .filter(
      (notification) =>
        !deletedIds.has(
          notification.id
        )
    )
    .map((notification) => ({
      ...notification,

      isRead: readIds.has(
        notification.id
      ),
    }));
}

// ========================================
// GET UNREAD NOTIFICATIONS
// ========================================

export async function getUnreadNotifications(
  customerId = ""
) {
  const notifications =
    await getNotifications(customerId);

  return notifications.filter(
    (notification) =>
      !notification.isRead
  );
}

// ========================================
// GET UNREAD COUNT
// ========================================

export async function getUnreadNotificationCount(
  customerId = ""
) {
  const unread =
    await getUnreadNotifications(
      customerId
    );

  return unread.length;
}

// ========================================
// GET NOTIFICATION SUMMARY
// ========================================

export async function getNotificationSummary(
  customerId = ""
) {
  const notifications =
    await getNotifications(customerId);

  return {
    total: notifications.length,

    unread: notifications.filter(
      (item) => !item.isRead
    ).length,

    read: notifications.filter(
      (item) => item.isRead
    ).length,

    orders: notifications.filter(
      (item) =>
        getNotificationAppearance(
          item.type
        ).category === "Orders"
    ).length,

    payments: notifications.filter(
      (item) =>
        getNotificationAppearance(
          item.type
        ).category === "Payments"
    ).length,

    alerts: notifications.filter(
      (item) =>
        getNotificationAppearance(
          item.type
        ).category === "Alerts"
    ).length,

    pickup: notifications.filter(
      (item) =>
        getNotificationAppearance(
          item.type
        ).category === "Pickup"
    ).length,
  };
}

// ========================================
// MARK NOTIFICATION AS READ
// ========================================

export async function markNotificationAsRead(
  notificationId,
  customerId = ""
) {
  return withNotificationWrite(
    async () => {
      const user =
        await resolveNotificationUser(
          customerId
        );

      const notifications =
        await generateNotifications(
          user
        );

      const exists =
        notifications.some(
          (item) =>
            item.id ===
            String(notificationId)
        );

      if (!exists) {
        throw new Error(
          "Notification not found."
        );
      }

      const preferences =
        await readPreferences(user.key);

      if (
        !preferences.deletedIds.includes(
          String(notificationId)
        )
      ) {
        preferences.readIds.push(
          String(notificationId)
        );
      }

      await writePreferences(
        user.key,
        preferences
      );

      return true;
    }
  );
}

// ========================================
// MARK NOTIFICATION AS UNREAD
// ========================================

export async function markNotificationAsUnread(
  notificationId,
  customerId = ""
) {
  return withNotificationWrite(
    async () => {
      const user =
        await resolveNotificationUser(
          customerId
        );

      const preferences =
        await readPreferences(user.key);

      preferences.readIds =
        preferences.readIds.filter(
          (id) =>
            id !== String(notificationId)
        );

      await writePreferences(
        user.key,
        preferences
      );

      return true;
    }
  );
}

// ========================================
// MARK ALL NOTIFICATIONS AS READ
// ========================================

export async function markAllNotificationsAsRead(
  customerId = ""
) {
  return withNotificationWrite(
    async () => {
      const user =
        await resolveNotificationUser(
          customerId
        );

      const notifications =
        await generateNotifications(
          user
        );

      const preferences =
        await readPreferences(user.key);

      const deletedIds = new Set(
        preferences.deletedIds
      );

      preferences.readIds = [
        ...preferences.readIds,

        ...notifications
          .filter(
            (item) =>
              !deletedIds.has(item.id)
          )
          .map((item) => item.id),
      ];

      await writePreferences(
        user.key,
        preferences
      );

      return true;
    }
  );
}

// ========================================
// DELETE SINGLE NOTIFICATION
// ========================================

export async function deleteNotification(
  notificationId,
  customerId = ""
) {
  return withNotificationWrite(
    async () => {
      const user =
        await resolveNotificationUser(
          customerId
        );

      const notifications =
        await generateNotifications(
          user
        );

      if (
        !notifications.some(
          (item) =>
            item.id ===
            String(notificationId)
        )
      ) {
        throw new Error(
          "Notification not found."
        );
      }

      const preferences =
        await readPreferences(user.key);

      preferences.deletedIds.push(
        String(notificationId)
      );

      preferences.readIds =
        preferences.readIds.filter(
          (id) =>
            id !== String(notificationId)
        );

      await writePreferences(
        user.key,
        preferences
      );

      return true;
    }
  );
}

// ========================================
// DELETE ALL READ NOTIFICATIONS
// ========================================

export async function deleteReadNotifications(
  customerId = ""
) {
  return withNotificationWrite(
    async () => {
      const user =
        await resolveNotificationUser(
          customerId
        );

      const preferences =
        await readPreferences(user.key);

      preferences.deletedIds = [
        ...preferences.deletedIds,
        ...preferences.readIds,
      ];

      preferences.readIds = [];

      await writePreferences(
        user.key,
        preferences
      );

      return true;
    }
  );
}

// ========================================
// CLEAR ALL NOTIFICATIONS
// ========================================

export async function clearAllNotifications(
  customerId = ""
) {
  return withNotificationWrite(
    async () => {
      const user =
        await resolveNotificationUser(
          customerId
        );

      const notifications =
        await generateNotifications(
          user
        );

      const preferences =
        await readPreferences(user.key);

      preferences.deletedIds = [
        ...preferences.deletedIds,

        ...notifications.map(
          (item) => item.id
        ),
      ];

      preferences.readIds = [];

      await writePreferences(
        user.key,
        preferences
      );

      return true;
    }
  );
}

// ========================================
// FILTER NOTIFICATIONS
// ========================================

export async function getNotificationsByCategory(
  category,
  customerId = ""
) {
  const notifications =
    await getNotifications(customerId);

  if (
    !category ||
    category === "All"
  ) {
    return notifications;
  }

  if (category === "Unread") {
    return notifications.filter(
      (item) => !item.isRead
    );
  }

  return notifications.filter(
    (item) =>
      getNotificationAppearance(
        item.type
      ).category === category
  );
}

// ========================================
// FORMAT NOTIFICATION TIME
// ========================================

export function formatNotificationTime(
  value
) {
  if (!value) {
    return "Unknown time";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unknown time";
  }

  const difference = Math.max(
    0,
    Date.now() - date.getTime()
  );

  const seconds = Math.floor(
    difference / 1000
  );

  const minutes = Math.floor(
    seconds / 60
  );

  const hours = Math.floor(
    minutes / 60
  );

  const days = Math.floor(
    hours / 24
  );

  if (seconds < 60) {
    return "Just now";
  }

  if (minutes < 60) {
    return `${minutes} minute${
      minutes === 1 ? "" : "s"
    } ago`;
  }

  if (hours < 24) {
    return `${hours} hour${
      hours === 1 ? "" : "s"
    } ago`;
  }

  if (days < 7) {
    return `${days} day${
      days === 1 ? "" : "s"
    } ago`;
  }

  return date.toLocaleString(
    "en-PH",
    {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }
  );
}

// ========================================
// FORMAT PAYMENT NOTIFICATION AMOUNT
// ========================================

export function formatNotificationAmount(
  value
) {
  return formatMoney(value);
}