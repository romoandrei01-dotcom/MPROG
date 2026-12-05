
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import {
  createStaffAccount,
  deleteStaffAccount,
  getSession,
  getStaffAccounts,
  updateStaffAccount,
} from "../../utils/auth";

const colors = {
  primary: "#2563EB",
  primaryDark: "#1D4ED8",
  background: "#EFF6FF",
  white: "#FFFFFF",
  text: "#0F172A",
  secondary: "#64748B",
  border: "#BFDBFE",
  green: "#16A34A",
  red: "#DC2626",
};

export default function StaffManagement() {
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [saving, setSaving] = useState(false);
  const [staff, setStaff] = useState([]);

  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [deletingId, setDeletingId] = useState(null);
  const [statusUpdatingId, setStatusUpdatingId] =
    useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);

  // ========================================
  // LOAD STAFF ACCOUNTS
  // ========================================

  const loadStaff = useCallback(async () => {
    try {
      const session = await getSession();

      if (!session || session.role !== "admin") {
        setAuthorized(false);
        router.replace("/login");
        return;
      }

      setAuthorized(true);

      const accounts = await getStaffAccounts();
      setStaff(accounts);
    } catch (error) {
      Alert.alert(
        "Error",
        error.message || "Unable to load staff accounts."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadStaff();
    }, [loadStaff])
  );

  // ========================================
  // RESET FORM
  // ========================================

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setEmail("");
    setPassword("");
    setShowPassword(false);
  };

  // ========================================
  // OPEN CREATE STAFF
  // ========================================

  const openCreate = () => {
    resetForm();
    setModalVisible(true);
  };

  // ========================================
  // OPEN EDIT STAFF
  // ========================================

  const openEdit = (account) => {
    setEditingId(account.id);
    setName(account.name);
    setEmail(account.email);
    setPassword("");
    setShowPassword(false);
    setModalVisible(true);
  };

  // ========================================
  // CLOSE MODAL
  // ========================================

  const closeModal = () => {
    if (saving) return;

    setModalVisible(false);
    resetForm();
  };

  // ========================================
  // SAVE STAFF ACCOUNT
  // ========================================

  const handleSave = async () => {
    if (saving) return;

    if (!name.trim() || !email.trim()) {
      Alert.alert(
        "Missing Information",
        "Please enter the staff name and email."
      );
      return;
    }

    if (!editingId && !password) {
      Alert.alert(
        "Missing Password",
        "Please enter a password for the staff account."
      );
      return;
    }

    setSaving(true);

    try {
      const wasEditing = Boolean(editingId);

      if (wasEditing) {
        const updates = {
          name: name.trim(),
          email: email.trim(),
        };

        if (password.trim()) {
          updates.password = password;
        }

        await updateStaffAccount(editingId, updates);
      } else {
        await createStaffAccount({
          name: name.trim(),
          email: email.trim(),
          password,
        });
      }

      setModalVisible(false);
      resetForm();

      await loadStaff();

      Alert.alert(
        "Success",
        wasEditing
          ? "Staff account updated successfully."
          : "Staff account created successfully."
      );
    } catch (error) {
      Alert.alert(
        "Error",
        error.message || "Unable to save staff account."
      );
    } finally {
      setSaving(false);
    }
  };

  // ========================================
  // ACTIVATE / DEACTIVATE STAFF
  // ========================================

  const handleToggleStatus = (account) => {
    if (statusUpdatingId || deletingId) return;

    const nextActive = !account.active;

    Alert.alert(
      nextActive ? "Activate Staff" : "Deactivate Staff",
      `Are you sure you want to ${
        nextActive ? "activate" : "deactivate"
      } ${account.name}?`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Confirm",
          onPress: async () => {
            try {
              setStatusUpdatingId(account.id);

              await updateStaffAccount(account.id, {
                active: nextActive,
              });

              await loadStaff();

              Alert.alert(
                "Success",
                nextActive
                  ? "Staff account activated."
                  : "Staff account deactivated."
              );
            } catch (error) {
              Alert.alert(
                "Error",
                error.message ||
                  "Unable to update staff status."
              );
            } finally {
              setStatusUpdatingId(null);
            }
          },
        },
      ]
    );
  };

  // ========================================
  // DELETE STAFF ACCOUNT
  // ========================================

  const handleDeleteStaff = (account) => {
    if (deletingId || statusUpdatingId) return;

    setDeleteTarget(account);
  };

  const confirmDeleteStaff = async () => {
    if (!deleteTarget || deletingId) return;

    const account = deleteTarget;

    try {
      setDeletingId(account.id);

      await deleteStaffAccount(account.id);

      setDeleteTarget(null);

      await loadStaff();

      Alert.alert(
        "Account Deleted",
        `${account.name}'s staff account has been deleted successfully.`
      );
    } catch (error) {
      Alert.alert(
        "Delete Failed",
        error.message || "Unable to delete staff account."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const activeCount = staff.filter(
    (account) => account.active
  ).length;

  const inactiveCount = staff.filter(
    (account) => !account.active
  ).length;

  // ========================================
  // LOADING SCREEN
  // ========================================

  if (loading || !authorized) {
    return (
      <View style={styles.center}>
        <ActivityIndicator
          size="large"
          color={colors.primary}
        />

        <Text style={styles.loadingText}>
          Loading staff accounts...
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ========================================
            HEADER
        ======================================== */}

        <View style={styles.header}>
          <Pressable
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Ionicons
              name="arrow-back"
              size={23}
              color={colors.white}
            />
          </Pressable>

          <View style={styles.headerInfo}>
            <Text style={styles.headerTitle}>
              Staff Management
            </Text>

            <Text style={styles.headerSubtitle}>
              Manage employee accounts
            </Text>
          </View>

          <View style={styles.headerIcon}>
            <Ionicons
              name="people-outline"
              size={25}
              color={colors.white}
            />
          </View>
        </View>

        {/* ========================================
            STAFF SUMMARY
        ======================================== */}

        <View style={styles.summaryRow}>
          <View style={styles.summaryCard}>
            <View style={styles.summaryIconBlue}>
              <Ionicons
                name="people-outline"
                size={23}
                color={colors.primary}
              />
            </View>

            <Text style={styles.summaryValue}>
              {staff.length}
            </Text>

            <Text style={styles.summaryLabel}>
              Total Staff
            </Text>
          </View>

          <View style={styles.summaryCard}>
            <View style={styles.summaryIconGreen}>
              <Ionicons
                name="checkmark-circle-outline"
                size={23}
                color={colors.green}
              />
            </View>

            <Text style={styles.summaryValue}>
              {activeCount}
            </Text>

            <Text style={styles.summaryLabel}>
              Active Staff
            </Text>
          </View>
        </View>

        {/* INACTIVE SUMMARY */}

        <View style={styles.inactiveSummary}>
          <Ionicons
            name="ban-outline"
            size={18}
            color={colors.red}
          />

          <Text style={styles.inactiveSummaryText}>
            Deactivated Staff: {inactiveCount}
          </Text>
        </View>

        {/* ========================================
            ADD STAFF BUTTON
        ======================================== */}

        <Pressable
          style={styles.addButton}
          onPress={openCreate}
        >
          <Ionicons
            name="person-add-outline"
            size={21}
            color={colors.white}
          />

          <Text style={styles.addButtonText}>
            Add New Staff
          </Text>
        </Pressable>

        {/* ========================================
            STAFF LIST HEADER
        ======================================== */}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            Staff Accounts
          </Text>

          <Text style={styles.sectionCount}>
            {staff.length} account(s)
          </Text>
        </View>

        {/* ========================================
            STAFF LIST
        ======================================== */}

        {staff.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons
              name="people-outline"
              size={38}
              color={colors.secondary}
            />

            <Text style={styles.emptyTitle}>
              No Staff Accounts
            </Text>

            <Text style={styles.emptySubtitle}>
              Create your first staff account using
              the Add New Staff button.
            </Text>
          </View>
        ) : (
          staff.map((account) => {
            const isBusy =
              deletingId === account.id ||
              statusUpdatingId === account.id;

            return (
              <View
                key={account.id}
                style={styles.staffCard}
              >
                {/* STAFF INFORMATION */}

                <View style={styles.staffTop}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {account.name
                        .trim()
                        .charAt(0)
                        .toUpperCase()}
                    </Text>
                  </View>

                  <View style={styles.staffInfo}>
                    <Text style={styles.staffName}>
                      {account.name}
                    </Text>

                    <Text style={styles.staffEmail}>
                      {account.email}
                    </Text>

                    <Text style={styles.staffId}>
                      ID: {account.id}
                    </Text>
                  </View>
                </View>

                <View style={styles.staffDivider} />

                {/* STATUS */}

                <View style={styles.staffBottom}>
                  <View
                    style={[
                      styles.statusBadge,
                      account.active
                        ? styles.activeBadge
                        : styles.inactiveBadge,
                    ]}
                  >
                    <View
                      style={[
                        styles.statusDot,
                        {
                          backgroundColor: account.active
                            ? colors.green
                            : colors.red,
                        },
                      ]}
                    />

                    <Text
                      style={[
                        styles.statusText,
                        {
                          color: account.active
                            ? colors.green
                            : colors.red,
                        },
                      ]}
                    >
                      {account.active
                        ? "Active"
                        : "Deactivated"}
                    </Text>
                  </View>

                  {/* ACTION BUTTONS */}

                  <View style={styles.staffActions}>
                    {/* EDIT */}

                    <Pressable
                      style={styles.editButton}
                      onPress={() => openEdit(account)}
                      disabled={isBusy}
                    >
                      <Ionicons
                        name="create-outline"
                        size={17}
                        color={colors.primary}
                      />

                      <Text style={styles.editText}>
                        Edit
                      </Text>
                    </Pressable>

                    {/* ACTIVATE / DEACTIVATE */}

                    <Pressable
                      style={[
                        styles.toggleButton,
                        account.active
                          ? styles.deactivateButton
                          : styles.activateButton,
                      ]}
                      onPress={() =>
                        handleToggleStatus(account)
                      }
                      disabled={isBusy}
                    >
                      {statusUpdatingId === account.id ? (
                        <ActivityIndicator
                          size="small"
                          color={colors.primary}
                        />
                      ) : (
                        <Text
                          style={[
                            styles.toggleText,
                            {
                              color: account.active
                                ? colors.red
                                : colors.green,
                            },
                          ]}
                        >
                          {account.active
                            ? "Deactivate"
                            : "Activate"}
                        </Text>
                      )}
                    </Pressable>

                    {/* DELETE */}

                    <Pressable
                      style={[
                        styles.deleteButton,
                        isBusy && styles.disabledButton,
                      ]}
                      onPress={() =>
                        handleDeleteStaff(account)
                      }
                      disabled={isBusy}
                    >
                      {deletingId === account.id ? (
                        <ActivityIndicator
                          size="small"
                          color={colors.red}
                        />
                      ) : (
                        <>
                          <Ionicons
                            name="trash-outline"
                            size={16}
                            color={colors.red}
                          />

                          <Text style={styles.deleteButtonText}>
                            Delete
                          </Text>
                        </>
                      )}
                    </Pressable>
                  </View>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* ========================================
          ADD / EDIT STAFF MODAL
      ======================================== */}

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={closeModal}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={
            Platform.OS === "ios"
              ? "padding"
              : undefined
          }
        >
          <View style={styles.modalCard}>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.modalHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalTitle}>
                    {editingId
                      ? "Edit Staff Account"
                      : "Add New Staff"}
                  </Text>

                  <Text style={styles.modalSubtitle}>
                    {editingId
                      ? "Update employee information"
                      : "Create an employee login"}
                  </Text>
                </View>

                <Pressable onPress={closeModal}>
                  <Ionicons
                    name="close"
                    size={25}
                    color={colors.text}
                  />
                </Pressable>
              </View>

              {/* NAME */}

              <Text style={styles.label}>
                Full Name
              </Text>

              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder="Enter staff name"
                placeholderTextColor="#94A3B8"
                editable={!saving}
              />

              {/* EMAIL */}

              <Text style={styles.label}>
                Email Address
              </Text>

              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="staff@washtrack.com"
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                editable={!saving}
              />

              {/* PASSWORD */}

              <Text style={styles.label}>
                {editingId
                  ? "New Password (Optional)"
                  : "Password"}
              </Text>

              <View style={styles.passwordRow}>
                <TextInput
                  style={styles.passwordInput}
                  value={password}
                  onChangeText={setPassword}
                  placeholder={
                    editingId
                      ? "Leave blank to keep password"
                      : "Minimum 8 characters"
                  }
                  placeholderTextColor="#94A3B8"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!saving}
                />

                <Pressable
                  onPress={() =>
                    setShowPassword(!showPassword)
                  }
                >
                  <Ionicons
                    name={
                      showPassword
                        ? "eye-off-outline"
                        : "eye-outline"
                    }
                    size={22}
                    color={colors.secondary}
                  />
                </Pressable>
              </View>

              <Text style={styles.passwordHint}>
                {editingId
                  ? "Leave blank if you do not want to change the password."
                  : "Password must contain at least 8 characters."}
              </Text>

              {/* SAVE BUTTON */}

              <Pressable
                style={[
                  styles.saveButton,
                  saving && styles.disabledButton,
                ]}
                onPress={handleSave}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator
                    color={colors.white}
                  />
                ) : (
                  <>
                    <Ionicons
                      name={
                        editingId
                          ? "save-outline"
                          : "person-add-outline"
                      }
                      size={20}
                      color={colors.white}
                    />

                    <Text style={styles.saveButtonText}>
                      {editingId
                        ? "Save Changes"
                        : "Create Staff Account"}
                    </Text>
                  </>
                )}
              </Pressable>

              <Pressable
                style={styles.cancelButton}
                onPress={closeModal}
                disabled={saving}
              >
                <Text style={styles.cancelText}>
                  Cancel
                </Text>
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ========================================
          DELETE CONFIRMATION MODAL
      ======================================== */}

      <Modal
        visible={Boolean(deleteTarget)}
        animationType="fade"
        transparent
        onRequestClose={() => {
          if (!deletingId) setDeleteTarget(null);
        }}
      >
        <View style={styles.deleteOverlay}>
          <View style={styles.deleteModalCard}>
            <View style={styles.deleteIconContainer}>
              <Ionicons
                name="trash-outline"
                size={30}
                color={colors.red}
              />
            </View>

            <Text style={styles.deleteModalTitle}>
              Delete Staff Account?
            </Text>

            <Text style={styles.deleteModalDescription}>
              Are you sure you want to permanently delete
              {" "}
              {deleteTarget?.name}
              's account?
            </Text>

            <View style={styles.deleteWarning}>
              <Ionicons
                name="warning-outline"
                size={20}
                color="#B45309"
              />

              <Text style={styles.deleteWarningText}>
                This staff member will no longer be able
                to log in. Their historical identity will
                remain available for reports.
              </Text>
            </View>

            <Pressable
              style={[
                styles.confirmDeleteButton,
                deletingId && styles.disabledButton,
              ]}
              onPress={confirmDeleteStaff}
              disabled={Boolean(deletingId)}
            >
              {deletingId ? (
                <ActivityIndicator
                  color={colors.white}
                />
              ) : (
                <>
                  <Ionicons
                    name="trash-outline"
                    size={18}
                    color={colors.white}
                  />

                  <Text style={styles.confirmDeleteText}>
                    Delete Account
                  </Text>
                </>
              )}
            </Pressable>

            <Pressable
              style={styles.cancelDeleteButton}
              onPress={() => setDeleteTarget(null)}
              disabled={Boolean(deletingId)}
            >
              <Text style={styles.cancelDeleteText}>
                Cancel
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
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

  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.background,
  },

  loadingText: {
    color: colors.secondary,
    marginTop: 12,
    fontSize: 13,
  },

  content: {
    paddingBottom: 45,
  },

  // HEADER

  header: {
    backgroundColor: colors.primary,
    paddingTop: 60,
    paddingBottom: 28,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    borderBottomLeftRadius: 25,
    borderBottomRightRadius: 25,
    marginBottom: 22,
  },

  backButton: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: colors.primaryDark,
    alignItems: "center",
    justifyContent: "center",
  },

  headerInfo: {
    flex: 1,
  },

  headerTitle: {
    color: colors.white,
    fontSize: 22,
    fontWeight: "800",
  },

  headerSubtitle: {
    color: "#DBEAFE",
    fontSize: 12,
    marginTop: 5,
  },

  headerIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: colors.primaryDark,
    alignItems: "center",
    justifyContent: "center",
  },

  // SUMMARY

  summaryRow: {
    flexDirection: "row",
    marginHorizontal: 20,
    gap: 12,
    marginBottom: 12,
  },

  summaryCard: {
    flex: 1,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 17,
  },

  summaryIconBlue: {
    width: 43,
    height: 43,
    borderRadius: 12,
    backgroundColor: "#DBEAFE",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },

  summaryIconGreen: {
    width: 43,
    height: 43,
    borderRadius: 12,
    backgroundColor: "#DCFCE7",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },

  summaryValue: {
    fontSize: 28,
    fontWeight: "900",
    color: colors.text,
  },

  summaryLabel: {
    fontSize: 12,
    color: colors.secondary,
    marginTop: 5,
    fontWeight: "600",
  },

  inactiveSummary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 20,
    marginBottom: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: "#FEF2F2",
  },

  inactiveSummaryText: {
    color: colors.red,
    fontSize: 12,
    fontWeight: "700",
  },

  // ADD BUTTON

  addButton: {
    backgroundColor: colors.primary,
    marginHorizontal: 20,
    padding: 17,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginBottom: 27,
  },

  addButtonText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: "800",
  },

  // STAFF LIST

  sectionHeader: {
    marginHorizontal: 20,
    marginBottom: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  sectionTitle: {
    color: colors.text,
    fontSize: 19,
    fontWeight: "800",
  },

  sectionCount: {
    color: colors.secondary,
    fontSize: 12,
  },

  emptyCard: {
    backgroundColor: colors.white,
    marginHorizontal: 20,
    padding: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    gap: 10,
  },

  emptyTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "800",
  },

  emptySubtitle: {
    color: colors.secondary,
    fontSize: 12,
    textAlign: "center",
    lineHeight: 19,
  },

  staffCard: {
    backgroundColor: colors.white,
    marginHorizontal: 20,
    marginBottom: 13,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },

  staffTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  avatar: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: "#DBEAFE",
    alignItems: "center",
    justifyContent: "center",
  },

  avatarText: {
    fontSize: 21,
    fontWeight: "900",
    color: colors.primary,
  },

  staffInfo: {
    flex: 1,
  },

  staffName: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "800",
  },

  staffEmail: {
    color: colors.secondary,
    fontSize: 12,
    marginTop: 4,
  },

  staffId: {
    color: "#94A3B8",
    fontSize: 10,
    marginTop: 4,
  },

  staffDivider: {
    height: 1,
    backgroundColor: "#E2E8F0",
    marginVertical: 15,
  },

  staffBottom: {
    gap: 12,
  },

  // STATUS

  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 5,
  },

  activeBadge: {
    backgroundColor: "#DCFCE7",
  },

  inactiveBadge: {
    backgroundColor: "#FEE2E2",
  },

  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },

  statusText: {
    fontSize: 11,
    fontWeight: "800",
  },

  // ACTION BUTTONS

  staffActions: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },

  editButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#EFF6FF",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 9,
    gap: 5,
  },

  editText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "700",
  },

  toggleButton: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 9,
  },

  deactivateButton: {
    backgroundColor: "#FEF2F2",
  },

  activateButton: {
    backgroundColor: "#F0FDF4",
  },

  toggleText: {
    fontSize: 11,
    fontWeight: "700",
  },

  deleteButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 9,
  },

  deleteButtonText: {
    color: colors.red,
    fontSize: 11,
    fontWeight: "700",
  },

  // ADD / EDIT MODAL

  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(15,23,42,0.45)",
  },

  modalCard: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    padding: 24,
    maxHeight: "90%",
  },

  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 25,
  },

  modalTitle: {
    color: colors.text,
    fontSize: 21,
    fontWeight: "800",
  },

  modalSubtitle: {
    color: colors.secondary,
    fontSize: 12,
    marginTop: 5,
  },

  label: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 8,
  },

  input: {
    height: 52,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    paddingHorizontal: 14,
    color: colors.text,
    marginBottom: 18,
  },

  passwordRow: {
    height: 52,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
  },

  passwordInput: {
    flex: 1,
    color: colors.text,
    fontSize: 14,
  },

  passwordHint: {
    color: colors.secondary,
    fontSize: 11,
    marginTop: 8,
    marginBottom: 25,
    lineHeight: 17,
  },

  saveButton: {
    height: 52,
    backgroundColor: colors.primary,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },

  disabledButton: {
    opacity: 0.6,
  },

  saveButtonText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: "800",
  },

  cancelButton: {
    padding: 17,
    alignItems: "center",
  },

  cancelText: {
    color: colors.secondary,
    fontWeight: "700",
  },

  // DELETE CONFIRMATION MODAL

  deleteOverlay: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },

  deleteModalCard: {
    backgroundColor: colors.white,
    borderRadius: 22,
    padding: 24,
    width: "100%",
    maxWidth: 420,
    alignItems: "center",
  },

  deleteIconContainer: {
    width: 65,
    height: 65,
    borderRadius: 20,
    backgroundColor: "#FEE2E2",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },

  deleteModalTitle: {
    fontSize: 21,
    fontWeight: "800",
    color: colors.text,
    textAlign: "center",
    marginBottom: 10,
  },

  deleteModalDescription: {
    fontSize: 14,
    color: colors.secondary,
    lineHeight: 21,
    textAlign: "center",
    marginBottom: 20,
  },

  deleteWarning: {
    flexDirection: "row",
    gap: 10,
    backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: "#FDE68A",
    padding: 13,
    borderRadius: 12,
    marginBottom: 22,
    width: "100%",
  },

  deleteWarningText: {
    flex: 1,
    color: "#92400E",
    fontSize: 12,
    lineHeight: 18,
  },

  confirmDeleteButton: {
    backgroundColor: colors.red,
    width: "100%",
    height: 52,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },

  confirmDeleteText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: "800",
  },

  cancelDeleteButton: {
    width: "100%",
    padding: 16,
    alignItems: "center",
    marginTop: 5,
  },

  cancelDeleteText: {
    color: colors.secondary,
    fontSize: 14,
    fontWeight: "700",
  },
});
