
import AsyncStorage from "@react-native-async-storage/async-storage";

import { getSession } from "./auth";

import {
    getCustomerById,
    getOrderById,
    getOrderReleaseInfo,
    getOrders,
    getServices,
} from "./storage";

// ========================================
// FEEDBACK STORAGE CONFIGURATION
// ========================================

const FEEDBACK_KEY =
  "washtrack_customer_feedback_v1";

export const MAX_FEEDBACK_LENGTH = 500;

export const FEEDBACK_RATINGS = [
  {
    value: 1,
    label: "Very Dissatisfied",
    category: "Negative",
    color: "#DC2626",
    icon: "sad-outline",
  },
  {
    value: 2,
    label: "Dissatisfied",
    category: "Negative",
    color: "#EA580C",
    icon: "sad-outline",
  },
  {
    value: 3,
    label: "Neutral",
    category: "Neutral",
    color: "#D97706",
    icon: "remove-circle-outline",
  },
  {
    value: 4,
    label: "Satisfied",
    category: "Positive",
    color: "#059669",
    icon: "happy-outline",
  },
  {
    value: 5,
    label: "Very Satisfied",
    category: "Positive",
    color: "#047857",
    icon: "happy-outline",
  },
];

export const FEEDBACK_PERIODS = [
  "All Time",
  "Today",
  "This Week",
  "This Month",
  "This Year",
];

export const FEEDBACK_SORT_OPTIONS = [
  "Newest First",
  "Oldest First",
  "Highest Rating",
  "Lowest Rating",
];

// ========================================
// SERIAL WRITE QUEUE
// ========================================

let feedbackWriteQueue = Promise.resolve();

function withFeedbackWrite(operation) {
  const result = feedbackWriteQueue.then(
    operation,
    operation
  );

  feedbackWriteQueue = result.catch(
    () => undefined
  );

  return result;
}

// ========================================
// INTERNAL HELPERS
// ========================================

function cleanText(value) {
  return String(value ?? "").trim();
}

function sameId(first, second) {
  const a = cleanText(first).toLowerCase();
  const b = cleanText(second).toLowerCase();

  return Boolean(a && b && a === b);
}

function sameOrderId(first, second) {
  const a = cleanText(first);
  const b = cleanText(second);

  return Boolean(a && b && a === b);
}

function validRating(value) {
  if (
    typeof value !== "number" &&
    typeof value !== "string"
  ) {
    return false;
  }

  const rating = Number(value);

  return (
    Number.isInteger(rating) &&
    rating >= 1 &&
    rating <= 5
  );
}

function validDate(value) {
  if (!value) {
    return null;
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? null
    : date;
}

function percentage(value, total) {
  if (!total) {
    return 0;
  }

  return Number(
    ((value / total) * 100).toFixed(2)
  );
}

function average(value, total) {
  if (!total) {
    return 0;
  }

  return Number(
    (value / total).toFixed(2)
  );
}

function normalizeSearch(value) {
  return cleanText(value).toLowerCase();
}

function createFeedbackId() {
  return (
    "FB-" +
    Date.now().toString(36).toUpperCase() +
    "-" +
    Math.random()
      .toString(36)
      .slice(2, 8)
      .toUpperCase()
  );
}

// ========================================
// ADMINISTRATOR ACCESS VALIDATION
// ========================================

async function requireAdmin() {
  const session = await getSession();

  if (session?.role !== "admin") {
    throw new Error(
      "Administrator access is required."
    );
  }

  return session;
}

// ========================================
// RATING INFORMATION
// ========================================

export function getFeedbackRatingInfo(value) {
  const rating = Number(value);

  const result = FEEDBACK_RATINGS.find(
    (item) => item.value === rating
  );

  if (!result) {
    return {
      value: 0,
      label: "Not Rated",
      category: "Unrated",
      color: "#64748B",
      icon: "star-outline",
    };
  }

  return { ...result };
}

// ========================================
// NORMALIZE STORED FEEDBACK
// ========================================

function normalizeFeedback(record) {
  const rating = Number(record.rating);

  const ratingInfo =
    getFeedbackRatingInfo(rating);

  return {
    id: cleanText(record.id),

    orderId: cleanText(record.orderId),

    orderCreatedAt: cleanText(
      record.orderCreatedAt
    ),

    customerId: cleanText(
      record.customerId
    ),

    customerName:
      cleanText(record.customerName) ||
      "Unknown Customer",

    serviceId: cleanText(
      record.serviceId
    ),

    serviceName:
      cleanText(record.serviceName) ||
      "Laundry Service",

    rating,

    ratingLabel: ratingInfo.label,

    category: ratingInfo.category,

    comment: cleanText(record.comment),

    submittedAt: cleanText(
      record.submittedAt
    ),

    completedAt: cleanText(
      record.completedAt
    ),

    orderStatus:
      cleanText(record.orderStatus) ||
      "Completed",
  };
}

// ========================================
// READ FEEDBACK RECORDS
// ========================================

async function readFeedback() {
  const raw = await AsyncStorage.getItem(
    FEEDBACK_KEY
  );

  if (raw === null) {
    return [];
  }

  let records;

  try {
    records = JSON.parse(raw);
  } catch {
    throw new Error(
      "Stored customer feedback could not be read."
    );
  }

  if (!Array.isArray(records)) {
    throw new Error(
      "Stored customer feedback has an invalid format."
    );
  }

  const normalized = records.map(
    (record) => {
      if (
        !record ||
        typeof record !== "object" ||
        !cleanText(record.id) ||
        !cleanText(record.orderId) ||
        !cleanText(record.customerId) ||
        !validRating(record.rating)
      ) {
        throw new Error(
          "An invalid customer feedback record was detected."
        );
      }

      return normalizeFeedback(record);
    }
  );

  return normalized;
}

// ========================================
// SAVE FEEDBACK RECORDS
// ========================================

async function writeFeedback(records) {
  if (!Array.isArray(records)) {
    throw new Error(
      "Invalid feedback records."
    );
  }

  await AsyncStorage.setItem(
    FEEDBACK_KEY,
    JSON.stringify(records)
  );

  return records;
}

// ========================================
// ORDER IDENTITY VALIDATION
// ========================================

function matchesOrder(record, order) {
  if (
    !sameOrderId(
      record.orderId,
      order.id
    )
  ) {
    return false;
  }

  if (
    !sameId(
      record.customerId,
      order.customerId
    )
  ) {
    return false;
  }

  const storedDate = cleanText(
    record.orderCreatedAt
  );

  const currentDate = cleanText(
    order.createdAt
  );

  if (storedDate && currentDate) {
    return storedDate === currentDate;
  }

  return true;
}

// ========================================
// CUSTOMER AND ORDER VALIDATION
// ========================================

async function validateCustomerOrder(
  orderId,
  customerId
) {
  const normalizedOrderId =
    cleanText(orderId);

  const normalizedCustomerId =
    cleanText(customerId);

  if (!normalizedOrderId) {
    throw new Error(
      "Order ID is required."
    );
  }

  if (!normalizedCustomerId) {
    throw new Error(
      "Customer ID is required."
    );
  }

  const [customer, order] =
    await Promise.all([
      getCustomerById(
        normalizedCustomerId
      ),
      getOrderById(
        normalizedOrderId
      ),
    ]);

  if (
    !customer ||
    !sameId(
      customer.id,
      normalizedCustomerId
    )
  ) {
    throw new Error(
      "Invalid customer ID."
    );
  }

  if (!order) {
    throw new Error(
      "Order could not be found."
    );
  }

  if (
    !sameId(
      order.customerId,
      customer.id
    )
  ) {
    throw new Error(
      "This order does not belong to the selected customer."
    );
  }

  return {
    customer,
    order,
  };
}

// ========================================
// GET EXISTING ORDER FEEDBACK
// ========================================

export async function getOrderFeedback(
  orderId,
  customerId
) {
  const { order } =
    await validateCustomerOrder(
      orderId,
      customerId
    );

  const records = await readFeedback();

  return (
    records.find(
      (record) =>
        matchesOrder(record, order)
    ) || null
  );
}

// ========================================
// CHECK FEEDBACK ELIGIBILITY
// ========================================

export async function canSubmitFeedback(
  orderId,
  customerId
) {
  const { order, customer } =
    await validateCustomerOrder(
      orderId,
      customerId
    );

  const release =
    getOrderReleaseInfo(order);

  const records = await readFeedback();

  const existingFeedback =
    records.find(
      (record) =>
        matchesOrder(record, order)
    ) || null;

  const isCompleted =
    release.isCompleted === true;

  if (existingFeedback) {
    return {
      canSubmit: false,

      reason:
        "Feedback has already been submitted for this order.",

      hasFeedback: true,

      feedback: existingFeedback,

      isCompleted,

      orderId: order.id,

      customerId: customer.id,
    };
  }

  if (!isCompleted) {
    return {
      canSubmit: false,

      reason:
        "Feedback is available after your laundry order has been completed.",

      hasFeedback: false,

      feedback: null,

      isCompleted: false,

      orderId: order.id,

      customerId: customer.id,
    };
  }

  return {
    canSubmit: true,

    reason: "",

    hasFeedback: false,

    feedback: null,

    isCompleted: true,

    orderId: order.id,

    customerId: customer.id,
  };
}

// ========================================
// RESOLVE SERVICE NAME
// ========================================

async function resolveServiceName(order) {
  const existingName =
    cleanText(order.serviceName) ||
    cleanText(
      typeof order.service === "string"
        ? order.service
        : order.service?.name
    );

  if (existingName) {
    return existingName;
  }

  if (order.serviceId) {
    const services = await getServices();

    const service = services.find(
      (item) =>
        sameId(
          item.id,
          order.serviceId
        )
    );

    if (service?.name) {
      return cleanText(service.name);
    }
  }

  return "Laundry Service";
}

// ========================================
// RESOLVE ORDER COMPLETION DATE
// ========================================

function resolveCompletionDate(order) {
  const release =
    getOrderReleaseInfo(order);

  const releasedAt = validDate(
    release.releasedAt
  );

  if (releasedAt) {
    return releasedAt.toISOString();
  }

  const completedAt = validDate(
    order.completedAt
  );

  if (completedAt) {
    return completedAt.toISOString();
  }

  const activities = Array.isArray(
    order.activityLog
  )
    ? order.activityLog
    : Array.isArray(order.activities)
    ? order.activities
    : [];

  const completedActivities =
    activities
      .filter((activity) => {
        const action = cleanText(
          activity.action
        ).toUpperCase();

        const details = cleanText(
          activity.details
        );

        return (
          action === "ORDER_RELEASED" ||
          action === "ORDER_COMPLETED" ||
          (
            action === "STATUS_UPDATED" &&
            /to completed[.!]?$/i.test(
              details
            )
          )
        );
      })
      .map((activity) =>
        validDate(activity.performedAt)
      )
      .filter(Boolean)
      .sort(
        (a, b) =>
          b.getTime() - a.getTime()
      );

  if (completedActivities.length) {
    return completedActivities[0]
      .toISOString();
  }

  return "";
}

// ========================================
// SUBMIT CUSTOMER FEEDBACK
// ========================================

export async function submitOrderFeedback(
  {
    orderId,
    customerId,
    rating,
    comment = "",
  } = {}
) {
  return withFeedbackWrite(async () => {
    // Validate rating.

    if (!validRating(rating)) {
      throw new Error(
        "Please select a rating from 1 to 5 stars."
      );
    }

    if (typeof comment !== "string") {
      throw new Error(
        "Invalid feedback comment."
      );
    }

    const normalizedComment =
      cleanText(comment);

    if (
      normalizedComment.length >
      MAX_FEEDBACK_LENGTH
    ) {
      throw new Error(
        `Feedback must not exceed ${MAX_FEEDBACK_LENGTH} characters.`
      );
    }

    // Validate customer ownership.

    const { order, customer } =
      await validateCustomerOrder(
        orderId,
        customerId
      );

    // Only completed orders are eligible.

    const release =
      getOrderReleaseInfo(order);

    if (!release.isCompleted) {
      throw new Error(
        "You can only submit feedback for completed orders."
      );
    }

    // Prevent duplicate feedback.

    const records = await readFeedback();

    const existingFeedback =
      records.find(
        (record) =>
          matchesOrder(record, order)
      );

    if (existingFeedback) {
      throw new Error(
        "Feedback has already been submitted for this order."
      );
    }

    const serviceName =
      await resolveServiceName(order);

    const numericRating = Number(rating);

    const ratingInfo =
      getFeedbackRatingInfo(
        numericRating
      );

    let feedbackId =
      createFeedbackId();

    while (
      records.some(
        (record) =>
          record.id === feedbackId
      )
    ) {
      feedbackId = createFeedbackId();
    }

    const feedback = {
      id: feedbackId,

      orderId: cleanText(order.id),

      orderCreatedAt: cleanText(
        order.createdAt
      ),

      customerId: cleanText(
        customer.id
      ),

      customerName:
        cleanText(customer.name) ||
        cleanText(order.customerName) ||
        "Customer",

      serviceId: cleanText(
        order.serviceId
      ),

      serviceName,

      rating: numericRating,

      ratingLabel: ratingInfo.label,

      category: ratingInfo.category,

      comment: normalizedComment,

      submittedAt:
        new Date().toISOString(),

      completedAt:
        resolveCompletionDate(order),

      orderStatus: "Completed",
    };

    records.unshift(feedback);

    await writeFeedback(records);

    return {
      success: true,

      message:
        "Thank you for your feedback!",

      feedback: { ...feedback },
    };
  });
}

// ========================================
// CUSTOMER FEEDBACK HISTORY
// ========================================

export async function getCustomerFeedback(
  customerId
) {
  const id = cleanText(customerId);

  if (!id) {
    throw new Error(
      "Customer ID is required."
    );
  }

  const customer =
    await getCustomerById(id);

  if (!customer) {
    throw new Error(
      "Customer could not be found."
    );
  }

  const records = await readFeedback();

  return records
    .filter(
      (record) =>
        sameId(
          record.customerId,
          customer.id
        )
    )
    .sort(
      (a, b) =>
        feedbackTimestamp(b) -
        feedbackTimestamp(a)
    );
}

// ========================================
// ADMIN: GET ALL FEEDBACK
// ========================================

export async function getAllFeedback() {
  await requireAdmin();

  const records = await readFeedback();

  return records.sort(
    (a, b) =>
      feedbackTimestamp(b) -
      feedbackTimestamp(a)
  );
}

// ========================================
// ADMIN: GET FEEDBACK BY ID
// ========================================

export async function getFeedbackById(id) {
  await requireAdmin();

  const records = await readFeedback();

  return (
    records.find(
      (record) =>
        sameId(record.id, id)
    ) || null
  );
}

// ========================================
// FEEDBACK DATE RANGE
// ========================================

function getPeriodRange(
  period = "All Time",
  now = new Date()
) {
  if (!FEEDBACK_PERIODS.includes(period)) {
    throw new Error(
      "Invalid feedback reporting period."
    );
  }

  if (period === "All Time") {
    return {
      start: null,
      end: null,
    };
  }

  const start = new Date(now);

  start.setHours(0, 0, 0, 0);

  const end = new Date(now);

  switch (period) {
    case "Today":
      break;

    case "This Week": {
      const day = start.getDay();

      const difference =
        day === 0 ? 6 : day - 1;

      start.setDate(
        start.getDate() - difference
      );

      break;
    }

    case "This Month":
      start.setDate(1);
      break;

    case "This Year":
      start.setMonth(0, 1);
      break;

    default:
      break;
  }

  return {
    start,
    end,
  };
}

function isWithinPeriod(
  value,
  period,
  now = new Date()
) {
  const range =
    getPeriodRange(period, now);

  if (!range.start && !range.end) {
    return true;
  }

  const date = validDate(value);

  if (!date) {
    return false;
  }

  return (
    date >= range.start &&
    date <= range.end
  );
}

function feedbackTimestamp(record) {
  return (
    validDate(
      record.submittedAt
    )?.getTime() || 0
  );
}

// ========================================
// FILTER AND SORT FEEDBACK
// ========================================

function filterFeedbackRecords(
  records,
  options = {}
) {
  const {
    period = "All Time",

    rating = "All Ratings",

    category = "All Categories",

    serviceId = "",

    search = "",

    commentsOnly = false,

    sortBy = "Newest First",
  } = options;

  const now = new Date();

  // Validate reporting period even
  // when no feedback records exist.

  getPeriodRange(period, now);

  if (
    rating !== "All Ratings" &&
    !validRating(rating)
  ) {
    throw new Error(
      "Invalid rating filter."
    );
  }

  if (
    ![
      "All Categories",
      "Positive",
      "Neutral",
      "Negative",
    ].includes(category)
  ) {
    throw new Error(
      "Invalid feedback category."
    );
  }

  if (
    !FEEDBACK_SORT_OPTIONS.includes(
      sortBy
    )
  ) {
    throw new Error(
      "Invalid feedback sort option."
    );
  }

  const searchValue =
    normalizeSearch(search);

  let filtered = records.filter(
    (record) => {
      if (
        !isWithinPeriod(
          record.submittedAt,
          period,
          now
        )
      ) {
        return false;
      }

      if (
        rating !== "All Ratings" &&
        record.rating !== Number(rating)
      ) {
        return false;
      }

      if (
        category !== "All Categories" &&
        record.category !== category
      ) {
        return false;
      }

      if (
        serviceId &&
        !sameId(
          record.serviceId,
          serviceId
        )
      ) {
        return false;
      }

      if (
        commentsOnly &&
        !cleanText(record.comment)
      ) {
        return false;
      }

      if (searchValue) {
        const searchableText = [
          record.id,
          record.orderId,
          record.customerId,
          record.customerName,
          record.serviceName,
          record.ratingLabel,
          record.category,
          record.comment,
        ]
          .map(normalizeSearch)
          .join(" ");

        if (
          !searchableText.includes(
            searchValue
          )
        ) {
          return false;
        }
      }

      return true;
    }
  );

  filtered = [...filtered];

  switch (sortBy) {
    case "Oldest First":
      filtered.sort(
        (a, b) =>
          feedbackTimestamp(a) -
          feedbackTimestamp(b)
      );
      break;

    case "Highest Rating":
      filtered.sort(
        (a, b) =>
          b.rating - a.rating ||
          feedbackTimestamp(b) -
            feedbackTimestamp(a)
      );
      break;

    case "Lowest Rating":
      filtered.sort(
        (a, b) =>
          a.rating - b.rating ||
          feedbackTimestamp(b) -
            feedbackTimestamp(a)
      );
      break;

    case "Newest First":
    default:
      filtered.sort(
        (a, b) =>
          feedbackTimestamp(b) -
          feedbackTimestamp(a)
      );
      break;
  }

  return filtered;
}

// ========================================
// ADMIN: FILTERED FEEDBACK
// ========================================

export async function getFilteredFeedback(
  options = {}
) {
  await requireAdmin();

  const records = await readFeedback();

  return filterFeedbackRecords(
    records,
    options
  );
}

// ========================================
// BUILD FEEDBACK SUMMARY
// ========================================

function buildFeedbackSummary(records) {
  const totalReviews = records.length;

  const totalRating = records.reduce(
    (sum, record) =>
      sum + record.rating,
    0
  );

  const positiveReviews =
    records.filter(
      (record) => record.rating >= 4
    ).length;

  const neutralReviews =
    records.filter(
      (record) => record.rating === 3
    ).length;

  const negativeReviews =
    records.filter(
      (record) => record.rating <= 2
    ).length;

  const reviewsWithComments =
    records.filter(
      (record) =>
        Boolean(
          cleanText(record.comment)
        )
    ).length;

  const uniqueCustomers = new Set(
    records
      .map((record) =>
        normalizeSearch(
          record.customerId
        )
      )
      .filter(Boolean)
  ).size;

  const distribution = [
    5, 4, 3, 2, 1,
  ].map((rating) => {
    const count = records.filter(
      (record) =>
        record.rating === rating
    ).length;

    const ratingInfo =
      getFeedbackRatingInfo(rating);

    return {
      rating,

      label: ratingInfo.label,

      category: ratingInfo.category,

      count,

      percentage: percentage(
        count,
        totalReviews
      ),

      color: ratingInfo.color,
    };
  });

  const averageRating = average(
    totalRating,
    totalReviews
  );

  return {
    totalReviews,

    totalRating,

    averageRating,

    positiveReviews,

    neutralReviews,

    negativeReviews,

    positivePercentage: percentage(
      positiveReviews,
      totalReviews
    ),

    neutralPercentage: percentage(
      neutralReviews,
      totalReviews
    ),

    negativePercentage: percentage(
      negativeReviews,
      totalReviews
    ),

    satisfactionRate: percentage(
      positiveReviews,
      totalReviews
    ),

    reviewsWithComments,

    reviewsWithoutComments:
      totalReviews -
      reviewsWithComments,

    uniqueCustomers,

    fiveStarReviews:
      distribution.find(
        (item) => item.rating === 5
      )?.count || 0,

    oneStarReviews:
      distribution.find(
        (item) => item.rating === 1
      )?.count || 0,

    distribution,

    hasFeedback: totalReviews > 0,
  };
}

// ========================================
// ADMIN: FEEDBACK SUMMARY
// ========================================

export async function getFeedbackSummary(
  options = {}
) {
  await requireAdmin();

  const records = await readFeedback();

  const filtered =
    filterFeedbackRecords(
      records,
      options
    );

  return buildFeedbackSummary(filtered);
}

// ========================================
// SERVICE FEEDBACK ANALYTICS
// ========================================

function buildServiceAnalytics(records) {
  const groups = new Map();

  records.forEach((record) => {
    const key =
      normalizeSearch(
        record.serviceId
      ) ||
      normalizeSearch(
        record.serviceName
      ) ||
      "unknown-service";

    if (!groups.has(key)) {
      groups.set(key, {
        serviceId: record.serviceId,

        serviceName:
          record.serviceName,

        records: [],
      });
    }

    groups.get(key).records.push(record);
  });

  return Array.from(
    groups.values()
  )
    .map((group) => {
      const summary =
        buildFeedbackSummary(
          group.records
        );

      return {
        serviceId: group.serviceId,

        serviceName: group.serviceName,

        totalReviews:
          summary.totalReviews,

        averageRating:
          summary.averageRating,

        positiveReviews:
          summary.positiveReviews,

        neutralReviews:
          summary.neutralReviews,

        negativeReviews:
          summary.negativeReviews,

        satisfactionRate:
          summary.satisfactionRate,

        reviewsWithComments:
          summary.reviewsWithComments,

        distribution:
          summary.distribution,
      };
    })
    .sort(
      (a, b) =>
        b.averageRating -
          a.averageRating ||
        b.totalReviews -
          a.totalReviews ||
        a.serviceName.localeCompare(
          b.serviceName
        )
    );
}

// ========================================
// ADMIN: SERVICE FEEDBACK REPORT
// ========================================

export async function getServiceFeedbackAnalytics(
  options = {}
) {
  await requireAdmin();

  const records = await readFeedback();

  const filtered =
    filterFeedbackRecords(
      records,
      options
    );

  return buildServiceAnalytics(
    filtered
  );
}

// ========================================
// BUILD MONTHLY FEEDBACK TREND
// ========================================

function buildMonthlyTrend(records) {
  const groups = new Map();

  records.forEach((record) => {
    const date = validDate(
      record.submittedAt
    );

    if (!date) {
      return;
    }

    const year = date.getFullYear();

    const month = date.getMonth();

    const key =
      `${year}-${String(month + 1)
        .padStart(2, "0")}`;

    if (!groups.has(key)) {
      groups.set(key, {
        key,

        label: date.toLocaleDateString(
          "en-US",
          {
            month: "short",
            year: "numeric",
          }
        ),

        records: [],
      });
    }

    groups.get(key).records.push(record);
  });

  return Array.from(
    groups.values()
  )
    .sort(
      (a, b) =>
        a.key.localeCompare(b.key)
    )
    .map((group) => {
      const summary =
        buildFeedbackSummary(
          group.records
        );

      return {
        key: group.key,

        label: group.label,

        totalReviews:
          summary.totalReviews,

        averageRating:
          summary.averageRating,

        positiveReviews:
          summary.positiveReviews,

        neutralReviews:
          summary.neutralReviews,

        negativeReviews:
          summary.negativeReviews,

        satisfactionRate:
          summary.satisfactionRate,
      };
    });
}

// ========================================
// ADMIN: MONTHLY FEEDBACK TREND
// ========================================

export async function getFeedbackTrend(
  options = {}
) {
  await requireAdmin();

  const records = await readFeedback();

  const filtered =
    filterFeedbackRecords(
      records,
      options
    );

  return buildMonthlyTrend(filtered);
}

// ========================================
// FEEDBACK PARTICIPATION ANALYTICS
// ========================================

function buildParticipation(
  orders,
  records
) {
  const completedOrders =
    orders.filter((order) => {
      const release =
        getOrderReleaseInfo(order);

      return release.isCompleted;
    });

  const reviewedOrders =
    completedOrders.filter(
      (order) =>
        records.some(
          (record) =>
            matchesOrder(record, order)
        )
    ).length;

  const pendingFeedback =
    Math.max(
      completedOrders.length -
        reviewedOrders,
      0
    );

  const historicalReviews =
    records.filter(
      (record) =>
        !orders.some(
          (order) =>
            matchesOrder(record, order)
        )
    ).length;

  return {
    completedOrders:
      completedOrders.length,

    reviewedOrders,

    pendingFeedback,

    historicalReviews,

    feedbackResponseRate:
      percentage(
        reviewedOrders,
        completedOrders.length
      ),
  };
}

// ========================================
// ADMIN: FEEDBACK PARTICIPATION
// ========================================

export async function getFeedbackParticipation() {
  await requireAdmin();

  const [orders, records] =
    await Promise.all([
      getOrders(),
      readFeedback(),
    ]);

  return buildParticipation(
    orders,
    records
  );
}

// ========================================
// ADMIN: COMPLETE FEEDBACK DASHBOARD
// ========================================

export async function getFeedbackDashboard(
  options = {}
) {
  await requireAdmin();

  const [records, orders] =
    await Promise.all([
      readFeedback(),
      getOrders(),
    ]);

  const filtered =
    filterFeedbackRecords(
      records,
      options
    );

  const summary =
    buildFeedbackSummary(filtered);

  const allTimeSummary =
    buildFeedbackSummary(records);

  const serviceAnalytics =
    buildServiceAnalytics(filtered);

  const monthlyTrend =
    buildMonthlyTrend(filtered);

  const participation =
    buildParticipation(
      orders,
      records
    );

  const newestFirst = [...filtered].sort(
    (a, b) =>
      feedbackTimestamp(b) -
      feedbackTimestamp(a)
  );

  const recentFeedback =
    newestFirst.slice(0, 10);

  const recentComments =
    newestFirst
      .filter(
        (record) =>
          Boolean(
            cleanText(record.comment)
          )
      )
      .slice(0, 10);

  const negativeFeedback =
    newestFirst.filter(
      (record) =>
        record.rating <= 2
    );

  return {
    generatedAt:
      new Date().toISOString(),

    period:
      options.period || "All Time",

    filters: {
      period:
        options.period || "All Time",

      rating:
        options.rating ||
        "All Ratings",

      category:
        options.category ||
        "All Categories",

      serviceId:
        options.serviceId || "",

      search:
        options.search || "",

      commentsOnly:
        options.commentsOnly === true,

      sortBy:
        options.sortBy ||
        "Newest First",
    },

    summary,

    allTimeSummary,

    participation,

    participationPeriod: "All Time",

    serviceAnalytics,

    monthlyTrend,

    recentFeedback,

    recentComments,

    negativeFeedback,

    feedback: filtered,

    totalStoredFeedback:
      records.length,

    totalFilteredFeedback:
      filtered.length,
  };
}

// ========================================
// FORMAT FEEDBACK DATE
// ========================================

export function formatFeedbackDate(value) {
  const date = validDate(value);

  if (!date) {
    return "Date unavailable";
  }

  return date.toLocaleDateString(
    "en-PH",
    {
      year: "numeric",
      month: "short",
      day: "numeric",
    }
  );
}

// ========================================
// FORMAT FEEDBACK DATE AND TIME
// ========================================

export function formatFeedbackDateTime(
  value
) {
  const date = validDate(value);

  if (!date) {
    return "Date unavailable";
  }

  return date.toLocaleString(
    "en-PH",
    {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }
  );
}

// ========================================
// FORMAT AVERAGE RATING
// ========================================

export function formatAverageRating(
  value,
  totalReviews
) {
  if (totalReviews === 0) {
    return "N/A";
  }

  const rating = Number(value);

  if (
    !Number.isFinite(rating) ||
    rating < 1 ||
    rating > 5
  ) {
    return "N/A";
  }

  return rating.toFixed(1);
}

// ========================================
// GET RATING FILTER OPTIONS
// ========================================

export function getFeedbackRatingOptions() {
  return [
    {
      label: "All Ratings",
      value: "All Ratings",
    },

    ...[5, 4, 3, 2, 1].map(
      (rating) => ({
        label:
          `${rating} ${
            rating === 1
              ? "Star"
              : "Stars"
          }`,

        value: rating,
      })
    ),
  ];
}

// ========================================
// GET CATEGORY FILTER OPTIONS
// ========================================

export function getFeedbackCategoryOptions() {
  return [
    {
      label: "All Categories",
      value: "All Categories",
    },
    {
      label: "Positive",
      value: "Positive",
    },
    {
      label: "Neutral",
      value: "Neutral",
    },
    {
      label: "Negative",
      value: "Negative",
    },
  ];
}
