
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

import { getSession } from "./auth";
import { getBusinessAnalytics } from "./storage";

// ========================================
// REPORT EXPORT OPTIONS
// ========================================

export const REPORT_EXPORT_TYPES = [
  {
    id: "summary",
    label: "Business Summary",
    description:
      "Key business indicators and revenue overview.",
    icon: "analytics-outline",
  },
  {
    id: "revenue",
    label: "Revenue Report",
    description:
      "Revenue trends and confirmed collections.",
    icon: "wallet-outline",
  },
  {
    id: "payments",
    label: "Payment Transactions",
    description:
      "Confirmed Cash and GCash transactions.",
    icon: "receipt-outline",
  },
  {
    id: "outstanding",
    label: "Outstanding Payments",
    description:
      "Unpaid orders and remaining balances.",
    icon: "time-outline",
  },
  {
    id: "orders",
    label: "Order Analytics",
    description:
      "Order volume, statuses and queue performance.",
    icon: "clipboard-outline",
  },
  {
    id: "services",
    label: "Service Performance",
    description:
      "Service demand, revenue and laundry weight.",
    icon: "shirt-outline",
  },
  {
    id: "customers",
    label: "Customer Analytics",
    description:
      "Customer activity and transaction history.",
    icon: "people-outline",
  },
  {
    id: "staff",
    label: "Staff Performance",
    description:
      "Recorded personnel activities and payments.",
    icon: "person-outline",
  },
  {
    id: "operations",
    label: "Operational Performance",
    description:
      "Processing time, delays and release statistics.",
    icon: "speedometer-outline",
  },
];

// ========================================
// GENERAL HELPERS
// ========================================

function cleanText(value) {
  return String(value ?? "").trim();
}

function number(value) {
  const result = Number(value);

  return Number.isFinite(result)
    ? result
    : 0;
}

function amount(value) {
  return number(value).toFixed(2);
}

function percentage(value) {
  return number(value).toFixed(2);
}

function measuredValue(value, samples) {
  return number(samples) > 0
    ? number(value).toFixed(2)
    : "N/A";
}

function formatDate(value) {
  if (!value) {
    return "";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return cleanText(value);
  }

  return date.toLocaleString("en-PH", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

function localDateKey(value = new Date()) {
  const date = new Date(value);

  return [
    date.getFullYear(),

    String(
      date.getMonth() + 1
    ).padStart(2, "0"),

    String(
      date.getDate()
    ).padStart(2, "0"),
  ].join("-");
}

function safeFileName(value) {
  return (
    cleanText(value)
      .replace(/[^a-zA-Z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) ||
    "WashTrack"
  );
}

// ========================================
// ADMINISTRATOR ACCESS
// ========================================

async function requireAdministrator() {
  const session = await getSession();

  if (session?.role !== "admin") {
    throw new Error(
      "Only administrators can export business reports."
    );
  }

  return session;
}

// ========================================
// CSV TEXT ESCAPING
// ========================================

function escapeCSV(value) {
  if (
    value === null ||
    value === undefined
  ) {
    return '""';
  }

  if (
    typeof value === "number" &&
    Number.isFinite(value)
  ) {
    return String(value);
  }

  let text = String(value);

  // Prevent spreadsheet formula injection.
  // Protect user-entered names, references
  // and other text fields.

  if (
    /^[\s\uFEFF]*[=+\-@]/.test(text) ||
    /^[\t\r\n]/.test(text)
  ) {
    text = "'" + text;
  }

  text = text.replace(/"/g, '""');

  return `"${text}"`;
}

function identifier(value) {
  const text = cleanText(value);

  if (!text) {
    return "";
  }

  // Reduce the risk of spreadsheet
  // applications converting long IDs
  // or removing leading zeroes.

  return /^\d+$/.test(text)
    ? "'" + text
    : text;
}

function rowsToCSV(rows) {
  const content = rows
    .map((row) =>
      row.map(escapeCSV).join(",")
    )
    .join("\r\n");

  // UTF-8 BOM improves compatibility
  // with Microsoft Excel.

  return "\uFEFF" + content + "\r\n";
}

// ========================================
// COMMON REPORT HEADER
// ========================================

function reportHeader(report, title) {
  return [
    ["WASHTRACK BUSINESS REPORT"],

    ["Report", title],

    [
      "Laundry Shop",
      report.business?.shopName ||
        "WashTrack Laundry",
    ],

    [
      "Address",
      report.business?.address || "",
    ],

    [
      "Reporting Period",
      report.period,
    ],

    [
      "Date Range",
      report.dateRange?.label ||
        "All Time",
    ],

    [
      "Start Date",
      report.dateRange?.startDate ||
        "All Time",
    ],

    [
      "End Date",
      report.dateRange?.endDate ||
        "All Time",
    ],

    [
      "Generated At",
      formatDate(report.generatedAt),
    ],

    ["Currency", "PHP"],

    ["Classification", "Internal Business Use"],

    [],
  ];
}

function reportFooter() {
  return [
    [],

    [
      "Notes",
      "Generated from locally stored WashTrack records.",
    ],

    [
      "Revenue Basis",
      "Confirmed payments only.",
    ],

    [
      "Order Basis",
      "Orders grouped by creation date.",
    ],

    [
      "Outstanding Basis",
      "Current balances of orders created within the selected period.",
    ],

    [
      "Release Basis",
      "Actual recorded laundry handover date.",
    ],

    [
      "Disclaimer",
      "For operational monitoring only. Not an audited financial statement.",
    ],

    ["Powered by WashTrack"],
  ];
}

// ========================================
// BUSINESS SUMMARY
// ========================================

function buildSummaryRows(report) {
  const s = report.summary;

  const r = report.revenueOverview;

  const o = report.operations;

  return [
    ["BUSINESS OVERVIEW"],

    ["Indicator", "Value"],

    [
      "Collected Revenue (PHP)",
      amount(s.totalRevenue),
    ],

    [
      "Total Orders",
      number(s.totalOrders),
    ],

    [
      "Outstanding Payments (PHP)",
      amount(s.totalOutstanding),
    ],

    [
      "All-Time Outstanding (PHP)",
      amount(s.allTimeOutstanding),
    ],

    [
      "Laundry Weight (kg)",
      amount(s.totalWeight),
    ],

    [
      "Completed Orders",
      number(s.completedOrders),
    ],

    [
      "Released Orders",
      number(s.releasedOrders),
    ],

    [
      "Active Customers",
      number(s.activeCustomers),
    ],

    [
      "Average Order Value (PHP)",
      amount(s.averageOrderValue),
    ],

    [
      "Completion Rate (%)",
      measuredValue(
        s.completionRate,
        s.totalOrders
      ),
    ],

    [
      "On-Time Readiness Rate (%)",
      measuredValue(
        s.onTimeReadinessRate,
        number(o.onTimeReadyOrders) +
          number(o.lateReadyOrders)
      ),
    ],

    [
      "On-Time Pickup Rate (%)",
      measuredValue(
        s.onTimePickupRate,
        number(o.onTimePickups) +
          number(o.latePickups)
      ),
    ],

    [],

    ["REVENUE OVERVIEW"],

    ["Period", "Revenue (PHP)"],

    [
      "Today",
      amount(r.todayRevenue),
    ],

    [
      "This Week",
      amount(r.weeklyRevenue),
    ],

    [
      "This Month",
      amount(r.monthlyRevenue),
    ],

    [
      "This Year",
      amount(r.yearlyRevenue),
    ],

    [
      "All Time",
      amount(r.allTimeRevenue),
    ],

    [
      "Revenue Without Payment Date",
      amount(r.undatedRevenue),
    ],

    [],

    ["BUSINESS HIGHLIGHTS"],

    ["Indicator", "Value"],

    [
      "Most Popular Service",
      report.mostPopularService?.name ||
        "N/A",
    ],

    [
      "Highest Revenue Service",
      report.highestRevenueService?.name ||
        "N/A",
    ],

    [
      "Registered Customers",
      number(
        report.totalRegisteredCustomers
      ),
    ],

    [
      "Registered Services",
      number(
        report.totalRegisteredServices
      ),
    ],
  ];
}

// ========================================
// REVENUE REPORT
// ========================================

function buildRevenueRows(report) {
  const p = report.payments;

  const t = report.trends;

  return [
    ["REVENUE SUMMARY"],

    ["Indicator", "Value"],

    [
      "Total Collected Revenue (PHP)",
      amount(p.totalRevenue),
    ],

    [
      "Cash Revenue (PHP)",
      amount(p.cashRevenue),
    ],

    [
      "GCash Revenue (PHP)",
      amount(p.gcashRevenue),
    ],

    [
      "Other or Unclassified Revenue (PHP)",
      amount(
        number(p.totalRevenue) -
          number(p.cashRevenue) -
          number(p.gcashRevenue)
      ),
    ],

    [
      "Paid Transactions",
      number(p.paidTransactions),
    ],

    [
      "Cash Transactions",
      number(p.cashTransactions),
    ],

    [
      "GCash Transactions",
      number(p.gcashTransactions),
    ],

    [
      "Average Payment (PHP)",
      amount(p.averagePayment),
    ],

    [
      "Total Order Value (PHP)",
      amount(p.totalOrderValue),
    ],

    [
      "Outstanding Payments (PHP)",
      amount(p.totalOutstanding),
    ],

    [],

    ["PAYMENT METHOD BREAKDOWN"],

    [
      "Payment Method",
      "Transactions",
      "Revenue (PHP)",
      "Percentage (%)",
    ],

    ...p.methodBreakdown.map((item) => [
      item.label,

      number(item.count),

      amount(item.amount),

      percentage(item.percentage),
    ]),

    [],

    ["PAYMENT STATUS BREAKDOWN"],

    [
      "Payment Status",
      "Number of Orders",
    ],

    ...p.statusBreakdown.map((item) => [
      item.label,

      number(item.count),
    ]),

    [],

    ["REVENUE TREND"],

    ["Grouping", t.groupBy],

    [
      "Period",
      "Period Key",
      "Orders Created",
      "Paid Transactions",
      "Revenue (PHP)",
      "Cash (PHP)",
      "GCash (PHP)",
      "Order Value (PHP)",
    ],

    ...t.data.map((item) => [
      item.label,

      item.key,

      number(item.orders),

      number(item.paidTransactions),

      amount(item.revenue),

      amount(item.cashRevenue),

      amount(item.gcashRevenue),

      amount(item.orderValue),
    ]),

    [],

    [
      "Dated Revenue Total (PHP)",
      amount(t.totalRevenue),
    ],

    [
      "All-Time Undated Revenue (PHP)",
      amount(
        report.revenueOverview.undatedRevenue
      ),
    ],

    [
      "All-Time Undated Paid Orders",
      number(
        report.revenueOverview.undatedPaidOrders
      ),
    ],

    [
      "Note",
      "Payments without valid dates are excluded from dated trends.",
    ],
  ];
}

// ========================================
// PAYMENT TRANSACTIONS
// ========================================

function buildPaymentRows(report) {
  const records = report.paymentRecords;

  return [
    ["CONFIRMED PAYMENT TRANSACTIONS"],

    [
      "Order ID",
      "Customer ID",
      "Customer Name",
      "Service",
      "Payment Method",
      "Payment Status",
      "Collected Amount (PHP)",
      "Payment Reference",
      "Cash Received (PHP)",
      "Cash Change (PHP)",
      "Payment Date",
      "Verified By",
    ],

    ...records.map((item) => [
      identifier(item.orderId),

      identifier(item.customerId),

      item.customerName,

      item.serviceName,

      item.paymentMethod,

      item.paymentStatus,

      amount(item.paymentAmount),

      identifier(item.paymentReference),

      item.paymentMethod === "Cash"
        ? amount(item.cashReceived)
        : "",

      item.paymentMethod === "Cash"
        ? amount(item.cashChange)
        : "",

      formatDate(item.paidAt),

      item.verifiedByName ||
        "Not recorded",
    ]),

    [],

    [
      "Total Transactions",
      records.length,
    ],

    [
      "Total Collected (PHP)",
      amount(
        records.reduce(
          (total, item) =>
            total +
            number(item.paymentAmount),
          0
        )
      ),
    ],
  ];
}

// ========================================
// OUTSTANDING PAYMENTS
// ========================================

function buildOutstandingRows(report) {
  const records = report.outstandingRecords;

  const p = report.payments;

  return [
    ["OUTSTANDING PAYMENT SUMMARY"],

    ["Indicator", "Amount (PHP)"],

    [
      "Unpaid Amount",
      amount(p.unpaidAmount),
    ],

    [
      "Pending Verification",
      amount(p.pendingAmount),
    ],

    [
      "Rejected Payments",
      amount(p.rejectedAmount),
    ],

    [
      "Remaining Paid-Order Balance",
      amount(p.paidOrderBalance),
    ],

    [
      "Total Outstanding",
      amount(p.totalOutstanding),
    ],

    [
      "All-Time Outstanding",
      amount(
        report.summary.allTimeOutstanding
      ),
    ],

    [],

    ["OUTSTANDING PAYMENT RECORDS"],

    [
      "Order ID",
      "Customer ID",
      "Customer Name",
      "Service",
      "Order Date",
      "Expected Pickup",
      "Order Status",
      "Payment Method",
      "Payment Status",
      "Total Amount (PHP)",
      "Collected Amount (PHP)",
      "Outstanding Balance (PHP)",
      "Overdue",
    ],

    ...records.map((item) => [
      identifier(item.orderId),

      identifier(item.customerId),

      item.customerName,

      item.serviceName,

      formatDate(item.createdAt),

      item.expectedPickup,

      item.status,

      item.paymentMethod,

      item.paymentStatus,

      amount(item.totalAmount),

      amount(item.collectedAmount),

      amount(item.balance),

      item.isOverdue
        ? "Yes"
        : "No",
    ]),

    [],

    [
      "Total Outstanding Records",
      records.length,
    ],

    [
      "Total Outstanding Balance (PHP)",
      amount(
        records.reduce(
          (total, item) =>
            total + number(item.balance),
          0
        )
      ),
    ],
  ];
}

// ========================================
// ORDER ANALYTICS
// ========================================

function buildOrderRows(report) {
  const o = report.orders;

  return [
    ["ORDER SUMMARY"],

    ["Indicator", "Value"],

    ["Total Orders", number(o.totalOrders)],

    [
      "Pending Orders",
      number(o.pendingOrders),
    ],

    [
      "Processing Orders",
      number(o.processingOrders),
    ],

    [
      "Ready for Pickup",
      number(o.readyOrders),
    ],

    [
      "Completed Orders",
      number(o.completedOrders),
    ],

    [
      "Other Orders",
      number(o.otherOrders),
    ],

    [
      "Total Laundry Weight (kg)",
      amount(o.totalWeight),
    ],

    [
      "Total Order Value (PHP)",
      amount(o.totalOrderValue),
    ],

    [
      "Average Order Value (PHP)",
      amount(o.averageOrderValue),
    ],

    [
      "Average Laundry Weight (kg)",
      amount(o.averageWeight),
    ],

    [
      "Completion Rate (%)",
      measuredValue(
        o.completionRate,
        o.totalOrders
      ),
    ],

    [],

    ["ORDER STATUS DISTRIBUTION"],

    [
      "Status",
      "Orders",
      "Percentage (%)",
    ],

    ...o.statusBreakdown.map((item) => [
      item.label,

      number(item.count),

      percentage(item.percentage),
    ]),

    [],

    ["QUEUE PERFORMANCE"],

    [
      "Queue",
      "Orders",
      "Completed Orders",
      "Laundry Weight (kg)",
      "Order Value (PHP)",
      "Collected Revenue (PHP)",
      "Surcharge (PHP)",
      "Delayed Orders",
      "Completion Rate (%)",
    ],

    ...report.queues.map((item) => [
      item.label,

      number(item.orders),

      number(item.completedOrders),

      amount(item.weight),

      amount(item.orderValue),

      amount(item.revenue),

      amount(item.surcharge),

      number(item.delayedOrders),

      measuredValue(
        item.completionRate,
        item.orders
      ),
    ]),

    [],

    ["ORDER VOLUME TREND"],

    [
      "Period",
      "Orders Created",
      "Completed Orders",
      "Released Orders",
      "Laundry Weight (kg)",
      "Order Value (PHP)",
    ],

    ...report.trends.data.map((item) => [
      item.label,

      number(item.orders),

      number(item.completedOrders),

      number(item.releasedOrders),

      amount(item.weight),

      amount(item.orderValue),
    ]),
  ];
}

// ========================================
// SERVICE PERFORMANCE
// ========================================

function buildServiceRows(report) {
  return [
    ["SERVICE PERFORMANCE"],

    [
      "Service ID",
      "Service Name",
      "Orders",
      "Completed Orders",
      "Laundry Weight (kg)",
      "Order Value (PHP)",
      "Collected Revenue (PHP)",
      "Paid Transactions",
      "Outstanding (PHP)",
      "Average Order Value (PHP)",
      "Order Share (%)",
    ],

    ...report.services.map((item) => [
      identifier(item.serviceId),

      item.name,

      number(item.orders),

      number(item.completedOrders),

      amount(item.weight),

      amount(item.orderValue),

      amount(item.revenue),

      number(item.paidTransactions),

      amount(item.outstanding),

      amount(item.averageOrderValue),

      percentage(item.percentage),
    ]),

    [],

    [
      "Most Popular Service",
      report.mostPopularService?.name ||
        "N/A",
    ],

    [
      "Highest Revenue Service",
      report.highestRevenueService?.name ||
        "N/A",
    ],

    [
      "Total Registered Services",
      number(
        report.totalRegisteredServices
      ),
    ],
  ];
}

// ========================================
// CUSTOMER ANALYTICS
// ========================================

function buildCustomerRows(report) {
  const c = report.customers;

  return [
    ["CUSTOMER SUMMARY"],

    ["Indicator", "Value"],

    [
      "Registered Customers",
      number(c.registeredCustomers),
    ],

    [
      "Active Customers",
      number(c.activeCustomers),
    ],

    [
      "New Customers",
      number(c.newCustomers),
    ],

    [
      "Returning Customers",
      number(c.returningCustomers),
    ],

    [
      "Repeat Customers",
      number(c.repeatCustomers),
    ],

    [
      "Unknown Customer History",
      number(c.unknownCustomerHistory),
    ],

    [
      "Repeat Customer Rate (%)",
      measuredValue(
        c.repeatCustomerRate,
        c.activeCustomers
      ),
    ],

    [
      "Returning Customer Rate (%)",
      measuredValue(
        c.returningCustomerRate,
        c.activeCustomers
      ),
    ],

    [
      "Average Orders per Customer",
      amount(c.averageOrdersPerCustomer),
    ],

    [],

    ["CUSTOMER PERFORMANCE RECORDS"],

    [
      "Rank",
      "Customer ID",
      "Customer Name",
      "Orders",
      "Completed Orders",
      "Laundry Weight (kg)",
      "Order Value (PHP)",
      "Collected Revenue (PHP)",
      "Outstanding Balance (PHP)",
      "First Recorded Order",
    ],

    ...c.customers.map((item, index) => [
      index + 1,

      identifier(item.customerId),

      item.name,

      number(item.orders),

      number(item.completedOrders),

      amount(item.weight),

      amount(item.orderValue),

      amount(item.revenue),

      amount(item.outstanding),

      formatDate(item.firstOrderAt),
    ]),

    [],

    [
      "Ranking Basis",
      "Confirmed revenue followed by order volume.",
    ],

    [
      "New Customers",
      "Customers whose first recorded order falls within the selected period.",
    ],

    [
      "Returning Customers",
      "Customers with earlier orders who placed another order during the selected period.",
    ],

    [
      "Repeat Customers",
      "Customers who placed more than one order within the selected period.",
    ],

    [
      "All-Time Classification",
      "Customers with known first-order dates are classified as new within the complete recorded history.",
    ],
  ];
}

// ========================================
// STAFF PERFORMANCE
// ========================================

function buildStaffRows(report) {
  const staff = report.staff;

  return [
    ["STAFF AND ADMINISTRATOR PERFORMANCE"],

    [
      "Personnel ID",
      "Name",
      "Role",
      "Orders Created",
      "Orders Processed",
      "Status Updates",
      "Orders Released",
      "Cash Payments",
      "GCash Verified",
      "Total Payments",
      "Revenue Handled (PHP)",
      "Delays Recorded",
    ],

    ...staff.map((item) => [
      identifier(item.id),

      item.name,

      item.role === "admin"
        ? "Administrator"
        : "Staff",

      number(item.ordersCreated),

      number(item.ordersProcessed),

      number(item.statusUpdates),

      number(item.ordersReleased),

      number(item.cashPayments),

      number(item.gcashVerified),

      number(item.totalPayments),

      amount(item.revenueHandled),

      number(item.delaysRecorded),
    ]),

    [],

    [
      "Personnel with Recorded Activity",
      staff.length,
    ],

    [
      "Total Orders Created",
      staff.reduce(
        (total, item) =>
          total +
          number(item.ordersCreated),
        0
      ),
    ],

    [
      "Total Orders Released",
      staff.reduce(
        (total, item) =>
          total +
          number(item.ordersReleased),
        0
      ),
    ],

    [
      "Total Revenue Handled (PHP)",
      amount(
        staff.reduce(
          (total, item) =>
            total +
            number(item.revenueHandled),
          0
        )
      ),
    ],

    [],

    [
      "Note",
      "Multiple personnel may process the same order.",
    ],

    [
      "Measurement Basis",
      "Recorded activities rather than employee working hours or individual productivity.",
    ],
  ];
}

// ========================================
// OPERATIONAL PERFORMANCE
// ========================================

function buildOperationRows(report) {
  const o = report.operations;

  const r = report.releases;

  return [
    ["OPERATIONAL PERFORMANCE"],

    ["Indicator", "Value"],

    [
      "Total Orders",
      number(o.totalOrders),
    ],

    [
      "Completed Orders",
      number(o.completedOrders),
    ],

    [
      "Released Orders from Selected Order Cohort",
      number(o.releasedOrders),
    ],

    [
      "Legacy Completed Orders",
      number(o.legacyCompleted),
    ],

    [
      "Ready for Pickup",
      number(o.readyForPickup),
    ],

    [
      "Eligible for Release",
      number(o.eligibleForRelease),
    ],

    [
      "Awaiting Payment",
      number(o.awaitingPayment),
    ],

    [
      "Currently Delayed",
      number(o.currentlyDelayed),
    ],

    [
      "Historically Delayed",
      number(o.historicallyDelayed),
    ],

    [
      "Overdue Orders",
      number(o.overdueOrders),
    ],

    [
      "Average Processing Time (hours)",
      measuredValue(
        o.averageProcessingHours,
        o.processingTimeSamples
      ),
    ],

    [
      "Processing Time Samples",
      number(o.processingTimeSamples),
    ],

    [
      "Average Completion Time (hours)",
      measuredValue(
        o.averageCompletionHours,
        o.completionTimeSamples
      ),
    ],

    [
      "Completion Time Samples",
      number(o.completionTimeSamples),
    ],

    [
      "Recorded Delay Rate (%)",
      measuredValue(
        o.delayRate,
        o.totalOrders
      ),
    ],

    [],

    ["SCHEDULE PERFORMANCE"],

    ["Indicator", "Value"],

    [
      "On-Time Ready Orders",
      number(o.onTimeReadyOrders),
    ],

    [
      "Late Ready Orders",
      number(o.lateReadyOrders),
    ],

    [
      "Readiness Data Unavailable",
      number(o.readyTimeUnavailable),
    ],

    [
      "On-Time Readiness Rate (%)",
      measuredValue(
        o.onTimeReadinessRate,
        number(o.onTimeReadyOrders) +
          number(o.lateReadyOrders)
      ),
    ],

    [
      "On-Time Pickups",
      number(o.onTimePickups),
    ],

    [
      "Late Pickups",
      number(o.latePickups),
    ],

    [
      "Pickup Data Unavailable",
      number(o.pickupTimeUnavailable),
    ],

    [
      "On-Time Pickup Rate (%)",
      measuredValue(
        o.onTimePickupRate,
        number(o.onTimePickups) +
          number(o.latePickups)
      ),
    ],

    [],

    ["RELEASE TRANSACTIONS"],

    ["Indicator", "Value"],

    [
      "Total Released During Period",
      number(r.totalReleased),
    ],

    [
      "QR Code Verification",
      number(r.qrVerified),
    ],

    [
      "Manual Verification",
      number(r.manuallyVerified),
    ],

    [
      "Collected by Customer",
      number(r.collectedByCustomer),
    ],

    [
      "Collected by Authorized Representative",
      number(r.collectedByRepresentative),
    ],

    [],

    ["RELEASE TREND"],

    [
      "Period",
      "Completed Orders",
      "Released Orders",
    ],

    ...report.trends.data.map((item) => [
      item.label,

      number(item.completedOrders),

      number(item.releasedOrders),
    ]),

    [],

    [
      "Processing Time",
      "Elapsed time from order creation to readiness.",
    ],

    [
      "Completion Time",
      "Elapsed time from order creation to completion or release.",
    ],

    [
      "Schedule Basis",
      "Original promised pickup schedule.",
    ],

    [
      "Note",
      "Late customer collection is not necessarily a laundry processing delay.",
    ],
  ];
}

// ========================================
// DATA QUALITY INFORMATION
// ========================================

function buildDataQualityRows(report) {
  const q = report.dataQuality || {};

  return [
    [],

    ["DATA QUALITY - ALL STORED ORDERS"],

    ["Validation Check", "Affected Records"],

    [
      "Missing Creation Date",
      number(q.ordersWithoutCreationDate),
    ],

    [
      "Missing Payment Date",
      number(q.paidOrdersWithoutPaymentDate),
    ],

    [
      "Missing Completion Date",
      number(
        q.completedOrdersWithoutCompletionDate
      ),
    ],

    [
      "Missing Release Date",
      number(q.releasedOrdersWithoutValidDate),
    ],

    [
      "Missing Pickup Schedule",
      number(q.ordersWithoutPickupSchedule),
    ],

    [
      "Missing Customer ID",
      number(q.ordersWithoutCustomerId),
    ],

    [
      "Missing Service ID",
      number(q.ordersWithoutServiceId),
    ],

    [
      "Incomplete Records Detected",
      q.hasIncompleteRecords
        ? "Yes"
        : "No",
    ],

    [
      "Note",
      "Records without valid dates may be excluded from date-based reports.",
    ],
  ];
}

// ========================================
// REPORT ROW GENERATOR
// ========================================

function buildReportRows(report, type) {
  const selected =
    REPORT_EXPORT_TYPES.find(
      (item) => item.id === type
    );

  if (!selected) {
    throw new Error(
      "Invalid report export type."
    );
  }

  let rows;

  switch (type) {
    case "summary":
      rows = buildSummaryRows(report);
      break;

    case "revenue":
      rows = buildRevenueRows(report);
      break;

    case "payments":
      rows = buildPaymentRows(report);
      break;

    case "outstanding":
      rows = buildOutstandingRows(report);
      break;

    case "orders":
      rows = buildOrderRows(report);
      break;

    case "services":
      rows = buildServiceRows(report);
      break;

    case "customers":
      rows = buildCustomerRows(report);
      break;

    case "staff":
      rows = buildStaffRows(report);
      break;

    case "operations":
      rows = buildOperationRows(report);
      break;

    default:
      throw new Error(
        "Unsupported report export type."
      );
  }

  return [
    ...reportHeader(
      report,
      selected.label
    ),

    ...rows,

    ...buildDataQualityRows(report),

    ...reportFooter(),
  ];
}

// ========================================
// GENERATE EXPORT FILE NAME
// ========================================

function buildExportFileName(report, type) {
  const shop = safeFileName(
    report.business?.shopName ||
      "WashTrack"
  );

  const reportType = safeFileName(type);

  const period = safeFileName(
    report.period
  );

  const start = safeFileName(
    report.dateRange?.startDate ||
      "all"
  );

  const end = safeFileName(
    report.dateRange?.endDate ||
      "all"
  );

  const generated = localDateKey();

  return (
    `${shop}-${reportType}-${period}-` +
    `${start}-to-${end}-${generated}-` +
    `${Date.now()}.csv`
  );
}

// ========================================
// GENERATE CSV REPORT
// ========================================

export async function generateCSVReport(
  type = "summary",
  options = {}
) {
  await requireAdministrator();

  const selected =
    REPORT_EXPORT_TYPES.find(
      (item) => item.id === type
    );

  if (!selected) {
    throw new Error(
      "Invalid report export type."
    );
  }

  const report =
    await getBusinessAnalytics(options);

  const rows = buildReportRows(
    report,
    type
  );

  const content = rowsToCSV(rows);

  const fileName = buildExportFileName(
    report,
    type
  );

  return {
    type,

    label: selected.label,

    fileName,

    content,

    mimeType: "text/csv",

    generatedAt: report.generatedAt,

    period: report.period,

    dateRange: report.dateRange,

    rowCount: rows.length,
  };
}

// ========================================
// WEB DOWNLOAD
// ========================================

function downloadCSVOnWeb(result) {
  if (
    typeof document === "undefined" ||
    typeof window === "undefined" ||
    typeof Blob === "undefined"
  ) {
    throw new Error(
      "Browser downloads are unavailable."
    );
  }

  const blob = new Blob(
    [result.content],
    {
      type: "text/csv;charset=utf-8;",
    }
  );

  const url =
    window.URL.createObjectURL(blob);

  const link =
    document.createElement("a");

  try {
    link.href = url;

    link.download = result.fileName;

    link.style.display = "none";

    document.body.appendChild(link);

    link.click();
  } finally {
    link.remove();

    setTimeout(() => {
      window.URL.revokeObjectURL(url);
    }, 1000);
  }

  return {
    success: true,

    fileName: result.fileName,

    platform: "web",

    status: "download-requested",

    message:
      "CSV download requested.",
  };
}

// ========================================
// MOBILE FILE GENERATION
// ========================================

async function saveCSVOnMobile(result) {
  const directory =
    FileSystem.cacheDirectory ||
    FileSystem.documentDirectory;

  if (!directory) {
    throw new Error(
      "File storage is unavailable."
    );
  }

  const exportDirectory =
    `${directory}washtrack-reports/`;

  const directoryInfo =
    await FileSystem.getInfoAsync(
      exportDirectory
    );

  if (!directoryInfo.exists) {
    await FileSystem.makeDirectoryAsync(
      exportDirectory,
      {
        intermediates: true,
      }
    );
  }

  const fileUri =
    exportDirectory + result.fileName;

  await FileSystem.writeAsStringAsync(
    fileUri,
    result.content,
    {
      encoding:
        FileSystem.EncodingType.UTF8,
    }
  );

  const fileInfo =
    await FileSystem.getInfoAsync(
      fileUri
    );

  if (!fileInfo.exists) {
    throw new Error(
      "The CSV report could not be saved."
    );
  }

  return fileUri;
}

// ========================================
// EXPORT CSV REPORT
// ========================================

export async function exportCSVReport(
  type = "summary",
  options = {}
) {
  await requireAdministrator();

  const result =
    await generateCSVReport(
      type,
      options
    );

  if (Platform.OS === "web") {
    return downloadCSVOnWeb(result);
  }

  const fileUri =
    await saveCSVOnMobile(result);

  const sharingAvailable =
    await Sharing.isAvailableAsync();

  if (!sharingAvailable) {
    return {
      success: true,

      fileName: result.fileName,

      fileUri,

      platform: Platform.OS,

      status: "saved-locally",

      message:
        "CSV report generated locally, but file sharing is unavailable on this device.",
    };
  }

  await Sharing.shareAsync(fileUri, {
    mimeType: "text/csv",

    dialogTitle:
      `Export ${result.label}`,

    UTI: "public.comma-separated-values-text",
  });

  return {
    success: true,

    fileName: result.fileName,

    fileUri,

    platform: Platform.OS,

    status: "share-dialog-closed",

    message:
      "CSV report generated and sharing dialog closed.",
  };
}

// ========================================
// EXPORT REPORT INFORMATION
// ========================================

export function getReportExportTypes() {
  return REPORT_EXPORT_TYPES.map(
    (item) => ({
      ...item,
    })
  );
}

export function getReportExportType(type) {
  const item =
    REPORT_EXPORT_TYPES.find(
      (record) => record.id === type
    );

  return item
    ? { ...item }
    : null;
}

// ========================================
// CLEAR TEMPORARY EXPORT FILES
// ========================================

export async function clearReportExports() {
  await requireAdministrator();

  if (Platform.OS === "web") {
    return {
      success: true,

      message:
        "Browser downloads must be managed through the browser or device.",
    };
  }

  const directory =
    FileSystem.cacheDirectory ||
    FileSystem.documentDirectory;

  if (!directory) {
    return {
      success: false,

      message:
        "File storage is unavailable.",
    };
  }

  const exportDirectory =
    `${directory}washtrack-reports/`;

  const info =
    await FileSystem.getInfoAsync(
      exportDirectory
    );

  if (info.exists) {
    await FileSystem.deleteAsync(
      exportDirectory,
      {
        idempotent: true,
      }
    );
  }

  return {
    success: true,

    message:
      "Temporary WashTrack report files cleared.",
  };
}

// ========================================
// END OF CSV REPORT EXPORT UTILITY
// ========================================
