
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import {
    useCallback,
    useRef,
    useState,
} from "react";

import {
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
    FEEDBACK_PERIODS,
    FEEDBACK_SORT_OPTIONS,
    formatAverageRating,
    formatFeedbackDateTime,
    getFeedbackCategoryOptions,
    getFeedbackDashboard,
    getFeedbackRatingInfo,
    getFeedbackRatingOptions,
} from "../../utils/feedback";

// ========================================
// THEME
// ========================================

const C = {
  blue: "#2563EB",
  blueLight: "#DBEAFE",
  bg: "#EFF6FF",
  white: "#FFFFFF",
  dark: "#0F172A",
  muted: "#64748B",
  border: "#BFDBFE",
  gray: "#E2E8F0",
  grayLight: "#F1F5F9",
  green: "#047857",
  greenLight: "#D1FAE5",
  red: "#DC2626",
  redLight: "#FEE2E2",
  amber: "#B45309",
  amberLight: "#FEF3C7",
  gold: "#EAB308",
};

const DEFAULT_FILTERS = {
  period: "All Time",
  rating: "All Ratings",
  category: "All Categories",
  serviceId: "",
  search: "",
  commentsOnly: false,
  sortBy: "Newest First",
};

const SECTIONS = [
  "Overview",
  "Services",
  "Trends",
  "Reviews",
];

const PAGE_SIZE = 10;

// ========================================
// FORMAT HELPERS
// ========================================

function number(value) {
  const result = Number(value);

  return Number.isFinite(result)
    ? result
    : 0;
}

function count(value) {
  return number(value).toLocaleString("en-PH");
}

function percent(value) {
  return `${number(value).toFixed(1)}%`;
}

function barWidth(value) {
  return `${Math.max(
    0,
    Math.min(100, number(value))
  )}%`;
}

// ========================================
// STAR DISPLAY
// ========================================

function Stars({
  rating = 0,
  size = 20,
  color = C.gold,
  emptyColor = C.gray,
}) {
  return (
    <View style={styles.stars}>
      {[1, 2, 3, 4, 5].map((star) => {
        const difference =
          number(rating) - star + 1;

        const icon =
          difference >= 0.75
            ? "star"
            : difference >= 0.25
            ? "star-half"
            : "star-outline";

        return (
          <Ionicons
            key={star}
            name={icon}
            size={size}
            color={
              difference >= 0.25
                ? color
                : emptyColor
            }
          />
        );
      })}
    </View>
  );
}

// ========================================
// REUSABLE SECTION
// ========================================

function Section({
  title,
  description,
  icon,
  children,
}) {
  return (
    <AppCard style={styles.section} padding={16}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionIcon}>
          <Ionicons
            name={icon || "analytics-outline"}
            size={22}
            color={C.blue}
          />
        </View>

        <View style={styles.flex}>
          <Text style={styles.sectionTitle}>
            {title}
          </Text>

          {!!description && (
            <Text style={styles.sectionDescription}>
              {description}
            </Text>
          )}
        </View>
      </View>

      {children}
    </AppCard>
  );
}

// ========================================
// EMPTY STATE
// ========================================

function Empty({
  title = "No Feedback Yet",
  message = "Customer feedback will appear here once submitted.",
  icon = "chatbubbles-outline",
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Ionicons
          name={icon}
          size={32}
          color={C.muted}
        />
      </View>

      <Text style={styles.emptyTitle}>
        {title}
      </Text>

      <Text style={styles.emptyText}>
        {message}
      </Text>
    </View>
  );
}

// ========================================
// INFORMATION NOTICE
// ========================================

function Notice({
  message,
  warning = false,
}) {
  return (
    <View
      style={[
        styles.notice,
        warning && {
          backgroundColor: C.amberLight,
          borderColor: "#FDE68A",
        },
      ]}
    >
      <Ionicons
        name={
          warning
            ? "alert-circle-outline"
            : "information-circle-outline"
        }
        size={21}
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
        {message}
      </Text>
    </View>
  );
}

// ========================================
// FILTER CHIPS
// ========================================

function Chips({
  options,
  selected,
  onSelect,
  disabled = false,
}) {
  return (
    <View style={styles.chips}>
      {options.map((option) => {
        const item =
          typeof option === "object"
            ? option
            : {
                label: option,
                value: option,
              };

        const active =
          selected === item.value;

        return (
          <Pressable
            key={String(item.value)}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityState={{
              selected: active,
              disabled,
            }}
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
    </View>
  );
}

// ========================================
// METRIC CARD
// ========================================

function Metric({
  label,
  value,
  icon,
  color = C.blue,
  background = C.blueLight,
  description,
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
      >
        {value}
      </Text>

      <Text style={styles.metricLabel}>
        {label}
      </Text>

      {!!description && (
        <Text style={styles.metricDescription}>
          {description}
        </Text>
      )}
    </View>
  );
}

// ========================================
// DETAIL ROW
// ========================================

function DetailRow({
  label,
  value,
  color = C.dark,
}) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>
        {label}
      </Text>

      <Text
        style={[
          styles.detailValue,
          { color },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

// ========================================
// DASHBOARD HEADER
// ========================================

function DashboardHeader({
  summary,
  period,
}) {
  const hasReviews =
    number(summary?.totalReviews) > 0;

  return (
    <View style={styles.hero}>
      <View style={styles.heroTop}>
        <View style={styles.flex}>
          <Text style={styles.brand}>
            WASHTRACK
          </Text>

          <Text style={styles.heroTitle}>
            Customer Feedback
          </Text>

          <Text style={styles.heroDescription}>
            Monitor customer satisfaction
            and improve service quality.
          </Text>
        </View>

        <View style={styles.heroIcon}>
          <Ionicons
            name="chatbubbles-outline"
            size={29}
            color={C.white}
          />
        </View>
      </View>

      <View style={styles.heroDivider} />

      <Text style={styles.heroCaption}>
        AVERAGE CUSTOMER RATING
      </Text>

      <View style={styles.heroRatingRow}>
        <Text style={styles.heroRating}>
          {formatAverageRating(
            summary?.averageRating,
            summary?.totalReviews || 0
          )}
        </Text>

        {hasReviews && (
          <Text style={styles.heroRatingMax}>
            / 5.0
          </Text>
        )}
      </View>

      <Stars
        rating={summary?.averageRating}
        size={27}
        color="#FACC15"
        emptyColor="#93C5FD"
      />

      <Text style={styles.heroReviewCount}>
        {hasReviews
          ? `Based on ${count(
              summary.totalReviews
            )} customer reviews`
          : "No customer ratings available"}
      </Text>

      <View style={styles.heroPeriod}>
        <Ionicons
          name="calendar-outline"
          size={16}
          color={C.white}
        />

        <Text style={styles.heroPeriodText}>
          {period}
        </Text>
      </View>
    </View>
  );
}

// ========================================
// RATING DISTRIBUTION
// ========================================

function RatingDistribution({
  distribution = [],
}) {
  return (
    <View style={styles.distribution}>
      {distribution.map((item) => (
        <View
          key={item.rating}
          style={styles.distributionRow}
        >
          <Text style={styles.distributionLabel}>
            {item.rating}
          </Text>

          <Ionicons
            name="star"
            size={17}
            color={C.gold}
          />

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                {
                  width: barWidth(
                    item.percentage
                  ),
                  backgroundColor: C.gold,
                },
              ]}
            />
          </View>

          <Text style={styles.distributionCount}>
            {count(item.count)}
          </Text>

          <Text style={styles.distributionPercent}>
            {percent(item.percentage)}
          </Text>
        </View>
      ))}
    </View>
  );
}

// ========================================
// FEEDBACK CARD
// ========================================

function FeedbackCard({ feedback }) {
  const [expanded, setExpanded] =
    useState(false);

  const ratingInfo =
    getFeedbackRatingInfo(
      feedback.rating
    );

  const initial =
    String(
      feedback.customerName || "C"
    )
      .trim()
      .charAt(0)
      .toUpperCase() || "C";

  return (
    <View style={styles.feedbackCard}>
      <View style={styles.feedbackHeader}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {initial}
          </Text>
        </View>

        <View style={styles.flex}>
          <Text style={styles.customerName}>
            {feedback.customerName}
          </Text>

          <Text style={styles.feedbackMeta}>
            Order #{feedback.orderId}
          </Text>

          <Text style={styles.feedbackMeta}>
            {feedback.serviceName}
          </Text>
        </View>

        <View style={styles.feedbackScore}>
          <Ionicons
            name="star"
            size={19}
            color={C.gold}
          />

          <Text style={styles.feedbackRating}>
            {number(
              feedback.rating
            ).toFixed(1)}
          </Text>
        </View>
      </View>

      <View style={styles.feedbackRatingRow}>
        <Stars
          rating={feedback.rating}
          size={18}
        />

        <View
          style={[
            styles.categoryBadge,
            {
              backgroundColor:
                `${ratingInfo.color}15`,
            },
          ]}
        >
          <Text
            style={[
              styles.categoryText,
              { color: ratingInfo.color },
            ]}
          >
            {ratingInfo.label}
          </Text>
        </View>
      </View>

      {feedback.comment ? (
        <View style={styles.commentBox}>
          <Ionicons
            name="chatbubble-outline"
            size={17}
            color={C.blue}
          />

          <Text
            selectable
            style={styles.commentText}
          >
            {feedback.comment}
          </Text>
        </View>
      ) : (
        <Text style={styles.noComment}>
          No additional comment provided.
        </Text>
      )}

      <View style={styles.feedbackFooter}>
        <Ionicons
          name="time-outline"
          size={15}
          color={C.muted}
        />

        <Text style={styles.feedbackDate}>
          {formatFeedbackDateTime(
            feedback.submittedAt
          )}
        </Text>
      </View>

      <Pressable
        onPress={() =>
          setExpanded((previous) => !previous)
        }
        style={styles.expandButton}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
      >
        <Text style={styles.expandText}>
          {expanded
            ? "Hide Details"
            : "View Feedback Details"}
        </Text>

        <Ionicons
          name={
            expanded
              ? "chevron-up"
              : "chevron-down"
          }
          size={17}
          color={C.blue}
        />
      </Pressable>

      {expanded && (
        <View style={styles.expandedDetails}>
          <DetailRow
            label="Feedback ID"
            value={feedback.id}
          />

          <DetailRow
            label="Customer ID"
            value={feedback.customerId}
          />

          <DetailRow
            label="Order ID"
            value={feedback.orderId}
          />

          <DetailRow
            label="Category"
            value={ratingInfo.category}
            color={ratingInfo.color}
          />

          <DetailRow
            label="Order Completed"
            value={formatFeedbackDateTime(
              feedback.completedAt
            )}
          />

          <DetailRow
            label="Feedback Submitted"
            value={formatFeedbackDateTime(
              feedback.submittedAt
            )}
          />

          <Notice
            message="This is a historical feedback record. The original order may have been archived or removed."
          />
        </View>
      )}
    </View>
  );
}

// ========================================
// OVERVIEW SECTION
// ========================================

function Overview({
  dashboard,
  onViewReviews,
}) {
  const summary = dashboard.summary;

  const participation =
    dashboard.participation;

  const hasReviews =
    summary.totalReviews > 0;

  return (
    <>
      <View style={styles.metrics}>
        <Metric
          label="Total Reviews"
          value={count(
            summary.totalReviews
          )}
          icon="chatbubbles-outline"
        />

        <Metric
          label="Satisfaction Rate"
          value={
            hasReviews
              ? percent(
                  summary.satisfactionRate
                )
              : "N/A"
          }
          icon="thumbs-up-outline"
          color={C.green}
          background={C.greenLight}
          description="4 and 5-star reviews"
        />

        <Metric
          label="Positive Reviews"
          value={count(
            summary.positiveReviews
          )}
          icon="happy-outline"
          color={C.green}
          background={C.greenLight}
        />

        <Metric
          label="Negative Reviews"
          value={count(
            summary.negativeReviews
          )}
          icon="sad-outline"
          color={C.red}
          background={C.redLight}
        />

        <Metric
          label="Unique Customers"
          value={count(
            summary.uniqueCustomers
          )}
          icon="people-outline"
        />

        <Metric
          label="Written Comments"
          value={count(
            summary.reviewsWithComments
          )}
          icon="document-text-outline"
        />
      </View>

      <Section
        title="Rating Distribution"
        description="Breakdown of customer ratings."
        icon="star-outline"
      >
        <RatingDistribution
          distribution={summary.distribution}
        />

        <DetailRow
          label="Five-Star Reviews"
          value={count(
            summary.fiveStarReviews
          )}
          color={C.green}
        />

        <DetailRow
          label="One-Star Reviews"
          value={count(
            summary.oneStarReviews
          )}
          color={C.red}
        />
      </Section>

      <Section
        title="Customer Sentiment"
        description="Ratings grouped by satisfaction level."
        icon="pie-chart-outline"
      >
        {[
          {
            label: "Positive",
            description: "4–5 stars",
            count: summary.positiveReviews,
            percentage:
              summary.positivePercentage,
            color: C.green,
          },
          {
            label: "Neutral",
            description: "3 stars",
            count: summary.neutralReviews,
            percentage:
              summary.neutralPercentage,
            color: C.amber,
          },
          {
            label: "Negative",
            description: "1–2 stars",
            count: summary.negativeReviews,
            percentage:
              summary.negativePercentage,
            color: C.red,
          },
        ].map((item) => (
          <View
            key={item.label}
            style={styles.sentimentItem}
          >
            <View style={styles.spaceBetween}>
              <View>
                <Text
                  style={[
                    styles.sentimentLabel,
                    { color: item.color },
                  ]}
                >
                  {item.label}
                </Text>

                <Text style={styles.smallText}>
                  {item.description}
                </Text>
              </View>

              <Text
                style={[
                  styles.sentimentValue,
                  { color: item.color },
                ]}
              >
                {count(item.count)}
                {" · "}
                {percent(item.percentage)}
              </Text>
            </View>

            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: barWidth(
                      item.percentage
                    ),
                    backgroundColor: item.color,
                  },
                ]}
              />
            </View>
          </View>
        ))}
      </Section>

      <Section
        title="Feedback Participation"
        description="All-time participation across currently stored completed orders."
        icon="people-outline"
      >
        <View style={styles.participationHero}>
          <Text style={styles.participationValue}>
            {participation.completedOrders > 0
              ? percent(
                  participation.feedbackResponseRate
                )
              : "N/A"}
          </Text>

          <Text style={styles.participationLabel}>
            Feedback Response Rate
          </Text>
        </View>

        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: barWidth(
                  participation.feedbackResponseRate
                ),
                backgroundColor: C.blue,
              },
            ]}
          />
        </View>

        <DetailRow
          label="Completed Orders"
          value={count(
            participation.completedOrders
          )}
        />

        <DetailRow
          label="Orders with Feedback"
          value={count(
            participation.reviewedOrders
          )}
          color={C.green}
        />

        <DetailRow
          label="Awaiting Feedback"
          value={count(
            participation.pendingFeedback
          )}
          color={C.amber}
        />

        <DetailRow
          label="Historical Reviews"
          value={count(
            participation.historicalReviews
          )}
        />

        <Notice
          message="Participation is calculated using all-time completed orders and is not affected by the selected review filters."
        />
      </Section>

      <Section
        title="Recent Feedback"
        description="Latest reviews matching the applied filters."
        icon="chatbubbles-outline"
      >
        {dashboard.recentFeedback.length ? (
          dashboard.recentFeedback
            .slice(0, 3)
            .map((feedback) => (
              <FeedbackCard
                key={feedback.id}
                feedback={feedback}
              />
            ))
        ) : (
          <Empty />
        )}

        {dashboard.recentFeedback.length > 0 && (
          <Pressable
            style={styles.outlineButton}
            onPress={onViewReviews}
          >
            <Text style={styles.outlineButtonText}>
              View All Reviews
            </Text>

            <Ionicons
              name="arrow-forward"
              size={18}
              color={C.blue}
            />
          </Pressable>
        )}
      </Section>
    </>
  );
}

// ========================================
// SERVICE PERFORMANCE
// ========================================

function ServiceAnalytics({
  services = [],
}) {
  return (
    <Section
      title="Service Performance"
      description="Customer ratings grouped by laundry service."
      icon="shirt-outline"
    >
      {!services.length ? (
        <Empty
          title="No Service Ratings"
          message="Service performance will appear when customers submit feedback."
          icon="shirt-outline"
        />
      ) : (
        services.map((service, index) => (
          <View
            key={
              service.serviceId ||
              `${service.serviceName}-${index}`
            }
            style={styles.serviceCard}
          >
            <View style={styles.serviceHeader}>
              <View style={styles.sectionIcon}>
                <Ionicons
                  name="shirt-outline"
                  size={22}
                  color={C.blue}
                />
              </View>

              <View style={styles.flex}>
                <Text style={styles.serviceName}>
                  {service.serviceName}
                </Text>

                <Text style={styles.smallText}>
                  {count(service.totalReviews)}
                  {" reviews"}
                </Text>
              </View>

              <Text style={styles.serviceScore}>
                {formatAverageRating(
                  service.averageRating,
                  service.totalReviews
                )}
              </Text>
            </View>

            <Stars
              rating={service.averageRating}
              size={21}
            />

            <DetailRow
              label="Satisfaction Rate"
              value={percent(
                service.satisfactionRate
              )}
              color={C.green}
            />

            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: barWidth(
                      service.satisfactionRate
                    ),
                    backgroundColor: C.green,
                  },
                ]}
              />
            </View>

            <View style={styles.serviceStats}>
              <View style={styles.serviceStat}>
                <Text
                  style={[
                    styles.serviceStatValue,
                    { color: C.green },
                  ]}
                >
                  {count(
                    service.positiveReviews
                  )}
                </Text>

                <Text style={styles.smallText}>
                  Positive
                </Text>
              </View>

              <View style={styles.serviceStat}>
                <Text
                  style={[
                    styles.serviceStatValue,
                    { color: C.amber },
                  ]}
                >
                  {count(
                    service.neutralReviews
                  )}
                </Text>

                <Text style={styles.smallText}>
                  Neutral
                </Text>
              </View>

              <View style={styles.serviceStat}>
                <Text
                  style={[
                    styles.serviceStatValue,
                    { color: C.red },
                  ]}
                >
                  {count(
                    service.negativeReviews
                  )}
                </Text>

                <Text style={styles.smallText}>
                  Negative
                </Text>
              </View>
            </View>

            <DetailRow
              label="Written Comments"
              value={count(
                service.reviewsWithComments
              )}
            />

            {service.totalReviews < 5 && (
              <Notice
                warning
                message="Limited review sample. Interpret this service rating with caution."
              />
            )}
          </View>
        ))
      )}
    </Section>
  );
}

// ========================================
// MONTHLY TREND CHART
// ========================================

function MonthlyTrends({
  trend = [],
}) {
  const displayed = trend.slice(-12);

  return (
    <>
      <Section
        title="Monthly Rating Trend"
        description="Average customer rating for months with submitted feedback."
        icon="trending-up-outline"
      >
        {!displayed.length ? (
          <Empty
            title="No Rating Trends"
            message="Monthly trends will appear when customer feedback is available."
            icon="trending-up-outline"
          />
        ) : (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator
              contentContainerStyle={
                styles.chartContent
              }
            >
              <View style={styles.chartAxis}>
                {[5, 4, 3, 2, 1, 0].map(
                  (value) => (
                    <Text
                      key={value}
                      style={styles.axisLabel}
                    >
                      {value}
                    </Text>
                  )
                )}
              </View>

              {displayed.map((item) => (
                <View
                  key={item.key}
                  style={styles.chartColumn}
                >
                  <View style={styles.chartTrack}>
                    <View
                      style={[
                        styles.chartBar,
                        {
                          height: barWidth(
                            number(
                              item.averageRating
                            ) / 5 * 100
                          ),
                        },
                      ]}
                    >
                      <Text style={styles.chartValue}>
                        {number(
                          item.averageRating
                        ).toFixed(1)}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.chartLabel}>
                    {item.label}
                  </Text>

                  <Text style={styles.chartCount}>
                    {count(item.totalReviews)}
                    {" reviews"}
                  </Text>
                </View>
              ))}
            </ScrollView>

            <Notice
              message="The chart displays up to the latest 12 months containing reviews. Months without feedback are not plotted as zero ratings."
            />
          </>
        )}
      </Section>

      <Section
        title="Monthly Feedback Records"
        description="Detailed satisfaction and review volume by month."
        icon="calendar-outline"
      >
        {!trend.length ? (
          <Empty
            title="No Monthly Records"
          />
        ) : (
          [...trend]
            .reverse()
            .map((item) => (
              <View
                key={item.key}
                style={styles.trendCard}
              >
                <View style={styles.spaceBetween}>
                  <Text style={styles.serviceName}>
                    {item.label}
                  </Text>

                  <View style={styles.feedbackScore}>
                    <Ionicons
                      name="star"
                      size={19}
                      color={C.gold}
                    />

                    <Text style={styles.feedbackRating}>
                      {number(
                        item.averageRating
                      ).toFixed(1)}
                    </Text>
                  </View>
                </View>

                <DetailRow
                  label="Total Reviews"
                  value={count(
                    item.totalReviews
                  )}
                />

                <DetailRow
                  label="Positive Reviews"
                  value={count(
                    item.positiveReviews
                  )}
                  color={C.green}
                />

                <DetailRow
                  label="Neutral Reviews"
                  value={count(
                    item.neutralReviews
                  )}
                  color={C.amber}
                />

                <DetailRow
                  label="Negative Reviews"
                  value={count(
                    item.negativeReviews
                  )}
                  color={C.red}
                />

                <DetailRow
                  label="Satisfaction Rate"
                  value={percent(
                    item.satisfactionRate
                  )}
                  color={C.green}
                />
              </View>
            ))
        )}
      </Section>
    </>
  );
}

// ========================================
// ALL CUSTOMER REVIEWS
// ========================================

function Reviews({
  records = [],
  limit,
  onLoadMore,
}) {
  const displayed = records.slice(
    0,
    limit
  );

  return (
    <Section
      title="Customer Reviews"
      description={`${count(
        records.length
      )} reviews match the applied filters.`}
      icon="chatbubble-ellipses-outline"
    >
      {!records.length ? (
        <Empty
          title="No Matching Reviews"
          message="Try changing the feedback filters or wait for customers to submit new reviews."
        />
      ) : (
        <>
          {displayed.map((feedback) => (
            <FeedbackCard
              key={feedback.id}
              feedback={feedback}
            />
          ))}

          <Text style={styles.paginationText}>
            Showing {count(displayed.length)}
            {" of "}
            {count(records.length)}
            {" reviews"}
          </Text>

          {displayed.length < records.length && (
            <Pressable
              style={styles.outlineButton}
              onPress={onLoadMore}
            >
              <Ionicons
                name="add-circle-outline"
                size={20}
                color={C.blue}
              />

              <Text style={styles.outlineButtonText}>
                Load More Reviews
              </Text>
            </Pressable>
          )}
        </>
      )}
    </Section>
  );
}

// ========================================
// MAIN ADMIN FEEDBACK SCREEN
// ========================================

export default function AdminFeedbackScreen() {
  const [authorized, setAuthorized] =
    useState(false);

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] =
    useState("");

  const [dashboard, setDashboard] =
    useState(null);

  const [section, setSection] =
    useState("Overview");

  const [filters, setFilters] =
    useState({ ...DEFAULT_FILTERS });

  const [showFilters, setShowFilters] =
    useState(false);

  const [reviewLimit, setReviewLimit] =
    useState(PAGE_SIZE);

  const appliedFilters = useRef({
    ...DEFAULT_FILTERS,
  });

  const requestVersion = useRef(0);

  const filtersChanged =
    JSON.stringify(filters) !==
    JSON.stringify(
      appliedFilters.current
    );

  // ========================================
  // LOAD DASHBOARD
  // ========================================

  const loadDashboard = useCallback(
    async (
      options = appliedFilters.current,
      refresh = false
    ) => {
      const request =
        ++requestVersion.current;

      const isCurrent = () =>
        request ===
        requestVersion.current;

      if (refresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      try {
        const session =
          await getSession();

        if (!isCurrent()) {
          return;
        }

        if (
          session?.role !== "admin"
        ) {
          setAuthorized(false);
          setDashboard(null);
          return;
        }

        setAuthorized(true);

        const result =
          await getFeedbackDashboard(
            options
          );

        if (!isCurrent()) {
          return;
        }

        appliedFilters.current = {
          ...options,
        };

        setDashboard(result);
        setReviewLimit(PAGE_SIZE);
      } catch (err) {
        if (!isCurrent()) {
          return;
        }

        setDashboard(null);

        setError(
          err?.message ||
            "Unable to load customer feedback."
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

  // ========================================
  // REFRESH ON SCREEN FOCUS
  // ========================================

  useFocusEffect(
    useCallback(() => {
      loadDashboard(
        appliedFilters.current
      );

      return () => {
        requestVersion.current += 1;
      };
    }, [loadDashboard])
  );

  // ========================================
  // FILTER HANDLERS
  // ========================================

  function updateFilter(key, value) {
    setFilters((previous) => ({
      ...previous,
      [key]: value,
    }));
  }

  function applyFilters() {
    if (loading || refreshing) {
      return;
    }

    loadDashboard({ ...filters });
  }

  function resetFilters() {
    if (loading || refreshing) {
      return;
    }

    const defaults = {
      ...DEFAULT_FILTERS,
    };

    setFilters(defaults);
    loadDashboard(defaults);
  }

  function refreshDashboard() {
    loadDashboard(
      appliedFilters.current,
      true
    );
  }

  function viewReviews() {
    setSection("Reviews");
    setReviewLimit(PAGE_SIZE);
  }

  // ========================================
  // ACCESS CONTROL
  // ========================================

  if (loading && !dashboard) {
    return (
      <LoadingState
        title="Loading customer feedback..."
        description="Preparing customer satisfaction information."
        fullScreen
      />
    );
  }

  if (!authorized) {
    return (
      <View style={styles.centerScreen}>
        <View style={styles.accessIcon}>
          <Ionicons
            name="lock-closed-outline"
            size={37}
            color={C.blue}
          />
        </View>

        <Text style={styles.accessTitle}>
          {error
            ? "Unable to Verify Access"
            : "Administrator Access Required"}
        </Text>

        <Text style={styles.accessDescription}>
          {error ||
            "Customer feedback analytics are available only to authorized administrators."}
        </Text>

        {error && (
          <Pressable
            style={styles.outlineButton}
            onPress={() =>
              loadDashboard(
                appliedFilters.current
              )
            }
          >
            <Text style={styles.outlineButtonText}>
              Try Again
            </Text>
          </Pressable>
        )}

        <Pressable
          style={styles.primaryButton}
          onPress={() =>
            router.replace("/login")
          }
        >
          <Text style={styles.primaryButtonText}>
            Go to Login
          </Text>
        </Pressable>
      </View>
    );
  }

  // ========================================
  // RENDER SELECTED SECTION
  // ========================================

  function renderSection() {
    if (!dashboard) {
      return null;
    }

    switch (section) {
      case "Services":
        return (
          <ServiceAnalytics
            services={
              dashboard.serviceAnalytics
            }
          />
        );

      case "Trends":
        return (
          <MonthlyTrends
            trend={dashboard.monthlyTrend}
          />
        );

      case "Reviews":
        return (
          <Reviews
            records={dashboard.feedback}
            limit={reviewLimit}
            onLoadMore={() =>
              setReviewLimit(
                (previous) =>
                  previous + PAGE_SIZE
              )
            }
          />
        );

      case "Overview":
      default:
        return (
          <Overview
            dashboard={dashboard}
            onViewReviews={viewReviews}
          />
        );
    }
  }

  // ========================================
  // MAIN SCREEN
  // ========================================

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={
          styles.content
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refreshDashboard}
            colors={[C.blue]}
            tintColor={C.blue}
          />
        }
      >
        <BackButton />

        <DashboardHeader
          summary={dashboard?.summary}
          period={
            appliedFilters.current.period
          }
        />

        {/* FILTERS */}

        <View style={styles.section}>
          <Pressable
            style={styles.filterHeader}
            onPress={() =>
              setShowFilters(
                (previous) => !previous
              )
            }
            accessibilityRole="button"
            accessibilityState={{
              expanded: showFilters,
            }}
          >
            <View style={styles.sectionIcon}>
              <Ionicons
                name="options-outline"
                size={22}
                color={C.blue}
              />
            </View>

            <View style={styles.flex}>
              <Text style={styles.sectionTitle}>
                Feedback Filters
              </Text>

              <Text style={styles.sectionDescription}>
                Search and refine customer reviews.
              </Text>
            </View>

            <Ionicons
              name={
                showFilters
                  ? "chevron-up"
                  : "chevron-down"
              }
              size={21}
              color={C.blue}
            />
          </Pressable>

          <Text style={styles.filterLabel}>
            Reporting Period
          </Text>

          <Chips
            options={FEEDBACK_PERIODS}
            selected={filters.period}
            onSelect={(value) =>
              updateFilter(
                "period",
                value
              )
            }
          />

          {showFilters && (
            <>
              <Text style={styles.filterLabel}>
                Search Feedback
              </Text>

              <View style={styles.searchBox}>
                <Ionicons
                  name="search-outline"
                  size={21}
                  color={C.muted}
                />

                <TextInput
                  value={filters.search}
                  accessibilityLabel="Search customer feedback"
                  onChangeText={(value) =>
                    updateFilter(
                      "search",
                      value
                    )
                  }
                  placeholder="Customer, order, service or comment"
                  placeholderTextColor="#94A3B8"
                  style={styles.searchInput}
                  autoCorrect={false}
                />

                {!!filters.search && (
                  <Pressable
                    accessibilityLabel="Clear search"
                    onPress={() =>
                      updateFilter(
                        "search",
                        ""
                      )
                    }
                  >
                    <Ionicons
                      name="close-circle"
                      size={20}
                      color={C.muted}
                    />
                  </Pressable>
                )}
              </View>

              <Text style={styles.filterLabel}>
                Star Rating
              </Text>

              <Chips
                options={
                  getFeedbackRatingOptions()
                }
                selected={filters.rating}
                onSelect={(value) =>
                  updateFilter(
                    "rating",
                    value
                  )
                }
              />

              <Text style={styles.filterLabel}>
                Satisfaction Category
              </Text>

              <Chips
                options={
                  getFeedbackCategoryOptions()
                }
                selected={filters.category}
                onSelect={(value) =>
                  updateFilter(
                    "category",
                    value
                  )
                }
              />

              <Text style={styles.filterLabel}>
                Sort Reviews
              </Text>

              <Chips
                options={
                  FEEDBACK_SORT_OPTIONS
                }
                selected={filters.sortBy}
                onSelect={(value) =>
                  updateFilter(
                    "sortBy",
                    value
                  )
                }
              />

              <Pressable
                style={styles.checkboxRow}
                accessibilityRole="checkbox"
                accessibilityState={{
                  checked:
                    filters.commentsOnly,
                }}
                onPress={() =>
                  updateFilter(
                    "commentsOnly",
                    !filters.commentsOnly
                  )
                }
              >
                <Ionicons
                  name={
                    filters.commentsOnly
                      ? "checkbox"
                      : "square-outline"
                  }
                  size={24}
                  color={C.blue}
                />

                <View style={styles.flex}>
                  <Text style={styles.checkboxLabel}>
                    Written Comments Only
                  </Text>

                  <Text style={styles.smallText}>
                    Hide ratings without comments.
                  </Text>
                </View>
              </Pressable>
            </>
          )}

          {filtersChanged && (
            <Notice
              warning
              message="You have unapplied filter changes. Select Apply Filters to update the dashboard."
            />
          )}

          <View style={styles.filterActions}>
            <Pressable
              disabled={loading || refreshing}
              onPress={applyFilters}
              style={[
                styles.primaryButton,
                styles.flex,
                (loading || refreshing) &&
                  styles.disabled,
              ]}
            >
              <Ionicons
                name="filter-outline"
                size={19}
                color={C.white}
              />

              <Text style={styles.primaryButtonText}>
                Apply Filters
              </Text>
            </Pressable>

            <Pressable
              disabled={loading || refreshing}
              onPress={resetFilters}
              style={[
                styles.resetButton,
                (loading || refreshing) &&
                  styles.disabled,
              ]}
            >
              <Ionicons
                name="refresh-outline"
                size={19}
                color={C.blue}
              />

              <Text style={styles.outlineButtonText}>
                Reset
              </Text>
            </Pressable>
          </View>
        </View>

        {/* ERROR STATE */}

        {!!error && (
          <View style={styles.errorCard}>
            <Ionicons
              name="alert-circle-outline"
              size={26}
              color={C.red}
            />

            <Text style={styles.errorTitle}>
              Unable to Load Feedback
            </Text>

            <Text style={styles.errorText}>
              {error}
            </Text>

            <Pressable
              style={styles.outlineButton}
              onPress={() =>
                loadDashboard(
                  appliedFilters.current
                )
              }
            >
              <Text style={styles.outlineButtonText}>
                Try Again
              </Text>
            </Pressable>
          </View>
        )}

        {/* DASHBOARD CONTENT */}

        {loading ? (
          <LoadingState
            title="Updating feedback analytics..."
            description="Retrieving feedback for the selected filters."
            bordered
            style={styles.loadingCard}
          />
        ) : dashboard ? (
          <>
            <View style={styles.sectionTabs}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={
                  styles.tabContent
                }
              >
                {SECTIONS.map((item) => (
                  <Pressable
                    key={item}
                    accessibilityRole="tab"
                    accessibilityState={{
                      selected:
                        section === item,
                    }}
                    onPress={() =>
                      setSection(item)
                    }
                    style={[
                      styles.tab,
                      section === item &&
                        styles.activeTab,
                    ]}
                  >
                    <Text
                      style={[
                        styles.tabText,
                        section === item &&
                          styles.activeTabText,
                      ]}
                    >
                      {item}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>

            {renderSection()}

            <Section
              title="Feedback Information"
              icon="information-circle-outline"
            >
              <DetailRow
                label="Total Stored Reviews"
                value={count(
                  dashboard.totalStoredFeedback
                )}
              />

              <DetailRow
                label="Filtered Reviews"
                value={count(
                  dashboard.totalFilteredFeedback
                )}
              />

              <DetailRow
                label="Last Updated"
                value={formatFeedbackDateTime(
                  dashboard.generatedAt
                )}
              />

              <Notice
                message="Feedback is collected from completed laundry orders. Customer ratings and comments are stored locally and are intended for internal service improvement."
              />

              <Notice
                message="Customer satisfaction is measured using the percentage of four-star and five-star reviews. Results represent submitted feedback, not necessarily all customers."
              />
            </Section>
          </>
        ) : null}

        {/* FOOTER */}

        <View style={styles.footer}>
          <Ionicons
            name="shield-checkmark-outline"
            size={21}
            color={C.muted}
          />

          <Text style={styles.footerTitle}>
            Administrator Only
          </Text>

          <Text style={styles.footerText}>
            Customer feedback records are
            confidential business information.
          </Text>

          <Text style={styles.poweredBy}>
            Powered by WashTrack
          </Text>
        </View>
      </ScrollView>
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
    padding: 16,
    paddingTop: 20,
    paddingBottom: 40,
  },

  flex: {
    flex: 1,
  },

  centerScreen: {
    flex: 1,
    backgroundColor: C.bg,
    justifyContent: "center",
    alignItems: "center",
    padding: 28,
    gap: 15,
  },

  hero: {
    backgroundColor: C.blue,
    borderRadius: 22,
    padding: 21,
    marginTop: 10,
    marginBottom: 16,
  },

  heroTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },

  brand: {
    color: "#BFDBFE",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 2,
  },

  heroTitle: {
    color: C.white,
    fontSize: 25,
    fontWeight: "800",
    marginTop: 8,
  },

  heroDescription: {
    color: "#DBEAFE",
    fontSize: 12,
    lineHeight: 19,
    marginTop: 6,
  },

  heroIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: "#FFFFFF25",
    alignItems: "center",
    justifyContent: "center",
  },

  heroDivider: {
    height: 1,
    backgroundColor: "#FFFFFF40",
    marginVertical: 20,
  },

  heroCaption: {
    color: "#DBEAFE",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
  },

  heroRatingRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 7,
    marginVertical: 8,
  },

  heroRating: {
    fontSize: 46,
    fontWeight: "800",
    color: C.white,
  },

  heroRatingMax: {
    fontSize: 20,
    color: "#DBEAFE",
    fontWeight: "600",
  },

  heroReviewCount: {
    color: C.white,
    fontSize: 12,
    marginTop: 10,
  },

  heroPeriod: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "#FFFFFF25",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    marginTop: 16,
  },

  heroPeriodText: {
    color: C.white,
    fontSize: 12,
    fontWeight: "700",
  },

  stars: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },

  section: {
    backgroundColor: themeColors.surface,
    borderRadius: themeRadius.lg,
    borderWidth: 1,
    borderColor: themeColors.border,
    padding: 16,
    marginBottom: 15,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    marginBottom: 18,
  },

  sectionIcon: {
    width: 43,
    height: 43,
    borderRadius: 12,
    backgroundColor: C.blueLight,
    justifyContent: "center",
    alignItems: "center",
  },

  sectionTitle: {
    color: C.dark,
    fontSize: 16,
    fontWeight: "800",
  },

  sectionDescription: {
    color: C.muted,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 4,
  },

  filterHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    marginBottom: 8,
  },

  filterLabel: {
    fontSize: 12,
    fontWeight: "800",
    color: C.dark,
    marginTop: 15,
    marginBottom: 10,
  },

  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
    marginBottom: 10,
  },

  chip: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 20,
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
    fontSize: 11,
    fontWeight: "700",
  },

  activeChipText: {
    color: C.white,
  },

  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 47,
  },

  searchInput: {
    minHeight: themeSizes.touchTarget,
    minWidth: 0,
    flex: 1,
    fontSize: 13,
    color: C.dark,
    paddingVertical: 12,
  },

  checkboxRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 14,
  },

  checkboxLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: C.dark,
  },

  filterActions: {
    flexDirection: "row",
    gap: 9,
    marginTop: 12,
  },

  primaryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    minHeight: 46,
    backgroundColor: C.blue,
    borderRadius: 11,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },

  primaryButtonText: {
    color: C.white,
    fontSize: 13,
    fontWeight: "800",
  },

  resetButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 13,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: C.blue,
  },

  outlineButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    minHeight: 43,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: C.blue,
    padding: 11,
    marginTop: 10,
  },

  outlineButtonText: {
    color: C.blue,
    fontSize: 12,
    fontWeight: "800",
  },

  disabled: {
    opacity: 0.5,
  },

  sectionTabs: {
    marginBottom: 15,
  },

  tabContent: {
    gap: 8,
    paddingVertical: 3,
  },

  tab: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 11,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
  },

  activeTab: {
    backgroundColor: C.blue,
    borderColor: C.blue,
  },

  tabText: {
    color: C.muted,
    fontSize: 12,
    fontWeight: "800",
  },

  activeTabText: {
    color: C.white,
  },

  metrics: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 11,
    marginBottom: 15,
  },

  metric: {
    width: "48.5%",
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 15,
    padding: 14,
  },

  metricIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },

  metricValue: {
    fontSize: 24,
    fontWeight: "800",
  },

  metricLabel: {
    fontSize: 12,
    color: C.dark,
    fontWeight: "700",
    marginTop: 5,
  },

  metricDescription: {
    fontSize: 10,
    color: C.muted,
    lineHeight: 15,
    marginTop: 4,
  },

  distribution: {
    gap: 14,
    marginBottom: 16,
  },

  distributionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  distributionLabel: {
    width: 12,
    fontSize: 13,
    fontWeight: "700",
    color: C.dark,
  },

  progressTrack: {
    flex: 1,
    minHeight: 9,
    height: 9,
    backgroundColor: C.grayLight,
    borderRadius: 10,
    overflow: "hidden",
  },

  progressFill: {
    height: 9,
    borderRadius: 10,
  },

  distributionCount: {
    width: 27,
    textAlign: "right",
    fontSize: 12,
    color: C.dark,
    fontWeight: "700",
  },

  distributionPercent: {
    width: 48,
    textAlign: "right",
    fontSize: 11,
    color: C.muted,
  },

  detailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.grayLight,
  },

  detailLabel: {
    flex: 1,
    color: C.muted,
    fontSize: 12,
    lineHeight: 18,
  },

  detailValue: {
    flex: 1.2,
    textAlign: "right",
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 18,
  },

  sentimentItem: {
    marginBottom: 17,
    gap: 9,
  },

  spaceBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },

  sentimentLabel: {
    fontSize: 14,
    fontWeight: "800",
  },

  sentimentValue: {
    fontSize: 13,
    fontWeight: "800",
  },

  smallText: {
    fontSize: 11,
    color: C.muted,
    lineHeight: 17,
  },

  participationHero: {
    backgroundColor: C.bg,
    borderRadius: 14,
    padding: 18,
    alignItems: "center",
    marginBottom: 14,
  },

  participationValue: {
    fontSize: 33,
    color: C.blue,
    fontWeight: "800",
  },

  participationLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: C.muted,
    marginTop: 5,
  },

  feedbackCard: {
    borderWidth: 1,
    borderColor: themeColors.borderLight,
    borderRadius: themeRadius.md,
    padding: 13,
    marginBottom: 12,
    backgroundColor: themeColors.surface,
  },

  feedbackHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  avatar: {
    width: 43,
    height: 43,
    borderRadius: 22,
    backgroundColor: C.blueLight,
    alignItems: "center",
    justifyContent: "center",
  },

  avatarText: {
    color: C.blue,
    fontSize: 17,
    fontWeight: "800",
  },

  customerName: {
    fontSize: 14,
    fontWeight: "800",
    color: C.dark,
  },

  feedbackMeta: {
    fontSize: 11,
    color: C.muted,
    marginTop: 3,
    lineHeight: 16,
  },

  feedbackScore: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },

  feedbackRating: {
    fontSize: 17,
    fontWeight: "800",
    color: C.dark,
  },

  feedbackRatingRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginVertical: 13,
  },

  categoryBadge: {
    borderRadius: 15,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },

  categoryText: {
    fontSize: 10,
    fontWeight: "800",
  },

  commentBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    backgroundColor: C.bg,
    padding: 12,
    borderRadius: 10,
  },

  commentText: {
    flex: 1,
    color: C.dark,
    fontSize: 13,
    lineHeight: 21,
  },

  noComment: {
    color: C.muted,
    fontSize: 12,
    fontStyle: "italic",
    paddingVertical: 8,
  },

  feedbackFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 12,
  },

  feedbackDate: {
    color: C.muted,
    fontSize: 11,
    flexShrink: 1,
  },

  expandButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 12,
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: C.grayLight,
  },

  expandText: {
    color: C.blue,
    fontSize: 12,
    fontWeight: "700",
  },

  expandedDetails: {
    marginTop: 10,
  },

  serviceCard: {
    backgroundColor: themeColors.surfaceSecondary,
    borderWidth: 1,
    borderColor: themeColors.borderLight,
    borderRadius: themeRadius.md,
    padding: 14,
    marginBottom: 12,
    gap: 10,
  },

  serviceHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  serviceName: {
    fontSize: 14,
    fontWeight: "800",
    color: C.dark,
  },

  serviceScore: {
    fontSize: 23,
    fontWeight: "800",
    color: C.blue,
  },

  serviceStats: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingVertical: 12,
    backgroundColor: C.white,
    borderRadius: 11,
  },

  serviceStat: {
    flex: 1,
    alignItems: "center",
    gap: 4,
  },

  serviceStatValue: {
    fontSize: 19,
    fontWeight: "800",
  },

  chartContent: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingTop: 10,
    paddingBottom: 15,
  },

  chartAxis: {
    height: 175,
    justifyContent: "space-between",
    paddingRight: 4,
  },

  axisLabel: {
    color: C.muted,
    fontSize: 10,
  },

  chartColumn: {
    width: 66,
    alignItems: "center",
  },

  chartTrack: {
    width: 38,
    height: 175,
    backgroundColor: C.grayLight,
    borderRadius: 7,
    justifyContent: "flex-end",
    overflow: "hidden",
  },

  chartBar: {
    backgroundColor: C.blue,
    borderTopLeftRadius: 7,
    borderTopRightRadius: 7,
    alignItems: "center",
    paddingTop: 6,
  },

  chartValue: {
    color: C.white,
    fontSize: 11,
    fontWeight: "800",
  },

  chartLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: C.dark,
    textAlign: "center",
    marginTop: 8,
  },

  chartCount: {
    fontSize: 9,
    color: C.muted,
    textAlign: "center",
    marginTop: 3,
  },

  trendCard: {
    borderWidth: 1,
    borderColor: themeColors.borderLight,
    borderRadius: themeRadius.md,
    padding: 13,
    marginBottom: 11,
  },

  notice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    padding: 12,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
    marginTop: 12,
  },

  noticeText: {
    flex: 1,
    color: C.blue,
    fontSize: 11,
    lineHeight: 18,
  },

  empty: {
    alignItems: "center",
    paddingVertical: 25,
    paddingHorizontal: 10,
    gap: 10,
  },

  emptyIcon: {
    width: 65,
    height: 65,
    borderRadius: 33,
    backgroundColor: C.grayLight,
    justifyContent: "center",
    alignItems: "center",
  },

  emptyTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: C.dark,
    textAlign: "center",
  },

  emptyText: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 19,
    textAlign: "center",
  },

  loadingCard: {
    backgroundColor: themeColors.surface,
    borderRadius: themeRadius.lg,
    padding: 25,
    alignItems: "center",
    gap: 10,
  },

  loadingText: {
    color: C.muted,
    fontSize: 13,
    textAlign: "center",
  },

  errorCard: {
    backgroundColor: C.redLight,
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: 14,
    padding: 16,
    gap: 9,
    marginBottom: 15,
  },

  errorTitle: {
    color: C.red,
    fontSize: 15,
    fontWeight: "800",
  },

  errorText: {
    color: C.red,
    fontSize: 12,
    lineHeight: 19,
  },

  accessIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: C.blueLight,
    alignItems: "center",
    justifyContent: "center",
  },

  accessTitle: {
    color: C.dark,
    fontSize: 20,
    fontWeight: "800",
    textAlign: "center",
  },

  accessDescription: {
    color: C.muted,
    fontSize: 13,
    lineHeight: 21,
    textAlign: "center",
  },

  paginationText: {
    color: C.muted,
    fontSize: 11,
    textAlign: "center",
    marginTop: 10,
  },

  footer: {
    alignItems: "center",
    paddingVertical: 22,
    gap: 6,
  },

  footerTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: C.muted,
  },

  footerText: {
    color: C.muted,
    fontSize: 11,
    textAlign: "center",
    lineHeight: 17,
  },

  poweredBy: {
    color: C.blue,
    fontSize: 12,
    fontWeight: "800",
    marginTop: 8,
  },
});
