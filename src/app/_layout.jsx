import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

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
        console.error(
          "Session loading error:",
          error
        );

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
  // APPLICATION ROUTES
  // ========================================

  return (
    <AuthContext.Provider
      value={{
        session,
        setSession,
        loading,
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
        {/* ==================================
            PUBLIC SCREENS
        ================================== */}

        <Stack.Screen
          name="index"
        />

        <Stack.Screen
          name="login"
        />

        <Stack.Screen
          name="manual"
        />

        {/* ==================================
            STAFF SCREENS
        ================================== */}

        <Stack.Screen
          name="staff/index"
        />

        <Stack.Screen
          name="staff/customers"
        />

        <Stack.Screen
          name="staff/create-order"
        />

        <Stack.Screen
          name="staff/orders"
        />

        {/* STAFF AND ADMIN QR SCANNER */}

        <Stack.Screen
          name="staff/scan-order"
          options={{
            headerShown: false,
            presentation: "card",
            animation: "slide_from_right",
            gestureEnabled: true,
          }}
        />

        {/* ==================================
            ADMIN SCREENS
        ================================== */}

        <Stack.Screen
          name="admin/index"
        />

        <Stack.Screen
          name="admin/services"
        />

        <Stack.Screen
          name="admin/staff"
        />

        <Stack.Screen
          name="admin/reports"
        />

        {/* ==================================
            CUSTOMER SCREENS
        ================================== */}

        <Stack.Screen
          name="customer/index"
        />

        <Stack.Screen
          name="customer/orders/[id]"
        />

        {/* ==================================
            SHARED ORDER DETAILS
        ================================== */}

        <Stack.Screen
          name="orders/[id]"
        />

        {/* ==================================
            SHARED SETTINGS
        ================================== */}

        <Stack.Screen
          name="settings"
        />
      </Stack>
    </AuthContext.Provider>
  );
}