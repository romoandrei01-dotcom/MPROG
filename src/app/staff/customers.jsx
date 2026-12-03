
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import BackButton from "../../components/BackButton";
import { getSession } from "../../utils/auth";
import {
  addCustomer,
  getCustomers,
  initializeData,
  updateCustomer,
} from "../../utils/storage";

const blue = "#2563EB";

export default function CustomersScreen() {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState("");

  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState(null);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");

  const [saving, setSaving] = useState(false);

  const loadCustomers = useCallback(async () => {
    try {
      const session = await getSession();

      if (
        !session ||
        !["staff", "admin"].includes(session.role)
      ) {
        setRole("");
        router.replace("/login");
        return;
      }

      setRole(session.role);

      await initializeData();

      const customerList = await getCustomers();
      setCustomers(customerList);
    } catch (error) {
      Alert.alert(
        "Error",
        error.message || "Unable to load customers."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadCustomers();
    }, [loadCustomers])
  );

  const openAdd = () => {
    setEditing(null);
    setName("");
    setPhone("");
    setAddress("");
    setModalVisible(true);
  };

  const openEdit = (customer) => {
    setEditing(customer);
    setName(customer.name || "");
    setPhone(customer.phone || "");
    setAddress(customer.address || "");
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (saving) return;

    if (!name.trim() || !phone.trim()) {
      Alert.alert(
        "Required",
        "Please enter customer name and phone."
      );
      return;
    }

    try {
      setSaving(true);

      if (editing) {
        await updateCustomer(editing.id, {
          name: name.trim(),
          phone: phone.trim(),
          address: address.trim(),
        });
      } else {
        const existing = await getCustomers();

        const nextNumber =
          Math.max(
            0,
            ...existing.map((item) => {
              const number = Number(
                String(item.id).replace(/\D/g, "")
              );

              return Number.isFinite(number)
                ? number
                : 0;
            })
          ) + 1;

        const id = `C${String(nextNumber).padStart(
          3,
          "0"
        )}`;

        await addCustomer({
          id,
          name: name.trim(),
          phone: phone.trim(),
          address: address.trim(),
        });
      }

      const wasEditing = !!editing;

      setModalVisible(false);
      setEditing(null);

      await loadCustomers();

      Alert.alert(
        "Success",
        wasEditing
          ? "Customer updated successfully."
          : "Customer registered successfully."
      );
    } catch (error) {
      Alert.alert(
        "Error",
        error.message || "Unable to save customer."
      );
    } finally {
      setSaving(false);
    }
  };

  const filtered = customers.filter((customer) => {
    const query = search.trim().toLowerCase();

    return (
      String(customer.id).toLowerCase().includes(query) ||
      String(customer.name || "")
        .toLowerCase()
        .includes(query) ||
      String(customer.phone || "")
        .toLowerCase()
        .includes(query)
    );
  });

  if (!role) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={blue} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <>
            <BackButton />

            <Text style={styles.title}>
              Manage Customers
            </Text>

            <Text style={styles.subtitle}>
              Register, search, and update customer
              information.
            </Text>

            <Pressable
              style={styles.primaryButton}
              onPress={openAdd}
            >
              <Text style={styles.primaryText}>
                + Register Customer
              </Text>
            </Pressable>

            <TextInput
              style={styles.input}
              placeholder="Search name, Customer ID, or phone"
              placeholderTextColor="#94A3B8"
              value={search}
              onChangeText={setSearch}
            />

            <Text style={styles.sectionTitle}>
              Customers ({filtered.length})
            </Text>
          </>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.customerName}>
                {item.name}
              </Text>

              <Text style={styles.customerId}>
                {item.id}
              </Text>
            </View>

            <Text style={styles.detail}>
              Phone: {item.phone}
            </Text>

            {!!item.address && (
              <Text style={styles.detail}>
                Address: {item.address}
              </Text>
            )}

            <Pressable
              style={styles.editButton}
              onPress={() => openEdit(item)}
            >
              <Text style={styles.editText}>
                Edit Customer
              </Text>
            </Pressable>
          </View>
        )}
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator
              size="large"
              color={blue}
            />
          ) : (
            <Text style={styles.empty}>
              No customers found.
            </Text>
          )
        }
      />

      <View style={styles.tabBar}>
        <TabButton
          title="Home"
          icon="home-outline"
          onPress={() =>
            router.replace(
              role === "admin" ? "/admin" : "/staff"
            )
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
            router.push("/staff/create-order")
          }
        />

        <TabButton
          title="Customers"
          icon="people"
          active
          onPress={() => {}}
        />

        {role === "admin" && (
          <>
            <TabButton
              title="Services"
              icon="shirt-outline"
              onPress={() =>
                router.push("/admin/services")
              }
            />

            <TabButton
              title="Reports"
              icon="bar-chart-outline"
              onPress={() =>
                router.push("/admin/reports")
              }
            />
          </>
        )}
      </View>

      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (!saving) setModalVisible(false);
        }}
      >
        <View style={styles.modalOverlay}>
          <ScrollView
            contentContainerStyle={styles.modalScroll}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>
                {editing
                  ? "Edit Customer"
                  : "Register Customer"}
              </Text>

              <TextInput
                style={styles.input}
                placeholder="Full Name"
                placeholderTextColor="#94A3B8"
                value={name}
                onChangeText={setName}
              />

              <TextInput
                style={styles.input}
                placeholder="Phone Number"
                placeholderTextColor="#94A3B8"
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
              />

              <TextInput
                style={styles.input}
                placeholder="Address (Optional)"
                placeholderTextColor="#94A3B8"
                value={address}
                onChangeText={setAddress}
              />

              <Pressable
                style={[
                  styles.primaryButton,
                  saving && styles.disabledButton,
                ]}
                onPress={handleSave}
                disabled={saving}
              >
                <Text style={styles.primaryText}>
                  {saving
                    ? "Saving..."
                    : "Save Customer"}
                </Text>
              </Pressable>

              <Pressable
                style={styles.cancelButton}
                onPress={() =>
                  setModalVisible(false)
                }
                disabled={saving}
              >
                <Text style={styles.cancelText}>
                  Cancel
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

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
          active ? blue : "#64748B"
        }
      />

      <Text
        style={[
          styles.tabText,
          active && styles.activeTabText,
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#EFF6FF",
  },

  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#EFF6FF",
  },

  content: {
    padding: 20,
    paddingTop: 50,
    paddingBottom: 50,
  },

  title: {
    fontSize: 26,
    fontWeight: "800",
    color: "#0F172A",
  },

  subtitle: {
    color: "#64748B",
    marginTop: 7,
    marginBottom: 22,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 12,
  },

  primaryButton: {
    backgroundColor: blue,
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 16,
  },

  primaryText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 15,
  },

  disabledButton: {
    opacity: 0.6,
  },

  input: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    borderRadius: 12,
    padding: 14,
    marginBottom: 15,
    color: "#0F172A",
  },

  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#BFDBFE",
    padding: 16,
    marginBottom: 12,
  },

  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  customerName: {
    fontSize: 17,
    fontWeight: "800",
    color: "#0F172A",
    flex: 1,
  },

  customerId: {
    color: blue,
    fontWeight: "800",
    marginLeft: 10,
  },

  detail: {
    color: "#64748B",
    marginTop: 8,
  },

  editButton: {
    marginTop: 15,
    borderRadius: 9,
    backgroundColor: "#DBEAFE",
    padding: 11,
    alignItems: "center",
  },

  editText: {
    color: blue,
    fontWeight: "700",
  },

  empty: {
    color: "#64748B",
    textAlign: "center",
    marginTop: 25,
  },

  tabBar: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#BFDBFE",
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
    color: "#64748B",
    fontSize: 10,
    fontWeight: "600",
    marginTop: 5,
  },

  activeTabText: {
    color: blue,
    fontWeight: "800",
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.5)",
  },

  modalScroll: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
  },

  modalCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 22,
  },

  modalTitle: {
    fontSize: 21,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 20,
  },

  cancelButton: {
    alignItems: "center",
    padding: 12,
  },

  cancelText: {
    color: "#64748B",
    fontWeight: "700",
  },
});
