
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import BackButton from "../../components/BackButton";
import { getSession } from "../../utils/auth";
import {
  addService,
  deleteService,
  getPriorityFees,
  getServices,
  initializeData,
  updatePriorityFees,
  updateService,
} from "../../utils/storage";

const colors = {
  primary: "#2563EB",
  background: "#EFF6FF",
  white: "#FFFFFF",
  text: "#0F172A",
  secondary: "#64748B",
  border: "#BFDBFE",
  light: "#DBEAFE",
  danger: "#DC2626",
  green: "#047857",
  greenBg: "#ECFDF5",
};

const money = (value) =>
  `₱${Number(value || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export default function ManageServicesScreen() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingFees, setSavingFees] = useState(false);
  const [authorized, setAuthorized] = useState(false);

  // Laundry service form
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [search, setSearch] = useState("");

  // Priority pricing settings
  const [priorityFee, setPriorityFee] = useState("0");
  const [expressFee, setExpressFee] = useState("0");
  const [savedFees, setSavedFees] = useState({
    Normal: 0,
    Priority: 0,
    Express: 0,
  });

  const [showPrioritySettings, setShowPrioritySettings] =
    useState(false);

  const [loadError, setLoadError] = useState("");

  // ------------------------------------
  // LOAD SERVICES AND PRIORITY FEES
  // ------------------------------------

  const loadServices = useCallback(async () => {
    try {
      setLoadError("");

      const session = await getSession();

      if (!session || session.role !== "admin") {
        setAuthorized(false);
        router.replace("/login");
        return;
      }

      setAuthorized(true);

      await initializeData();

      const [serviceData, priorityData] =
        await Promise.all([
          getServices(),
          getPriorityFees(),
        ]);

      setServices(serviceData);

      setSavedFees(priorityData);

      setPriorityFee(
        String(priorityData.Priority ?? 0)
      );

      setExpressFee(
        String(priorityData.Express ?? 0)
      );
    } catch (error) {
      const message =
        error.message ||
        "Unable to load laundry services.";

      setLoadError(message);

      Alert.alert("Error", message);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadServices();
    }, [loadServices])
  );

  // ------------------------------------
  // LAUNDRY SERVICE FORM
  // ------------------------------------

  const resetForm = () => {
    setShowForm(false);
    setEditingId(null);
    setName("");
    setPrice("");
  };

  const openAddForm = () => {
    setEditingId(null);
    setName("");
    setPrice("");
    setShowPrioritySettings(false);
    setShowForm(true);
  };

  const openEditForm = (service) => {
    setEditingId(service.id);
    setName(service.name);
    setPrice(
      String(
        service.pricePerKg ??
          service.price ??
          0
      )
    );
    setShowPrioritySettings(false);
    setShowForm(true);
  };

  const generateServiceId = () => {
    const highest = services.reduce(
      (max, service) => {
        const number = Number(
          String(service.id).replace(/^S/i, "")
        );

        return Number.isSafeInteger(number)
          ? Math.max(max, number)
          : max;
      },
      0
    );

    return `S${String(highest + 1).padStart(
      3,
      "0"
    )}`;
  };

  const handleSave = async () => {
    if (saving) return;

    const serviceName = name.trim();
    const servicePrice = Number(price);

    if (!serviceName || !price.trim()) {
      Alert.alert(
        "Incomplete",
        "Please enter the service name and price."
      );
      return;
    }

    if (
      !Number.isFinite(servicePrice) ||
      servicePrice <= 0
    ) {
      Alert.alert(
        "Invalid Price",
        "Please enter a price greater than zero."
      );
      return;
    }

    setSaving(true);

    try {
      if (editingId) {
        await updateService(editingId, {
          name: serviceName,
          price: servicePrice,
        });

        Alert.alert(
          "Success",
          "Laundry service updated successfully."
        );
      } else {
        const newServiceId =
          generateServiceId();

        await addService({
          id: newServiceId,
          name: serviceName,
          price: servicePrice,
        });

        Alert.alert(
          "Service Added",
          `${serviceName} has been added.\nService ID: ${newServiceId}`
        );
      }

      resetForm();

      await loadServices();
    } catch (error) {
      Alert.alert(
        "Error",
        error.message ||
          "Unable to save service."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (service) => {
    Alert.alert(
      "Delete Service",
      `Are you sure you want to delete "${service.name}"?`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteService(service.id);
              await loadServices();

              Alert.alert(
                "Deleted",
                "Laundry service deleted successfully."
              );
            } catch (error) {
              Alert.alert(
                "Cannot Delete",
                error.message ||
                  "Unable to delete service."
              );
            }
          },
        },
      ]
    );
  };

  // ------------------------------------
  // PRIORITY PRICING SETTINGS
  // ------------------------------------

  const openPriorityForm = () => {
    setShowForm(false);
    setShowPrioritySettings(true);

    setPriorityFee(
      String(savedFees.Priority ?? 0)
    );

    setExpressFee(
      String(savedFees.Express ?? 0)
    );
  };

  const cancelPriorityForm = () => {
    setPriorityFee(
      String(savedFees.Priority ?? 0)
    );

    setExpressFee(
      String(savedFees.Express ?? 0)
    );

    setShowPrioritySettings(false);
  };

  const handleSavePriorityFees = async () => {
    if (savingFees) return;

    const priority = Number(priorityFee);
    const express = Number(expressFee);

    if (
      !priorityFee.trim() ||
      !expressFee.trim()
    ) {
      Alert.alert(
        "Incomplete",
        "Please enter both Priority and Express fees. Use 0 if no surcharge applies."
      );
      return;
    }

    if (
      !Number.isFinite(priority) ||
      !Number.isFinite(express) ||
      priority < 0 ||
      express < 0
    ) {
      Alert.alert(
        "Invalid Surcharge",
        "Surcharges must be valid numbers greater than or equal to zero."
      );
      return;
    }

    if (
      !/^\d+(\.\d{1,2})?$/.test(
        priorityFee.trim()
      ) ||
      !/^\d+(\.\d{1,2})?$/.test(
        expressFee.trim()
      )
    ) {
      Alert.alert(
        "Invalid Amount",
        "Enter amounts with up to two decimal places."
      );
      return;
    }

    setSavingFees(true);

    try {
      const updated = await updatePriorityFees({
        Priority: priority,
        Express: express,
      });

      setSavedFees(updated);

      setPriorityFee(
        String(updated.Priority)
      );

      setExpressFee(
        String(updated.Express)
      );

      setShowPrioritySettings(false);

      Alert.alert(
        "Priority Fees Updated",
        "The new Priority and Express surcharges will apply to newly created orders. Existing order totals will not change."
      );
    } catch (error) {
      Alert.alert(
        "Unable to Save",
        error.message ||
          "Unable to update priority fees."
      );
    } finally {
      setSavingFees(false);
    }
  };

  // ------------------------------------
  // FILTER SERVICES
  // ------------------------------------

  const filteredServices = services.filter(
    (service) => {
      const keyword = search
        .trim()
        .toLowerCase();

      return (
        String(service.name || "")
          .toLowerCase()
          .includes(keyword) ||
        String(service.id)
          .toLowerCase()
          .includes(keyword)
      );
    }
  );

  // ------------------------------------
  // SERVICE LIST ITEM
  // ------------------------------------

  const renderService = ({ item }) => (
    <View style={styles.serviceCard}>
      <View style={styles.serviceHeader}>
        <View style={styles.serviceInfo}>
          <Text style={styles.serviceName}>
            {item.name}
          </Text>

          <Text style={styles.serviceId}>
            Service ID: {item.id}
          </Text>
        </View>

        <View style={styles.priceBadge}>
          <Text style={styles.priceText}>
            {money(
              item.pricePerKg ??
                item.price
            )}
          </Text>

          <Text style={styles.priceUnit}>
            per kg
          </Text>
        </View>
      </View>

      <View style={styles.actions}>
        <Pressable
          style={styles.editButton}
          onPress={() => openEditForm(item)}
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

        <Pressable
          style={styles.deleteButton}
          onPress={() => handleDelete(item)}
        >
          <Ionicons
            name="trash-outline"
            size={17}
            color={colors.danger}
          />

          <Text style={styles.deleteText}>
            Delete
          </Text>
        </Pressable>
      </View>
    </View>
  );

  // ------------------------------------
  // LOADING SCREEN
  // ------------------------------------

  if (loading || !authorized) {
    return (
      <View style={styles.center}>
        <ActivityIndicator
          size="large"
          color={colors.primary}
        />
      </View>
    );
  }

  // ------------------------------------
  // MAIN SCREEN
  // ------------------------------------

  return (
    <View style={styles.container}>
      <FlatList
        data={
          showForm || showPrioritySettings
            ? []
            : filteredServices
        }
        keyExtractor={(item) =>
          String(item.id)
        }
        renderItem={renderService}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={
          styles.content
        }
        ListHeaderComponent={
          <>
            <BackButton />

            <Text style={styles.title}>
              Manage Services
            </Text>

            <Text style={styles.subtitle}>
              Manage laundry service rates and
              order priority surcharges.
            </Text>

            {/* SERVICE COUNT */}

            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>
                Available Laundry Services
              </Text>

              <Text style={styles.summaryNumber}>
                {services.length}
              </Text>
            </View>

            {!!loadError && (
              <View style={styles.errorCard}>
                <Text style={styles.errorText}>
                  {loadError}
                </Text>
              </View>
            )}

            {/* PRIORITY PRICING */}

            {!showForm && (
              <View style={styles.priorityCard}>
                <View
                  style={styles.priorityHeader}
                >
                  <View
                    style={styles.priorityHeaderText}
                  >
                    <View
                      style={styles.priorityTitleRow}
                    >
                      <Ionicons
                        name="flash-outline"
                        size={21}
                        color={colors.primary}
                      />

                      <Text
                        style={styles.priorityTitle}
                      >
                        Order Priority Pricing
                      </Text>
                    </View>

                    <Text
                      style={styles.priorityDescription}
                    >
                      Additional fees based on
                      processing priority.
                    </Text>
                  </View>
                </View>

                {!showPrioritySettings ? (
                  <>
                    <PriorityFeeRow
                      name="Normal"
                      fee={0}
                      description="Standard processing"
                    />

                    <PriorityFeeRow
                      name="Priority"
                      fee={
                        savedFees.Priority
                      }
                      description="Priority processing"
                    />

                    <PriorityFeeRow
                      name="Express"
                      fee={
                        savedFees.Express
                      }
                      description="Express processing"
                    />

                    <Text
                      style={styles.priorityNote}
                    >
                      Surcharges are charged per
                      kilogram, in addition to
                      the selected laundry
                      service rate.
                    </Text>

                    <Pressable
                      style={
                        styles.priorityEditButton
                      }
                      onPress={openPriorityForm}
                    >
                      <Ionicons
                        name="settings-outline"
                        size={18}
                        color={colors.white}
                      />

                      <Text
                        style={
                          styles.priorityEditText
                        }
                      >
                        Configure Priority Fees
                      </Text>
                    </Pressable>
                  </>
                ) : (
                  <>
                    <Text
                      style={styles.formHint}
                    >
                      Set the additional charge
                      per kilogram. Enter 0 to
                      disable a surcharge.
                    </Text>

                    <View
                      style={styles.normalFeeCard}
                    >
                      <Text
                        style={styles.normalFeeTitle}
                      >
                        Normal Processing
                      </Text>

                      <Text
                        style={styles.normalFeeValue}
                      >
                        ₱0.00/kg
                      </Text>

                      <Text
                        style={styles.normalFeeHint}
                      >
                        No additional charge
                      </Text>
                    </View>

                    <Text style={styles.label}>
                      Priority Surcharge
                      (₱/kg)
                    </Text>

                    <TextInput
                      style={styles.input}
                      placeholder="Example: 10"
                      placeholderTextColor="#94A3B8"
                      keyboardType="decimal-pad"
                      value={priorityFee}
                      onChangeText={
                        setPriorityFee
                      }
                    />

                    <Text style={styles.label}>
                      Express Surcharge
                      (₱/kg)
                    </Text>

                    <TextInput
                      style={styles.input}
                      placeholder="Example: 20"
                      placeholderTextColor="#94A3B8"
                      keyboardType="decimal-pad"
                      value={expressFee}
                      onChangeText={
                        setExpressFee
                      }
                    />

                    <View
                      style={styles.exampleCard}
                    >
                      <Ionicons
                        name="information-circle-outline"
                        size={19}
                        color={colors.primary}
                      />

                      <Text
                        style={styles.exampleText}
                      >
                        Example: For 5 kg of
                        laundry, a ₱10/kg
                        Priority fee adds ₱50
                        to the base laundry cost.
                      </Text>
                    </View>

                    <Pressable
                      style={[
                        styles.primaryButton,
                        savingFees &&
                          styles.disabled,
                      ]}
                      onPress={
                        handleSavePriorityFees
                      }
                      disabled={savingFees}
                    >
                      <Text
                        style={
                          styles.primaryButtonText
                        }
                      >
                        {savingFees
                          ? "Saving..."
                          : "Save Priority Fees"}
                      </Text>
                    </Pressable>

                    <Pressable
                      style={styles.cancelButton}
                      onPress={
                        cancelPriorityForm
                      }
                      disabled={savingFees}
                    >
                      <Text
                        style={styles.cancelText}
                      >
                        Cancel
                      </Text>
                    </Pressable>
                  </>
                )}
              </View>
            )}

            {/* SERVICE ADD/EDIT FORM */}

            {showForm ? (
              <View style={styles.formCard}>
                <Text style={styles.formTitle}>
                  {editingId
                    ? "Edit Laundry Service"
                    : "Add Laundry Service"}
                </Text>

                {editingId && (
                  <Text style={styles.editingId}>
                    Service ID: {editingId}
                  </Text>
                )}

                <Text style={styles.label}>
                  Service Name
                </Text>

                <TextInput
                  style={styles.input}
                  placeholder="Example: Comforter Cleaning"
                  placeholderTextColor="#94A3B8"
                  value={name}
                  onChangeText={setName}
                />

                <Text style={styles.label}>
                  Price per Kilogram (₱)
                </Text>

                <TextInput
                  style={styles.input}
                  placeholder="Example: 80"
                  placeholderTextColor="#94A3B8"
                  keyboardType="decimal-pad"
                  value={price}
                  onChangeText={setPrice}
                />

                <Text style={styles.helperText}>
                  Service IDs are generated
                  automatically. Priority fees
                  are configured separately.
                </Text>

                <Pressable
                  style={[
                    styles.primaryButton,
                    saving && styles.disabled,
                  ]}
                  onPress={handleSave}
                  disabled={saving}
                >
                  <Text
                    style={styles.primaryButtonText}
                  >
                    {saving
                      ? "Saving..."
                      : editingId
                      ? "Save Changes"
                      : "Add Service"}
                  </Text>
                </Pressable>

                <Pressable
                  style={styles.cancelButton}
                  onPress={resetForm}
                  disabled={saving}
                >
                  <Text style={styles.cancelText}>
                    Cancel
                  </Text>
                </Pressable>
              </View>
            ) : !showPrioritySettings ? (
              <>
                {/* ADD SERVICE */}

                <Pressable
                  style={styles.primaryButton}
                  onPress={openAddForm}
                >
                  <Text
                    style={styles.primaryButtonText}
                  >
                    + Add Laundry Service
                  </Text>
                </Pressable>

                {/* SEARCH */}

                <TextInput
                  style={styles.searchInput}
                  placeholder="Search services..."
                  placeholderTextColor="#94A3B8"
                  value={search}
                  onChangeText={setSearch}
                />

                <Text style={styles.sectionTitle}>
                  Service List
                </Text>
              </>
            ) : null}
          </>
        }
        ListEmptyComponent={
          showForm || showPrioritySettings
            ? null
            : (
              <Text style={styles.emptyText}>
                No laundry services found.
              </Text>
            )
        }
      />

      {/* BOTTOM NAVIGATION */}

      <View style={styles.tabBar}>
        <TabButton
          title="Home"
          icon="home-outline"
          onPress={() =>
            router.replace("/admin")
          }
        />

        <TabButton
          title="Orders"
          icon="receipt-outline"
          onPress={() =>
            router.push("/staff/orders")
          }
        />

        <TabButton
          title="New Order"
          icon="add-circle-outline"
          onPress={() =>
            router.push(
              "/staff/create-order"
            )
          }
        />

        <TabButton
          title="Customers"
          icon="people-outline"
          onPress={() =>
            router.push(
              "/staff/customers"
            )
          }
        />

        <TabButton
          title="Services"
          icon="shirt"
          active
          onPress={() => {}}
        />

        <TabButton
          title="Reports"
          icon="bar-chart-outline"
          onPress={() =>
            router.push(
              "/admin/reports"
            )
          }
        />
      </View>
    </View>
  );
}

// ------------------------------------
// PRIORITY FEE DISPLAY ROW
// ------------------------------------

function PriorityFeeRow({
  name,
  fee,
  description,
}) {
  return (
    <View style={styles.priorityFeeRow}>
      <View style={styles.priorityFeeInfo}>
        <Text style={styles.priorityFeeName}>
          {name}
        </Text>

        <Text
          style={styles.priorityFeeDescription}
        >
          {description}
        </Text>
      </View>

      <View style={styles.priorityFeeBadge}>
        <Text
          style={styles.priorityFeeAmount}
        >
          {money(fee)}
        </Text>

        <Text
          style={styles.priorityFeeUnit}
        >
          per kg
        </Text>
      </View>
    </View>
  );
}

// ------------------------------------
// BOTTOM NAVIGATION BUTTON
// ------------------------------------

function TabButton({
  title,
  icon,
  onPress,
  active = false,
}) {
  return (
    <Pressable
      style={styles.tabButton}
      onPress={onPress}
    >
      <Ionicons
        name={icon}
        size={22}
        color={
          active
            ? colors.primary
            : colors.secondary
        }
      />

      <Text
        style={[
          styles.tabText,
          active &&
            styles.activeTabText,
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

// ------------------------------------
// STYLES
// ------------------------------------

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },

  center: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: "center",
    alignItems: "center",
  },

  content: {
    padding: 20,
    paddingTop: 55,
    paddingBottom: 50,
  },

  title: {
    color: colors.text,
    fontSize: 28,
    fontWeight: "800",
  },

  subtitle: {
    color: colors.secondary,
    fontSize: 14,
    marginTop: 7,
    marginBottom: 22,
  },

  summaryCard: {
    backgroundColor: colors.primary,
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
  },

  summaryLabel: {
    color: colors.light,
    fontSize: 14,
  },

  summaryNumber: {
    color: colors.white,
    fontSize: 34,
    fontWeight: "800",
    marginTop: 5,
  },

  primaryButton: {
    backgroundColor: colors.primary,
    paddingVertical: 15,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
    minHeight: 48,
  },

  primaryButtonText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: "700",
  },

  disabled: {
    opacity: 0.6,
  },

  searchInput: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 14,
    fontSize: 15,
    color: colors.text,
    marginBottom: 22,
  },

  sectionTitle: {
    color: colors.text,
    fontSize: 19,
    fontWeight: "800",
    marginBottom: 15,
  },

  serviceCard: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 17,
    marginBottom: 13,
  },

  serviceHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },

  serviceInfo: {
    flex: 1,
  },

  serviceName: {
    color: colors.text,
    fontSize: 17,
    fontWeight: "700",
  },

  serviceId: {
    color: colors.secondary,
    fontSize: 13,
    marginTop: 5,
  },

  priceBadge: {
    backgroundColor: colors.light,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: "center",
  },

  priceText: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: "800",
  },

  priceUnit: {
    color: colors.secondary,
    fontSize: 11,
    marginTop: 3,
  },

  actions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 17,
  },

  editButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.primary,
    paddingVertical: 11,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 7,
  },

  editText: {
    color: colors.primary,
    fontWeight: "700",
  },

  deleteButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.danger,
    paddingVertical: 11,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 7,
  },

  deleteText: {
    color: colors.danger,
    fontWeight: "700",
  },

  formCard: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 20,
  },

  formTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: "800",
    marginBottom: 18,
  },

  editingId: {
    color: colors.primary,
    fontWeight: "700",
    marginBottom: 18,
  },

  label: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 8,
  },

  input: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 14,
    fontSize: 15,
    color: colors.text,
    marginBottom: 17,
  },

  helperText: {
    color: colors.secondary,
    fontSize: 12,
    marginBottom: 22,
    lineHeight: 19,
  },

  cancelButton: {
    paddingVertical: 12,
    alignItems: "center",
  },

  cancelText: {
    color: colors.secondary,
    fontWeight: "700",
  },

  emptyText: {
    color: colors.secondary,
    textAlign: "center",
    marginTop: 25,
  },

  errorCard: {
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    padding: 14,
    borderRadius: 10,
    marginBottom: 18,
  },

  errorText: {
    color: colors.danger,
    fontSize: 13,
  },

  // ------------------------------------
  // PRIORITY PRICING STYLES
  // ------------------------------------

  priorityCard: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 18,
    marginBottom: 20,
  },

  priorityHeader: {
    marginBottom: 15,
  },

  priorityHeaderText: {
    flex: 1,
  },

  priorityTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginBottom: 8,
  },

  priorityTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "800",
    flex: 1,
  },

  priorityDescription: {
    color: colors.secondary,
    fontSize: 13,
    lineHeight: 19,
  },

  priorityFeeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
    gap: 12,
  },

  priorityFeeInfo: {
    flex: 1,
  },

  priorityFeeName: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "700",
  },

  priorityFeeDescription: {
    color: colors.secondary,
    fontSize: 12,
    marginTop: 4,
  },

  priorityFeeBadge: {
    backgroundColor: colors.light,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: "center",
  },

  priorityFeeAmount: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: "800",
  },

  priorityFeeUnit: {
    color: colors.secondary,
    fontSize: 11,
    marginTop: 3,
  },

  priorityNote: {
    color: colors.secondary,
    fontSize: 12,
    lineHeight: 19,
    marginTop: 15,
    marginBottom: 17,
  },

  priorityEditButton: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },

  priorityEditText: {
    color: colors.white,
    fontWeight: "700",
    fontSize: 14,
  },

  formHint: {
    color: colors.secondary,
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 17,
  },

  normalFeeCard: {
    backgroundColor: colors.greenBg,
    borderRadius: 10,
    padding: 15,
    marginBottom: 20,
  },

  normalFeeTitle: {
    color: colors.text,
    fontWeight: "700",
    fontSize: 14,
  },

  normalFeeValue: {
    color: colors.green,
    fontWeight: "800",
    fontSize: 20,
    marginTop: 6,
  },

  normalFeeHint: {
    color: colors.green,
    fontSize: 12,
    marginTop: 4,
  },

  exampleCard: {
    backgroundColor: colors.background,
    padding: 14,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 20,
  },

  exampleText: {
    color: colors.secondary,
    fontSize: 12,
    lineHeight: 19,
    flex: 1,
  },

  tabBar: {
    flexDirection: "row",
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 12,
    paddingBottom: 15,
    paddingHorizontal: 4,
  },

  tabButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  tabText: {
    color: colors.secondary,
    fontSize: 10,
    fontWeight: "600",
    marginTop: 5,
  },

  activeTabText: {
    color: colors.primary,
    fontWeight: "800",
  },
});
