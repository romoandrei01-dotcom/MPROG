
import * as FileSystem from "expo-file-system/legacy";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

import { getSession } from "./auth";

import {
    getBusinessAnalytics,
} from "./storage";

import {
    REPORT_EXPORT_TYPES,
} from "./reportExport";

// ========================================
// PDF REPORT CONFIGURATION
// ========================================

export const PDF_REPORT_TYPES =
  REPORT_EXPORT_TYPES.map((item) => ({
    ...item,
  }));

const PDF_DIRECTORY =
  "washtrack-pdf-reports/";

const COLORS = {
  primary: "#2563EB",
  primaryLight: "#EFF6FF",
  dark: "#0F172A",
  muted: "#64748B",
  border: "#CBD5E1",
  white: "#FFFFFF",
  green: "#047857",
  amber: "#B45309",
  red: "#DC2626",
};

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

function escapeHTML(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function display(value, fallback = "N/A") {
  const text = cleanText(value);

  return text || fallback;
}

function count(value) {
  return number(value).toLocaleString(
    "en-PH",
    {
      maximumFractionDigits: 0,
    }
  );
}

function money(value) {
  return (
    "PHP " +
    number(value).toLocaleString(
      "en-PH",
      {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }
    )
  );
}

function percentage(value) {
  return number(value).toFixed(2) + "%";
}

function weight(value) {
  return number(value).toFixed(2) + " kg";
}

function hours(value, samples) {
  if (number(samples) <= 0) {
    return "N/A";
  }

  return number(value).toFixed(2) + " hrs";
}

function measuredRate(value, samples) {
  return number(samples) > 0
    ? percentage(value)
    : "N/A";
}

function formatDate(value) {
  if (!value) {
    return "N/A";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return display(value);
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

function formatDateTime(value) {
  if (!value) {
    return "N/A";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return display(value);
  }

  return date.toLocaleString(
    "en-PH",
    {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }
  );
}

function safeArray(value) {
  return Array.isArray(value)
    ? value
    : [];
}

function safeFileName(value) {
  return cleanText(value)
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 70);
}

function localDateKey(
  date = new Date()
) {
  const year = date.getFullYear();

  const month = String(
    date.getMonth() + 1
  ).padStart(2, "0");

  const day = String(
    date.getDate()
  ).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

// ========================================
// ADMINISTRATOR VALIDATION
// ========================================

async function requireAdministrator() {
  const session = await getSession();

  if (session?.role !== "admin") {
    throw new Error(
      "Only administrators can generate or print business reports."
    );
  }

  return session;
}

// ========================================
// BUSINESS LOGO
// ========================================

function getImageMimeType(uri) {
  const path = cleanText(uri)
    .split("?")[0]
    .toLowerCase();

  if (
    path.endsWith(".jpg") ||
    path.endsWith(".jpeg")
  ) {
    return "image/jpeg";
  }

  if (path.endsWith(".webp")) {
    return "image/webp";
  }

  if (path.endsWith(".gif")) {
    return "image/gif";
  }

  return "image/png";
}

async function getBusinessLogoData(
  logoUri
) {
  const uri = cleanText(logoUri);

  if (!uri) {
    return "";
  }

  if (
    /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(
      uri
    )
  ) {
    return uri;
  }

  if (Platform.OS === "web") {
    return "";
  }

  if (!uri.startsWith("file://")) {
    return "";
  }

  try {
    const info =
      await FileSystem.getInfoAsync(uri);

    if (!info.exists) {
      return "";
    }

    // Avoid embedding excessively large images.
    if (
      info.size &&
      info.size > 5 * 1024 * 1024
    ) {
      return "";
    }

    const base64 =
      await FileSystem.readAsStringAsync(
        uri,
        {
          encoding:
            FileSystem.EncodingType.Base64,
        }
      );

    if (!base64) {
      return "";
    }

    return (
      `data:${getImageMimeType(uri)};base64,` +
      base64
    );
  } catch {
    // A missing logo must not prevent
    // generation of the business report.
    return "";
  }
}

// ========================================
// HTML COMPONENTS
// ========================================

function section(title, content, note = "") {
  return `
    <section class="report-section">
      <h2>${escapeHTML(title)}</h2>

      ${
        note
          ? `
            <p class="section-note">
              ${escapeHTML(note)}
            </p>
          `
          : ""
      }

      ${content}
    </section>
  `;
}

function notice(message, type = "info") {
  const allowedTypes = [
    "info",
    "warning",
    "success",
  ];

  const selectedType =
    allowedTypes.includes(type)
      ? type
      : "info";

  return `
    <div class="notice ${selectedType}">
      ${escapeHTML(message)}
    </div>
  `;
}

function metric(label, value) {
  return `
    <div class="metric">
      <div class="metric-label">
        ${escapeHTML(label)}
      </div>

      <div class="metric-value">
        ${escapeHTML(value)}
      </div>
    </div>
  `;
}

function metricGrid(items = []) {
  return `
    <div class="metric-grid">
      ${items
        .map(([label, value]) =>
          metric(label, value)
        )
        .join("")}
    </div>
  `;
}

function table(
  headers = [],
  rows = [],
  emptyMessage =
    "No records available for this reporting period."
) {
  const headerHTML = headers
    .map(
      (header) =>
        `<th>${escapeHTML(header)}</th>`
    )
    .join("");

  const bodyHTML = rows.length
    ? rows
        .map(
          (row) => `
            <tr>
              ${row
                .map(
                  (cell) => `
                    <td>
                      ${escapeHTML(
                        cell ?? ""
                      )}
                    </td>
                  `
                )
                .join("")}
            </tr>
          `
        )
        .join("")
    : `
      <tr>
        <td
          colspan="${Math.max(
            headers.length,
            1
          )}"
          class="empty"
        >
          ${escapeHTML(emptyMessage)}
        </td>
      </tr>
    `;

  return `
    <table>
      <thead>
        <tr>${headerHTML}</tr>
      </thead>

      <tbody>
        ${bodyHTML}
      </tbody>
    </table>
  `;
}

function informationTable(items = []) {
  return table(
    ["Indicator", "Value"],
    items
  );
}

function barChart(
  items = [],
  formatter = count
) {
  const records = safeArray(items);

  if (!records.length) {
    return `
      <p class="empty">
        No chart data available.
      </p>
    `;
  }

  const maximum = Math.max(
    ...records.map((item) =>
      Math.max(0, number(item.value))
    ),
    1
  );

  return `
    <div class="bar-chart">
      ${records
        .map((item) => {
          const value = Math.max(
            0,
            number(item.value)
          );

          const width = Math.min(
            100,
            (value / maximum) * 100
          );

          return `
            <div class="chart-row">
              <div class="chart-label">
                <span>
                  ${escapeHTML(item.label)}
                </span>

                <strong>
                  ${escapeHTML(
                    formatter(item.value)
                  )}
                </strong>
              </div>

              <div class="bar-track">
                <div
                  class="bar-fill"
                  style="width:${width.toFixed(
                    2
                  )}%"
                ></div>
              </div>
            </div>
          `;
        })
        .join("")}
    </div>
  `;
}

// ========================================
// BUSINESS SUMMARY REPORT
// ========================================

function buildSummaryReport(report) {
  const summary = report.summary || {};
  const revenue =
    report.revenueOverview || {};

  const payments =
    report.payments || {};

  const operations =
    report.operations || {};

  const orders = report.orders || {};

  const services = safeArray(
    report.services
  );

  const topServices = [...services]
    .sort(
      (a, b) =>
        number(b.revenue) -
        number(a.revenue)
    )
    .slice(0, 5);

  return [
    section(
      "1. Business Performance Overview",
      metricGrid([
        [
          "Confirmed Revenue",
          money(summary.totalRevenue),
        ],
        [
          "Total Orders",
          count(summary.totalOrders),
        ],
        [
          "Completed Orders",
          count(summary.completedOrders),
        ],
        [
          "Outstanding Balance",
          money(summary.totalOutstanding),
        ],
        [
          "Active Customers",
          count(summary.activeCustomers),
        ],
        [
          "Laundry Weight",
          weight(summary.totalWeight),
        ],
        [
          "Average Order Value",
          money(summary.averageOrderValue),
        ],
        [
          "Completion Rate",
          percentage(summary.completionRate),
        ],
      ])
    ),

    section(
      "2. Financial Summary",
      informationTable([
        [
          "Order Value",
          money(orders.totalOrderValue),
        ],
        [
          "Confirmed Collections",
          money(summary.totalRevenue),
        ],
        [
          "Cash Collections",
          money(payments.cashRevenue),
        ],
        [
          "GCash Collections",
          money(payments.gcashRevenue),
        ],
        [
          "Confirmed Transactions",
          count(payments.paidTransactions),
        ],
        [
          "Selected Period Outstanding",
          money(summary.totalOutstanding),
        ],
        [
          "All-Time Outstanding",
          money(summary.allTimeOutstanding),
        ],
      ])
    ),

    section(
      "3. Revenue Snapshot",
      informationTable([
        [
          "Today's Revenue",
          money(revenue.todayRevenue),
        ],
        [
          "This Week",
          money(revenue.weeklyRevenue),
        ],
        [
          "This Month",
          money(revenue.monthlyRevenue),
        ],
        [
          "This Year",
          money(revenue.yearlyRevenue),
        ],
        [
          "All-Time Revenue",
          money(revenue.allTimeRevenue),
        ],
      ]),
      "Revenue snapshots are calculated independently of the selected reporting period."
    ),

    section(
      "4. Order Status Overview",
      barChart(
        safeArray(
          orders.statusBreakdown
        ).map((item) => ({
          label: item.label,
          value: item.count,
        }))
      )
    ),

    section(
      "5. Leading Services by Revenue",
      table(
        [
          "Service",
          "Orders",
          "Weight",
          "Revenue",
        ],
        topServices.map((item) => [
          display(item.name),
          count(item.orders),
          weight(item.weight),
          money(item.revenue),
        ])
      )
    ),

    section(
      "6. Operational Highlights",
      informationTable([
        [
          "Laundry Releases",
          count(operations.releasedOrders),
        ],
        [
          "Ready for Pickup",
          count(operations.readyForPickup),
        ],
        [
          "Currently Delayed",
          count(operations.currentlyDelayed),
        ],
        [
          "Overdue Orders",
          count(operations.overdueOrders),
        ],
        [
          "Average Processing Time",
          hours(
            operations.averageProcessingHours,
            operations.processingTimeSamples
          ),
        ],
        [
          "On-Time Readiness",
          measuredRate(
            operations.onTimeReadinessRate,
            number(
              operations.onTimeReadyOrders
            ) +
              number(
                operations.lateReadyOrders
              )
          ),
        ],
        [
          "On-Time Pickup",
          measuredRate(
            operations.onTimePickupRate,
            number(
              operations.onTimePickups
            ) +
              number(
                operations.latePickups
              )
          ),
        ],
      ])
    ),
  ].join("");
}

// ========================================
// REVENUE REPORT
// ========================================

function buildRevenueReport(report) {
  const payments =
    report.payments || {};

  const summary = report.summary || {};

  const revenue =
    report.revenueOverview || {};

  const trends = safeArray(
    report.trends?.data
  );

  return [
    section(
      "1. Revenue Overview",
      metricGrid([
        [
          "Confirmed Revenue",
          money(payments.totalRevenue),
        ],
        [
          "Cash Revenue",
          money(payments.cashRevenue),
        ],
        [
          "GCash Revenue",
          money(payments.gcashRevenue),
        ],
        [
          "Confirmed Transactions",
          count(payments.paidTransactions),
        ],
        [
          "Average Payment",
          money(payments.averagePayment),
        ],
        [
          "Outstanding Balance",
          money(summary.totalOutstanding),
        ],
      ])
    ),

    section(
      "2. Collections by Payment Method",
      table(
        [
          "Payment Method",
          "Transactions",
          "Collected Amount",
          "Share",
        ],
        safeArray(
          payments.methodBreakdown
        ).map((item) => [
          display(item.label),
          count(item.count),
          money(item.amount),
          percentage(item.percentage),
        ])
      )
    ),

    section(
      "3. Revenue Trend",
      barChart(
        trends.slice(-12).map(
          (item) => ({
            label: item.label,
            value: item.revenue,
          })
        ),
        money
      ),
      "The chart displays up to the latest 12 reporting intervals. The complete trend is provided below."
    ),

    section(
      "4. Detailed Revenue Trend",
      table(
        [
          "Period",
          "Transactions",
          "Cash",
          "GCash",
          "Revenue",
        ],
        trends.map((item) => [
          display(item.label),
          count(item.paidTransactions),
          money(item.cashRevenue),
          money(item.gcashRevenue),
          money(item.revenue),
        ])
      )
    ),

    section(
      "5. Revenue Snapshot",
      informationTable([
        [
          "Today",
          money(revenue.todayRevenue),
        ],
        [
          "This Week",
          money(revenue.weeklyRevenue),
        ],
        [
          "This Month",
          money(revenue.monthlyRevenue),
        ],
        [
          "This Year",
          money(revenue.yearlyRevenue),
        ],
        [
          "All Time",
          money(revenue.allTimeRevenue),
        ],
        [
          "Undated Revenue",
          money(revenue.undatedRevenue),
        ],
        [
          "Undated Paid Orders",
          count(revenue.undatedPaidOrders),
        ],
      ]),
      "These snapshots are independent of the selected reporting period."
    ),

    notice(
      "Confirmed revenue represents recorded collections. It does not represent net profit because operating expenses and other accounting adjustments are not included."
    ),
  ].join("");
}

// ========================================
// PAYMENT TRANSACTIONS REPORT
// ========================================

function buildPaymentReport(report) {
  const payments =
    report.payments || {};

  const records = safeArray(
    report.paymentRecords
  );

  return [
    section(
      "1. Confirmed Payment Summary",
      metricGrid([
        [
          "Total Collections",
          money(payments.totalRevenue),
        ],
        [
          "Confirmed Transactions",
          count(payments.paidTransactions),
        ],
        [
          "Cash Transactions",
          count(payments.cashTransactions),
        ],
        [
          "GCash Transactions",
          count(payments.gcashTransactions),
        ],
        [
          "Cash Collections",
          money(payments.cashRevenue),
        ],
        [
          "GCash Collections",
          money(payments.gcashRevenue),
        ],
      ])
    ),

    section(
      "2. Payment Transaction Records",
      table(
        [
          "Order ID",
          "Customer",
          "Service",
          "Method",
          "Amount",
          "Payment Date",
        ],
        records.map((item) => [
          display(item.orderId),
          display(item.customerName),
          display(item.serviceName),
          display(item.paymentMethod),
          money(item.paymentAmount),
          formatDateTime(item.paidAt),
        ])
      )
    ),

    section(
      "3. Payment Verification Details",
      table(
        [
          "Order ID",
          "Reference",
          "Cash Received",
          "Change",
          "Recorded / Verified By",
        ],
        records.map((item) => [
          display(item.orderId),
          display(
            item.paymentReference,
            "-"
          ),
          item.paymentMethod === "Cash"
            ? money(item.cashReceived)
            : "-",
          item.paymentMethod === "Cash"
            ? money(item.cashChange)
            : "-",
          display(
            item.verifiedByName ||
              item.verifiedBy
          ),
        ])
      )
    ),

    notice(
      "This report contains confidential payment references and customer information. Share only with authorized recipients.",
      "warning"
    ),
  ].join("");
}

// ========================================
// OUTSTANDING PAYMENTS REPORT
// ========================================

function buildOutstandingReport(report) {
  const payments =
    report.payments || {};

  const summary = report.summary || {};

  const records = safeArray(
    report.outstandingRecords
  );

  return [
    section(
      "1. Outstanding Balance Overview",
      metricGrid([
        [
          "Outstanding Balance",
          money(summary.totalOutstanding),
        ],
        [
          "Orders with Balance",
          count(records.length),
        ],
        [
          "Unpaid Amount",
          money(payments.unpaidAmount),
        ],
        [
          "Pending Verification",
          money(payments.pendingAmount),
        ],
        [
          "Rejected Payment Amount",
          money(payments.rejectedAmount),
        ],
        [
          "All-Time Outstanding",
          money(summary.allTimeOutstanding),
        ],
      ])
    ),

    section(
      "2. Outstanding Payment Records",
      table(
        [
          "Order ID",
          "Customer",
          "Payment Status",
          "Order Value",
          "Collected",
          "Balance",
        ],
        records.map((item) => [
          display(item.orderId),
          display(item.customerName),
          display(item.paymentStatus),
          money(item.totalAmount),
          money(item.collectedAmount),
          money(item.balance),
        ])
      )
    ),

    section(
      "3. Order and Pickup Information",
      table(
        [
          "Order ID",
          "Service",
          "Created",
          "Expected Pickup",
          "Order Status",
          "Overdue",
        ],
        records.map((item) => [
          display(item.orderId),
          display(item.serviceName),
          formatDate(item.createdAt),
          display(item.expectedPickup),
          display(item.status),
          item.isOverdue ? "Yes" : "No",
        ])
      )
    ),

    notice(
      "Outstanding balances reflect current payment records for orders within the selected creation period. They are not historical accounts receivable balances as of a previous date."
    ),
  ].join("");
}

// ========================================
// ORDER ANALYTICS REPORT
// ========================================

function buildOrderReport(report) {
  const orders = report.orders || {};

  const summary = report.summary || {};

  const queues = safeArray(
    report.queues
  );

  const trends = safeArray(
    report.trends?.data
  );

  return [
    section(
      "1. Order Performance Overview",
      metricGrid([
        [
          "Total Orders",
          count(orders.totalOrders),
        ],
        [
          "Pending Orders",
          count(orders.pendingOrders),
        ],
        [
          "Processing Orders",
          count(orders.processingOrders),
        ],
        [
          "Ready for Pickup",
          count(orders.readyOrders),
        ],
        [
          "Completed Orders",
          count(orders.completedOrders),
        ],
        [
          "Completion Rate",
          percentage(orders.completionRate),
        ],
        [
          "Total Laundry Weight",
          weight(orders.totalWeight),
        ],
        [
          "Average Order Value",
          money(summary.averageOrderValue),
        ],
      ])
    ),

    section(
      "2. Order Status Distribution",
      barChart(
        safeArray(
          orders.statusBreakdown
        ).map((item) => ({
          label: item.label,
          value: item.count,
        }))
      )
    ),

    section(
      "3. Order Status Breakdown",
      table(
        [
          "Status",
          "Orders",
          "Percentage",
        ],
        safeArray(
          orders.statusBreakdown
        ).map((item) => [
          display(item.label),
          count(item.count),
          percentage(item.percentage),
        ])
      )
    ),

    section(
      "4. Queue Performance",
      table(
        [
          "Queue",
          "Orders",
          "Completed",
          "Delayed",
          "Completion Rate",
        ],
        queues.map((item) => [
          display(item.label),
          count(item.orders),
          count(item.completedOrders),
          count(item.delayedOrders),
          percentage(item.completionRate),
        ])
      )
    ),

    section(
      "5. Queue Financial Performance",
      table(
        [
          "Queue",
          "Weight",
          "Order Value",
          "Revenue",
          "Surcharge",
        ],
        queues.map((item) => [
          display(item.label),
          weight(item.weight),
          money(item.orderValue),
          money(item.revenue),
          money(item.surcharge),
        ])
      )
    ),

    section(
      "6. Order Volume Trend",
      barChart(
        trends.slice(-12).map(
          (item) => ({
            label: item.label,
            value: item.orders,
          })
        )
      ),
      "Latest 12 reporting intervals."
    ),

    section(
      "7. Detailed Order Trend",
      table(
        [
          "Period",
          "Created",
          "Completed",
          "Released",
          "Weight",
        ],
        trends.map((item) => [
          display(item.label),
          count(item.orders),
          count(item.completedOrders),
          count(item.releasedOrders),
          weight(item.weight),
        ])
      ),
      "Order creation, completion and release events may occur in different reporting periods."
    ),
  ].join("");
}

// ========================================
// SERVICE PERFORMANCE REPORT
// ========================================

function buildServiceReport(report) {
  const services = safeArray(
    report.services
  );

  const byRevenue = [...services].sort(
    (a, b) =>
      number(b.revenue) -
      number(a.revenue)
  );

  const byOrders = [...services].sort(
    (a, b) =>
      number(b.orders) -
      number(a.orders)
  );

  const totalOrders = services.reduce(
    (sum, item) =>
      sum + number(item.orders),
    0
  );

  const totalRevenue = services.reduce(
    (sum, item) =>
      sum + number(item.revenue),
    0
  );

  return [
    section(
      "1. Service Performance Overview",
      metricGrid([
        [
          "Registered Services",
          count(
            report.totalRegisteredServices
          ),
        ],
        [
          "Services in Report",
          count(services.length),
        ],
        [
          "Service Orders",
          count(totalOrders),
        ],
        [
          "Service Revenue",
          money(totalRevenue),
        ],
        [
          "Most Requested Service",
          number(byOrders[0]?.orders) > 0
            ? display(byOrders[0]?.name)
            : "N/A",
        ],
        [
          "Highest Revenue Service",
          number(byRevenue[0]?.revenue) > 0
            ? display(byRevenue[0]?.name)
            : "N/A",
        ],
      ])
    ),

    section(
      "2. Service Demand",
      barChart(
        byOrders.map((item) => ({
          label: item.name,
          value: item.orders,
        }))
      )
    ),

    section(
      "3. Revenue by Service",
      barChart(
        byRevenue.map((item) => ({
          label: item.name,
          value: item.revenue,
        })),
        money
      )
    ),

    section(
      "4. Service Activity",
      table(
        [
          "Service",
          "Orders",
          "Completed",
          "Weight",
          "Demand Share",
        ],
        byOrders.map((item) => [
          display(item.name),
          count(item.orders),
          count(item.completedOrders),
          weight(item.weight),
          percentage(item.percentage),
        ])
      )
    ),

    section(
      "5. Service Financial Performance",
      table(
        [
          "Service",
          "Order Value",
          "Revenue",
          "Outstanding",
          "Average Order",
        ],
        byRevenue.map((item) => [
          display(item.name),
          money(item.orderValue),
          money(item.revenue),
          money(item.outstanding),
          money(item.averageOrderValue),
        ])
      )
    ),
  ].join("");
}

// ========================================
// CUSTOMER ANALYTICS REPORT
// ========================================

function buildCustomerReport(report) {
  const customers =
    report.customers || {};

  const records = safeArray(
    customers.customers
  );

  const topCustomers = safeArray(
    customers.topCustomers
  ).slice(0, 10);

  return [
    section(
      "1. Customer Overview",
      metricGrid([
        [
          "Registered Customers",
          count(customers.registeredCustomers),
        ],
        [
          "Active Customers",
          count(customers.activeCustomers),
        ],
        [
          "New Customers",
          count(customers.newCustomers),
        ],
        [
          "Returning Customers",
          count(customers.returningCustomers),
        ],
        [
          "Repeat Customers",
          count(customers.repeatCustomers),
        ],
        [
          "Repeat Customer Rate",
          percentage(
            customers.repeatCustomerRate
          ),
        ],
        [
          "Returning Customer Rate",
          percentage(
            customers.returningCustomerRate
          ),
        ],
        [
          "Average Orders per Customer",
          number(
            customers.averageOrdersPerCustomer
          ).toFixed(2),
        ],
      ])
    ),

    section(
      "2. Customer Activity",
      barChart([
        {
          label: "New Customers",
          value: customers.newCustomers,
        },
        {
          label: "Returning Customers",
          value:
            customers.returningCustomers,
        },
        {
          label: "Repeat Customers",
          value: customers.repeatCustomers,
        },
      ]),
      "Repeat customers may overlap with other customer classifications."
    ),

    section(
      "3. Top Customer Records",
      table(
        [
          "Customer",
          "Orders",
          "Completed",
          "Revenue",
        ],
        topCustomers.map((item) => [
          display(item.name),
          count(item.orders),
          count(item.completedOrders),
          money(item.revenue),
        ])
      )
    ),

    section(
      "4. Detailed Customer Activity",
      table(
        [
          "Customer ID",
          "Customer",
          "Orders",
          "Weight",
          "Revenue",
          "Outstanding",
        ],
        records.map((item) => [
          display(item.customerId),
          display(item.name),
          count(item.orders),
          weight(item.weight),
          money(item.revenue),
          money(item.outstanding),
        ])
      )
    ),

    section(
      "5. Customer History",
      informationTable([
        [
          "Customers with Unknown History",
          count(
            customers.unknownCustomerHistory
          ),
        ],
      ])
    ),

    notice(
      "Customer classifications depend on available order history. Missing historical records may affect new and returning customer indicators."
    ),
  ].join("");
}

// ========================================
// STAFF PERFORMANCE REPORT
// ========================================

function buildStaffReport(report) {
  const staff = safeArray(report.staff);

  const totals = staff.reduce(
    (result, item) => ({
      created:
        result.created +
        number(item.ordersCreated),

      processed:
        result.processed +
        number(item.ordersProcessed),

      released:
        result.released +
        number(item.ordersReleased),

      payments:
        result.payments +
        number(item.totalPayments),

      revenue:
        result.revenue +
        number(item.revenueHandled),

      delays:
        result.delays +
        number(item.delaysRecorded),
    }),
    {
      created: 0,
      processed: 0,
      released: 0,
      payments: 0,
      revenue: 0,
      delays: 0,
    }
  );

  return [
    section(
      "1. Personnel Activity Overview",
      metricGrid([
        [
          "Personnel with Recorded Activity",
          count(staff.length),
        ],
        [
          "Orders Created",
          count(totals.created),
        ],
        [
          "Orders Processed",
          count(totals.processed),
        ],
        [
          "Orders Released",
          count(totals.released),
        ],
        [
          "Payments Handled",
          count(totals.payments),
        ],
        [
          "Revenue Handled",
          money(totals.revenue),
        ],
      ])
    ),

    section(
      "2. Order Handling Performance",
      table(
        [
          "Personnel",
          "Role",
          "Created",
          "Processed",
          "Status Updates",
          "Released",
        ],
        staff.map((item) => [
          display(item.name),
          display(item.role),
          count(item.ordersCreated),
          count(item.ordersProcessed),
          count(item.statusUpdates),
          count(item.ordersReleased),
        ])
      )
    ),

    section(
      "3. Payment Handling Performance",
      table(
        [
          "Personnel",
          "Cash",
          "GCash Verified",
          "Payments",
          "Revenue",
        ],
        staff.map((item) => [
          display(item.name),
          count(item.cashPayments),
          count(item.gcashVerified),
          count(item.totalPayments),
          money(item.revenueHandled),
        ])
      )
    ),

    section(
      "4. Recorded Order Releases",
      barChart(
        staff.map((item) => ({
          label: item.name,
          value: item.ordersReleased,
        }))
      )
    ),

    section(
      "5. Delay Recording",
      table(
        [
          "Personnel",
          "Role",
          "Delays Recorded",
        ],
        staff.map((item) => [
          display(item.name),
          display(item.role),
          count(item.delaysRecorded),
        ])
      )
    ),

    notice(
      "This report reflects recorded personnel activities only. Accounts without recorded activity may not appear. Multiple personnel may work on the same order, so activity totals are not necessarily unique order counts."
    ),
  ].join("");
}

// ========================================
// OPERATIONAL PERFORMANCE REPORT
// ========================================

function buildOperationsReport(report) {
  const operations =
    report.operations || {};

  const releases =
    report.releases || {};

  const readinessSamples =
    number(operations.onTimeReadyOrders) +
    number(operations.lateReadyOrders);

  const pickupSamples =
    number(operations.onTimePickups) +
    number(operations.latePickups);

  return [
    section(
      "1. Operational Overview",
      metricGrid([
        [
          "Total Orders",
          count(operations.totalOrders),
        ],
        [
          "Completed Orders",
          count(operations.completedOrders),
        ],
        [
          "Released Orders",
          count(operations.releasedOrders),
        ],
        [
          "Ready for Pickup",
          count(operations.readyForPickup),
        ],
        [
          "Currently Delayed",
          count(operations.currentlyDelayed),
        ],
        [
          "Overdue Orders",
          count(operations.overdueOrders),
        ],
        [
          "Average Processing Time",
          hours(
            operations.averageProcessingHours,
            operations.processingTimeSamples
          ),
        ],
        [
          "Average Completion Time",
          hours(
            operations.averageCompletionHours,
            operations.completionTimeSamples
          ),
        ],
      ])
    ),

    section(
      "2. Processing and Delay Indicators",
      informationTable([
        [
          "Currently Delayed Orders",
          count(operations.currentlyDelayed),
        ],
        [
          "Historically Delayed Orders",
          count(
            operations.historicallyDelayed
          ),
        ],
        [
          "Overdue Orders",
          count(operations.overdueOrders),
        ],
        [
          "Delay Rate",
          percentage(operations.delayRate),
        ],
        [
          "Processing Time Samples",
          count(
            operations.processingTimeSamples
          ),
        ],
        [
          "Completion Time Samples",
          count(
            operations.completionTimeSamples
          ),
        ],
      ])
    ),

    section(
      "3. Readiness Performance",
      informationTable([
        [
          "On-Time Ready Orders",
          count(
            operations.onTimeReadyOrders
          ),
        ],
        [
          "Late Ready Orders",
          count(operations.lateReadyOrders),
        ],
        [
          "Readiness Time Unavailable",
          count(
            operations.readyTimeUnavailable
          ),
        ],
        [
          "On-Time Readiness Rate",
          measuredRate(
            operations.onTimeReadinessRate,
            readinessSamples
          ),
        ],
      ])
    ),

    section(
      "4. Pickup Performance",
      informationTable([
        [
          "On-Time Pickups",
          count(operations.onTimePickups),
        ],
        [
          "Late Pickups",
          count(operations.latePickups),
        ],
        [
          "Pickup Time Unavailable",
          count(
            operations.pickupTimeUnavailable
          ),
        ],
        [
          "On-Time Pickup Rate",
          measuredRate(
            operations.onTimePickupRate,
            pickupSamples
          ),
        ],
      ])
    ),

    section(
      "5. Laundry Release Verification",
      informationTable([
        [
          "Total Released",
          count(releases.totalReleased),
        ],
        [
          "QR Verified",
          count(releases.qrVerified),
        ],
        [
          "Manually Verified",
          count(releases.manuallyVerified),
        ],
        [
          "Collected by Customer",
          count(
            releases.collectedByCustomer
          ),
        ],
        [
          "Collected by Representative",
          count(
            releases.collectedByRepresentative
          ),
        ],
        [
          "Legacy Completed Orders",
          count(operations.legacyCompleted),
        ],
      ])
    ),

    section(
      "6. Release Verification Distribution",
      barChart([
        {
          label: "QR Verification",
          value: releases.qrVerified,
        },
        {
          label: "Manual Verification",
          value: releases.manuallyVerified,
        },
      ])
    ),

    section(
      "7. Current Release Eligibility",
      informationTable([
        [
          "Ready for Pickup",
          count(operations.readyForPickup),
        ],
        [
          "Eligible for Release",
          count(
            operations.eligibleForRelease
          ),
        ],
        [
          "Awaiting Payment",
          count(operations.awaitingPayment),
        ],
      ])
    ),

    notice(
      "Timing indicators are calculated only from available recorded timestamps. N/A indicates that no valid measurement samples are available."
    ),
  ].join("");
}

// ========================================
// DATA QUALITY INFORMATION
// ========================================

function buildDataQuality(report) {
  const quality =
    report.dataQuality || {};

  const records = [
    [
      "Orders without creation date",
      number(
        quality.ordersWithoutCreationDate
      ),
    ],
    [
      "Paid orders without payment date",
      number(
        quality.paidOrdersWithoutPaymentDate
      ),
    ],
    [
      "Completed orders without completion date",
      number(
        quality.completedOrdersWithoutCompletionDate
      ),
    ],
    [
      "Released orders without valid release date",
      number(
        quality.releasedOrdersWithoutValidDate
      ),
    ],
    [
      "Orders without pickup schedule",
      number(
        quality.ordersWithoutPickupSchedule
      ),
    ],
    [
      "Orders without customer ID",
      number(
        quality.ordersWithoutCustomerId
      ),
    ],
    [
      "Orders without service ID",
      number(
        quality.ordersWithoutServiceId
      ),
    ],
  ];

  const hasIncompleteRecords =
    quality.hasIncompleteRecords ||
    records.some(
      ([, value]) => value > 0
    );

  return section(
    "Data Quality and Reporting Limitations",
    informationTable(
      records.map(([label, value]) => [
        label,
        count(value),
      ])
    ) +
      notice(
        hasIncompleteRecords
          ? "Incomplete historical records were detected. Some indicators may exclude records without the required information."
          : "No incomplete records were flagged by the available data quality checks.",
        hasIncompleteRecords
          ? "warning"
          : "success"
      ),
    "Data quality checks may cover records outside the selected reporting period."
  );
}

// ========================================
// REPORT CONTENT SELECTOR
// ========================================

function buildReportContent(
  report,
  type
) {
  switch (type) {
    case "summary":
      return buildSummaryReport(report);

    case "revenue":
      return buildRevenueReport(report);

    case "payments":
      return buildPaymentReport(report);

    case "outstanding":
      return buildOutstandingReport(report);

    case "orders":
      return buildOrderReport(report);

    case "services":
      return buildServiceReport(report);

    case "customers":
      return buildCustomerReport(report);

    case "staff":
      return buildStaffReport(report);

    case "operations":
      return buildOperationsReport(report);

    default:
      throw new Error(
        "Unsupported PDF report type."
      );
  }
}

// ========================================
// REPORT STYLES
// ========================================

function getReportStyles() {
  return `
    @page {
      size: A4 portrait;
      margin: 14mm 12mm;
    }

    * {
      box-sizing: border-box;
    }

    html {
      margin: 0;
      padding: 0;
    }

    body {
      margin: 0;
      padding: 0;
      font-family:
        Arial,
        Helvetica,
        sans-serif;
      color: ${COLORS.dark};
      font-size: 11px;
      line-height: 1.5;
      background: ${COLORS.white};
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .report-header {
      display: flex;
      align-items: center;
      gap: 16px;
      padding-bottom: 18px;
      border-bottom:
        3px solid ${COLORS.primary};
      margin-bottom: 18px;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .business-logo {
      width: 76px;
      height: 76px;
      object-fit: contain;
      border-radius: 10px;
      border:
        1px solid ${COLORS.border};
      flex-shrink: 0;
    }

    .logo-placeholder {
      width: 76px;
      height: 76px;
      border-radius: 12px;
      background: ${COLORS.primary};
      color: ${COLORS.white};
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 32px;
      font-weight: bold;
      flex-shrink: 0;
    }

    .business-info {
      flex: 1;
      min-width: 0;
      overflow-wrap: anywhere;
    }

    .business-name {
      margin: 0 0 5px;
      font-size: 23px;
      font-weight: 800;
      color: ${COLORS.dark};
    }

    .business-detail {
      font-size: 10px;
      color: ${COLORS.muted};
      margin: 2px 0;
    }

    .report-label {
      font-size: 10px;
      letter-spacing: 1.5px;
      font-weight: bold;
      color: ${COLORS.primary};
      margin-bottom: 5px;
    }

    h1 {
      margin: 0 0 10px;
      font-size: 25px;
      line-height: 1.2;
      color: ${COLORS.primary};
    }

    h2 {
      font-size: 15px;
      line-height: 1.3;
      margin: 0 0 12px;
      padding-bottom: 7px;
      border-bottom:
        1px solid ${COLORS.border};
      color: ${COLORS.dark};
      break-after: avoid;
      page-break-after: avoid;
    }

    .report-meta {
      padding: 12px 14px;
      background: ${COLORS.primaryLight};
      border:
        1px solid ${COLORS.border};
      border-radius: 8px;
      margin-bottom: 22px;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .meta-row {
      margin: 3px 0;
      overflow-wrap: anywhere;
    }

    .meta-label {
      font-weight: bold;
      color: ${COLORS.dark};
    }

    .report-section {
      margin: 20px 0;
    }

    .section-note {
      font-size: 10px;
      color: ${COLORS.muted};
      margin: 0 0 12px;
    }

    .metric-grid {
      display: grid;
      grid-template-columns:
        repeat(2, minmax(0, 1fr));
      gap: 10px;
      margin-bottom: 12px;
    }

    .metric {
      padding: 13px;
      border:
        1px solid ${COLORS.border};
      border-radius: 8px;
      background: ${COLORS.primaryLight};
      min-height: 66px;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .metric-label {
      font-size: 10px;
      color: ${COLORS.muted};
      margin-bottom: 6px;
    }

    .metric-value {
      color: ${COLORS.primary};
      font-size: 19px;
      line-height: 1.3;
      font-weight: bold;
      overflow-wrap: anywhere;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      table-layout: auto;
      margin: 8px 0 14px;
      font-size: 10px;
    }

    thead {
      display: table-header-group;
    }

    th {
      background: ${COLORS.primary};
      color: ${COLORS.white};
      padding: 9px 7px;
      text-align: left;
      font-weight: bold;
      border:
        1px solid ${COLORS.primary};
      overflow-wrap: anywhere;
    }

    td {
      padding: 8px 7px;
      border:
        1px solid ${COLORS.border};
      vertical-align: top;
      overflow-wrap: anywhere;
      word-break: break-word;
    }

    tbody tr:nth-child(even) {
      background: #F8FAFC;
    }

    tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .empty {
      color: ${COLORS.muted};
      text-align: center;
      padding: 16px;
      font-style: italic;
    }

    .notice {
      padding: 11px 13px;
      border-radius: 6px;
      font-size: 10px;
      line-height: 1.6;
      margin: 12px 0;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .notice.info {
      background: #EFF6FF;
      color: #1E40AF;
      border-left: 3px solid #2563EB;
    }

    .notice.warning {
      background: #FEF3C7;
      color: #92400E;
      border-left: 3px solid #D97706;
    }

    .notice.success {
      background: #D1FAE5;
      color: #065F46;
      border-left: 3px solid #059669;
    }

    .bar-chart {
      padding: 13px;
      border:
        1px solid ${COLORS.border};
      border-radius: 8px;
      margin-bottom: 14px;
    }

    .chart-row {
      margin-bottom: 12px;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .chart-row:last-child {
      margin-bottom: 0;
    }

    .chart-label {
      display: flex;
      justify-content: space-between;
      gap: 10px;
      font-size: 10px;
      margin-bottom: 5px;
    }

    .bar-track {
      height: 9px;
      background: #E2E8F0;
      border-radius: 5px;
      overflow: hidden;
    }

    .bar-fill {
      height: 9px;
      background: ${COLORS.primary};
      border-radius: 5px;
    }

    .report-footer {
      margin-top: 28px;
      border-top:
        2px solid ${COLORS.primary};
      padding-top: 14px;
      font-size: 10px;
      color: ${COLORS.muted};
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .footer-brand {
      font-size: 12px;
      color: ${COLORS.primary};
      font-weight: bold;
      margin-bottom: 6px;
    }

    .confidential {
      font-weight: bold;
      letter-spacing: 0.6px;
      color: ${COLORS.dark};
      margin-bottom: 6px;
    }

    @media screen {
      body {
        padding: 24px;
        max-width: 850px;
        margin: auto;
      }
    }

    @media print {
      body {
        padding: 0;
      }
    }
  `;
}

// ========================================
// COMPLETE HTML DOCUMENT
// ========================================

async function buildReportHTML(
  report,
  type,
  session
) {
  const selected =
    PDF_REPORT_TYPES.find(
      (item) => item.id === type
    );

  if (!selected) {
    throw new Error(
      "Invalid PDF report type."
    );
  }

  const business = report.business || {};

  const shopName = display(
    business.shopName,
    "WashTrack Laundry"
  );

  const logoData =
    await getBusinessLogoData(
      business.logoUri
    );

  const logoHTML = logoData
    ? `
      <img
        class="business-logo"
        src="${escapeHTML(logoData)}"
        alt="Business logo"
      />
    `
    : `
      <div class="logo-placeholder">
        ${escapeHTML(
          shopName.charAt(0).toUpperCase() ||
            "W"
        )}
      </div>
    `;

  const preparedBy = display(
    session?.name ||
      session?.email,
    "Administrator"
  );

  const reportTitle =
    type === "summary"
      ? "Business Performance Report"
      : selected.label;

  const contactDetails = [
    cleanText(business.contactNumber),
    cleanText(business.email),
  ]
    .filter(Boolean)
    .join(" | ");

  const content = buildReportContent(
    report,
    type
  );

  const dataQuality =
    buildDataQuality(report);

  return `
    <!DOCTYPE html>

    <html lang="en">
      <head>
        <meta charset="UTF-8" />

        <meta
          name="viewport"
          content="width=device-width, initial-scale=1.0"
        />

        <title>
          ${escapeHTML(reportTitle)}
        </title>

        <style>
          ${getReportStyles()}
        </style>
      </head>

      <body>
        <header class="report-header">
          ${logoHTML}

          <div class="business-info">
            <div class="business-name">
              ${escapeHTML(shopName)}
            </div>

            ${
              business.address
                ? `
                  <div class="business-detail">
                    ${escapeHTML(
                      business.address
                    )}
                  </div>
                `
                : ""
            }

            ${
              contactDetails
                ? `
                  <div class="business-detail">
                    ${escapeHTML(
                      contactDetails
                    )}
                  </div>
                `
                : ""
            }

            <div class="business-detail">
              Powered by WashTrack
            </div>
          </div>
        </header>

        <div class="report-label">
          ADMINISTRATOR BUSINESS REPORT
        </div>

        <h1>
          ${escapeHTML(reportTitle)}
        </h1>

        <div class="report-meta">
          <div class="meta-row">
            <span class="meta-label">
              Reporting Period:
            </span>

            ${escapeHTML(
              display(report.period)
            )}
          </div>

          <div class="meta-row">
            <span class="meta-label">
              Date Range:
            </span>

            ${escapeHTML(
              display(
                report.dateRange?.label
              )
            )}
          </div>

          <div class="meta-row">
            <span class="meta-label">
              Generated:
            </span>

            ${escapeHTML(
              formatDateTime(
                report.generatedAt
              )
            )}
          </div>

          <div class="meta-row">
            <span class="meta-label">
              Prepared By:
            </span>

            ${escapeHTML(preparedBy)}
          </div>

          <div class="meta-row">
            <span class="meta-label">
              Currency:
            </span>

            Philippine Peso (PHP)
          </div>
        </div>

        ${content}

        ${dataQuality}

        <footer class="report-footer">
          <div class="footer-brand">
            Powered by WashTrack
          </div>

          <div class="confidential">
            CONFIDENTIAL — INTERNAL BUSINESS USE
          </div>

          <p>
            This report was generated from
            available WashTrack business records.
            Financial amounts represent recorded
            order values, collections and balances,
            as indicated.
          </p>

          <p>
            This document is not an audited
            financial statement, official tax
            return or independent accounting
            certification.
          </p>

          <p>
            WashTrack: Order and Queue
            Management System for Laundry Shops
          </p>

          <p>
            Generated on
            ${escapeHTML(
              formatDateTime(
                report.generatedAt
              )
            )}
          </p>
        </footer>
      </body>
    </html>
  `;
}

// ========================================
// PDF FILE NAME
// ========================================

function buildPDFFileName(
  report,
  type
) {
  const shop = safeFileName(
    report.business?.shopName ||
      "WashTrack"
  ) || "WashTrack";

  const reportType =
    safeFileName(type) || "summary";

  const period =
    safeFileName(report.period) ||
    "report";

  const date = localDateKey();

  const timestamp = Date.now();

  return (
    `${shop}-${reportType}-` +
    `${period}-${date}-${timestamp}.pdf`
  );
}

// ========================================
// GENERATE REPORT HTML
// ========================================

export async function generatePDFReportHTML(
  type = "summary",
  options = {}
) {
  const session =
    await requireAdministrator();

  const selected =
    PDF_REPORT_TYPES.find(
      (item) => item.id === type
    );

  if (!selected) {
    throw new Error(
      "Invalid PDF report type."
    );
  }

  const report =
    await getBusinessAnalytics(options);

  const html = await buildReportHTML(
    report,
    type,
    session
  );

  return {
    type,

    label: selected.label,

    fileName: buildPDFFileName(
      report,
      type
    ),

    html,

    mimeType: "application/pdf",

    generatedAt: report.generatedAt,

    period: report.period,

    dateRange: report.dateRange,
  };
}

// ========================================
// PDF STORAGE DIRECTORY
// ========================================

async function getPDFDirectory() {
  const root =
    FileSystem.cacheDirectory ||
    FileSystem.documentDirectory;

  if (!root) {
    throw new Error(
      "PDF file storage is unavailable."
    );
  }

  const directory =
    root + PDF_DIRECTORY;

  const info =
    await FileSystem.getInfoAsync(
      directory
    );

  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(
      directory,
      {
        intermediates: true,
      }
    );
  } else if (!info.isDirectory) {
    throw new Error(
      "The PDF storage path is not a directory."
    );
  }

  return directory;
}

// ========================================
// GENERATE NATIVE PDF FILE
// ========================================

export async function generatePDFReport(
  type = "summary",
  options = {}
) {
  await requireAdministrator();

  if (Platform.OS === "web") {
    throw new Error(
      "Direct PDF file generation is unavailable on web. Use the Print Business Report option and select Save as PDF."
    );
  }

  const result =
    await generatePDFReportHTML(
      type,
      options
    );

  const generated =
    await Print.printToFileAsync({
      html: result.html,

      // A4 dimensions at 72 points per inch.
      width: 595.28,
      height: 841.89,

      base64: false,
    });

  if (!generated?.uri) {
    throw new Error(
      "Unable to generate the PDF file."
    );
  }

  const directory =
    await getPDFDirectory();

  const destination =
    directory + result.fileName;

  await FileSystem.copyAsync({
    from: generated.uri,
    to: destination,
  });

  const info =
    await FileSystem.getInfoAsync(
      destination
    );

  if (
    !info.exists ||
    info.size === 0
  ) {
    throw new Error(
      "The generated PDF file is missing or empty."
    );
  }

  // Remove the original temporary file
  // after the named copy has been verified.
  if (generated.uri !== destination) {
    try {
      await FileSystem.deleteAsync(
        generated.uri,
        {
          idempotent: true,
        }
      );
    } catch {
      // Cleanup failure must not invalidate
      // the successfully generated PDF.
    }
  }

  return {
    success: true,

    type: result.type,

    label: result.label,

    fileName: result.fileName,

    fileUri: destination,

    mimeType: "application/pdf",

    generatedAt: result.generatedAt,

    period: result.period,

    dateRange: result.dateRange,

    numberOfPages:
      generated.numberOfPages ?? null,

    platform: Platform.OS,

    status: "generated",

    message:
      "PDF report generated successfully.",
  };
}

// ========================================
// WEB PRINTING
// ========================================

async function printReportOnWeb(
  type,
  options
) {
  if (
    typeof window === "undefined" ||
    typeof document === "undefined"
  ) {
    throw new Error(
      "Browser printing is unavailable."
    );
  }

  // Open the window before asynchronous
  // report generation to reduce popup blocking.
  const printWindow = window.open(
    "",
    "_blank"
  );

  if (!printWindow) {
    throw new Error(
      "The browser blocked the report window. Allow popups and try again."
    );
  }

  try {
    printWindow.document.open();

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>WashTrack Report</title>
        </head>
        <body style="
          font-family: Arial;
          padding: 32px;
          color: #2563EB;
        ">
          Generating business report...
        </body>
      </html>
    `);

    printWindow.document.close();

    const result =
      await generatePDFReportHTML(
        type,
        options
      );

    if (printWindow.closed) {
      throw new Error(
        "The report window was closed."
      );
    }

    printWindow.document.open();

    printWindow.document.write(
      result.html
    );

    printWindow.document.close();

    await new Promise((resolve) => {
      const schedulePrint = () => {
        setTimeout(resolve, 300);
      };

      if (
        printWindow.document.readyState ===
        "complete"
      ) {
        schedulePrint();
      } else {
        printWindow.addEventListener(
          "load",
          schedulePrint,
          { once: true }
        );

        setTimeout(resolve, 1500);
      }
    });

    if (printWindow.closed) {
      throw new Error(
        "The report window was closed."
      );
    }

    printWindow.focus();

    printWindow.print();

    return {
      success: true,

      fileName: result.fileName,

      platform: "web",

      status: "print-requested",

      message:
        "The browser print dialog was requested. Select Save as PDF to save the report.",
    };
  } catch (error) {
    if (!printWindow.closed) {
      printWindow.close();
    }

    throw error;
  }
}

// ========================================
// EXPORT AND SHARE PDF
// ========================================

export async function exportPDFReport(
  type = "summary",
  options = {}
) {
  if (Platform.OS === "web") {
    return printReportOnWeb(
      type,
      options
    );
  }

  await requireAdministrator();

  const result =
    await generatePDFReport(
      type,
      options
    );

  const sharingAvailable =
    await Sharing.isAvailableAsync();

  if (!sharingAvailable) {
    return {
      ...result,

      status: "saved-locally",

      message:
        "PDF report generated locally, but file sharing is unavailable on this device.",
    };
  }

  await Sharing.shareAsync(
    result.fileUri,
    {
      mimeType: "application/pdf",

      dialogTitle:
        `Export ${result.label}`,

      UTI: "com.adobe.pdf",
    }
  );

  return {
    ...result,

    status: "share-dialog-closed",

    message:
      "PDF report generated and sharing dialog closed.",
  };
}

// ========================================
// DIRECT PRINTING
// ========================================

export async function printPDFReport(
  type = "summary",
  options = {}
) {
  if (Platform.OS === "web") {
    return printReportOnWeb(
      type,
      options
    );
  }

  await requireAdministrator();

  const result =
    await generatePDFReport(
      type,
      options
    );

  await Print.printAsync({
    uri: result.fileUri,
  });

  return {
    ...result,

    status: "print-requested",

    message:
      "The report was sent to the device printing interface. Physical printing depends on the selected printer.",
  };
}

// ========================================
// REPORT TYPE INFORMATION
// ========================================

export function getPDFReportTypes() {
  return PDF_REPORT_TYPES.map(
    (item) => ({
      ...item,
    })
  );
}

export function getPDFReportType(type) {
  const item =
    PDF_REPORT_TYPES.find(
      (record) => record.id === type
    );

  return item
    ? { ...item }
    : null;
}

// ========================================
// CLEAR TEMPORARY PDF REPORTS
// ========================================

export async function clearPDFReports() {
  await requireAdministrator();

  if (Platform.OS === "web") {
    return {
      success: true,

      message:
        "Browser-generated reports are managed by the browser.",
    };
  }

  const root =
    FileSystem.cacheDirectory ||
    FileSystem.documentDirectory;

  if (!root) {
    throw new Error(
      "PDF file storage is unavailable."
    );
  }

  const directory =
    root + PDF_DIRECTORY;

  await FileSystem.deleteAsync(
    directory,
    {
      idempotent: true,
    }
  );

  return {
    success: true,

    message:
      "Temporary PDF reports cleared successfully.",
  };
}

// ========================================
// END OF PDF REPORT GENERATION UTILITY
// ========================================
