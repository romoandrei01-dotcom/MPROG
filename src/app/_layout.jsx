
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  ActivityIndicator,
  View,
} from "react-native";

import { getSession } from "../utils/auth";

// ========================================
// AUTHENTICATION CONTEXT
// ========================================

const AuthContext = createContext(null);

export function useAuth() {
  return useContext(AuthContext);
}

// ========================================
// ROOT LAYOUT
// ========================================

export default function RootLayout() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  // ========================================
  // LOAD EXISTING SESSION
  // ========================================

  useEffect(() => {
    let mounted = true;

    const loadSession = async () => {
      try {
        const currentSession = await getSession();

        if (mounted) {
          setSession(currentSession);
        }
      } catch (error) {
        console.error("Session loading error:", error);

        if (mounted) {
          setSession(null);
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    loadSession();

    return () => {
      mounted = false;
    };
  }, []);

  // ========================================
  // REFRESH SESSION
  // ========================================

  const refreshSession = async () => {
    const currentSession = await getSession();
    setSession(currentSession);
    return currentSession;
  };

  // ========================================
  // ROLE-BASED ACCESS CONTROL
  // ========================================

  const role = String(session?.role || "").toLowerCase();

  const isAdmin = role === "admin";
  const isStaff = role === "staff";
  const isCustomer = role === "customer";

  const isAuthenticated =
    !!session && (isAdmin || isStaff || isCustomer);

  // ========================================
  // LOADING SCREEN
  // ========================================

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: "#EFF6FF",
        }}
      >
        <ActivityIndicator
          size="large"
          color="#2563EB"
        />
      </View>
    );
  }

  // ========================================
  // APPLICATION ROUTES
  // ========================================

  return (
    <AuthContext.Provider
      value={{
        session,
        setSession,
        refreshSession,
        loading,
        isAuthenticated,
        isAdmin,
        isStaff,
        isCustomer,
      }}
    >
      <StatusBar style="dark" />

      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: {
            backgroundColor: "#EFF6FF",
          },
        }}
      >
        {/* PUBLIC SCREENS */}

        <Stack.Screen name="index" />

        <Stack.Screen name="manual" />

        {/* LOGIN SCREEN */}

        <Stack.Protected guard={!isAuthenticated}>
          <Stack.Screen name="login" />
        </Stack.Protected>

        {/* STAFF ONLY SCREENS */}

        <Stack.Protected guard={isStaff}>
          <Stack.Screen name="staff/index" />
        </Stack.Protected>

        {/* STAFF AND ADMIN SCREENS */}

        <Stack.Protected guard={isStaff || isAdmin}>
          <Stack.Screen name="staff/customers" />

          <Stack.Screen name="staff/create-order" />

          <Stack.Screen name="staff/orders" />

          <Stack.Screen
            name="staff/scan-order"
            options={{
              headerShown: false,
              presentation: "card",
              animation: "slide_from_right",
              gestureEnabled: true,
            }}
          />

          <Stack.Screen name="orders/[id]" />
        </Stack.Protected>

        {/* ADMIN ONLY SCREENS */}

        <Stack.Protected guard={isAdmin}>
          <Stack.Screen name="admin/index" />

          <Stack.Screen name="admin/services" />

          <Stack.Screen name="admin/staff" />

          <Stack.Screen name="admin/reports" />
        </Stack.Protected>

        {/* CUSTOMER ONLY SCREENS */}

        <Stack.Protected guard={isCustomer}>
          <Stack.Screen name="customer/index" />

          <Stack.Screen name="customer/orders/[id]" />
        </Stack.Protected>

        {/* AUTHENTICATED SETTINGS */}

        <Stack.Protected guard={isAuthenticated}>
          <Stack.Screen name="settings" />
        </Stack.Protected>
      </Stack>
    </AuthContext.Provider>
  );
}
