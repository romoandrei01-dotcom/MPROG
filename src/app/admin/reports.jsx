import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import BackButton from "../../components/BackButton";
import AppCard from "../../components/AppCard";
import LoadingState from "../../components/LoadingState";

import {
  colors as themeColors,
  radius as themeRadius,
  sizes as themeSizes,
} from "../../constants/theme";

import { getSession } from "../../utils/auth";

import {
  REPORT_PERIODS,
  getBusinessAnalytics,
  getReportDateRange,
  initializeData,
} from "../../utils/storage";


import {
  REPORT_EXPORT_TYPES,
  exportCSVReport,
} from "../../utils/reportExport";


import {
  exportPDFReport,
  printPDFReport,
} from "../../utils/reportPDF";

const C = {
  blue: "#2563EB",
  blueLight: "#DBEAFE",
  dark: "#0F172A",
  muted: "#64748B",
  border: "#BFDBFE",
  bg: "#EFF6FF",
  white: "#FFFFFF",
  green: "#047857",
  greenLight: "#D1FAE5",
  amber: "#B45309",
  amberLight: "#FEF3C7",
  red: "#DC2626",
  redLight: "#FEE2E2",
  grayLight: "#F1F5F9",
};

const SECTIONS = [
  "Overview",
  "Revenue",
  "Orders",
  "Services",
  "Customers",
  "Staff",
  "Operations",
  "Transactions",
];

const GROUPINGS = [
  { label: "Auto", value: "auto" },
  { label: "Daily", value: "day" },
  { label: "Weekly", value: "week" },
  { label: "Monthly", value: "month" },
  { label: "Yearly", value: "year" },
];

function number(value) {
  const result = Number(value);

  return Number.isFinite(result)
    ? result
    : 0;
}

function money(value) {
  return `₱${number(value).toLocaleString(
    "en-PH",
    {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }
  )}`;
}

function count(value) {
  return number(value).toLocaleString("en-PH");
}

function percent(value) {
  return `${number(value).toFixed(1)}%`;
}

function weight(value) {
  return `${number(value).toFixed(2)} kg`;
}

function hours(value, samples) {
  return samples > 0
    ? `${number(value).toFixed(2)} hrs`
    : "N/A";
}

function measuredRate(value, samples) {
  return samples > 0
    ? percent(value)
    : "N/A";
}

function formatDate(value) {
  if (!value) return "Not recorded";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function todayKey() {
  const date = new Date();

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function Section({
  title,
  description,
  icon = "analytics-outline",
  children,
}) {
  return (
    <AppCard style={styles.section} padding={15}>
      <View style={styles.sectionHeading}>
        <View style={styles.sectionIcon}>
          <Ionicons
            name={icon}
            size={21}
            color={C.blue}
          />
        </View>

        <View style={styles.flex}>
          <Text style={styles.sectionTitle}>
            {title}
          </Text>

          {!!description && (
            <Text style={styles.description}>
              {description}
            </Text>
          )}
        </View>
      </View>

      {children}
    </AppCard>
  );
}

function Metric({
  label,
  value,
  icon = "stats-chart-outline",
  color = C.blue,
  background = C.blueLight,
  caption,
}) {
  return (
    <View style={styles.metric}>
      <View
        style={[
          styles.metricIcon,
          { backgroundColor: background },
        ]}
      >
        <Ionicons
          name={icon}
          size={21}
          color={color}
        />
      </View>

      <Text
        style={[
          styles.metricValue,
          { color },
        ]}
        adjustsFontSizeToFit
        numberOfLines={1}
      >
        {value}
      </Text>

      <Text style={styles.metricLabel}>
        {label}
      </Text>

      {!!caption && (
        <Text style={styles.smallText}>
          {caption}
        </Text>
      )}
    </View>
  );
}

function Metrics({ children }) {
  return (
    <View style={styles.metrics}>
      {children}
    </View>
  );
}

function Row({
  label,
  value,
  color = C.dark,
}) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.rowLabel}>
        {label}
      </Text>

      <Text
        style={[
          styles.rowValue,
          { color },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

function Notice({
  text,
  warning = false,
}) {
  return (
    <View
      style={[
        styles.notice,
        warning && {
          backgroundColor: C.amberLight,
        },
      ]}
    >
      <Ionicons
        name={
          warning
            ? "warning-outline"
            : "information-circle-outline"
        }
        size={20}
        color={
          warning ? C.amber : C.blue
        }
      />

      <Text
        style={[
          styles.noticeText,
          warning && {
            color: C.amber,
          },
        ]}
      >
        {text}
      </Text>
    </View>
  );
}

function Empty({
  text = "No records for this period.",
}) {
  return (
    <View style={styles.empty}>
      <Ionicons
        name="document-text-outline"
        size={34}
        color={C.muted}
      />

      <Text style={styles.emptyText}>
        {text}
      </Text>
    </View>
  );
}

function Action({
  label,
  icon,
  onPress,
  disabled = false,
  secondary = false,
}) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.action,
        secondary && styles.secondaryAction,
        disabled && styles.disabled,
      ]}
    >
      <Ionicons
        name={icon}
        size={19}
        color={
          secondary ? C.blue : C.white
        }
      />

      <Text
        style={[
          styles.actionText,
          secondary && {
            color: C.blue,
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function Chips({
  options,
  selected,
  onSelect,
  disabled = false,
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chips}
    >
      {options.map((option) => {
        const item =
          typeof option === "string"
            ? {
                label: option,
                value: option,
              }
            : option;

        const active =
          selected === item.value;

        return (
          <Pressable
            key={item.value}
            disabled={disabled}
            onPress={() =>
              onSelect(item.value)
            }
            style={[
              styles.chip,
              active && styles.activeChip,
              disabled && styles.disabled,
            ]}
          >
            <Text
              style={[
                styles.chipText,
                active &&
                  styles.activeChipText,
              ]}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function Breakdown({
  items = [],
  valueKey = "count",
  formatter = count,
}) {
  const total = items.reduce(
    (sum, item) =>
      sum + Math.max(
        0,
        number(item[valueKey])
      ),
    0
  );

  if (!items.length) {
    return <Empty />;
  }

  return (
    <View>
      {items.map((item, index) => {
        const value = Math.max(
          0,
          number(item[valueKey])
        );

        const share =
          total > 0
            ? (value / total) * 100
            : 0;

        const color =
          item.color || C.blue;

        return (
          <View
            key={`${item.label}-${index}`}
            style={styles.breakdownItem}
          >
            <View style={styles.between}>
              <View style={styles.legend}>
                <View
                  style={[
                    styles.dot,
                    {
                      backgroundColor:
                        color,
                    },
                  ]}
                />

                <Text
                  style={styles.legendText}
                >
                  {item.label}
                </Text>
              </View>

              <Text style={styles.bold}>
                {formatter(value)}
              </Text>
            </View>

            <View style={styles.progressTrack}>
              <View
                style={{
                  height: 9,
                  width: `${Math.min(
                    100,
                    share
                  )}%`,
                  borderRadius: 8,
                  backgroundColor: color,
                }}
              />
            </View>

            <Text style={styles.smallText}>
              {percent(share)} of displayed total
            </Text>
          </View>
        );
      })}
    </View>
  );
}

function TrendChart({
  data = [],
  valueKey = "revenue",
  formatter = money,
  color = C.blue,
}) {
  const maximum = Math.max(
    1,
    ...data.map((item) =>
      number(item[valueKey])
    )
  );

  if (!data.length) {
    return <Empty />;
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator
      contentContainerStyle={
        styles.chartContent
      }
    >
      {data.map((item) => {
        const value = number(
          item[valueKey]
        );

        const height =
          value > 0
            ? Math.max(
                4,
                (value / maximum) * 140
              )
            : 0;

        return (
          <View
            key={item.key}
            style={styles.chartColumn}
          >
            <Text
              style={styles.chartValue}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {formatter(value)}
            </Text>

            <View style={styles.chartArea}>
              <View
                style={[
                  styles.chartBar,
                  {
                    height,
                    backgroundColor:
                      color,
                  },
                ]}
              />
            </View>

            <Text
              style={styles.chartLabel}
              numberOfLines={2}
            >
              {item.label}
            </Text>
          </View>
        );
      })}
    </ScrollView>
  );
}

function RecordCard({
  title,
  subtitle,
  children,
}) {
  return (
    <View style={styles.recordCard}>
      <Text style={styles.recordTitle}>
        {title}
      </Text>

      {!!subtitle && (
        <Text style={styles.description}>
          {subtitle}
        </Text>
      )}

      {children}
    </View>
  );
}

function BusinessHeader({ report }) {
  const business = report?.business;

  const [failedLogo, setFailedLogo] =
    useState("");

  const logoUri = String(
    business?.logoUri || ""
  );

  const showLogo =
    !!logoUri &&
    failedLogo !== logoUri;

  return (
    <View style={styles.businessHeader}>
      <View style={styles.headerTop}>
        <View style={styles.flex}>
          <Text style={styles.brand}>
            WASHTRACK
          </Text>

          <Text style={styles.headerTitle}>
            Reports & Analytics
          </Text>

          <Text style={styles.shopName}>
            {business?.shopName ||
              "WashTrack Laundry"}
          </Text>
        </View>

        <View style={styles.headerLogo}>
          {showLogo ? (
            <Image
              source={{ uri: logoUri }}
              style={styles.logoImage}
              resizeMode="contain"
              onError={() =>
                setFailedLogo(logoUri)
              }
            />
          ) : (
            <Ionicons
              name="bar-chart-outline"
              size={32}
              color={C.blue}
            />
          )}
        </View>
      </View>

      <View style={styles.headerDivider} />

      <Text style={styles.headerCaption}>
        ADMINISTRATOR REPORT
      </Text>

      <Text style={styles.headerPeriod}>
        {report?.dateRange?.label ||
          "Select a reporting period"}
      </Text>

      {!!report?.generatedAt && (
        <Text style={styles.headerCaption}>
          Updated:{" "}
          {formatDate(report.generatedAt)}
        </Text>
      )}
    </View>
  );
}

function Overview({ report }) {
  const s = report.summary;
  const revenue = report.revenueOverview;
  const operations = report.operations;

  return (
    <>
      <Section
        title="Business Overview"
        description="Key indicators for the selected period."
      >
        <Metrics>
          <Metric
            label="Collected Revenue"
            value={money(s.totalRevenue)}
            icon="wallet-outline"
            color={C.green}
            background={C.greenLight}
          />

          <Metric
            label="Total Orders"
            value={count(s.totalOrders)}
            icon="receipt-outline"
          />

          <Metric
            label="Outstanding Payments"
            value={money(s.totalOutstanding)}
            icon="time-outline"
            color={C.amber}
            background={C.amberLight}
          />

          <Metric
            label="Laundry Weight"
            value={weight(s.totalWeight)}
            icon="scale-outline"
          />

          <Metric
            label="Completed Orders"
            value={count(s.completedOrders)}
            icon="checkmark-circle-outline"
            color={C.green}
            background={C.greenLight}
          />

          <Metric
            label="Released Orders"
            value={count(s.releasedOrders)}
            icon="bag-check-outline"
          />

          <Metric
            label="Active Customers"
            value={count(s.activeCustomers)}
            icon="people-outline"
          />

          <Metric
            label="Completion Rate"
            value={measuredRate(
              s.completionRate,
              s.totalOrders
            )}
            icon="trending-up-outline"
          />

          <Metric
            label="Average Order Value"
            value={money(s.averageOrderValue)}
            icon="cash-outline"
          />

          <Metric
            label="On-Time Readiness"
            value={measuredRate(
              s.onTimeReadinessRate,
              operations.onTimeReadyOrders +
                operations.lateReadyOrders
            )}
            icon="timer-outline"
          />
        </Metrics>

        <Notice
          text="Orders are grouped by creation date. Revenue is grouped by confirmed payment date. Releases are grouped by actual handover date."
        />
      </Section>

      <Section
        title="Revenue Snapshot"
        description="Confirmed collections across standard reporting periods."
        icon="cash-outline"
      >
        <Row
          label="Today"
          value={money(revenue.todayRevenue)}
        />

        <Row
          label="This Week"
          value={money(revenue.weeklyRevenue)}
        />

        <Row
          label="This Month"
          value={money(revenue.monthlyRevenue)}
        />

        <Row
          label="This Year"
          value={money(revenue.yearlyRevenue)}
        />

        <Row
          label="All Time"
          value={money(revenue.allTimeRevenue)}
          color={C.green}
        />

        <Row
          label="All-Time Outstanding"
          value={money(s.allTimeOutstanding)}
          color={C.amber}
        />
      </Section>

      <Section
        title="Business Highlights"
        icon="trophy-outline"
      >
        <Row
          label="Most Popular Service"
          value={
            report.mostPopularService?.name ||
            "N/A"
          }
        />

        <Row
          label="Highest Revenue Service"
          value={
            report.highestRevenueService?.name ||
            "N/A"
          }
        />

        <Row
          label="Registered Customers"
          value={count(
            report.totalRegisteredCustomers
          )}
        />

        <Row
          label="Registered Services"
          value={count(
            report.totalRegisteredServices
          )}
        />
      </Section>
    </>
  );
}

function Revenue({ report }) {
  const p = report.payments;
  const trend = report.trends;
  const overview = report.revenueOverview;

  return (
    <>
      <Section
        title="Revenue Performance"
        description="Only confirmed payments are included in collected revenue."
        icon="wallet-outline"
      >
        <Metrics>
          <Metric
            label="Collected Revenue"
            value={money(p.totalRevenue)}
            color={C.green}
            background={C.greenLight}
            icon="cash-outline"
          />

          <Metric
            label="Paid Transactions"
            value={count(p.paidTransactions)}
            icon="checkmark-circle-outline"
          />

          <Metric
            label="Cash Revenue"
            value={money(p.cashRevenue)}
            color={C.green}
            background={C.greenLight}
            icon="cash-outline"
          />

          <Metric
            label="GCash Revenue"
            value={money(p.gcashRevenue)}
            icon="phone-portrait-outline"
          />

          <Metric
            label="Average Payment"
            value={money(p.averagePayment)}
          />

          <Metric
            label="Order Value"
            value={money(p.totalOrderValue)}
          />
        </Metrics>
      </Section>

      <Section
        title="Revenue Trend"
        description={`Grouped by ${trend.groupBy}. Swipe horizontally to view more periods.`}
        icon="bar-chart-outline"
      >
        <TrendChart
          data={trend.data}
          valueKey="revenue"
          formatter={money}
          color={C.green}
        />

        <Row
          label="Dated Revenue in Chart"
          value={money(trend.totalRevenue)}
        />

        <Row
          label="Highest Revenue Period"
          value={
            trend.highestRevenuePeriod
              ?.revenue > 0
              ? trend.highestRevenuePeriod.label
              : "N/A"
          }
        />

        {!!overview.undatedPaidOrders && (
          <Notice
            warning
            text={`${count(
              overview.undatedPaidOrders
            )} paid orders have no valid payment date. Their total of ${money(
              overview.undatedRevenue
            )} is included in all-time revenue but excluded from dated trends.`}
          />
        )}
      </Section>

      <Section
        title="Payment Methods"
        description="Distribution of confirmed Cash and GCash collections."
        icon="card-outline"
      >
        <Breakdown
          items={p.methodBreakdown}
          valueKey="amount"
          formatter={money}
        />

        <Row
          label="Cash Transactions"
          value={count(p.cashTransactions)}
        />

        <Row
          label="GCash Transactions"
          value={count(p.gcashTransactions)}
        />

        {Math.abs(
          p.totalRevenue -
            p.cashRevenue -
            p.gcashRevenue
        ) > 0.01 && (
          <Notice
            warning
            text="Some confirmed revenue is not classified under Cash or GCash."
          />
        )}
      </Section>

      <Section
        title="Payment Status"
        description="Current payment status of orders created during the selected period."
        icon="checkmark-done-outline"
      >
        <Breakdown
          items={p.statusBreakdown}
        />

        <Row
          label="Payment Completion Rate"
          value={measuredRate(
            p.paymentCompletionRate,
            report.orders.totalOrders
          )}
        />
      </Section>

      <Section
        title="Outstanding Balances"
        icon="alert-circle-outline"
      >
        <Row
          label="Unpaid Amount"
          value={money(p.unpaidAmount)}
          color={C.red}
        />

        <Row
          label="Pending Verification"
          value={money(p.pendingAmount)}
          color={C.amber}
        />

        <Row
          label="Rejected Payments"
          value={money(p.rejectedAmount)}
          color={C.red}
        />

        <Row
          label="Remaining Paid-Order Balance"
          value={money(p.paidOrderBalance)}
        />

        <Row
          label="Selected-Period Outstanding"
          value={money(p.totalOutstanding)}
          color={C.amber}
        />

        <Row
          label="All-Time Outstanding"
          value={money(
            report.summary.allTimeOutstanding
          )}
          color={C.amber}
        />
      </Section>
    </>
  );
}

function Orders({ report }) {
  const o = report.orders;

  return (
    <>
      <Section
        title="Order Performance"
        description="Orders created during the selected period."
        icon="receipt-outline"
      >
        <Metrics>
          <Metric
            label="Total Orders"
            value={count(o.totalOrders)}
          />

          <Metric
            label="Pending"
            value={count(o.pendingOrders)}
            color={C.amber}
            background={C.amberLight}
          />

          <Metric
            label="Processing"
            value={count(o.processingOrders)}
          />

          <Metric
            label="Ready for Pickup"
            value={count(o.readyOrders)}
          />

          <Metric
            label="Completed"
            value={count(o.completedOrders)}
            color={C.green}
            background={C.greenLight}
          />

          <Metric
            label="Total Weight"
            value={weight(o.totalWeight)}
          />
        </Metrics>

        <Row
          label="Average Laundry Weight"
          value={weight(o.averageWeight)}
        />

        <Row
          label="Average Order Value"
          value={money(o.averageOrderValue)}
        />

        <Row
          label="Completion Rate"
          value={measuredRate(
            o.completionRate,
            o.totalOrders
          )}
        />
      </Section>

      <Section
        title="Order Status Distribution"
        icon="pie-chart-outline"
      >
        <Breakdown
          items={o.statusBreakdown}
        />
      </Section>

      <Section
        title="Order Volume Trend"
        description="Number of orders created per reporting interval."
        icon="bar-chart-outline"
      >
        <TrendChart
          data={report.trends.data}
          valueKey="orders"
          formatter={count}
        />
      </Section>

      <Section
        title="Completed Order Trend"
        description="Orders completed during each interval, based on recorded completion dates."
        icon="checkmark-circle-outline"
      >
        <TrendChart
          data={report.trends.data}
          valueKey="completedOrders"
          formatter={count}
          color={C.green}
        />
      </Section>

      <Section
        title="Queue Performance"
        description="Comparison of Normal, Priority and Express orders."
        icon="layers-outline"
      >
        <Breakdown
          items={report.queues}
          valueKey="orders"
        />

        {report.queues.map((item) => (
          <RecordCard
            key={item.label}
            title={`${item.label} Queue`}
          >
            <Row
              label="Orders"
              value={count(item.orders)}
            />

            <Row
              label="Completed"
              value={count(
                item.completedOrders
              )}
            />

            <Row
              label="Completion Rate"
              value={measuredRate(
                item.completionRate,
                item.orders
              )}
            />

            <Row
              label="Laundry Weight"
              value={weight(item.weight)}
            />

            <Row
              label="Order Value"
              value={money(item.orderValue)}
            />

            <Row
              label="Collected Revenue"
              value={money(item.revenue)}
              color={C.green}
            />

            <Row
              label="Recorded Surcharges"
              value={money(item.surcharge)}
            />

            <Row
              label="Delayed or Overdue"
              value={count(item.delayedOrders)}
            />
          </RecordCard>
        ))}

        <Action
          label="View Orders"
          icon="list-outline"
          secondary
          onPress={() =>
            router.push("/staff/orders")
          }
        />
      </Section>
    </>
  );
}

function Services({ report }) {
  const services = report.services;

  return (
    <>
      <Section
        title="Service Highlights"
        icon="trophy-outline"
      >
        <Row
          label="Most Popular"
          value={
            report.mostPopularService?.name ||
            "N/A"
          }
        />

        <Row
          label="Highest Revenue"
          value={
            report.highestRevenueService?.name ||
            "N/A"
          }
        />

        <Row
          label="Registered Services"
          value={count(
            report.totalRegisteredServices
          )}
        />
      </Section>

      <Section
        title="Service Demand"
        description="Distribution of orders by laundry service."
        icon="pie-chart-outline"
      >
        <Breakdown
          items={services.map((item) => ({
            ...item,
            label: item.name,
          }))}
          valueKey="orders"
        />
      </Section>

      <Section
        title="Service Revenue"
        icon="cash-outline"
      >
        <Breakdown
          items={services.map((item) => ({
            ...item,
            label: item.name,
            color: C.green,
          }))}
          valueKey="revenue"
          formatter={money}
        />
      </Section>

      <Section
        title="Service Details"
        icon="shirt-outline"
      >
        {!services.length && <Empty />}

        {services.map((item, index) => (
          <RecordCard
            key={`${item.serviceId}-${index}`}
            title={item.name}
            subtitle={`Service ID: ${
              item.serviceId || "Not recorded"
            }`}
          >
            <Row
              label="Orders"
              value={count(item.orders)}
            />

            <Row
              label="Completed"
              value={count(
                item.completedOrders
              )}
            />

            <Row
              label="Laundry Weight"
              value={weight(item.weight)}
            />

            <Row
              label="Order Value"
              value={money(item.orderValue)}
            />

            <Row
              label="Collected Revenue"
              value={money(item.revenue)}
              color={C.green}
            />

            <Row
              label="Paid Transactions"
              value={count(
                item.paidTransactions
              )}
            />

            <Row
              label="Outstanding"
              value={money(item.outstanding)}
              color={C.amber}
            />

            <Row
              label="Average Order Value"
              value={money(
                item.averageOrderValue
              )}
            />
          </RecordCard>
        ))}

        <Action
          label="Manage Services"
          icon="settings-outline"
          secondary
          onPress={() =>
            router.push("/admin/services")
          }
        />
      </Section>
    </>
  );
}

function Customers({ report }) {
  const c = report.customers;

  const [showAll, setShowAll] =
    useState(false);

  const records = showAll
    ? c.customers
    : c.topCustomers;

  return (
    <>
      <Section
        title="Customer Analytics"
        icon="people-outline"
      >
        <Metrics>
          <Metric
            label="Registered Customers"
            value={count(
              c.registeredCustomers
            )}
            icon="people-outline"
          />

          <Metric
            label="Active Customers"
            value={count(c.activeCustomers)}
          />

          <Metric
            label="New Customers"
            value={count(c.newCustomers)}
            color={C.green}
            background={C.greenLight}
            icon="person-add-outline"
          />

          <Metric
            label="Returning Customers"
            value={count(
              c.returningCustomers
            )}
            icon="repeat-outline"
          />

          <Metric
            label="Repeat Customers"
            value={count(c.repeatCustomers)}
          />

          <Metric
            label="Repeat Customer Rate"
            value={measuredRate(
              c.repeatCustomerRate,
              c.activeCustomers
            )}
          />
        </Metrics>

        <Row
          label="Returning Customer Rate"
          value={measuredRate(
            c.returningCustomerRate,
            c.activeCustomers
          )}
        />

        <Row
          label="Average Orders per Customer"
          value={number(
            c.averageOrdersPerCustomer
          ).toFixed(2)}
        />

        <Row
          label="Unknown Customer History"
          value={count(
            c.unknownCustomerHistory
          )}
        />

        <Notice
          text="New customers placed their first recorded order within the selected period. Returning customers had earlier orders. Repeat customers placed more than one order during the selected period."
        />

        {report.period === "All Time" && (
          <Notice
            text="In All Time reports, customers with a known first-order date are classified as new within the full recorded history."
          />
        )}
      </Section>

      <Section
        title="Customer Distribution"
        icon="pie-chart-outline"
      >
        <Breakdown
          items={[
            {
              label: "New",
              count: c.newCustomers,
              color: C.green,
            },
            {
              label: "Returning",
              count: c.returningCustomers,
              color: C.blue,
            },
            {
              label: "Unknown History",
              count: c.unknownCustomerHistory,
              color: C.muted,
            },
          ]}
        />
      </Section>

      <Section
        title={
          showAll
            ? "Customer Records"
            : "Top 10 Customers"
        }
        description="Ranked by confirmed revenue, then order volume."
        icon="ribbon-outline"
      >
        {!records.length && <Empty />}

        {records.map((item, index) => (
          <RecordCard
            key={item.customerId}
            title={`${index + 1}. ${item.name}`}
            subtitle={`Customer ID: ${item.customerId}`}
          >
            <Row
              label="Orders"
              value={count(item.orders)}
            />

            <Row
              label="Completed"
              value={count(
                item.completedOrders
              )}
            />

            <Row
              label="Laundry Weight"
              value={weight(item.weight)}
            />

            <Row
              label="Order Value"
              value={money(item.orderValue)}
            />

            <Row
              label="Collected Revenue"
              value={money(item.revenue)}
              color={C.green}
            />

            <Row
              label="Outstanding"
              value={money(item.outstanding)}
              color={C.amber}
            />

            <Row
              label="First Recorded Order"
              value={formatDate(
                item.firstOrderAt
              )}
            />
          </RecordCard>
        ))}

        {c.customers.length > 10 && (
          <Action
            label={
              showAll
                ? "Show Top 10"
                : "View All Customers"
            }
            icon="people-outline"
            secondary
            onPress={() =>
              setShowAll(!showAll)
            }
          />
        )}
      </Section>
    </>
  );
}

function Staff({ report }) {
  const staff = report.staff;

  const [role, setRole] =
    useState("All");

  const filtered = staff.filter(
    (item) =>
      role === "All" ||
      item.role === role
  );

  const total = (field) =>
    filtered.reduce(
      (sum, item) =>
        sum + number(item[field]),
      0
    );

  return (
    <>
      <Section
        title="Staff Activity"
        description="Recorded staff and administrator actions during the selected period."
        icon="people-outline"
      >
        <Chips
          options={[
            { label: "All", value: "All" },
            {
              label: "Staff",
              value: "staff",
            },
            {
              label: "Administrators",
              value: "admin",
            },
          ]}
          selected={role}
          onSelect={setRole}
        />

        <Metrics>
          <Metric
            label="Active Personnel"
            value={count(filtered.length)}
          />

          <Metric
            label="Orders Created"
            value={count(
              total("ordersCreated")
            )}
          />

          <Metric
            label="Status Updates"
            value={count(
              total("statusUpdates")
            )}
          />

          <Metric
            label="Orders Released"
            value={count(
              total("ordersReleased")
            )}
          />

          <Metric
            label="Payments Handled"
            value={count(
              total("totalPayments")
            )}
          />

          <Metric
            label="Revenue Handled"
            value={money(
              total("revenueHandled")
            )}
            color={C.green}
            background={C.greenLight}
          />
        </Metrics>
      </Section>

      <Section
        title="Individual Performance"
        description="Personnel with recorded activity in the selected period."
        icon="person-outline"
      >
        {!filtered.length && <Empty />}

        {filtered.map((item) => (
          <RecordCard
            key={item.id}
            title={item.name}
            subtitle={
              item.role === "admin"
                ? "Administrator"
                : "Staff"
            }
          >
            <Row
              label="Orders Created"
              value={count(
                item.ordersCreated
              )}
            />

            <Row
              label="Orders Processed"
              value={count(
                item.ordersProcessed
              )}
            />

            <Row
              label="Status Updates"
              value={count(
                item.statusUpdates
              )}
            />

            <Row
              label="Orders Released"
              value={count(
                item.ordersReleased
              )}
            />

            <Row
              label="Cash Payments"
              value={count(
                item.cashPayments
              )}
            />

            <Row
              label="GCash Verified"
              value={count(
                item.gcashVerified
              )}
            />

            <Row
              label="Total Payments"
              value={count(
                item.totalPayments
              )}
            />

            <Row
              label="Revenue Handled"
              value={money(
                item.revenueHandled
              )}
              color={C.green}
            />

            <Row
              label="Delays Recorded"
              value={count(
                item.delaysRecorded
              )}
            />
          </RecordCard>
        ))}

        <Notice
          text="Multiple personnel may process the same order. Activity counts measure recorded actions, not individual productivity or working hours."
        />

        <Action
          label="Manage Staff Accounts"
          icon="people-outline"
          secondary
          onPress={() =>
            router.push("/admin/staff")
          }
        />
      </Section>
    </>
  );
}

function Operations({ report }) {
  const o = report.operations;
  const r = report.releases;

  return (
    <>
      <Section
        title="Operational Efficiency"
        description="Performance of orders created within the selected period."
        icon="speedometer-outline"
      >
        <Metrics>
          <Metric
            label="Average Processing Time"
            value={hours(
              o.averageProcessingHours,
              o.processingTimeSamples
            )}
            icon="timer-outline"
          />

          <Metric
            label="Average Completion Time"
            value={hours(
              o.averageCompletionHours,
              o.completionTimeSamples
            )}
            icon="time-outline"
          />

          <Metric
            label="On-Time Readiness"
            value={measuredRate(
              o.onTimeReadinessRate,
              o.onTimeReadyOrders +
                o.lateReadyOrders
            )}
            color={C.green}
            background={C.greenLight}
          />

          <Metric
            label="On-Time Pickup"
            value={measuredRate(
              o.onTimePickupRate,
              o.onTimePickups +
                o.latePickups
            )}
            color={C.green}
            background={C.greenLight}
          />

          <Metric
            label="Currently Delayed"
            value={count(o.currentlyDelayed)}
            color={C.amber}
            background={C.amberLight}
          />

          <Metric
            label="Overdue Orders"
            value={count(o.overdueOrders)}
            color={C.red}
            background={C.redLight}
          />
        </Metrics>

        <Row
          label="Processing Time Samples"
          value={count(
            o.processingTimeSamples
          )}
        />

        <Row
          label="Completion Time Samples"
          value={count(
            o.completionTimeSamples
          )}
        />

        <Notice
          text="Processing time measures order creation to readiness. Completion time measures order creation to completion or release. These are elapsed hours, not employee working hours."
        />
      </Section>

      <Section
        title="Schedule Performance"
        description="Compared against the original promised pickup schedule."
        icon="calendar-outline"
      >
        <Breakdown
          items={[
            {
              label: "On-Time Readiness",
              count: o.onTimeReadyOrders,
              color: C.green,
            },
            {
              label: "Late Readiness",
              count: o.lateReadyOrders,
              color: C.red,
            },
            {
              label: "Readiness Data Unavailable",
              count: o.readyTimeUnavailable,
              color: C.muted,
            },
          ]}
        />

        <View style={styles.separator} />

        <Breakdown
          items={[
            {
              label: "On-Time Pickup",
              count: o.onTimePickups,
              color: C.green,
            },
            {
              label: "Late Pickup",
              count: o.latePickups,
              color: C.red,
            },
            {
              label: "Pickup Data Unavailable",
              count: o.pickupTimeUnavailable,
              color: C.muted,
            },
          ]}
        />

        <Row
          label="Historically Delayed Orders"
          value={count(
            o.historicallyDelayed
          )}
        />

        <Row
          label="Recorded Delay Rate"
          value={measuredRate(
            o.delayRate,
            o.totalOrders
          )}
        />
      </Section>

      <Section
        title="Release Readiness"
        icon="bag-check-outline"
      >
        <Row
          label="Ready for Pickup"
          value={count(o.readyForPickup)}
        />

        <Row
          label="Eligible for Release"
          value={count(
            o.eligibleForRelease
          )}
          color={C.green}
        />

        <Row
          label="Awaiting Payment"
          value={count(o.awaitingPayment)}
          color={C.amber}
        />

        <Row
          label="Legacy Completed Orders"
          value={count(o.legacyCompleted)}
        />
      </Section>

      <Section
        title="Laundry Release Analytics"
        description="Transactions recorded by actual handover date."
        icon="qr-code-outline"
      >
        <Metrics>
          <Metric
            label="Total Released"
            value={count(r.totalReleased)}
            icon="bag-check-outline"
          />

          <Metric
            label="QR Verified"
            value={count(r.qrVerified)}
            icon="qr-code-outline"
          />

          <Metric
            label="Manual Verification"
            value={count(
              r.manuallyVerified
            )}
            icon="clipboard-outline"
          />

          <Metric
            label="Authorized Representatives"
            value={count(
              r.collectedByRepresentative
            )}
            icon="people-outline"
          />
        </Metrics>

        <Breakdown
          items={[
            {
              label: "QR Code",
              count: r.qrVerified,
              color: C.blue,
            },
            {
              label: "Manual",
              count: r.manuallyVerified,
              color: C.green,
            },
          ]}
        />

        <Row
          label="Collected by Customer"
          value={count(
            r.collectedByCustomer
          )}
        />

        <Row
          label="Collected by Representative"
          value={count(
            r.collectedByRepresentative
          )}
        />
      </Section>

      <Section
        title="Release Trend"
        icon="bar-chart-outline"
      >
        <TrendChart
          data={report.trends.data}
          valueKey="releasedOrders"
          formatter={count}
          color={C.green}
        />
      </Section>
    </>
  );
}

function Transactions({ report }) {
  const [type, setType] =
    useState("Payments");

  const [method, setMethod] =
    useState("All Methods");

  const [status, setStatus] =
    useState("All Statuses");

  const [search, setSearch] =
    useState("");

  const [limit, setLimit] =
    useState(20);

  const source =
    type === "Payments"
      ? report.paymentRecords
      : report.outstandingRecords;

  const query = search
    .trim()
    .toLowerCase();

  const filtered = source.filter(
    (item) => {
      const methodMatches =
        method === "All Methods" ||
        item.paymentMethod === method;

      const statusMatches =
        type === "Payments" ||
        status === "All Statuses" ||
        item.paymentStatus === status;

      const text = [
        item.orderId,
        item.customerId,
        item.customerName,
        item.serviceName,
        item.paymentReference,
        item.verifiedByName,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return (
        methodMatches &&
        statusMatches &&
        (!query || text.includes(query))
      );
    }
  );

  const total = filtered.reduce(
    (sum, item) =>
      sum +
      number(
        type === "Payments"
          ? item.paymentAmount
          : item.balance
      ),
    0
  );

  return (
    <Section
      title="Transaction Records"
      description="Review confirmed collections and outstanding order balances."
      icon="receipt-outline"
    >
      <Chips
        options={[
          "Payments",
          "Outstanding",
        ]}
        selected={type}
        onSelect={(value) => {
          setType(value);
          setLimit(20);
          setStatus("All Statuses");
        }}
      />

      <View style={styles.searchBox}>
        <Ionicons
          name="search-outline"
          size={21}
          color={C.muted}
        />

        <TextInput
          value={search}
          accessibilityLabel="Search orders or customers"
          onChangeText={(value) => {
            setSearch(value);
            setLimit(20);
          }}
          placeholder="Search order or customer"
          placeholderTextColor={C.muted}
          style={styles.searchInput}
        />

        {!!search && (
          <Pressable
            onPress={() => setSearch("")}
          >
            <Ionicons
              name="close-circle"
              size={21}
              color={C.muted}
            />
          </Pressable>
        )}
      </View>

      <Chips
        options={[
          "All Methods",
          "Cash",
          "GCash",
        ]}
        selected={method}
        onSelect={(value) => {
          setMethod(value);
          setLimit(20);
        }}
      />

      {type === "Outstanding" && (
        <Chips
          options={[
            "All Statuses",
            "Unpaid",
            "Pending Verification",
            "Rejected",
            "Paid",
          ]}
          selected={status}
          onSelect={(value) => {
            setStatus(value);
            setLimit(20);
          }}
        />
      )}

      <View style={styles.transactionSummary}>
        <Text style={styles.metricLabel}>
          {count(filtered.length)} matching records
        </Text>

        <Text style={styles.transactionTotal}>
          {money(total)}
        </Text>

        <Text style={styles.smallText}>
          {type === "Payments"
            ? "Filtered confirmed collections"
            : "Filtered outstanding balances"}
        </Text>
      </View>

      {!filtered.length && (
        <Empty text="No matching transactions." />
      )}

      {filtered
        .slice(0, limit)
        .map((item, index) => (
          <RecordCard
            key={`${item.orderId}-${index}`}
            title={`Order #${item.orderId}`}
            subtitle={item.customerName}
          >
            <Row
              label="Service"
              value={item.serviceName}
            />

            <Row
              label="Payment Method"
              value={
                item.paymentMethod ||
                "Not selected"
              }
            />

            <Row
              label="Payment Status"
              value={item.paymentStatus}
              color={
                item.paymentStatus === "Paid"
                  ? C.green
                  : C.amber
              }
            />

            {type === "Payments" ? (
              <>
                <Row
                  label="Collected Amount"
                  value={money(
                    item.paymentAmount
                  )}
                  color={C.green}
                />

                <Row
                  label="Payment Date"
                  value={formatDate(
                    item.paidAt
                  )}
                />

                <Row
                  label="Verified By"
                  value={item.verifiedByName}
                />

                {item.paymentMethod ===
                  "GCash" && (
                  <Row
                    label="Reference Number"
                    value={
                      item.paymentReference ||
                      "Not recorded"
                    }
                  />
                )}

                {item.paymentMethod ===
                  "Cash" && (
                  <>
                    <Row
                      label="Cash Received"
                      value={money(
                        item.cashReceived
                      )}
                    />

                    <Row
                      label="Change"
                      value={money(
                        item.cashChange
                      )}
                    />
                  </>
                )}
              </>
            ) : (
              <>
                <Row
                  label="Order Status"
                  value={item.status}
                />

                <Row
                  label="Total Amount"
                  value={money(
                    item.totalAmount
                  )}
                />

                <Row
                  label="Collected"
                  value={money(
                    item.collectedAmount
                  )}
                />

                <Row
                  label="Outstanding Balance"
                  value={money(item.balance)}
                  color={C.amber}
                />

                <Row
                  label="Expected Pickup"
                  value={
                    item.expectedPickup ||
                    "Not recorded"
                  }
                />

                {item.isOverdue && (
                  <Notice
                    warning
                    text="This order is overdue."
                  />
                )}
              </>
            )}

            <Action
              label="View Order Details"
              icon="open-outline"
              secondary
              onPress={() =>
                router.push({
                  pathname: "/orders/[id]",
                  params: {
                    id: String(item.orderId),
                  },
                })
              }
            />
          </RecordCard>
        ))}

      {filtered.length > limit && (
        <Action
          label={`Load More (${count(
            filtered.length - limit
          )} remaining)`}
          icon="chevron-down-outline"
          secondary
          onPress={() =>
            setLimit((value) => value + 20)
          }
        />
      )}
    </Section>
  );
}

function DataQuality({ report }) {
  const quality = report.dataQuality;

  const [expanded, setExpanded] =
    useState(false);

  const fields = [
    [
      "Missing Creation Date",
      quality.ordersWithoutCreationDate,
    ],
    [
      "Missing Payment Date",
      quality.paidOrdersWithoutPaymentDate,
    ],
    [
      "Missing Completion Date",
      quality.completedOrdersWithoutCompletionDate,
    ],
    [
      "Missing Release Date",
      quality.releasedOrdersWithoutValidDate,
    ],
    [
      "Missing Pickup Schedule",
      quality.ordersWithoutPickupSchedule,
    ],
    [
      "Missing Customer ID",
      quality.ordersWithoutCustomerId,
    ],
    [
      "Missing Service ID",
      quality.ordersWithoutServiceId,
    ],
  ];

  return (
    <Section
      title="Report Data Quality"
      description="Validation of all stored order records."
      icon="shield-checkmark-outline"
    >
      <Notice
        warning={quality.hasIncompleteRecords}
        text={
          quality.hasIncompleteRecords
            ? "Some historical records contain missing information. Date-based reports may exclude these records."
            : "No missing information was detected by the current report validation checks."
        }
      />

      <Action
        label={
          expanded
            ? "Hide Validation Details"
            : "View Validation Details"
        }
        icon={
          expanded
            ? "chevron-up-outline"
            : "chevron-down-outline"
        }
        secondary
        onPress={() =>
          setExpanded(!expanded)
        }
      />

      {expanded &&
        fields.map(([label, value]) => (
          <Row
            key={label}
            label={label}
            value={count(value)}
            color={
              number(value) > 0
                ? C.amber
                : C.green
            }
          />
        ))}
    </Section>
  );
}

function BottomNavigation() {
  const items = [
    {
      label: "Home",
      icon: "home-outline",
      route: "/admin",
    },
    {
      label: "Orders",
      icon: "receipt-outline",
      route: "/staff/orders",
    },
    {
      label: "New Order",
      icon: "add-circle-outline",
      route: "/staff/create-order",
    },
    {
      label: "Customers",
      icon: "people-outline",
      route: "/staff/customers",
    },
    {
      label: "Services",
      icon: "shirt-outline",
      route: "/admin/services",
    },
    {
      label: "Reports",
      icon: "bar-chart",
      route: "/admin/reports",
    },
    {
      label: "Settings",
      icon: "settings-outline",
      route: "/settings",
    },
  ];

  return (
    <View style={styles.bottomNav}>
      {items.map((item) => {
        const active =
          item.label === "Reports";

        return (
          <Pressable
            key={item.label}
            style={styles.navItem}
            onPress={() => {
              if (!active) {
                router.replace(item.route);
              }
            }}
          >
            <Ionicons
              name={item.icon}
              size={21}
              color={
                active ? C.blue : C.muted
              }
            />

            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[
                styles.navLabel,
                active && {
                  color: C.blue,
                  fontWeight: "800",
                },
              ]}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}



const REPORT_EXPORT_MODES = [
  {
    id: "csv",
    label: "Export CSV Report",
    description:
      "Microsoft Excel and Google Sheets",
    icon: "document-text-outline",
    color: "#047857",
    background: "#D1FAE5",
    format: "CSV (.csv)",
    actionLabel: "Generate & Export CSV",
    loadingLabel: "Generating CSV...",
  },
  {
    id: "pdf",
    label: "Export PDF Report",
    description:
      "Formatted business document",
    icon: "document-outline",
    color: "#DC2626",
    background: "#FEE2E2",
    format: "PDF (.pdf)",
    actionLabel: "Generate & Export PDF",
    loadingLabel: "Generating PDF...",
  },
  {
    id: "print",
    label: "Print Business Report",
    description:
      "Print-ready business report",
    icon: "print-outline",
    color: "#2563EB",
    background: "#DBEAFE",
    format: "Printable PDF",
    actionLabel: "Generate & Print Report",
    loadingLabel: "Preparing report...",
  },
];

function CSVExportCard({
  report,
  options,
  disabled = false,
  filtersChanged = false,
}) {
  const [visible, setVisible] =
    useState(false);

  const [mode, setMode] =
    useState("csv");

  const [selectedType, setSelectedType] =
    useState("summary");

  const [exporting, setExporting] =
    useState(false);

  const [exportError, setExportError] =
    useState("");

  const [exportResult, setExportResult] =
    useState(null);

  const [capturedReport, setCapturedReport] =
    useState(null);

  const exportLock = useRef(false);

  const capturedOptions = useRef({});

  const selectedMode =
    REPORT_EXPORT_MODES.find(
      (item) => item.id === mode
    ) || REPORT_EXPORT_MODES[0];

  const selectedReport =
    REPORT_EXPORT_TYPES.find(
      (item) => item.id === selectedType
    );

  const isDisabled =
    disabled ||
    !report ||
    filtersChanged ||
    exporting;

  function openExport(exportMode) {
    if (
      isDisabled ||
      exportLock.current
    ) {
      return;
    }

    capturedOptions.current = {
      ...options,
    };

    setCapturedReport({
      shopName:
        report?.business?.shopName ||
        "WashTrack Laundry",

      period:
        report?.period || "N/A",

      dateRange:
        report?.dateRange?.label ||
        "N/A",
    });

    setMode(exportMode);
    setExportError("");
    setExportResult(null);
    setVisible(true);
  }

  function closeExport() {
    if (exportLock.current) {
      return;
    }

    setVisible(false);
    setExportError("");
  }

  async function handleExport() {
    if (
      exportLock.current ||
      isDisabled
    ) {
      return;
    }

    exportLock.current = true;

    setExporting(true);
    setExportError("");
    setExportResult(null);

    const exportMode = mode;
    const reportType = selectedType;

    const reportOptions = {
      ...capturedOptions.current,
    };

    try {
      // Close the selection modal before
      // opening native sharing or printing.
      setVisible(false);

      let result;

      if (exportMode === "csv") {
        result = await exportCSVReport(
          reportType,
          reportOptions
        );
      } else if (exportMode === "pdf") {
        result = await exportPDFReport(
          reportType,
          reportOptions
        );
      } else if (exportMode === "print") {
        result = await printPDFReport(
          reportType,
          reportOptions
        );
      } else {
        throw new Error(
          "Invalid report export format."
        );
      }

      if (!result?.success) {
        throw new Error(
          result?.message ||
          "Unable to generate the report."
        );
      }

      let message =
        result.message ||
        "Report generated.";

      if (
        result.status ===
        "saved-locally" &&
        result.fileUri
      ) {
        message +=
          "\n\nFile location:\n" +
          result.fileUri;
      }

      setExportResult({
        success: true,

        title:
          exportMode === "print"
            ? "Print Request"
            : "Report Generated",

        message,

        fileName:
          result.fileName || "",

        numberOfPages:
          result.numberOfPages ?? null,
      });
    } catch (error) {
      const message =
        error?.message ||
        "Unable to generate the report.";

      setExportError(message);

      setExportResult({
        success: false,
        title: "Report Export Failed",
        message,
        fileName: "",
        numberOfPages: null,
      });
    } finally {
      exportLock.current = false;
      setExporting(false);
    }
  }

  return (
    <>
      <Section
        title="Export Reports"
        description="Generate, share or print business reports."
        icon="download-outline"
      >
        <View style={csvStyles.periodBox}>
          <View style={csvStyles.periodIcon}>
            <Ionicons
              name="calendar-outline"
              size={23}
              color={C.blue}
            />
          </View>

          <View style={csvStyles.flex}>
            <Text style={csvStyles.caption}>
              APPLIED REPORTING PERIOD
            </Text>

            <Text style={csvStyles.periodTitle}>
              {report?.period ||
                "No report available"}
            </Text>

            <Text style={csvStyles.description}>
              {report?.dateRange?.label ||
                "Generate a report first."}
            </Text>
          </View>
        </View>

        {filtersChanged && (
          <View style={csvStyles.securityBox}>
            <Ionicons
              name="alert-circle-outline"
              size={21}
              color={C.amber}
            />

            <View style={csvStyles.flex}>
              <Text style={csvStyles.securityTitle}>
                Unapplied Filter Changes
              </Text>

              <Text style={csvStyles.securityText}>
                Apply your reporting filters
                before generating a report.
              </Text>
            </View>
          </View>
        )}

        <View style={pdfExportStyles.actions}>
          {REPORT_EXPORT_MODES.map((item) => (
            <Pressable
              key={item.id}
              disabled={isDisabled}
              accessibilityRole="button"
              accessibilityLabel={item.label}
              onPress={() =>
                openExport(item.id)
              }
              style={[
                pdfExportStyles.actionCard,
                isDisabled &&
                  csvStyles.disabled,
              ]}
            >
              <View
                style={[
                  pdfExportStyles.actionIcon,
                  {
                    backgroundColor:
                      item.background,
                  },
                ]}
              >
                <Ionicons
                  name={item.icon}
                  size={24}
                  color={item.color}
                />
              </View>

              <View style={csvStyles.flex}>
                <Text
                  style={
                    pdfExportStyles.actionTitle
                  }
                >
                  {item.label}
                </Text>

                <Text
                  style={
                    pdfExportStyles.actionDescription
                  }
                >
                  {item.description}
                </Text>
              </View>

              <Ionicons
                name="chevron-forward"
                size={20}
                color={C.muted}
              />
            </Pressable>
          ))}
        </View>

        {exporting && (
          <View style={pdfExportStyles.loadingBox}>
            <ActivityIndicator
              size="small"
              color={C.blue}
            />

            <View style={csvStyles.flex}>
              <Text
                style={
                  pdfExportStyles.loadingTitle
                }
              >
                {selectedMode.loadingLabel}
              </Text>

              <Text
                style={
                  csvStyles.description
                }
              >
                Please wait while WashTrack
                prepares your business report.
              </Text>
            </View>
          </View>
        )}

        {!!exportResult && (
          <View
            style={[
              pdfExportStyles.resultBox,
              {
                backgroundColor:
                  exportResult.success
                    ? C.greenLight
                    : C.redLight,

                borderColor:
                  exportResult.success
                    ? C.green
                    : C.red,
              },
            ]}
          >
            <Ionicons
              name={
                exportResult.success
                  ? "checkmark-circle-outline"
                  : "alert-circle-outline"
              }
              size={24}
              color={
                exportResult.success
                  ? C.green
                  : C.red
              }
            />

            <View style={csvStyles.flex}>
              <Text
                style={[
                  pdfExportStyles.resultTitle,
                  {
                    color:
                      exportResult.success
                        ? C.green
                        : C.red,
                  },
                ]}
              >
                {exportResult.title}
              </Text>

              <Text
                style={
                  pdfExportStyles.resultMessage
                }
                selectable
              >
                {exportResult.message}
              </Text>

              {!!exportResult.fileName && (
                <Text
                  style={
                    pdfExportStyles.fileName
                  }
                  selectable
                >
                  {exportResult.fileName}
                </Text>
              )}

              {exportResult.numberOfPages !==
                null && (
                <Text
                  style={
                    csvStyles.description
                  }
                >
                  Pages:{" "}
                  {exportResult.numberOfPages}
                </Text>
              )}
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Dismiss result"
              onPress={() =>
                setExportResult(null)
              }
            >
              <Ionicons
                name="close"
                size={20}
                color={C.muted}
              />
            </Pressable>
          </View>
        )}

        <View style={csvStyles.infoRow}>
          <Ionicons
            name="checkmark-circle-outline"
            size={18}
            color={C.green}
          />

          <Text style={csvStyles.infoText}>
            Nine report types available
          </Text>
        </View>

        <View style={csvStyles.infoRow}>
          <Ionicons
            name="shield-checkmark-outline"
            size={18}
            color={C.green}
          />

          <Text style={csvStyles.infoText}>
            Administrator access required
          </Text>
        </View>

        <Text style={csvStyles.footerText}>
          Reports use the applied reporting
          filters and latest stored business
          records.
        </Text>
      </Section>

      <Modal
        visible={visible}
        animationType="slide"
        transparent
        onRequestClose={closeExport}
      >
        <View style={csvStyles.overlay}>
          <View style={csvStyles.modal}>

            <View style={csvStyles.handle} />

            <View style={csvStyles.modalHeader}>
              <View
                style={[
                  csvStyles.headerIcon,
                  {
                    backgroundColor:
                      selectedMode.color,
                  },
                ]}
              >
                <Ionicons
                  name={selectedMode.icon}
                  size={25}
                  color={C.white}
                />
              </View>

              <View style={csvStyles.flex}>
                <Text style={csvStyles.modalTitle}>
                  {selectedMode.label}
                </Text>

                <Text style={csvStyles.description}>
                  Select a business report.
                </Text>
              </View>

              <Pressable
                onPress={closeExport}
                disabled={exporting}
                style={csvStyles.closeButton}
              >
                <Ionicons
                  name="close"
                  size={25}
                  color={C.muted}
                />
              </Pressable>
            </View>

            <ScrollView
              style={csvStyles.modalScroll}
              contentContainerStyle={
                csvStyles.modalContent
              }
              showsVerticalScrollIndicator
            >
              <View style={csvStyles.reportInfo}>
                <Text style={csvStyles.caption}>
                  REPORT INFORMATION
                </Text>

                <Row
                  label="Laundry Shop"
                  value={
                    capturedReport?.shopName ||
                    "WashTrack Laundry"
                  }
                />

                <Row
                  label="Reporting Period"
                  value={
                    capturedReport?.period ||
                    "N/A"
                  }
                />

                <Row
                  label="Date Range"
                  value={
                    capturedReport?.dateRange ||
                    "N/A"
                  }
                />

                <Row
                  label="File Format"
                  value={selectedMode.format}
                />

                {mode !== "csv" && (
                  <Row
                    label="Paper Size"
                    value="A4 Portrait"
                  />
                )}
              </View>

              {mode !== "csv" && (
                <View
                  style={
                    pdfExportStyles.pdfInfo
                  }
                >
                  <Ionicons
                    name="information-circle-outline"
                    size={23}
                    color={C.blue}
                  />

                  <View style={csvStyles.flex}>
                    <Text
                      style={
                        pdfExportStyles.pdfInfoTitle
                      }
                    >
                      Branded Business Report
                    </Text>

                    <Text
                      style={
                        pdfExportStyles.pdfInfoText
                      }
                    >
                      Includes shop branding,
                      report summaries, detailed
                      tables, data quality
                      information and
                      confidentiality notices.
                    </Text>

                    <Text
                      style={
                        pdfExportStyles.pdfInfoText
                      }
                    >
                      On web, select Save as PDF
                      in the browser print dialog.
                    </Text>
                  </View>
                </View>
              )}

              <Text style={csvStyles.selectionTitle}>
                Select Report Type
              </Text>

              {REPORT_EXPORT_TYPES.map((item) => {
                const active =
                  selectedType === item.id;

                return (
                  <Pressable
                    key={item.id}
                    disabled={exporting}
                    accessibilityRole="radio"
                    accessibilityState={{
                      checked: active,
                      disabled: exporting,
                    }}
                    onPress={() => {
                      setSelectedType(item.id);
                      setExportError("");
                    }}
                    style={[
                      csvStyles.option,
                      active &&
                        csvStyles.activeOption,
                    ]}
                  >
                    <View
                      style={[
                        csvStyles.optionIcon,
                        active && {
                          backgroundColor:
                            C.blue,
                        },
                      ]}
                    >
                      <Ionicons
                        name={item.icon}
                        size={22}
                        color={
                          active
                            ? C.white
                            : C.blue
                        }
                      />
                    </View>

                    <View style={csvStyles.flex}>
                      <Text
                        style={[
                          csvStyles.optionTitle,
                          active && {
                            color: C.blue,
                          },
                        ]}
                      >
                        {item.label}
                      </Text>

                      <Text
                        style={
                          csvStyles.optionDescription
                        }
                      >
                        {item.description}
                      </Text>
                    </View>

                    <Ionicons
                      name={
                        active
                          ? "radio-button-on"
                          : "radio-button-off"
                      }
                      size={23}
                      color={
                        active
                          ? C.blue
                          : C.muted
                      }
                    />
                  </Pressable>
                );
              })}

              <View style={csvStyles.securityBox}>
                <Ionicons
                  name="shield-checkmark-outline"
                  size={23}
                  color={C.amber}
                />

                <View style={csvStyles.flex}>
                  <Text
                    style={
                      csvStyles.securityTitle
                    }
                  >
                    Confidential Business Data
                  </Text>

                  <Text
                    style={
                      csvStyles.securityText
                    }
                  >
                    Reports may contain customer
                    names, transaction records,
                    payment references and staff
                    information. Share only with
                    authorized recipients.
                  </Text>
                </View>
              </View>

              {!!exportError && (
                <View style={csvStyles.errorBox}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={22}
                    color={C.red}
                  />

                  <Text style={csvStyles.errorText}>
                    {exportError}
                  </Text>
                </View>
              )}
            </ScrollView>

            <View style={csvStyles.modalFooter}>
              <Text style={csvStyles.selectedLabel}>
                Selected Report
              </Text>

              <Text style={csvStyles.selectedTitle}>
                {selectedReport?.label ||
                  "Business Summary"}
              </Text>

              <Pressable
                disabled={isDisabled}
                onPress={handleExport}
                style={[
                  csvStyles.exportButton,
                  {
                    backgroundColor:
                      selectedMode.color,
                  },
                  isDisabled &&
                    csvStyles.disabled,
                ]}
              >
                {exporting ? (
                  <ActivityIndicator
                    size="small"
                    color={C.white}
                  />
                ) : (
                  <Ionicons
                    name={selectedMode.icon}
                    size={22}
                    color={C.white}
                  />
                )}

                <Text
                  style={
                    csvStyles.exportButtonText
                  }
                >
                  {exporting
                    ? selectedMode.loadingLabel
                    : selectedMode.actionLabel}
                </Text>
              </Pressable>

              <Pressable
                disabled={exporting}
                onPress={closeExport}
                style={csvStyles.cancelButton}
              >
                <Text
                  style={
                    csvStyles.cancelButtonText
                  }
                >
                  Cancel
                </Text>
              </Pressable>

              <Text style={csvStyles.footerText}>
                Powered by WashTrack
              </Text>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

export default function ReportsScreen() {
  const [authorized, setAuthorized] =
    useState(false);

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [report, setReport] =
    useState(null);

  const [error, setError] =
    useState("");

  const [section, setSection] =
    useState("Overview");

  const [period, setPeriod] =
    useState("This Month");

  const [groupBy, setGroupBy] =
    useState("auto");

  const [startDate, setStartDate] =
    useState(todayKey);

  const [endDate, setEndDate] =
    useState(todayKey);

  const requestVersion = useRef(0);

  const appliedOptions = useRef({
    period: "This Month",
    startDate: "",
    endDate: "",
    groupBy: "auto",
  });

  const loadReport = useCallback(
    async (
      options = appliedOptions.current,
      refresh = false
    ) => {
      const request =
        ++requestVersion.current;

      const isCurrent = () =>
        request === requestVersion.current;

      if (refresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      try {
        const session = await getSession();

        if (!isCurrent()) return;

        if (session?.role !== "admin") {
          setAuthorized(false);
          setReport(null);
          return;
        }

        setAuthorized(true);

        await initializeData();

        const result =
          await getBusinessAnalytics(options);

        if (!isCurrent()) return;

        appliedOptions.current = {
          ...options,
        };

        setReport(result);
      } catch (err) {
        if (!isCurrent()) return;

        setReport(null);

        setError(
          err?.message ||
            "Unable to generate the report."
        );
      } finally {
        if (isCurrent()) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    []
  );

  useFocusEffect(
    useCallback(() => {
      loadReport(
        appliedOptions.current
      );

      return () => {
        requestVersion.current += 1;
      };
    }, [loadReport])
  );

  function applyFilters() {
    try {
      getReportDateRange(
        period,
        startDate,
        endDate
      );

      loadReport({
        period,
        startDate:
          period === "Custom"
            ? startDate
            : "",
        endDate:
          period === "Custom"
            ? endDate
            : "",
        groupBy,
      });
    } catch (err) {
      setError(
        err?.message ||
          "Invalid reporting period."
      );
    }
  }

  function resetFilters() {
    const today = todayKey();

    setPeriod("This Month");
    setGroupBy("auto");
    setStartDate(today);
    setEndDate(today);

    loadReport({
      period: "This Month",
      startDate: "",
      endDate: "",
      groupBy: "auto",
    });
  }

  function refreshReport() {
    loadReport(
      appliedOptions.current,
      true
    );
  }

  function renderSection() {
    if (!report) return null;

    switch (section) {
      case "Revenue":
        return <Revenue report={report} />;

      case "Orders":
        return <Orders report={report} />;

      case "Services":
        return <Services report={report} />;

      case "Customers":
        return <Customers report={report} />;

      case "Staff":
        return <Staff report={report} />;

      case "Operations":
        return <Operations report={report} />;

      case "Transactions":
        return (
          <Transactions report={report} />
        );

      default:
        return <Overview report={report} />;
    }
  }

  if (loading && !authorized) {
    return (
      <LoadingState
        title="Verifying administrator access..."
        description="Checking your account permissions."
        fullScreen
      />
    );
  }

  if (!authorized) {
    return (
      <View style={styles.centerScreen}>
        <Ionicons
          name="lock-closed-outline"
          size={52}
          color={C.blue}
        />

        <Text style={styles.accessTitle}>
          Administrator Access Required
        </Text>

        <Text style={styles.accessText}>
          {error ||
            "Business reports are restricted to authorized administrators."}
        </Text>

        <Action
          label="Return to Login"
          icon="log-in-outline"
          onPress={() =>
            router.replace("/login")
          }
        />
      </View>
    );
  }

  const filtersChanged =
    period !== appliedOptions.current.period ||
    groupBy !== appliedOptions.current.groupBy ||
    (
      period === "Custom" &&
      (
        startDate !==
          appliedOptions.current.startDate ||
        endDate !==
          appliedOptions.current.endDate
      )
    );

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refreshReport}
            colors={[C.blue]}
            tintColor={C.blue}
          />
        }
      >
        <BackButton />

        <BusinessHeader report={report} />

        <Section
          title="Report Filters"
          description="Select a date range and apply the filters to generate your report."
          icon="calendar-outline"
        >
          <Text style={styles.inputLabel}>
            Reporting Period
          </Text>

          <Chips
            options={REPORT_PERIODS}
            selected={period}
            onSelect={setPeriod}
            disabled={loading || refreshing}
          />

          {period === "Custom" && (
            <View style={styles.dateFields}>
              <View style={styles.flex}>
                <Text style={styles.inputLabel}>
                  Start Date
                </Text>

                <TextInput
                  value={startDate}
                  accessibilityLabel="Report start date"
                  onChangeText={setStartDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={C.muted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={10}
                  editable={!loading && !refreshing}
                  style={styles.input}
                />
              </View>

              <View style={styles.flex}>
                <Text style={styles.inputLabel}>
                  End Date
                </Text>

                <TextInput
                  value={endDate}
                  accessibilityLabel="Report end date"
                  onChangeText={setEndDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={C.muted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={10}
                  editable={!loading && !refreshing}
                  style={styles.input}
                />
              </View>
            </View>
          )}

          <Text style={styles.inputLabel}>
            Chart Grouping
          </Text>

          <Chips
            options={GROUPINGS}
            selected={groupBy}
            onSelect={setGroupBy}
            disabled={loading || refreshing}
          />

          <Action
            label={
              loading
                ? "Generating Report..."
                : "Apply Filters"
            }
            icon="filter-outline"
            onPress={applyFilters}
            disabled={loading || refreshing}
          />

          <Action
            label="Reset Filters"
            icon="refresh-outline"
            secondary
            onPress={resetFilters}
            disabled={loading || refreshing}
          />

          {filtersChanged && !loading && (
            <Notice
              text="You have unapplied filter changes. Apply the filters to update the displayed report."
            />
          )}

          {!!error && (
            <Notice
              warning
              text={error}
            />
          )}
        </Section>

        <CSVExportCard
          report={report}
          options={appliedOptions.current}
          disabled={
            loading ||
            refreshing ||
            !authorized
          }
          filtersChanged={filtersChanged}
        />

        {loading ? (
          <LoadingState
            title="Generating business analytics..."
            description="Preparing reports and performance data."
            bordered
            style={styles.loadingCard}
          />
        ) : report ? (
          <>
            <View style={styles.sectionTabs}>
              <Text style={styles.tabsTitle}>
                Report Categories
              </Text>

              <Chips
                options={SECTIONS}
                selected={section}
                onSelect={setSection}
              />
            </View>

            {renderSection()}

            <DataQuality report={report} />

            <View style={styles.footer}>
              <Ionicons
                name="shield-checkmark-outline"
                size={25}
                color={C.blue}
              />

              <Text style={styles.footerTitle}>
                Internal Business Report
              </Text>

              <Text style={styles.footerText}>
                Generated from locally stored
                WashTrack records. This report
                is intended for operational
                monitoring and is not an audited
                financial statement.
              </Text>

              <Text style={styles.footerBrand}>
                Powered by WashTrack
              </Text>
            </View>
          </>
        ) : (
          <Section
            title="Report Unavailable"
            icon="alert-circle-outline"
          >
            <Empty
              text={
                error ||
                "No report could be generated."
              }
            />

            <Action
              label="Try Again"
              icon="refresh-outline"
              onPress={applyFilters}
            />
          </Section>
        )}
      </ScrollView>

      <BottomNavigation />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: C.bg,
  },

  flex: {
    flex: 1,
  },

  content: {
    padding: 16,
    paddingTop: 48,
    paddingBottom: 30,
  },

  centerScreen: {
    flex: 1,
    backgroundColor: C.bg,
    justifyContent: "center",
    alignItems: "center",
    padding: 28,
  },

  loadingText: {
    marginTop: 14,
    color: C.muted,
    fontSize: 13,
    textAlign: "center",
    fontWeight: "600",
  },

  accessTitle: {
    fontSize: 21,
    fontWeight: "800",
    color: C.dark,
    textAlign: "center",
    marginTop: 18,
  },

  accessText: {
    color: C.muted,
    textAlign: "center",
    lineHeight: 21,
    marginVertical: 14,
  },

  businessHeader: {
    backgroundColor: C.blue,
    borderRadius: 22,
    padding: 20,
    marginTop: 12,
    marginBottom: 16,
    elevation: 3,
  },

  headerTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },

  brand: {
    color: C.blueLight,
    fontSize: 11,
    letterSpacing: 3,
    fontWeight: "800",
    marginBottom: 8,
  },

  headerTitle: {
    color: C.white,
    fontSize: 25,
    fontWeight: "900",
  },

  shopName: {
    color: C.white,
    fontSize: 15,
    marginTop: 8,
    fontWeight: "600",
  },

  headerLogo: {
    width: 65,
    height: 65,
    borderRadius: 20,
    backgroundColor: C.white,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },

  logoImage: {
    width: 58,
    height: 58,
  },

  headerDivider: {
    height: 1,
    backgroundColor:
      "rgba(255,255,255,0.25)",
    marginVertical: 16,
  },

  headerCaption: {
    fontSize: 11,
    color: C.blueLight,
    lineHeight: 18,
    fontWeight: "600",
  },

  headerPeriod: {
    color: C.white,
    fontSize: 15,
    fontWeight: "700",
    marginVertical: 5,
  },

  section: {
    backgroundColor: themeColors.surface,
    borderWidth: 1,
    borderColor: themeColors.border,
    borderRadius: themeRadius.lg,
    padding: 15,
    marginBottom: 14,
  },

  sectionHeading: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 11,
    marginBottom: 15,
  },

  sectionIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: C.blueLight,
    alignItems: "center",
    justifyContent: "center",
  },

  sectionTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: C.dark,
  },

  description: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 4,
  },

  metrics: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 10,
    marginBottom: 10,
  },

  metric: {
    width: "48.5%",
    minHeight: 125,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    padding: 12,
  },

  metricIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },

  metricValue: {
    fontSize: 21,
    fontWeight: "900",
    marginBottom: 5,
  },

  metricLabel: {
    fontSize: 11,
    color: C.muted,
    fontWeight: "700",
    lineHeight: 16,
  },

  smallText: {
    fontSize: 11,
    color: C.muted,
    lineHeight: 17,
    marginTop: 4,
  },

  detailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: C.grayLight,
  },

  rowLabel: {
    flex: 1,
    color: C.muted,
    fontSize: 12,
    lineHeight: 18,
  },

  rowValue: {
    flex: 1,
    textAlign: "right",
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 18,
  },

  notice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    backgroundColor: C.bg,
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
    marginBottom: 4,
  },

  noticeText: {
    flex: 1,
    fontSize: 12,
    color: C.blue,
    lineHeight: 19,
  },

  empty: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 25,
  },

  emptyText: {
    color: C.muted,
    fontSize: 13,
    textAlign: "center",
    marginTop: 10,
    lineHeight: 20,
  },

  action: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: C.blue,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    marginTop: 10,
  },

  secondaryAction: {
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.border,
  },

  actionText: {
    color: C.white,
    fontWeight: "700",
    fontSize: 13,
    flexShrink: 1,
    textAlign: "center",
  },

  disabled: {
    opacity: 0.5,
  },

  chips: {
    gap: 8,
    paddingVertical: 8,
    paddingRight: 4,
  },

  chip: {
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.white,
  },

  activeChip: {
    backgroundColor: C.blue,
    borderColor: C.blue,
  },

  chipText: {
    color: C.muted,
    fontSize: 12,
    fontWeight: "700",
  },

  activeChipText: {
    color: C.white,
  },

  between: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },

  breakdownItem: {
    marginBottom: 16,
  },

  legend: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },

  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },

  legendText: {
    flex: 1,
    color: C.dark,
    fontSize: 12,
    fontWeight: "600",
  },

  bold: {
    color: C.dark,
    fontSize: 12,
    fontWeight: "800",
  },

  progressTrack: {
    height: 9,
    backgroundColor: C.grayLight,
    borderRadius: 8,
    marginTop: 9,
    overflow: "hidden",
  },

  chartContent: {
    alignItems: "flex-end",
    gap: 8,
    paddingVertical: 12,
  },

  chartColumn: {
    width: 88,
    alignItems: "center",
  },

  chartValue: {
    color: C.dark,
    fontSize: 11,
    fontWeight: "700",
    marginBottom: 8,
    width: 88,
    textAlign: "center",
  },

  chartArea: {
    height: 145,
    width: 65,
    justifyContent: "flex-end",
    alignItems: "center",
    backgroundColor: C.grayLight,
    borderRadius: 8,
    overflow: "hidden",
  },

  chartBar: {
    width: 42,
    borderTopLeftRadius: 7,
    borderTopRightRadius: 7,
  },

  chartLabel: {
    color: C.muted,
    fontSize: 10,
    textAlign: "center",
    marginTop: 9,
    minHeight: 30,
  },

  recordCard: {
    borderWidth: 1,
    borderColor: themeColors.border,
    borderRadius: themeRadius.md,
    backgroundColor: themeColors.surface,
    padding: 12,
    marginBottom: 12,
  },

  recordTitle: {
    color: C.dark,
    fontSize: 15,
    fontWeight: "800",
    marginBottom: 3,
  },

  separator: {
    height: 1,
    backgroundColor: C.border,
    marginVertical: 15,
  },

  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    backgroundColor: C.bg,
    paddingHorizontal: 12,
    marginVertical: 10,
  },

  searchInput: {
    minHeight: themeSizes.touchTarget,
    minWidth: 0,
    flex: 1,
    color: C.dark,
    fontSize: 13,
    paddingVertical: 12,
  },

  transactionSummary: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: C.bg,
    marginVertical: 12,
  },

  transactionTotal: {
    color: C.blue,
    fontSize: 25,
    fontWeight: "900",
    marginTop: 5,
  },

  inputLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: C.dark,
    marginTop: 10,
    marginBottom: 5,
  },

  input: {
    minHeight: themeSizes.inputHeight,
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: themeColors.border,
    borderRadius: themeRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 13,
    color: C.dark,
  },

  dateFields: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 10,
  },

  loadingCard: {
    padding: 35,
    backgroundColor: themeColors.surface,
    borderRadius: themeRadius.lg,
    alignItems: "center",
    marginBottom: 15,
  },

  sectionTabs: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 15,
    padding: 12,
    marginBottom: 14,
  },

  tabsTitle: {
    color: C.dark,
    fontSize: 13,
    fontWeight: "800",
  },

  footer: {
    alignItems: "center",
    padding: 20,
  },

  footerTitle: {
    color: C.dark,
    fontSize: 14,
    fontWeight: "800",
    marginTop: 10,
  },

  footerText: {
    color: C.muted,
    fontSize: 11,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 8,
  },

  footerBrand: {
    color: C.blue,
    fontSize: 12,
    fontWeight: "800",
    marginTop: 14,
  },

  bottomNav: {
    flexDirection: "row",
    backgroundColor: C.white,
    borderTopWidth: 1,
    borderTopColor: C.border,
    paddingTop: 11,
    paddingBottom: 20,
    paddingHorizontal: 4,
  },

  navItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },

  navLabel: {
    color: C.muted,
    fontSize: 9,
    fontWeight: "600",
  },
});


const csvStyles = StyleSheet.create({
  flex: {
    flex: 1,
  },

  periodBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 13,
    marginBottom: 12,
  },

  periodIcon: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: C.blueLight,
    alignItems: "center",
    justifyContent: "center",
  },

  caption: {
    color: C.muted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
    marginBottom: 5,
  },

  periodTitle: {
    fontSize: 15,
    color: C.dark,
    fontWeight: "800",
  },

  description: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 4,
  },

  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginVertical: 5,
  },

  infoText: {
    flex: 1,
    color: C.muted,
    fontSize: 12,
    fontWeight: "500",
  },

  footerText: {
    color: C.muted,
    fontSize: 11,
    textAlign: "center",
    lineHeight: 17,
    marginTop: 12,
  },

  overlay: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.55)",
    justifyContent: "flex-end",
  },

  modal: {
    backgroundColor: C.white,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    maxHeight: "94%",
    overflow: "hidden",
    paddingBottom: 12,
  },

  handle: {
    width: 42,
    height: 5,
    borderRadius: 4,
    backgroundColor: C.border,
    alignSelf: "center",
    marginTop: 10,
    marginBottom: 8,
  },

  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 17,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },

  headerIcon: {
    width: 47,
    height: 47,
    borderRadius: 14,
    backgroundColor: C.blue,
    alignItems: "center",
    justifyContent: "center",
  },

  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: C.dark,
  },

  closeButton: {
    width: 35,
    height: 35,
    borderRadius: 18,
    backgroundColor: C.grayLight,
    alignItems: "center",
    justifyContent: "center",
  },

  modalScroll: {
    flexShrink: 1,
  },

  modalContent: {
    padding: 16,
    paddingBottom: 20,
  },

  reportInfo: {
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 13,
    padding: 13,
    marginBottom: 18,
  },

  selectionTitle: {
    color: C.dark,
    fontSize: 15,
    fontWeight: "800",
    marginBottom: 12,
  },

  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.white,
    borderRadius: 13,
    padding: 12,
    marginBottom: 9,
  },

  activeOption: {
    borderColor: C.blue,
    backgroundColor: C.bg,
    borderWidth: 1.5,
  },

  optionIcon: {
    width: 41,
    height: 41,
    borderRadius: 12,
    backgroundColor: C.blueLight,
    alignItems: "center",
    justifyContent: "center",
  },

  optionTitle: {
    color: C.dark,
    fontSize: 13,
    fontWeight: "800",
  },

  optionDescription: {
    color: C.muted,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 4,
  },

  securityBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 13,
    borderRadius: 12,
    backgroundColor: C.amberLight,
    marginTop: 12,
  },

  securityTitle: {
    color: C.amber,
    fontWeight: "800",
    fontSize: 12,
    marginBottom: 5,
  },

  securityText: {
    color: C.amber,
    fontSize: 11,
    lineHeight: 18,
  },

  errorBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    padding: 13,
    borderRadius: 12,
    backgroundColor: C.redLight,
    marginTop: 12,
  },

  errorText: {
    flex: 1,
    color: C.red,
    fontSize: 12,
    lineHeight: 18,
  },

  modalFooter: {
    paddingHorizontal: 17,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: C.border,
    backgroundColor: C.white,
  },

  selectedLabel: {
    color: C.muted,
    fontSize: 11,
    fontWeight: "600",
  },

  selectedTitle: {
    color: C.dark,
    fontSize: 15,
    fontWeight: "800",
    marginTop: 4,
    marginBottom: 12,
  },

  exportButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    backgroundColor: C.blue,
    padding: 15,
    borderRadius: 13,
  },

  exportButtonText: {
    color: C.white,
    fontSize: 14,
    fontWeight: "800",
  },

  cancelButton: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 13,
  },

  cancelButtonText: {
    color: C.muted,
    fontSize: 13,
    fontWeight: "700",
  },

  disabled: {
    opacity: 0.5,
  },
});



const pdfExportStyles = StyleSheet.create({
  actions: {
    gap: 10,
    marginTop: 12,
    marginBottom: 12,
  },

  actionCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 13,
    backgroundColor: themeColors.surface,
    borderWidth: 1,
    borderColor: themeColors.border,
    borderRadius: themeRadius.md,
  },

  actionIcon: {
    width: 46,
    height: 46,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },

  actionTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: C.dark,
  },

  actionDescription: {
    fontSize: 11,
    color: C.muted,
    lineHeight: 17,
    marginTop: 4,
  },

  loadingBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 12,
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.border,
    marginBottom: 12,
  },

  loadingTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: C.blue,
  },

  resultBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
  },

  resultTitle: {
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 5,
  },

  resultMessage: {
    fontSize: 12,
    color: C.dark,
    lineHeight: 19,
  },

  fileName: {
    fontSize: 11,
    fontWeight: "700",
    color: C.dark,
    lineHeight: 17,
    marginTop: 8,
  },

  pdfInfo: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 13,
    backgroundColor: C.bg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    marginBottom: 17,
  },

  pdfInfoTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: C.blue,
    marginBottom: 5,
  },

  pdfInfoText: {
    fontSize: 11,
    color: C.muted,
    lineHeight: 18,
    marginBottom: 4,
  },
});
