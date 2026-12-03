
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import {
    Pressable,
    ScrollView,
    StyleSheet,
    TextInput,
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

const topic = (title, ...steps) => ({ title, steps });

const commonTopics = [
  topic(
    "How to Access the User Manual",
    "Before signing in, tap Help & User Manual on the Login screen.",
    "After signing in, open Settings and locate Help & Support.",
    "Tap User Manual.",
    "Select Customer, Staff, or Admin.",
    "Search for a topic or tap a section to expand its instructions.",
    "Tap Back to return to the screen where you opened the manual."
  ),

  topic(
    "Notifications",
    "Tap the notification bell on your dashboard when available.",
    "Review unread notifications and order updates.",
    "Tap an applicable notification to open its related order.",
    "Use the available options to mark notifications as read or remove them.",
    "Notifications are generated locally within WashTrack and are not SMS or remote push notifications."
  ),

  topic(
    "Data Storage and Privacy",
    "WashTrack currently stores its records locally on the device.",
    "Records, photos, payments, and notifications do not automatically synchronize across devices.",
    "Do not clear application data or uninstall WashTrack unless you understand that locally stored records may be lost.",
    "CSV and PDF exports are reports, not complete restorable backups.",
    "Keep customer information, payment proofs, and account credentials confidential."
  )
];

const accountTopics = [
  topic(
    "Managing Your Profile",
    "Open Settings from the dashboard.",
    "Select the profile option.",
    "Review and update the editable account information.",
    "Add or change your profile photo when needed.",
    "Save your changes."
  ),

  topic(
    "Changing Your Password",
    "Open Settings.",
    "Select Change Password.",
    "Enter your current password.",
    "Enter and confirm your new password.",
    "Save the changes and keep your password secure."
  ),

  topic(
    "Logging Out",
    "Open Settings.",
    "Scroll to the Logout option.",
    "Tap Logout and confirm when prompted.",
    "You will return to the Login screen.",
    "Always log out when leaving a shared device unattended."
  )
];

const operationTopics = [
  topic(
    "Registering and Managing Customers",
    "Open Customers from the dashboard or bottom navigation.",
    "Select the option to register a new customer.",
    "Enter the required customer information.",
    "Review and save the customer record.",
    "Use the search function to locate existing customers.",
    "Provide the assigned Customer ID for laundry tracking."
  ),

  topic(
    "Creating a Laundry Order",
    "Open Create New Order or New Order.",
    "Select an existing customer.",
    "Select the appropriate laundry service.",
    "Enter the laundry weight and required order details.",
    "Record special care instructions when applicable.",
    "Select Normal, Priority, or Express queue as appropriate.",
    "Set the expected pickup date and time.",
    "Review the pricing and payment method.",
    "Tap Create Order and confirm that the order was saved."
  ),

  topic(
    "Managing Orders and Queues",
    "Open Orders from the dashboard.",
    "Search for an order or customer using the available search options.",
    "Use status, queue, payment, and release filters when available.",
    "Review priority and express orders according to shop procedures.",
    "Open an order to review its complete information.",
    "Check special instructions before processing the laundry."
  ),

  topic(
    "Updating Laundry Processing Status",
    "Open the appropriate Order Details screen.",
    "Review the current status and laundry instructions.",
    "Use the available processing action to advance the order.",
    "Confirm each status update.",
    "Follow the applicable washing, drying, ironing, and folding stages.",
    "Mark the order Ready for Pickup when processing is finished.",
    "Do not treat Ready for Pickup as a completed transaction.",
    "Use the release procedure after payment and actual handover."
  ),

  topic(
    "Updating Pickup Schedules",
    "Open the relevant Order Details screen.",
    "Select the pickup schedule update option.",
    "Choose the revised date and time.",
    "Review and save the new schedule.",
    "Confirm that the updated schedule appears in the order details."
  ),

  topic(
    "Recording and Resolving Delays",
    "Open the delayed laundry order.",
    "Select the delay recording or update option.",
    "Enter the reason for the delay.",
    "Provide a revised pickup schedule when applicable.",
    "Save the delay information.",
    "Clear the recorded delay once it has been resolved."
  ),

  topic(
    "Recording Cash Payments",
    "Open the order and locate its payment information.",
    "Select Cash as the payment method when appropriate.",
    "Review the total amount and outstanding balance.",
    "Enter the actual cash amount received.",
    "Review the payment details before confirming.",
    "Check the updated payment status and remaining balance.",
    "Do not release the order until the required payment is fully settled."
  ),

  topic(
    "Verifying GCash Payments",
    "Open the order and review its submitted GCash payment.",
    "Inspect the transaction reference number and uploaded payment proof.",
    "Independently confirm the payment against the actual receiving account.",
    "Approve the payment only after confirming that it was received.",
    "Reject invalid or incorrect submissions and provide a clear reason.",
    "Review the updated payment status.",
    "GCash verification is manual and is not connected to an automatic payment gateway."
  ),

  topic(
    "Understanding Payment Status",
    "Unpaid means the required payment has not been fully settled.",
    "Pending Verification means a submitted payment is awaiting review.",
    "Paid means the required payment has been recorded as fully settled.",
    "Rejected means the submitted payment was not accepted.",
    "Review the payment history and outstanding balance before releasing an order."
  ),

  topic(
    "Scanning an Order QR Code",
    "Open the available Scan Order option.",
    "Allow camera access when prompted.",
    "Ask the customer to present the order QR ticket.",
    "Position the QR code inside the scanner area.",
    "Review the retrieved order details.",
    "If scanning is unavailable, use the manual order lookup option.",
    "A valid QR code identifies the order but does not independently establish the collector's identity."
  ),

  topic(
    "Releasing a Laundry Order",
    "Locate the correct order using its QR ticket or manual lookup.",
    "Confirm that the order is Ready for Pickup.",
    "Confirm that the payment is fully settled.",
    "Open the laundry release action.",
    "Identify whether the collector is the customer or an authorized representative.",
    "Enter the representative's full name when applicable.",
    "Verify the collector and confirm the actual laundry handover.",
    "Review the verification method and optional remarks.",
    "Confirm the release only after handing over the laundry.",
    "The system records the release and marks the order Completed."
  ),

  topic(
    "Capturing and Reviewing Completion Photos",
    "Open the relevant laundry order.",
    "Locate the completion photo section when available.",
    "Tap the option to capture a completion photo.",
    "Allow camera access when prompted.",
    "Capture a clear image of the completed laundry.",
    "Confirm and save the photo.",
    "Use the preview or retake option when necessary.",
    "Avoid including unnecessary personal information in the photo."
  ),

  topic(
    "Reviewing Order Activity",
    "Open an existing laundry order.",
    "Locate its activity history or release information.",
    "Review recorded processing updates, payment actions, and release details.",
    "Check the recorded dates and responsible personnel when available.",
    "Use the history to clarify operational concerns."
  )
];

const guides = {
  customer: {
    title: "Customer Guide",
    subtitle: "Track orders, review payments, and collect your laundry.",
    icon: "person-outline",

    sections: [
      topic(
        "Getting Started",
        "Open WashTrack.",
        "Tap Track Your Laundry on the Login screen.",
        "Customers do not need a staff or administrator account.",
        "Use the Customer ID provided by the laundry shop."
      ),

      topic(
        "Tracking Your Laundry",
        "Enter your assigned Customer ID.",
        "Tap Track Laundry.",
        "Review the available laundry orders.",
        "Tap View Details to inspect an individual order.",
        "Refresh the screen to retrieve updated local information.",
        "Contact the shop if your Customer ID cannot be found."
      ),

      topic(
        "Understanding Order Status",
        "Pending: Your laundry is waiting to be processed.",
        "Washing: Your laundry is being washed.",
        "Drying: Your laundry is being dried.",
        "Ironing: Your laundry is being ironed when applicable.",
        "Folding: Your laundry is being folded.",
        "Ready for Pickup: Your laundry is ready for collection.",
        "Completed: Your laundry has been released or the transaction has been completed.",
        "Some older records may display legacy status labels."
      ),

      topic(
        "Viewing Order Details",
        "Track your laundry using your Customer ID.",
        "Select the order you want to review.",
        "Check the service, weight, queue, and total amount.",
        "Review the processing status and pickup schedule.",
        "Check payment information, QR ticket, and release details when available."
      ),

      topic(
        "Pickup Schedules and Delays",
        "Open the appropriate laundry order.",
        "Review its expected pickup date and time.",
        "Check for delay notices and revised pickup schedules.",
        "Review the shop's operating hours before visiting.",
        "Contact the laundry shop if you need clarification."
      ),

      topic(
        "Paying Through Cash",
        "Review your order total and outstanding balance.",
        "Pay the required amount directly to the laundry staff.",
        "Ask the staff to record your payment in WashTrack.",
        "Refresh your order information to check the updated payment status."
      ),

      topic(
        "Submitting a GCash Payment",
        "Open your laundry order.",
        "Review the GCash payment instructions when available.",
        "Confirm the receiving account and required amount before transferring money.",
        "Complete the payment using your GCash application.",
        "Enter the correct transaction reference number.",
        "Attach the payment proof using the available upload option.",
        "Submit the payment for verification.",
        "Wait for the laundry staff to manually verify the payment."
      ),

      topic(
        "Checking Payment Verification",
        "Open your laundry order and review its payment status.",
        "Pending Verification means the shop has not yet approved the submission.",
        "Paid means the required payment has been recorded as settled.",
        "If rejected, review the reason provided by the shop.",
        "Correct and resubmit the payment information when permitted.",
        "Do not send another payment without first confirming the original transaction."
      ),

      topic(
        "Using Your Order QR Ticket",
        "Open the details of the laundry order you intend to collect.",
        "Locate the order QR ticket.",
        "Present the QR code to the laundry staff during pickup.",
        "Use the order reference for manual verification if necessary.",
        "Do not share your QR ticket with unauthorized individuals."
      ),

      topic(
        "Collecting Your Laundry",
        "Confirm that the order is Ready for Pickup.",
        "Check that the required payment is fully settled.",
        "Visit the shop during its operating hours.",
        "Present your order QR ticket or order reference.",
        "Allow the staff to verify the order and collector.",
        "Receive and inspect your laundry.",
        "Check the Completed status and release record after handover."
      ),

      topic(
        "Viewing Completion Photos",
        "Open the appropriate laundry order.",
        "Locate the completion photo section when available.",
        "Tap the photo or preview option.",
        "Review the image and close the preview when finished.",
        "Contact the shop if the photo is unavailable or unclear."
      ),

      topic(
        "Submitting Customer Feedback",
        "Open a completed laundry order.",
        "Locate the customer feedback section.",
        "Choose a rating from one to five stars.",
        "Enter an optional comment of up to 500 characters.",
        "Review and confirm your feedback.",
        "Only one feedback submission is allowed per eligible completed order.",
        "Submitted feedback cannot currently be edited or deleted through the customer interface."
      ),

      topic(
        "Returning to Login",
        "Return to the Customer Tracking screen.",
        "Tap Back to Login.",
        "Use Help & User Manual on the Login screen whenever you need instructions.",
        "Customers do not need to log out of a staff account because tracking does not require signing in."
      ),

      topic(
        "Troubleshooting Customer Tracking",
        "Check that your Customer ID was entered correctly.",
        "Refresh the order list if information appears outdated.",
        "Ask the shop to confirm your order if no record appears.",
        "If a QR code cannot be scanned, request manual verification.",
        "Remember that this version does not synchronize records across separate devices."
      ),

      ...commonTopics
    ]
  },

  staff: {
    title: "Staff Guide",
    subtitle: "Manage customers, orders, payments, and laundry releases.",
    icon: "clipboard-outline",

    sections: [
      topic(
        "Signing In as Staff",
        "Open WashTrack.",
        "Enter your authorized staff email and password.",
        "Tap Sign In.",
        "The Staff Dashboard will open.",
        "Contact the administrator if your account is unavailable."
      ),

      topic(
        "Understanding the Staff Dashboard",
        "Review the displayed order and customer totals.",
        "Monitor pending, processing, ready, and completed orders.",
        "Review the shop's operating information.",
        "Use Quick Actions to access daily laundry operations.",
        "Use the bottom navigation to open Orders, New Order, Customers, and Settings."
      ),

      ...operationTopics,
      ...accountTopics,
      ...commonTopics,

      topic(
        "Troubleshooting Staff Operations",
        "Review required fields if an order cannot be saved.",
        "Check that the selected customer and service are valid.",
        "Check the current status if a processing action is unavailable.",
        "Verify payment and readiness if release is blocked.",
        "Check camera permissions if scanning or photo capture fails.",
        "Contact the administrator for account or configuration concerns."
      )
    ]
  },

  admin: {
    title: "Administrator Guide",
    subtitle: "Manage business operations, staff, services, and analytics.",
    icon: "shield-checkmark-outline",

    sections: [
      topic(
        "Signing In as Administrator",
        "Open the WashTrack Login screen.",
        "Enter your administrator email and password.",
        "Tap Sign In.",
        "The Admin Dashboard will open."
      ),

      topic(
        "Understanding the Admin Dashboard",
        "Review the available order, customer, and service statistics.",
        "Monitor laundry processing and completed transactions.",
        "Use Quick Actions to manage staff and business operations.",
        "Access reports and customer feedback for performance monitoring.",
        "Use the navigation bar to access the available management screens."
      ),

      topic(
        "Managing Laundry Services",
        "Open Services from the Admin Dashboard.",
        "Review the available laundry services.",
        "Use the add service option to create a service.",
        "Enter the required service information and pricing.",
        "Review and save the service.",
        "Use the available edit or management options when changes are needed.",
        "Review the operational impact before removing a service."
      ),

      topic(
        "Managing Staff Accounts",
        "Open Manage Staff Accounts from the Admin Dashboard.",
        "Review existing staff accounts.",
        "Use the available option to add a staff account.",
        "Enter the required account information.",
        "Save the account and securely provide its login credentials.",
        "Update account details or access status when necessary.",
        "Restrict administrator access to authorized personnel."
      ),

      topic(
        "Configuring Business Information",
        "Open Business Settings from the available administrator options.",
        "Enter the shop name, tagline, and contact information.",
        "Upload or change the business logo when necessary.",
        "Configure operating days and opening and closing times.",
        "Review the receipt footer and other available settings.",
        "Save the business configuration.",
        "Review the updated business information displayed in WashTrack."
      ),

      topic(
        "Configuring Payment Information",
        "Open the available administrator payment settings.",
        "Review the supported payment methods.",
        "Configure the correct GCash receiving information when applicable.",
        "Verify the accuracy of the payment instructions before saving.",
        "Ensure staff understand the manual payment verification procedure."
      ),

      ...operationTopics,

      topic(
        "Accessing Reports and Analytics",
        "Open Reports from the Admin Dashboard.",
        "Choose the appropriate reporting period.",
        "Use a custom date range when necessary.",
        "Apply the selected filters.",
        "Review the relevant report section.",
        "Reset the filters to return to the default reporting view."
      ),

      topic(
        "Understanding Business Reports",
        "Overview summarizes key business indicators.",
        "Revenue shows recorded payment and revenue information.",
        "Orders summarizes order volumes and processing status.",
        "Services shows service usage and revenue performance.",
        "Customers provides customer-related analytics.",
        "Staff shows recorded staff activity and performance information.",
        "Operations provides queue, processing, and release indicators.",
        "Transactions displays payment-related records.",
        "Review data quality notices and the selected reporting period before interpreting results."
      ),

      topic(
        "Exporting CSV Reports",
        "Open Reports.",
        "Select and apply the required reporting period.",
        "Open the report export option.",
        "Choose the appropriate report type.",
        "Select CSV as the export format.",
        "Generate the report and choose an available sharing or saving option.",
        "Open the CSV file in a compatible spreadsheet application."
      ),

      topic(
        "Exporting PDF Reports",
        "Open Reports.",
        "Apply the desired reporting filters.",
        "Open the report export option.",
        "Select the report type and PDF format.",
        "Generate the PDF report.",
        "Use the available sharing or saving options.",
        "Review the exported document before distributing it."
      ),

      topic(
        "Printing Reports",
        "Open Reports and apply the required filters.",
        "Select the appropriate report type.",
        "Choose the print option.",
        "Review the system print preview.",
        "Select an available printer or supported print destination.",
        "Confirm the print request."
      ),

      topic(
        "Monitoring Customer Feedback",
        "Open Customer Feedback from the Admin Dashboard.",
        "Review the total reviews and average customer rating.",
        "Check positive, neutral, and negative feedback indicators.",
        "Review service-level ratings and customer comments.",
        "Use the Trends section to monitor feedback over time.",
        "Use the Reviews section to inspect individual submissions.",
        "Apply filters when reviewing specific feedback records.",
        "Interpret ratings carefully when only a small number of reviews are available."
      ),

      topic(
        "Understanding Feedback Ratings",
        "One star means Very Dissatisfied.",
        "Two stars means Dissatisfied.",
        "Three stars means Neutral.",
        "Four stars means Satisfied.",
        "Five stars means Very Satisfied.",
        "Use feedback to identify service improvement opportunities."
      ),

      ...accountTopics,
      ...commonTopics,

      topic(
        "Troubleshooting Administrator Operations",
        "Check administrator access if a management screen is unavailable.",
        "Verify required fields before saving services or business settings.",
        "Review the date range if reports contain no records.",
        "Confirm that sharing or printing is supported by the device.",
        "Review the applied filters if feedback results appear incomplete.",
        "Avoid clearing application data as a troubleshooting step because local records may be lost."
      )
    ]
  }
};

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

  const [search, setSearch] = useState("");

  const currentGuide = guides[selectedRole];

  const query = search.trim().toLowerCase();

  const filteredSections = currentGuide.sections.filter(
    (section) =>
      !query ||
      section.title.toLowerCase().includes(query) ||
      section.steps.some((step) =>
        step.toLowerCase().includes(query)
      )
  );

  const toggleSection = (key) => {
    setExpandedSections((previous) => ({
      ...previous,
      [key]: !(previous[key] ?? Boolean(query)),
    }));
  };

  const selectRole = (role) => {
    setSelectedRole(role);
    setSearch("");
    setExpandedSections({});
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {/* BACK BUTTON */}

        <Pressable
          style={styles.backButton}
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace("/login");
            }
          }}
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

                <View style={styles.searchBox}>
          <Ionicons
            name="search-outline"
            size={21}
            color={colors.primary}
          />

          <TextInput
            style={styles.searchInput}
            placeholder="Search manual topics..."
            placeholderTextColor={colors.secondary}
            value={search}
            onChangeText={setSearch}
            autoCorrect={false}
            returnKeyType="search"
            accessibilityLabel="Search user manual"
          />

          {search.length > 0 && (
            <Pressable
              onPress={() => setSearch("")}
              style={styles.clearSearch}
              accessibilityRole="button"
              accessibilityLabel="Clear manual search"
            >
              <Ionicons
                name="close-circle-outline"
                size={22}
                color={colors.secondary}
              />
            </Pressable>
          )}
        </View>

        <Text style={styles.resultCount}>
          {filteredSections.length} of{" "}
          {currentGuide.sections.length} topics
        </Text>

        {filteredSections.length === 0 && (
          <View style={styles.noResults}>
            <Ionicons
              name="search-outline"
              size={32}
              color={colors.secondary}
            />

            <Text style={styles.noResultsTitle}>
              No matching topics
            </Text>

            <Text style={styles.noResultsText}>
              Try another keyword or select a different user guide.
            </Text>
          </View>
        )}

        {/* GUIDE SECTIONS */}

        {filteredSections.map((section) => {
          const key = `${selectedRole}-${section.title}`;

          return (
            <GuideSection
              key={key}
              sectionKey={key}
              section={section}
              expanded={expandedSections[key] ?? Boolean(query)}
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
              Orders, customer records, payments, feedback, and photos are stored locally. Records do not automatically synchronize between devices. Uninstalling the app or clearing its data may result in data loss.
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
            User Manual - Version 1.0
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

  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 52,
    gap: 10,
    marginBottom: 10,
  },

  searchInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 50,
    fontSize: 14,
    color: colors.text,
  },

  clearSearch: {
    minWidth: 44,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },

  resultCount: {
    color: colors.secondary,
    fontSize: 12,
    marginBottom: 15,
  },

  noResults: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 25,
    alignItems: "center",
    gap: 10,
    marginBottom: 15,
  },

  noResultsTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.text,
  },

  noResultsText: {
    fontSize: 13,
    color: colors.secondary,
    textAlign: "center",
    lineHeight: 20,
  },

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
