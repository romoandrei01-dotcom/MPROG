
import Ionicons from "@expo/vector-icons/Ionicons";
import {
    useCallback,
    useEffect,
    useRef,
    useState,
} from "react";

import {
    ActivityIndicator,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

import {
    canSubmitFeedback,
    formatFeedbackDateTime,
    getFeedbackRatingInfo,
    MAX_FEEDBACK_LENGTH,
    submitOrderFeedback,
} from "../utils/feedback";

// ========================================
// WASHTRACK THEME
// ========================================

const C = {
  blue: "#2563EB",
  blueLight: "#DBEAFE",
  bg: "#EFF6FF",
  dark: "#0F172A",
  muted: "#64748B",
  border: "#BFDBFE",
  white: "#FFFFFF",

  green: "#047857",
  greenLight: "#D1FAE5",

  amber: "#B45309",
  amberLight: "#FEF3C7",

  gold: "#EAB308",
  goldLight: "#FFFBEB",

  red: "#DC2626",
  redLight: "#FEE2E2",

  gray: "#CBD5E1",
  grayLight: "#F1F5F9",
};

const STARS = [1, 2, 3, 4, 5];

// ========================================
// RATING SELECTOR
// ========================================

function RatingStars({
  rating = 0,
  onChange,
  disabled = false,
  size = 38,
  interactive = true,
}) {
  return (
    <View style={styles.starsRow}>
      {STARS.map((value) => {
        const selected = value <= rating;

        const star = (
          <Ionicons
            name={
              selected
                ? "star"
                : "star-outline"
            }
            size={size}
            color={
              selected
                ? C.gold
                : C.gray
            }
          />
        );

        if (!interactive) {
          return (
            <View
              key={value}
              style={styles.staticStar}
            >
              {star}
            </View>
          );
        }

        return (
          <Pressable
            key={value}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityLabel={
              `Rate ${value} ${
                value === 1
                  ? "star"
                  : "stars"
              }`
            }
            accessibilityState={{
              checked: rating === value,
              disabled,
            }}
            onPress={() =>
              onChange?.(value)
            }
            style={({ pressed }) => [
              styles.starButton,

              pressed &&
                !disabled &&
                styles.starPressed,

              disabled &&
                styles.disabledStar,
            ]}
          >
            {star}
          </Pressable>
        );
      })}
    </View>
  );
}

// ========================================
// FEEDBACK SECTION HEADER
// ========================================

function FeedbackHeader({
  submitted = false,
}) {
  return (
    <View style={styles.header}>
      <View
        style={[
          styles.headerIcon,

          submitted && {
            backgroundColor:
              C.greenLight,
          },
        ]}
      >
        <Ionicons
          name={
            submitted
              ? "checkmark-circle-outline"
              : "star-outline"
          }
          size={25}
          color={
            submitted
              ? C.green
              : C.blue
          }
        />
      </View>

      <View style={styles.flex}>
        <Text style={styles.headerTitle}>
          {submitted
            ? "Your Feedback"
            : "Rate Your Experience"}
        </Text>

        <Text
          style={styles.headerDescription}
        >
          {submitted
            ? "Your submitted service review."
            : "Help us improve our laundry services."}
        </Text>
      </View>
    </View>
  );
}

// ========================================
// REUSABLE NOTICE
// ========================================

function FeedbackNotice({
  type = "info",
  title,
  message,
}) {
  const appearances = {
    info: {
      color: C.blue,
      background: C.bg,
      border: C.border,
      icon: "information-circle-outline",
    },

    success: {
      color: C.green,
      background: C.greenLight,
      border: "#A7F3D0",
      icon: "checkmark-circle-outline",
    },

    warning: {
      color: C.amber,
      background: C.amberLight,
      border: "#FDE68A",
      icon: "alert-circle-outline",
    },

    error: {
      color: C.red,
      background: C.redLight,
      border: "#FECACA",
      icon: "alert-circle-outline",
    },
  };

  const appearance =
    appearances[type] ||
    appearances.info;

  return (
    <View
      style={[
        styles.notice,

        {
          backgroundColor:
            appearance.background,

          borderColor:
            appearance.border,
        },
      ]}
    >
      <Ionicons
        name={appearance.icon}
        size={22}
        color={appearance.color}
      />

      <View style={styles.flex}>
        {!!title && (
          <Text
            style={[
              styles.noticeTitle,

              {
                color: appearance.color,
              },
            ]}
          >
            {title}
          </Text>
        )}

        {!!message && (
          <Text
            style={[
              styles.noticeMessage,

              {
                color: appearance.color,
              },
            ]}
          >
            {message}
          </Text>
        )}
      </View>
    </View>
  );
}

// ========================================
// SUBMITTED FEEDBACK DISPLAY
// ========================================

function SubmittedFeedback({
  feedback,
  justSubmitted = false,
}) {
  const ratingInfo =
    getFeedbackRatingInfo(
      feedback?.rating
    );

  return (
    <View style={styles.submittedContent}>
      <View style={styles.successIcon}>
        <Ionicons
          name="checkmark-circle"
          size={43}
          color={C.green}
        />
      </View>

      <Text style={styles.successTitle}>
        {justSubmitted
          ? "Thank You for Your Feedback!"
          : "Feedback Submitted"}
      </Text>

      <Text style={styles.successDescription}>
        Your experience helps us improve
        the quality of our laundry services.
      </Text>

      <View style={styles.ratingResult}>
        <Text style={styles.ratingCaption}>
          YOUR SERVICE RATING
        </Text>

        <RatingStars
          rating={feedback.rating}
          interactive={false}
          size={31}
        />

        <Text style={styles.ratingScore}>
          {feedback.rating}.0 / 5.0
        </Text>

        <View
          style={[
            styles.ratingBadge,

            {
              backgroundColor:
                `${ratingInfo.color}15`,
            },
          ]}
        >
          <Ionicons
            name={ratingInfo.icon}
            size={18}
            color={ratingInfo.color}
          />

          <Text
            style={[
              styles.ratingBadgeText,

              {
                color: ratingInfo.color,
              },
            ]}
          >
            {ratingInfo.label}
          </Text>
        </View>
      </View>

      {!!feedback.comment && (
        <View style={styles.commentResult}>
          <View style={styles.commentHeader}>
            <Ionicons
              name="chatbubble-ellipses-outline"
              size={19}
              color={C.blue}
            />

            <Text style={styles.commentTitle}>
              Your Comment
            </Text>
          </View>

          <Text
            style={styles.commentText}
            selectable
          >
            {feedback.comment}
          </Text>
        </View>
      )}

      <View style={styles.recordDetails}>
        <View style={styles.recordRow}>
          <Text style={styles.recordLabel}>
            Order ID
          </Text>

          <Text
            style={styles.recordValue}
            selectable
          >
            {feedback.orderId}
          </Text>
        </View>

        <View style={styles.recordRow}>
          <Text style={styles.recordLabel}>
            Service
          </Text>

          <Text style={styles.recordValue}>
            {feedback.serviceName ||
              "Laundry Service"}
          </Text>
        </View>

        <View style={styles.recordRow}>
          <Text style={styles.recordLabel}>
            Submitted
          </Text>

          <Text style={styles.recordValue}>
            {formatFeedbackDateTime(
              feedback.submittedAt
            )}
          </Text>
        </View>

        <View style={styles.recordRow}>
          <Text style={styles.recordLabel}>
            Feedback ID
          </Text>

          <Text
            style={styles.recordValue}
            selectable
          >
            {feedback.id}
          </Text>
        </View>
      </View>

      <FeedbackNotice
        type="success"
        title="Feedback Recorded"
        message="Your review has been saved successfully on this device."
      />

      <Text style={styles.footerText}>
        Submitted feedback cannot be edited
        or submitted again.
      </Text>
    </View>
  );
}

// ========================================
// MAIN ORDER FEEDBACK COMPONENT
// ========================================

export default function OrderFeedback({
  order,
  orderId,
  customerId,
  onSubmitted,
  refreshKey = 0,
  hideWhenUnavailable = false,
}) {
  const resolvedOrderId = String(
    orderId ?? order?.id ?? ""
  ).trim();

  const resolvedCustomerId = String(
    customerId ?? ""
  ).trim();

  const orderStatus = String(
    order?.status ?? ""
  );

  const orderCreatedAt = String(
    order?.createdAt ?? ""
  );

  const [loading, setLoading] =
    useState(true);

  const [eligibility, setEligibility] =
    useState(null);

  const [feedback, setFeedback] =
    useState(null);

  const [rating, setRating] =
    useState(0);

  const [comment, setComment] =
    useState("");

  const [loadError, setLoadError] =
    useState("");

  const [submitError, setSubmitError] =
    useState("");

  const [submitting, setSubmitting] =
    useState(false);

  const [
    confirmSubmission,
    setConfirmSubmission,
  ] = useState(false);

  const [
    justSubmitted,
    setJustSubmitted,
  ] = useState(false);

  const requestVersion = useRef(0);

  const submissionLock = useRef(false);

  const mountedRef = useRef(false);

  const identity = JSON.stringify([
    resolvedOrderId,
    resolvedCustomerId,
    orderCreatedAt,
  ]);

  const identityRef = useRef(identity);

  identityRef.current = identity;

  const ratingInfo =
    getFeedbackRatingInfo(rating);

  const canSubmit =
    eligibility?.canSubmit === true;

  // ========================================
  // LOAD FEEDBACK AND ELIGIBILITY
  // ========================================

  const loadFeedback = useCallback(
    async () => {
      const request =
        ++requestVersion.current;

      const isCurrent = () =>
        mountedRef.current &&
        request ===
          requestVersion.current;

      setLoading(true);
      setLoadError("");
      setEligibility(null);
      setFeedback(null);

      try {
        if (
          !resolvedOrderId ||
          !resolvedCustomerId
        ) {
          throw new Error(
            "Order ID and customer ID are required."
          );
        }

        const result =
          await canSubmitFeedback(
            resolvedOrderId,
            resolvedCustomerId
          );

        if (!isCurrent()) {
          return;
        }

        setEligibility(result);

        setFeedback(
          result.feedback || null
        );
      } catch (error) {
        if (!isCurrent()) {
          return;
        }

        setLoadError(
          error?.message ||
            "Unable to load customer feedback."
        );
      } finally {
        if (isCurrent()) {
          setLoading(false);
        }
      }
    },

    [
      resolvedOrderId,
      resolvedCustomerId,
      orderCreatedAt,
      orderStatus,
      refreshKey,
    ]
  );

  // ========================================
  // COMPONENT LIFECYCLE
  // ========================================

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      requestVersion.current += 1;
    };
  }, []);

  // Reset the form when the customer
  // or selected order changes.

  useEffect(() => {
    setRating(0);
    setComment("");
    setSubmitError("");
    setConfirmSubmission(false);
    setJustSubmitted(false);
  }, [identity]);

  // Reload eligibility when the
  // order status or refresh key changes.

  useEffect(() => {
    loadFeedback();

    return () => {
      requestVersion.current += 1;
    };
  }, [loadFeedback]);

  // ========================================
  // SELECT RATING
  // ========================================

  function handleRatingChange(value) {
    if (
      submitting ||
      submissionLock.current
    ) {
      return;
    }

    setRating(value);
    setSubmitError("");
    setConfirmSubmission(false);
  }

  // ========================================
  // UPDATE COMMENT
  // ========================================

  function handleCommentChange(value) {
    if (
      submitting ||
      submissionLock.current
    ) {
      return;
    }

    setComment(
      String(value).slice(
        0,
        MAX_FEEDBACK_LENGTH
      )
    );

    setSubmitError("");
    setConfirmSubmission(false);
  }

  // ========================================
  // REQUEST SUBMISSION CONFIRMATION
  // ========================================

  function requestSubmission() {
    if (
      submitting ||
      submissionLock.current
    ) {
      return;
    }

    setSubmitError("");

    if (!canSubmit) {
      setSubmitError(
        "This order is not eligible for feedback."
      );

      return;
    }

    if (
      !Number.isInteger(rating) ||
      rating < 1 ||
      rating > 5
    ) {
      setSubmitError(
        "Please select a rating from 1 to 5 stars."
      );

      return;
    }

    if (
      comment.trim().length >
      MAX_FEEDBACK_LENGTH
    ) {
      setSubmitError(
        `Feedback must not exceed ${MAX_FEEDBACK_LENGTH} characters.`
      );

      return;
    }

    setConfirmSubmission(true);
  }

  // ========================================
  // SUBMIT CUSTOMER FEEDBACK
  // ========================================

  async function handleSubmit() {
    if (
      submitting ||
      submissionLock.current ||
      !canSubmit ||
      !confirmSubmission
    ) {
      return;
    }

    if (
      !Number.isInteger(rating) ||
      rating < 1 ||
      rating > 5
    ) {
      setSubmitError(
        "Please select a valid rating."
      );

      setConfirmSubmission(false);

      return;
    }

    submissionLock.current = true;

    const submissionIdentity = identity;

    const isCurrent = () =>
      mountedRef.current &&
      identityRef.current ===
        submissionIdentity;

    setSubmitting(true);
    setSubmitError("");

    // Invalidate older feedback requests.

    requestVersion.current += 1;

    try {
      const result =
        await submitOrderFeedback({
          orderId: resolvedOrderId,

          customerId:
            resolvedCustomerId,

          rating,

          comment: comment.trim(),
        });

      if (
        !result?.success ||
        !result.feedback
      ) {
        throw new Error(
          result?.message ||
            "Unable to submit feedback."
        );
      }

      if (!isCurrent()) {
        return;
      }

      setFeedback(result.feedback);

      setEligibility({
        canSubmit: false,

        reason:
          "Feedback has already been submitted.",

        hasFeedback: true,

        feedback: result.feedback,

        isCompleted: true,

        orderId: resolvedOrderId,

        customerId:
          resolvedCustomerId,
      });

      setLoading(false);
      setJustSubmitted(true);
      setConfirmSubmission(false);
      setRating(0);
      setComment("");

      // Notify the parent screen without
      // treating callback errors as
      // failed feedback submissions.

      if (
        typeof onSubmitted === "function"
      ) {
        try {
          await onSubmitted(
            result.feedback
          );
        } catch (callbackError) {
          console.warn(
            "Feedback callback failed:",
            callbackError
          );
        }
      }
    } catch (error) {
      if (!isCurrent()) {
        return;
      }

      setSubmitError(
        error?.message ||
          "Unable to submit feedback. Please try again."
      );

      setConfirmSubmission(false);

      // Check whether another submission
      // has already saved feedback.

      try {
        const latest =
          await canSubmitFeedback(
            resolvedOrderId,
            resolvedCustomerId
          );

        if (!isCurrent()) {
          return;
        }

        setEligibility(latest);

        if (latest.feedback) {
          setFeedback(latest.feedback);
          setSubmitError("");
        }
      } catch {
        // Retain the original submission
        // error if revalidation fails.
      }

      if (isCurrent()) {
        setLoading(false);
      }
    } finally {
      submissionLock.current = false;

      if (mountedRef.current) {
        setSubmitting(false);
      }
    }
  }

  // ========================================
  // HIDE INVALID ORDER CONTEXT
  // ========================================

  if (
    !resolvedOrderId ||
    !resolvedCustomerId
  ) {
    return null;
  }

  // ========================================
  // OPTIONAL HIDE FOR INELIGIBLE ORDERS
  // ========================================

  if (
    hideWhenUnavailable &&
    !loading &&
    !loadError &&
    !feedback &&
    !canSubmit
  ) {
    return null;
  }

  // ========================================
  // LOADING STATE
  // ========================================

  if (loading) {
    return (
      <View style={styles.card}>
        <FeedbackHeader />

        <View style={styles.loadingContent}>
          <ActivityIndicator
            size="small"
            color={C.blue}
          />

          <Text style={styles.loadingText}>
            Checking feedback availability...
          </Text>
        </View>
      </View>
    );
  }

  // ========================================
  // ERROR STATE
  // ========================================

  if (loadError) {
    return (
      <View style={styles.card}>
        <FeedbackHeader />

        <FeedbackNotice
          type="error"
          title="Feedback Unavailable"
          message={loadError}
        />

        <Pressable
          disabled={submitting}
          onPress={loadFeedback}
          style={styles.retryButton}
          accessibilityRole="button"
        >
          <Ionicons
            name="refresh-outline"
            size={20}
            color={C.blue}
          />

          <Text style={styles.retryText}>
            Try Again
          </Text>
        </Pressable>
      </View>
    );
  }

  // ========================================
  // EXISTING SUBMITTED FEEDBACK
  // ========================================

  if (feedback) {
    return (
      <View style={styles.card}>
        <FeedbackHeader submitted />

        <SubmittedFeedback
          feedback={feedback}
          justSubmitted={justSubmitted}
        />
      </View>
    );
  }

  // ========================================
  // ORDER NOT YET COMPLETED
  // ========================================

  if (!canSubmit) {
    return (
      <View style={styles.card}>
        <FeedbackHeader />

        <View style={styles.lockedContent}>
          <View style={styles.lockedIcon}>
            <Ionicons
              name="lock-closed-outline"
              size={29}
              color={C.muted}
            />
          </View>

          <Text style={styles.lockedTitle}>
            Feedback Available After Completion
          </Text>

          <Text
            style={styles.lockedDescription}
          >
            Once your laundry order has
            been completed, you can rate
            your experience and share
            your feedback.
          </Text>
        </View>

        <FeedbackNotice
          title="Order Completion Required"
          message={
            eligibility?.reason ||
            "Please wait until your order is completed."
          }
        />
      </View>
    );
  }

  // ========================================
  // CUSTOMER FEEDBACK FORM
  // ========================================

  return (
    <View style={styles.card}>
      <FeedbackHeader />

      <View style={styles.completedBanner}>
        <Ionicons
          name="checkmark-circle"
          size={23}
          color={C.green}
        />

        <View style={styles.flex}>
          <Text
            style={styles.completedTitle}
          >
            Order Completed
          </Text>

          <Text
            style={
              styles.completedDescription
            }
          >
            Your order is eligible
            for customer feedback.
          </Text>
        </View>
      </View>

      <View style={styles.questionSection}>
        <Text style={styles.questionTitle}>
          How was your laundry experience?
        </Text>

        <Text
          style={styles.questionDescription}
        >
          Select a rating that best
          describes your experience.
        </Text>

        <RatingStars
          rating={rating}
          onChange={handleRatingChange}
          disabled={submitting}
        />

        {rating > 0 ? (
          <View
            style={[
              styles.ratingBadge,

              {
                backgroundColor:
                  `${ratingInfo.color}15`,
              },
            ]}
          >
            <Ionicons
              name={ratingInfo.icon}
              size={20}
              color={ratingInfo.color}
            />

            <Text
              style={[
                styles.ratingBadgeText,

                {
                  color: ratingInfo.color,
                },
              ]}
            >
              {ratingInfo.label}
            </Text>
          </View>
        ) : (
          <Text style={styles.ratingHint}>
            Tap a star to rate
          </Text>
        )}
      </View>

      <View style={styles.ratingScale}>
        <Text style={styles.scaleLabel}>
          Very Dissatisfied
        </Text>

        <Text style={styles.scaleLabel}>
          Very Satisfied
        </Text>
      </View>

      <View style={styles.divider} />

      <View style={styles.commentSection}>
        <View style={styles.labelRow}>
          <Text style={styles.inputLabel}>
            Additional Feedback
          </Text>

          <Text style={styles.optionalLabel}>
            Optional
          </Text>
        </View>

        <Text
          style={styles.inputDescription}
        >
          Tell us what you liked or
          how we can improve our services.
        </Text>

        <TextInput
          value={comment}
          onChangeText={
            handleCommentChange
          }
          editable={!submitting}
          placeholder="Share your laundry experience..."
          placeholderTextColor="#94A3B8"
          multiline
          numberOfLines={5}
          maxLength={
            MAX_FEEDBACK_LENGTH
          }
          textAlignVertical="top"
          accessibilityLabel={
            "Additional customer feedback"
          }
          style={[
            styles.commentInput,

            submitting &&
              styles.disabledInput,
          ]}
        />

        <Text
          style={[
            styles.characterCount,

            comment.length >=
              MAX_FEEDBACK_LENGTH && {
                color: C.amber,
              },
          ]}
        >
          {comment.length}/
          {MAX_FEEDBACK_LENGTH}
        </Text>
      </View>

      {!!submitError && (
        <FeedbackNotice
          type="error"
          title="Unable to Submit Feedback"
          message={submitError}
        />
      )}

      {confirmSubmission ? (
        <View
          style={styles.confirmationBox}
        >
          <View
            style={
              styles.confirmationHeader
            }
          >
            <Ionicons
              name="help-circle-outline"
              size={25}
              color={C.amber}
            />

            <View style={styles.flex}>
              <Text
                style={
                  styles.confirmationTitle
                }
              >
                Confirm Your Feedback
              </Text>

              <Text
                style={
                  styles.confirmationMessage
                }
              >
                You are about to submit
                a {rating}-star rating.
                Your feedback cannot be
                changed after submission.
              </Text>
            </View>
          </View>

          <View
            style={styles.confirmationActions}
          >
            <Pressable
              disabled={submitting}
              accessibilityRole="button"
              onPress={() =>
                setConfirmSubmission(false)
              }
              style={[
                styles.cancelButton,

                submitting &&
                  styles.disabledButton,
              ]}
            >
              <Text style={styles.cancelText}>
                Cancel
              </Text>
            </Pressable>

            <Pressable
              disabled={submitting}
              accessibilityRole="button"
              onPress={handleSubmit}
              style={[
                styles.confirmButton,

                submitting &&
                  styles.disabledButton,
              ]}
            >
              {submitting ? (
                <ActivityIndicator
                  size="small"
                  color={C.white}
                />
              ) : (
                <Ionicons
                  name="checkmark"
                  size={20}
                  color={C.white}
                />
              )}

              <Text
                style={styles.confirmText}
              >
                {submitting
                  ? "Submitting..."
                  : "Confirm"}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <Pressable
          disabled={
            rating === 0 ||
            submitting
          }
          accessibilityRole="button"
          accessibilityState={{
            disabled:
              rating === 0 ||
              submitting,
          }}
          onPress={requestSubmission}
          style={({ pressed }) => [
            styles.submitButton,

            (
              rating === 0 ||
              submitting
            ) &&
              styles.disabledButton,

            pressed &&
              rating > 0 &&
              !submitting &&
              styles.buttonPressed,
          ]}
        >
          {submitting ? (
            <ActivityIndicator
              size="small"
              color={C.white}
            />
          ) : (
            <Ionicons
              name="send-outline"
              size={21}
              color={C.white}
            />
          )}

          <Text
            style={styles.submitButtonText}
          >
            {submitting
              ? "Submitting Feedback..."
              : "Submit Feedback"}
          </Text>
        </Pressable>
      )}

      <View style={styles.footerNotice}>
        <Ionicons
          name="information-circle-outline"
          size={18}
          color={C.muted}
        />

        <Text style={styles.footerNoticeText}>
          Only one feedback submission
          is allowed per completed order.
        </Text>
      </View>

      <Text style={styles.privacyText}>
        Your rating and comments are
        intended for the laundry shop's
        service improvement.
      </Text>
    </View>
  );
}

// ========================================
// COMPONENT STYLES
// ========================================

const styles = StyleSheet.create({
  card: {
    backgroundColor: C.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.border,
    padding: 17,
    marginBottom: 15,
  },

  flex: {
    flex: 1,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 17,
  },

  headerIcon: {
    width: 47,
    height: 47,
    borderRadius: 14,
    backgroundColor: C.blueLight,
    alignItems: "center",
    justifyContent: "center",
  },

  headerTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: C.dark,
  },

  headerDescription: {
    fontSize: 12,
    color: C.muted,
    lineHeight: 18,
    marginTop: 3,
  },

  completedBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: C.greenLight,
    marginBottom: 20,
  },

  completedTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: C.green,
  },

  completedDescription: {
    fontSize: 11,
    lineHeight: 17,
    color: C.green,
    marginTop: 3,
  },

  questionSection: {
    alignItems: "center",
    paddingVertical: 8,
  },

  questionTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: C.dark,
    textAlign: "center",
    lineHeight: 24,
  },

  questionDescription: {
    fontSize: 12,
    color: C.muted,
    lineHeight: 19,
    textAlign: "center",
    marginTop: 7,
    marginBottom: 15,
  },

  starsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },

  starButton: {
    paddingHorizontal: 3,
    paddingVertical: 8,
    borderRadius: 10,
  },

  staticStar: {
    paddingHorizontal: 2,
    paddingVertical: 3,
  },

  starPressed: {
    backgroundColor: C.goldLight,
    transform: [
      {
        scale: 0.94,
      },
    ],
  },

  disabledStar: {
    opacity: 0.65,
  },

  ratingHint: {
    fontSize: 13,
    fontWeight: "600",
    color: C.muted,
    marginTop: 10,
    marginBottom: 5,
  },

  ratingBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "center",
    gap: 7,
    borderRadius: 20,
    paddingHorizontal: 13,
    paddingVertical: 8,
    marginTop: 12,
  },

  ratingBadgeText: {
    fontSize: 13,
    fontWeight: "800",
  },

  ratingScale: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 9,
    marginBottom: 15,
  },

  scaleLabel: {
    fontSize: 10,
    color: C.muted,
  },

  divider: {
    height: 1,
    backgroundColor: C.grayLight,
    marginVertical: 15,
  },

  commentSection: {
    marginBottom: 17,
  },

  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },

  inputLabel: {
    fontSize: 14,
    fontWeight: "800",
    color: C.dark,
  },

  optionalLabel: {
    fontSize: 11,
    color: C.muted,
  },

  inputDescription: {
    fontSize: 12,
    color: C.muted,
    lineHeight: 18,
    marginTop: 5,
    marginBottom: 10,
  },

  commentInput: {
    minHeight: 125,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    backgroundColor: "#F8FAFC",
    padding: 13,
    fontSize: 14,
    lineHeight: 21,
    color: C.dark,
  },

  disabledInput: {
    opacity: 0.7,
    backgroundColor: C.grayLight,
  },

  characterCount: {
    fontSize: 11,
    color: C.muted,
    textAlign: "right",
    marginTop: 7,
  },

  submitButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    minHeight: 50,
    paddingHorizontal: 15,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: C.blue,
  },

  submitButtonText: {
    fontSize: 14,
    fontWeight: "800",
    color: C.white,
  },

  disabledButton: {
    opacity: 0.5,
  },

  buttonPressed: {
    opacity: 0.85,
  },

  footerNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "center",
    gap: 6,
    marginTop: 15,
  },

  footerNoticeText: {
    flexShrink: 1,
    fontSize: 11,
    color: C.muted,
    lineHeight: 17,
  },

  privacyText: {
    fontSize: 10,
    color: C.muted,
    lineHeight: 16,
    textAlign: "center",
    marginTop: 9,
  },

  notice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 13,
  },

  noticeTitle: {
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 4,
  },

  noticeMessage: {
    fontSize: 12,
    lineHeight: 18,
  },

  loadingContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 23,
  },

  loadingText: {
    flexShrink: 1,
    fontSize: 12,
    color: C.muted,
  },

  retryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: C.blue,
    borderRadius: 11,
  },

  retryText: {
    fontSize: 13,
    fontWeight: "800",
    color: C.blue,
  },

  lockedContent: {
    alignItems: "center",
    paddingVertical: 13,
    marginBottom: 13,
  },

  lockedIcon: {
    width: 63,
    height: 63,
    borderRadius: 32,
    backgroundColor: C.grayLight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 13,
  },

  lockedTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: C.dark,
    textAlign: "center",
    lineHeight: 21,
  },

  lockedDescription: {
    fontSize: 12,
    color: C.muted,
    lineHeight: 19,
    textAlign: "center",
    marginTop: 8,
  },

  confirmationBox: {
    borderRadius: 13,
    borderWidth: 1,
    borderColor: "#FDE68A",
    backgroundColor: C.goldLight,
    padding: 13,
  },

  confirmationHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
  },

  confirmationTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: C.amber,
  },

  confirmationMessage: {
    fontSize: 12,
    lineHeight: 19,
    color: C.amber,
    marginTop: 5,
  },

  confirmationActions: {
    flexDirection: "row",
    gap: 9,
    marginTop: 15,
  },

  cancelButton: {
    flex: 1,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.white,
    padding: 10,
  },

  cancelText: {
    fontSize: 13,
    fontWeight: "700",
    color: C.muted,
  },

  confirmButton: {
    flex: 1,
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: C.blue,
    borderRadius: 10,
    padding: 10,
  },

  confirmText: {
    fontSize: 13,
    fontWeight: "800",
    color: C.white,
  },

  submittedContent: {
    alignItems: "center",
  },

  successIcon: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.greenLight,
    marginTop: 5,
    marginBottom: 15,
  },

  successTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: C.dark,
    textAlign: "center",
    lineHeight: 25,
  },

  successDescription: {
    fontSize: 12,
    color: C.muted,
    textAlign: "center",
    lineHeight: 19,
    marginTop: 7,
    marginBottom: 18,
  },

  ratingResult: {
    alignSelf: "stretch",
    alignItems: "center",
    backgroundColor: C.goldLight,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#FDE68A",
    padding: 16,
    marginBottom: 15,
  },

  ratingCaption: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
    color: C.amber,
    marginBottom: 10,
  },

  ratingScore: {
    fontSize: 24,
    fontWeight: "800",
    color: C.dark,
    marginTop: 8,
  },

  commentResult: {
    alignSelf: "stretch",
    padding: 14,
    borderRadius: 12,
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.border,
    marginBottom: 15,
  },

  commentHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginBottom: 9,
  },

  commentTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: C.blue,
  },

  commentText: {
    fontSize: 13,
    color: C.dark,
    lineHeight: 21,
  },

  recordDetails: {
    alignSelf: "stretch",
    padding: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.grayLight,
    backgroundColor: "#F8FAFC",
    marginBottom: 15,
  },

  recordRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 15,
    paddingVertical: 8,
  },

  recordLabel: {
    flex: 1,
    fontSize: 12,
    color: C.muted,
  },

  recordValue: {
    flex: 1.5,
    fontSize: 12,
    fontWeight: "700",
    color: C.dark,
    textAlign: "right",
    lineHeight: 18,
  },

  footerText: {
    fontSize: 11,
    color: C.muted,
    textAlign: "center",
    lineHeight: 17,
  },
});
