
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import {
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";

const colors = {
  primary: "#2563EB",
  background: "#EFF6FF",
  white: "#FFFFFF",
  text: "#0F172A",
  secondary: "#64748B",
  border: "#BFDBFE",
  green: "#047857",
};

// ========================================
// USER GUIDES
// ========================================

const guides = {
  // ========================================
  // CUSTOMER GUIDE
  // ========================================

  customer: {
    title: "Customer Guide",
    subtitle: "Track your laundry without signing in.",
    icon: "person-outline",

    sections: [
      {
        title: "How to Track Your Laundry",
        steps: [
          "Open WashTrack and tap Track Your Laundry.",
          "Enter the Customer ID provided by the laundry staff.",
          "Tap Track Laundry.",
          "Review your laundry orders and their current status.",
          "Tap View Details to see more information about an order.",
          "Pull down on the screen or tap the refresh icon to retrieve updated order information.",
        ],
      },

      {
        title: "Understanding Order Status",
        steps: [
          "Pending: Your laundry is waiting to be processed.",
          "Washing: Your laundry is being washed.",
          "Drying: Your laundry is being dried.",
          "Ironing: Your laundry is being ironed, when applicable.",
          "Folding: Your laundry is being folded.",
          "Ongoing: Your laundry is currently being processed.",
          "Ready for Pickup: Your laundry is ready to collect.",
          "Completed: The laundry transaction has been completed.",
        ],
      },

      {
        title: "How to View Order Details",
        steps: [
          "Track your laundry using your Customer ID.",
          "Find the laundry order you want to review.",
          "Tap View Details.",
          "Review the laundry service, weight, queue, order status, pickup schedule, and total order value.",
          "Return to the Customer Tracking screen to view your other orders.",
        ],
      },

      {
        title: "How to View Completion Photos",
        steps: [
          "Track your laundry using your Customer ID.",
          "Find an order marked Completed.",
          "Look for the Photo Proof Available section.",
          "Tap the photo or View Full Photo.",
          "Review the photo in full-screen mode.",
          "Tap the X button to close the preview.",
          "If no completion photo is available, contact the laundry staff when necessary.",
        ],
      },

      {
        title: "Pickup Schedules and Delays",
        steps: [
          "Track your laundry using your Customer ID.",
          "Check the pickup schedule displayed on your order.",
          "Open View Details for additional information.",
          "Review any delay or overdue pickup notice displayed on the order.",
          "Refresh your orders to check for updated pickup schedules.",
          "Contact the laundry staff if you need clarification.",
        ],
      },

      {
        title: "How to Access Help",
        steps: [
          "Open the Customer Tracking screen.",
          "Tap Help in the upper-right corner.",
          "Select Customer from the available user guides.",
          "Tap a topic to view its instructions.",
          "Tap Back to return to the previous screen.",
        ],
      },

      {
        title: "How to Return to the Login Screen",
        steps: [
          "Return to the Customer Tracking screen.",
          "Tap Back to Login in the upper-left corner.",
          "You will be redirected to the Login screen.",
          "Customers do not need to log out because laundry tracking does not require signing in.",
        ],
      },
    ],
  },

  // ========================================
  // STAFF GUIDE
  // ========================================

  staff: {
    title: "Staff Guide",
    subtitle: "Manage customers and laundry operations.",
    icon: "clipboard-outline",

    sections: [
      {
        title: "How to Sign In",
        steps: [
          "Open WashTrack.",
          "Enter your registered staff email and password.",
          "Tap Sign In.",
          "You will be directed to the Staff Dashboard.",
        ],
      },

      {
        title: "Understanding the Staff Dashboard",
        steps: [
          "Review the total number of laundry orders.",
          "Check the number of registered customers.",
          "Monitor pending, ongoing, ready for pickup, and completed orders.",
          "Use Quick Actions to create orders, view orders, and access customer records.",
          "Use the bottom navigation bar to access Home, Orders, New Order, Customers, and Settings.",
        ],
      },

      {
        title: "How to Manage Customers",
        steps: [
          "Tap Customers from Quick Actions or the bottom navigation bar.",
          "Register a new customer using the available form.",
          "Enter the required customer information.",
          "Save the customer record.",
          "Use the customer list to search for and manage existing records.",
          "Provide the Customer ID so the customer can track laundry orders.",
        ],
      },

      {
        title: "How to Create a Laundry Order",
        steps: [
          "Tap Create New Order from the Staff Dashboard or New Order from the bottom navigation bar.",
          "Select the customer.",
          "Select the laundry service.",
          "Enter the laundry weight and other required details.",
          "Choose the applicable queue or priority.",
          "Set the expected pickup schedule.",
          "Review the order information and pricing.",
          "Save the order.",
        ],
      },

      {
        title: "How to Update Order Status",
        steps: [
          "Tap View Orders from Quick Actions or Orders from the bottom navigation bar.",
          "Find the order using the list or search function.",
          "Open its Order Details screen.",
          "Review the current processing status.",
          "Select the applicable status update option.",
          "Confirm the change.",
          "Continue updating the order as laundry processing progresses.",
          "Mark the order as Ready for Pickup when the laundry is ready for collection.",
          "Mark the order as Completed once the transaction has been completed.",
        ],
      },

      {
        title: "How to Update Pickup Schedules",
        steps: [
          "Open Orders from the Staff Dashboard.",
          "Find and open the relevant laundry order.",
          "Select Update Pickup Schedule.",
          "Choose or enter the revised date and time.",
          "Save the updated schedule.",
          "Review the new pickup information in Order Details.",
        ],
      },

      {
        title: "How to Record Delays",
        steps: [
          "Open the relevant Order Details screen.",
          "Tap Record or Update Delay.",
          "Enter the reason for the delay.",
          "Provide a revised pickup schedule when applicable.",
          "Save the delay information.",
          "Clear the recorded delay when it has been resolved.",
        ],
      },

      {
        title: "How to Capture Completion Photos",
        steps: [
          "Open the laundry order.",
          "Update its status to Completed.",
          "Find the Photo Proof of Completion section.",
          "Tap Take Completion Photo.",
          "Allow camera access when prompted.",
          "Take a picture of the completed laundry.",
          "Confirm the photo to save it to the order.",
          "Use Retake Completion Photo if a replacement is needed.",
        ],
      },

      {
        title: "How to View Completion Photos",
        steps: [
          "Open Orders from the Staff Dashboard.",
          "Find and open a completed laundry order.",
          "Locate the Photo Proof of Completion section.",
          "Review the saved completion photo.",
          "Use the available photo preview option to inspect the image.",
        ],
      },

      {
        title: "How to Access Account Settings",
        steps: [
          "Return to the Staff Dashboard.",
          "Tap Settings in the bottom navigation bar.",
          "Review your profile and account information.",
          "Select the applicable account settings option to manage your account.",
          "Use the Change Password option if you need to update your password.",
        ],
      },

      {
        title: "How to Access the User Manual",
        steps: [
          "Return to the Staff Dashboard.",
          "Tap Settings in the bottom navigation bar.",
          "Scroll to the Help & Support section.",
          "Tap User Manual.",
          "Select Staff from the available user guides.",
          "Tap a topic to view its instructions.",
        ],
      },

      {
        title: "How to Log Out",
        steps: [
          "Return to the Staff Dashboard.",
          "Tap Settings in the bottom navigation bar.",
          "Scroll down to the bottom of the Settings screen.",
          "Tap Logout.",
          "Confirm the logout if prompted.",
          "You will be redirected to the Login screen.",
        ],
      },
    ],
  },

  // ========================================
  // ADMIN GUIDE
  // ========================================

  admin: {
    title: "Admin Guide",
    subtitle: "Oversee laundry operations and services.",
    icon: "shield-checkmark-outline",

    sections: [
      {
        title: "How to Sign In as Admin",
        steps: [
          "Open the WashTrack Login screen.",
          "Enter your administrator email and password.",
          "Tap Sign In.",
          "The Admin Dashboard will open.",
        ],
      },

      {
        title: "Understanding the Admin Dashboard",
        steps: [
          "Review the total number of laundry orders.",
          "Check the registered customer count.",
          "Monitor pending, ongoing, ready for pickup, and completed orders.",
          "Review the number of available laundry services.",
          "Use Quick Actions to create new orders and manage staff accounts.",
          "Use the bottom navigation bar to access Home, Orders, New Order, Customers, Services, Reports, and Settings.",
        ],
      },

      {
        title: "How to Manage Laundry Services",
        steps: [
          "Tap Services in the bottom navigation bar or Manage in the Laundry Services section.",
          "Review the existing laundry services.",
          "Add a new service using the available form.",
          "Enter the required service details and pricing.",
          "Save the service.",
          "Edit or delete existing services when necessary.",
        ],
      },

      {
        title: "How to Manage Staff Accounts",
        steps: [
          "Open the Admin Dashboard.",
          "Locate the Quick Actions section.",
          "Tap Manage Staff Accounts.",
          "Review the existing staff accounts.",
          "Use the available account management options to add or edit staff accounts.",
          "Save the required account changes.",
          "Provide staff members with their authorized login credentials.",
        ],
      },

      {
        title: "How to Manage Customers",
        steps: [
          "Tap Customers in the bottom navigation bar.",
          "Review the registered customer records.",
          "Register a new customer using the available form when necessary.",
          "Enter and save the required customer information.",
          "Use the available search and management options to maintain customer records.",
          "Provide customers with their assigned Customer IDs for laundry tracking.",
        ],
      },

      {
        title: "How to Create a Laundry Order",
        steps: [
          "Tap Create New Order from Quick Actions or New Order from the bottom navigation bar.",
          "Select the customer and laundry service.",
          "Enter the laundry weight and other required details.",
          "Choose the applicable queue or priority.",
          "Set the expected pickup schedule.",
          "Review the order information and pricing.",
          "Save the order.",
        ],
      },

      {
        title: "How to Manage Laundry Orders",
        steps: [
          "Tap Orders in the bottom navigation bar.",
          "Review the available laundry orders.",
          "Find the order you want to manage.",
          "Open its Order Details screen.",
          "Review or update the order status when necessary.",
          "Review pickup schedules and recorded delays.",
          "Save any changes made to the order.",
        ],
      },

      {
        title: "How to Review Completion Photos",
        steps: [
          "Tap Orders in the bottom navigation bar.",
          "Select a completed laundry order.",
          "Locate the Photo Proof of Completion section.",
          "Use the available photo preview option to inspect the saved photo.",
          "Use Retake Completion Photo if the proof needs replacing.",
        ],
      },

      {
        title: "How to Access Reports",
        steps: [
          "Return to the Admin Dashboard.",
          "Tap Reports in the bottom navigation bar.",
          "Review the available laundry business reports.",
          "Use the available reporting options to monitor laundry operations and business performance.",
          "Return to the Admin Dashboard when finished.",
        ],
      },

      {
        title: "How to Access Account Settings",
        steps: [
          "Return to the Admin Dashboard.",
          "Tap Settings in the bottom navigation bar.",
          "Review your profile and account information.",
          "Select the applicable account settings option to manage your account.",
          "Use Change Password if you need to update your password.",
          "Review the available administrator-only business management options when necessary.",
        ],
      },

      {
        title: "How to Access the User Manual",
        steps: [
          "Return to the Admin Dashboard.",
          "Tap Settings in the bottom navigation bar.",
          "Scroll to the Help & Support section.",
          "Tap User Manual.",
          "Select Admin from the available user guides.",
          "Tap a topic to view its instructions.",
        ],
      },

      {
        title: "How to Log Out",
        steps: [
          "Return to the Admin Dashboard.",
          "Tap Settings in the bottom navigation bar.",
          "Scroll down to the bottom of the Settings screen.",
          "Tap Logout.",
          "Confirm the logout if prompted.",
          "You will be redirected to the Login screen.",
        ],
      },
    ],
  },
};

// ========================================
// EXPANDABLE GUIDE SECTION
// ========================================

function GuideSection({
  section,
  sectionKey,
  expanded,
  onToggle,
}) {
  return (
    <View style={styles.sectionCard}>
      <Pressable
        style={styles.sectionHeader}
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
      >
        <View style={styles.sectionHeading}>
          <Ionicons
            name="document-text-outline"
            size={20}
            color={colors.primary}
          />

          <Text style={styles.sectionTitle}>
            {section.title}
          </Text>
        </View>

        <Ionicons
          name={expanded ? "chevron-up" : "chevron-down"}
          size={20}
          color={colors.secondary}
        />
      </Pressable>

      {expanded && (
        <View style={styles.stepsContainer}>
          {section.steps.map((step, index) => (
            <View
              key={`${sectionKey}-${index}`}
              style={styles.stepRow}
            >
              <View style={styles.stepNumber}>
                <Text style={styles.stepNumberText}>
                  {index + 1}
                </Text>
              </View>

              <Text style={styles.stepText}>
                {step}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

// ========================================
// USER MANUAL SCREEN
// ========================================

export default function UserManualScreen() {
  const [selectedRole, setSelectedRole] =
    useState("customer");

  const [expandedSections, setExpandedSections] =
    useState({});

  const currentGuide = guides[selectedRole];

  const toggleSection = (key) => {
    setExpandedSections((previous) => ({
      ...previous,
      [key]: !previous[key],
    }));
  };

  const selectRole = (role) => {
    setSelectedRole(role);
    setExpandedSections({});
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* BACK BUTTON */}

        <Pressable
          style={styles.backButton}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons
            name="arrow-back"
            size={21}
            color={colors.primary}
          />

          <Text style={styles.backText}>
            Back
          </Text>
        </Pressable>

        {/* HEADER */}

        <View style={styles.header}>
          <View style={styles.headerIcon}>
            <Ionicons
              name="book-outline"
              size={31}
              color={colors.primary}
            />
          </View>

          <Text style={styles.brand}>
            WASHTRACK
          </Text>

          <Text style={styles.title}>
            Help & User Manual
          </Text>

          <Text style={styles.subtitle}>
            Step-by-step instructions for using
            the WashTrack Laundry Management System.
          </Text>
        </View>

        {/* ROLE SELECTION */}

        <Text style={styles.label}>
          Select a User Guide
        </Text>

        <View style={styles.roleContainer}>
          {Object.entries(guides).map(([role, guide]) => {
            const active = selectedRole === role;

            return (
              <Pressable
                key={role}
                style={[
                  styles.roleButton,
                  active && styles.roleButtonActive,
                ]}
                onPress={() => selectRole(role)}
                accessibilityRole="button"
                accessibilityState={{
                  selected: active,
                }}
              >
                <Ionicons
                  name={guide.icon}
                  size={21}
                  color={
                    active
                      ? colors.white
                      : colors.primary
                  }
                />

                <Text
                  style={[
                    styles.roleText,
                    active && styles.roleTextActive,
                  ]}
                >
                  {role === "customer"
                    ? "Customer"
                    : role === "staff"
                    ? "Staff"
                    : "Admin"}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* SELECTED GUIDE */}

        <View style={styles.guideHeader}>
          <View style={styles.guideIcon}>
            <Ionicons
              name={currentGuide.icon}
              size={24}
              color={colors.primary}
            />
          </View>

          <View style={styles.guideText}>
            <Text style={styles.guideTitle}>
              {currentGuide.title}
            </Text>

            <Text style={styles.guideSubtitle}>
              {currentGuide.subtitle}
            </Text>
          </View>
        </View>

        <Text style={styles.instruction}>
          Tap a topic below to view its instructions.
        </Text>

        {/* GUIDE SECTIONS */}

        {currentGuide.sections.map((section, index) => {
          const key = `${selectedRole}-${index}`;

          return (
            <GuideSection
              key={key}
              sectionKey={key}
              section={section}
              expanded={Boolean(expandedSections[key])}
              onToggle={() => toggleSection(key)}
            />
          );
        })}

        {/* IMPORTANT REMINDER */}

        <View style={styles.notice}>
          <Ionicons
            name="information-circle-outline"
            size={23}
            color={colors.primary}
          />

          <View style={{ flex: 1 }}>
            <Text style={styles.noticeTitle}>
              Important Reminder
            </Text>

            <Text style={styles.noticeText}>
              Keep your account credentials secure.
              Customers should use only their own
              Customer ID when tracking laundry.
            </Text>

            <Text style={styles.noticeText}>
              Staff and administrators should log out
              through Settings after using the application,
              especially when using a shared device.
            </Text>

            <Text style={styles.noticeText}>
              Completion photos are stored locally
              in this version of WashTrack. Photos
              will not automatically synchronize
              between different devices.
            </Text>
          </View>
        </View>

        {/* FOOTER */}

        <View style={styles.footer}>
          <Text style={styles.footerBrand}>
            WashTrack
          </Text>

          <Text style={styles.footerText}>
            Laundry Order and Queue Management System
          </Text>

          <Text style={styles.footerVersion}>
            User Manual • Version 1.0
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
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },

  content: {
    padding: 20,
    paddingTop: 55,
    paddingBottom: 45,
  },

  // BACK BUTTON

  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginBottom: 25,
  },

  backText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: "700",
  },

  // HEADER

  header: {
    alignItems: "center",
    marginBottom: 28,
  },

  headerIcon: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: "#DBEAFE",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 15,
  },

  brand: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 2,
    marginBottom: 8,
  },

  title: {
    color: colors.text,
    fontSize: 26,
    fontWeight: "800",
    textAlign: "center",
  },

  subtitle: {
    color: colors.secondary,
    fontSize: 13,
    textAlign: "center",
    lineHeight: 21,
    marginTop: 10,
  },

  // ROLE SELECTION

  label: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "800",
    marginBottom: 14,
  },

  roleContainer: {
    flexDirection: "row",
    gap: 9,
    marginBottom: 25,
  },

  roleButton: {
    flex: 1,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 15,
    gap: 7,
  },

  roleButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },

  roleText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "800",
  },

  roleTextActive: {
    color: colors.white,
  },

  // SELECTED GUIDE

  guideHeader: {
    backgroundColor: colors.white,
    borderRadius: 14,
    padding: 17,
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    borderWidth: 1,
    borderColor: colors.border,
  },

  guideIcon: {
    width: 45,
    height: 45,
    borderRadius: 12,
    backgroundColor: "#DBEAFE",
    alignItems: "center",
    justifyContent: "center",
  },

  guideText: {
    flex: 1,
  },

  guideTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: "800",
  },

  guideSubtitle: {
    color: colors.secondary,
    fontSize: 12,
    marginTop: 5,
    lineHeight: 18,
  },

  instruction: {
    color: colors.secondary,
    fontSize: 12,
    marginVertical: 17,
  },

  // EXPANDABLE GUIDE SECTIONS

  sectionCard: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    marginBottom: 11,
    overflow: "hidden",
  },

  sectionHeader: {
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    minHeight: 58,
  },

  sectionHeading: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },

  sectionTitle: {
    flex: 1,
    color: colors.text,
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 20,
  },

  stepsContainer: {
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    paddingHorizontal: 16,
    paddingTop: 17,
    paddingBottom: 5,
  },

  stepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 16,
  },

  stepNumber: {
    width: 25,
    height: 25,
    borderRadius: 13,
    backgroundColor: "#DBEAFE",
    alignItems: "center",
    justifyContent: "center",
  },

  stepNumberText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "800",
  },

  stepText: {
    flex: 1,
    color: colors.text,
    fontSize: 13,
    lineHeight: 21,
  },

  // IMPORTANT REMINDER

  notice: {
    flexDirection: "row",
    gap: 11,
    backgroundColor: "#DBEAFE",
    borderRadius: 13,
    padding: 16,
    marginTop: 18,
  },

  noticeTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "800",
    marginBottom: 8,
  },

  noticeText: {
    color: "#334155",
    fontSize: 12,
    lineHeight: 19,
    marginBottom: 9,
  },

  // FOOTER

  footer: {
    alignItems: "center",
    marginTop: 35,
  },

  footerBrand: {
    color: colors.primary,
    fontSize: 17,
    fontWeight: "800",
  },

  footerText: {
    color: colors.secondary,
    fontSize: 11,
    textAlign: "center",
    marginTop: 5,
  },

  footerVersion: {
    color: "#94A3B8",
    fontSize: 11,
    marginTop: 9,
  },
});
