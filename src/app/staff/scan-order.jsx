import Ionicons from "@expo/vector-icons/Ionicons";
import {
    CameraView,
    useCameraPermissions,
} from "expo-camera";
import {
    router,
    useFocusEffect,
} from "expo-router";
import {
    useCallback,
    useRef,
    useState,
} from "react";
import {
    ActivityIndicator,
    Alert,
    Keyboard,
    Linking,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

import { getSession } from "../../utils/auth";

import {
    getOrderById,
    getOrderByQRCode,
} from "../../utils/storage";

// ========================================
// THEME
// ========================================

const colors = {
  primary: "#2563EB",
  primaryDark: "#1D4ED8",
  background: "#EFF6FF",
  white: "#FFFFFF",
  text: "#0F172A",
  secondary: "#64748B",
  border: "#BFDBFE",
  blueLight: "#DBEAFE",
  green: "#16A34A",
  greenLight: "#DCFCE7",
  orange: "#EA580C",
  orangeLight: "#FFEDD5",
  red: "#DC2626",
  redLight: "#FEE2E2",
  dark: "#020617",
};

const FRAME_SIZE = 210;

// ========================================
// QR SCANNER SCREEN
// ========================================

export default function ScanOrderScreen() {
  const [
    permission,
    requestPermission,
    getPermission,
  ] = useCameraPermissions();

  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [role, setRole] = useState(null);
  const [focused, setFocused] = useState(false);

  const [mode, setMode] = useState("camera");
  const [scanned, setScanned] = useState(false);
  const [busy, setBusy] = useState(false);

  const [orderId, setOrderId] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const [flashlight, setFlashlight] = useState(false);

  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [cameraKey, setCameraKey] = useState(0);

  const scanLock = useRef(false);
  const activeRef = useRef(false);
  const requestVersion = useRef(0);

  // ========================================
  // AUTHORIZATION
  // ========================================

  useFocusEffect(
    useCallback(() => {
      let active = true;

      activeRef.current = true;
      scanLock.current = false;

      setFocused(true);
      setLoading(true);
      setAuthorized(false);
      setScanned(false);
      setBusy(false);
      setErrorMessage("");
      setCameraError("");
      setCameraReady(false);
      setFlashlight(false);

      async function authorize() {
        try {
          const session = await getSession();

          if (!active) return;

          if (
            !session ||
            !["staff", "admin"].includes(session.role)
          ) {
            setAuthorized(false);

            Alert.alert(
              "Access Restricted",
              "Only authorized staff and administrators can scan laundry orders."
            );

            router.replace("/login");
            return;
          }

          setRole(session.role);
          setAuthorized(true);

          setCameraKey((previous) => previous + 1);
        } catch (error) {
          if (!active) return;

          setAuthorized(false);

          Alert.alert(
            "Authentication Error",
            error.message ||
              "Unable to verify your account."
          );

          router.replace("/login");
        } finally {
          if (active) {
            setLoading(false);
          }
        }
      }

      authorize();

      return () => {
        active = false;
        activeRef.current = false;

        requestVersion.current += 1;
        scanLock.current = true;

        setFocused(false);
        setCameraReady(false);
        setFlashlight(false);
      };
    }, [])
  );

  // ========================================
  // BACK NAVIGATION
  // ========================================

  function handleBack() {
    requestVersion.current += 1;
    scanLock.current = true;

    setFocused(false);
    setCameraReady(false);
    setFlashlight(false);

    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace(
      role === "admin" ? "/admin" : "/staff"
    );
  }

  // ========================================
  // RESTART CAMERA
  // ========================================

  function restartCamera() {
    if (busy) return;

    requestVersion.current += 1;
    scanLock.current = false;

    setScanned(false);
    setBusy(false);
    setCameraReady(false);
    setCameraError("");
    setErrorMessage("");
    setFlashlight(false);

    setCameraKey((previous) => previous + 1);
  }

  // ========================================
  // RESET SCANNER
  // ========================================

  function resetScanner() {
    restartCamera();
  }

  // ========================================
  // SWITCH SCANNER MODE
  // ========================================

  function changeMode(nextMode) {
    if (
      busy ||
      (scanLock.current && !scanned)
    ) {
      return;
    }

    requestVersion.current += 1;
    scanLock.current = false;

    Keyboard.dismiss();

    setMode(nextMode);
    setScanned(false);
    setErrorMessage("");
    setCameraError("");
    setCameraReady(false);
    setFlashlight(false);

    if (nextMode === "camera") {
      setCameraKey((previous) => previous + 1);
    }
  }

  // ========================================
  // CAMERA PERMISSION
  // ========================================

  async function handleCameraPermission() {
    try {
      const result = await requestPermission();

      if (!activeRef.current) return;

      if (!result.granted) {
        setErrorMessage(
          "Camera permission is required to scan QR codes. You can still search using an Order ID."
        );
      } else {
        setErrorMessage("");
        setCameraError("");
        setCameraReady(false);

        setCameraKey((previous) => previous + 1);
      }
    } catch (error) {
      setErrorMessage(
        error.message ||
          "Unable to request camera permission."
      );
    }
  }

  // ========================================
  // REFRESH CAMERA PERMISSION
  // ========================================

  async function refreshCameraPermission() {
    try {
      const result = await getPermission();

      if (!activeRef.current) return;

      if (result.granted) {
        restartCamera();
      } else {
        setErrorMessage(
          "Camera permission is still disabled."
        );
      }
    } catch (error) {
      setErrorMessage(
        error.message ||
          "Unable to check camera permission."
      );
    }
  }

  // ========================================
  // OPEN DEVICE SETTINGS
  // ========================================

  async function openDeviceSettings() {
    try {
      await Linking.openSettings();
    } catch (error) {
      Alert.alert(
        "Settings Unavailable",
        "Please enable camera access in your device settings."
      );
    }
  }

  // ========================================
  // CAMERA INITIALIZATION
  // ========================================

  function handleCameraReady() {
    if (!activeRef.current) return;

    setCameraReady(true);
    setCameraError("");

    console.log("WashTrack camera is ready.");
  }

  function handleCameraError(error) {
    if (!activeRef.current) return;

    setCameraReady(false);
    setFlashlight(false);

    setCameraError(
      error?.message ||
        "Unable to initialize the camera."
    );

    console.error("WashTrack camera error:", error);
  }

  // ========================================
  // FLASHLIGHT CONTROL
  // ========================================

  function toggleFlashlight() {
    if (!cameraReady || scanned || busy) return;

    setFlashlight((previous) => !previous);
  }

  // ========================================
  // OPEN ORDER DETAILS
  // ========================================

  function openOrder(order, qrPayload = "") {
    if (
      !order ||
      order.id === undefined ||
      order.id === null ||
      String(order.id).trim() === ""
    ) {
      throw new Error(
        "The selected laundry order is invalid."
      );
    }

    scanLock.current = true;

    setFlashlight(false);
    setCameraReady(false);
    setFocused(false);

    router.replace({
      pathname: "/orders/[id]",
      params: {
        id: String(order.id),
        ...(qrPayload ? { qrPayload } : {}),
      },
    });
  }

  // ========================================
  // VERIFY CURRENT USER
  // ========================================

  async function verifyAccess() {
    const session = await getSession();

    return Boolean(
      session &&
        ["staff", "admin"].includes(session.role)
    );
  }

  // ========================================
  // HANDLE QR CODE SCAN
  // ========================================

  async function handleBarcodeScanned(result) {
    if (
      !activeRef.current ||
      !authorized ||
      !cameraReady ||
      mode !== "camera" ||
      scanLock.current ||
      scanned ||
      busy
    ) {
      return;
    }

    const qrData = String(
      result?.data || ""
    ).trim();

    if (!qrData) return;

    scanLock.current = true;

    const currentRequest =
      ++requestVersion.current;

    const isCurrent = () =>
      activeRef.current &&
      requestVersion.current === currentRequest;

    setScanned(true);
    setBusy(true);
    setErrorMessage("");
    setFlashlight(false);

    try {
      const allowed = await verifyAccess();

      if (!isCurrent()) return;

      if (!allowed) {
        setAuthorized(false);
        router.replace("/login");
        return;
      }

      if (typeof getOrderByQRCode !== "function") {
        throw new Error(
          "The QR lookup function is not available in storage.js."
        );
      }

      const order = await getOrderByQRCode(qrData);

      if (!isCurrent()) return;

      if (!order) {
        setErrorMessage(
          "No matching WashTrack order was found. Make sure you are scanning a valid laundry order ticket, not a GCash payment QR."
        );

        return;
      }

      openOrder(order, qrData);
    } catch (error) {
      if (!isCurrent()) return;

      setErrorMessage(
        error.message ||
          "Unable to identify this QR code."
      );
    } finally {
      if (isCurrent()) {
        setBusy(false);
      }
    }
  }

  // ========================================
  // MANUAL ORDER ID LOOKUP
  // ========================================

  async function handleManualLookup() {
    if (
      !activeRef.current ||
      !authorized ||
      scanLock.current ||
      busy
    ) {
      return;
    }

    const cleanId = orderId
      .trim()
      .replace(/^#\s*/, "");

    if (!cleanId) {
      setErrorMessage(
        "Please enter a valid Order ID."
      );

      return;
    }

    Keyboard.dismiss();

    scanLock.current = true;

    const currentRequest =
      ++requestVersion.current;

    const isCurrent = () =>
      activeRef.current &&
      requestVersion.current === currentRequest;

    setBusy(true);
    setErrorMessage("");

    let navigated = false;

    try {
      const allowed = await verifyAccess();

      if (!isCurrent()) return;

      if (!allowed) {
        setAuthorized(false);
        router.replace("/login");
        return;
      }

      const order = await getOrderById(cleanId);

      if (!isCurrent()) return;

      if (!order) {
        setErrorMessage(
          `Order #${cleanId} was not found. Please check the Order ID and try again.`
        );

        return;
      }

      openOrder(order);
      navigated = true;
    } catch (error) {
      if (!isCurrent()) return;

      setErrorMessage(
        error.message ||
          "Unable to retrieve the laundry order."
      );
    } finally {
      if (isCurrent() && !navigated) {
        scanLock.current = false;
        setBusy(false);
      }
    }
  }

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
          Preparing order scanner...
        </Text>
      </View>
    );
  }

  // ========================================
  // MAIN SCREEN
  // ========================================

  return (
    <View style={styles.container}>
      {/* HEADER */}

      <View style={styles.header}>
        <Pressable
          style={styles.backButton}
          onPress={handleBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons
            name="arrow-back"
            size={24}
            color={colors.white}
          />
        </Pressable>

        <View style={styles.headerContent}>
          <Text style={styles.brand}>
            WASHTRACK
          </Text>

          <Text style={styles.headerTitle}>
            Scan Order QR
          </Text>

          <Text style={styles.headerSubtitle}>
            Identify laundry orders instantly
          </Text>
        </View>

        <View style={styles.headerIcon}>
          <Ionicons
            name="qr-code-outline"
            size={27}
            color={colors.primary}
          />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        removeClippedSubviews={false}
      >
        {/* AUTHORIZED USER */}

        <View style={styles.accessCard}>
          <View style={styles.accessIcon}>
            <Ionicons
              name="shield-checkmark-outline"
              size={20}
              color={colors.green}
            />
          </View>

          <View style={styles.flex}>
            <Text style={styles.accessTitle}>
              Authorized Access
            </Text>

            <Text style={styles.accessSubtitle}>
              {role === "admin"
                ? "Administrator"
                : "Staff Member"}
            </Text>
          </View>

          <View style={styles.accessBadge}>
            <Text style={styles.accessBadgeText}>
              Verified
            </Text>
          </View>
        </View>

        {/* LOOKUP MODE */}

        <View style={styles.modeContainer}>
          <Pressable
            disabled={busy}
            onPress={() => changeMode("camera")}
            style={[
              styles.modeButton,
              mode === "camera" &&
                styles.activeModeButton,
            ]}
            accessibilityRole="button"
            accessibilityState={{
              selected: mode === "camera",
            }}
          >
            <Ionicons
              name="scan-outline"
              size={19}
              color={
                mode === "camera"
                  ? colors.white
                  : colors.secondary
              }
            />

            <Text
              style={[
                styles.modeText,
                mode === "camera" &&
                  styles.activeModeText,
              ]}
            >
              QR Scanner
            </Text>
          </Pressable>

          <Pressable
            disabled={busy}
            onPress={() => changeMode("manual")}
            style={[
              styles.modeButton,
              mode === "manual" &&
                styles.activeModeButton,
            ]}
            accessibilityRole="button"
            accessibilityState={{
              selected: mode === "manual",
            }}
          >
            <Ionicons
              name="keypad-outline"
              size={19}
              color={
                mode === "manual"
                  ? colors.white
                  : colors.secondary
              }
            />

            <Text
              style={[
                styles.modeText,
                mode === "manual" &&
                  styles.activeModeText,
              ]}
            >
              Manual Lookup
            </Text>
          </Pressable>
        </View>

        {/* ==================================
            CAMERA SCANNER
        ================================== */}

        {mode === "camera" && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>
              Scan Digital Order Ticket
            </Text>

            <Text style={styles.sectionDescription}>
              Position the customer's WashTrack QR
              ticket inside the scanning frame.
            </Text>

            {!permission ? (
              <View style={styles.permissionContainer}>
                <ActivityIndicator
                  size="large"
                  color={colors.primary}
                />

                <Text style={styles.permissionText}>
                  Checking camera permissions...
                </Text>
              </View>
            ) : !permission.granted ? (
              <View style={styles.permissionContainer}>
                <View style={styles.permissionIcon}>
                  <Ionicons
                    name="camera-outline"
                    size={42}
                    color={colors.primary}
                  />
                </View>

                <Text style={styles.permissionTitle}>
                  Camera Access Required
                </Text>

                <Text style={styles.permissionText}>
                  Allow WashTrack to access your camera
                  to scan customer order tickets.
                </Text>

                <ActionButton
                  title={
                    permission.canAskAgain
                      ? "Allow Camera Access"
                      : "Open Device Settings"
                  }
                  icon="camera-outline"
                  onPress={
                    permission.canAskAgain
                      ? handleCameraPermission
                      : openDeviceSettings
                  }
                />

                <ActionButton
                  title="Refresh Permission"
                  icon="refresh-outline"
                  secondary
                  onPress={refreshCameraPermission}
                />

                <ActionButton
                  title="Use Manual Lookup"
                  icon="keypad-outline"
                  secondary
                  onPress={() =>
                    changeMode("manual")
                  }
                />
              </View>
            ) : (
              <>
                {/* CAMERA PREVIEW */}

                <View style={styles.cameraContainer}>
                  {focused &&
                    !scanned &&
                    !cameraError && (
                      <CameraView
                        key={`washtrack-camera-${cameraKey}`}
                        style={styles.camera}
                        facing="back"
                        mode="picture"
                        autofocus="on"
                        zoom={0}
                        enableTorch={flashlight}
                        barcodeScannerSettings={{
                          barcodeTypes: ["qr"],
                        }}
                        onCameraReady={
                          handleCameraReady
                        }
                        onMountError={
                          handleCameraError
                        }
                        onBarcodeScanned={
                          scanned ||
                          busy ||
                          !cameraReady
                            ? undefined
                            : handleBarcodeScanned
                        }
                      />
                    )}

                  {/* CAMERA LOADING OVERLAY */}

                  {!cameraReady &&
                    !scanned &&
                    !cameraError && (
                      <View
                        style={styles.cameraLoading}
                        pointerEvents="none"
                      >
                        <ActivityIndicator
                          size="large"
                          color={colors.white}
                        />

                        <Text style={styles.resultTitle}>
                          Starting Camera...
                        </Text>

                        <Text
                          style={styles.resultSubtitle}
                        >
                          Initializing camera preview
                        </Text>
                      </View>
                    )}

                  {/* ==================================
                      CENTERED SCANNING FRAME
                  ================================== */}

                  {cameraReady &&
                    !scanned &&
                    !cameraError && (
                      <View
                        style={styles.cameraOverlay}
                        pointerEvents="none"
                      >
                        <View style={styles.scanFrame}>
                          {/* TOP LEFT CORNER */}

                          <View
                            style={[
                              styles.corner,
                              styles.topLeft,
                            ]}
                          />

                          {/* TOP RIGHT CORNER */}

                          <View
                            style={[
                              styles.corner,
                              styles.topRight,
                            ]}
                          />

                          {/* BOTTOM LEFT CORNER */}

                          <View
                            style={[
                              styles.corner,
                              styles.bottomLeft,
                            ]}
                          />

                          {/* BOTTOM RIGHT CORNER */}

                          <View
                            style={[
                              styles.corner,
                              styles.bottomRight,
                            ]}
                          />

                          {/* CENTER SCANNING LINE */}

                          <View
                            style={styles.scanLine}
                          />
                        </View>

                        {/* CAMERA HINT */}

                        <View style={styles.cameraHint}>
                          <Text
                            style={styles.cameraHintText}
                          >
                            Align QR code within the frame
                          </Text>
                        </View>
                      </View>
                    )}

                  {/* CAMERA ERROR OVERLAY */}

                  {Boolean(cameraError) &&
                    !scanned && (
                      <View style={styles.resultOverlay}>
                        <Ionicons
                          name="camera-outline"
                          size={58}
                          color="#FCA5A5"
                        />

                        <Text style={styles.resultTitle}>
                          Camera Unavailable
                        </Text>

                        <Text
                          style={styles.resultSubtitle}
                        >
                          {cameraError}
                        </Text>

                        <Pressable
                          style={styles.cameraRetryButton}
                          onPress={restartCamera}
                        >
                          <Ionicons
                            name="refresh-outline"
                            size={19}
                            color={colors.white}
                          />

                          <Text
                            style={styles.cameraRetryText}
                          >
                            Restart Camera
                          </Text>
                        </Pressable>
                      </View>
                    )}

                  {/* SCAN RESULT OVERLAY */}

                  {scanned && (
                    <View style={styles.resultOverlay}>
                      {busy ? (
                        <>
                          <ActivityIndicator
                            size="large"
                            color={colors.white}
                          />

                          <Text style={styles.resultTitle}>
                            Identifying Order...
                          </Text>

                          <Text
                            style={styles.resultSubtitle}
                          >
                            Searching laundry records
                          </Text>
                        </>
                      ) : (
                        <>
                          <Ionicons
                            name={
                              errorMessage
                                ? "alert-circle-outline"
                                : "checkmark-circle-outline"
                            }
                            size={65}
                            color={
                              errorMessage
                                ? "#FCA5A5"
                                : "#86EFAC"
                            }
                          />

                          <Text style={styles.resultTitle}>
                            {errorMessage
                              ? "QR Not Recognized"
                              : "Order Identified"}
                          </Text>

                          <Text
                            style={styles.resultSubtitle}
                          >
                            {errorMessage
                              ? "Please try scanning again."
                              : "Opening order details..."}
                          </Text>
                        </>
                      )}
                    </View>
                  )}

                  {/* FLASHLIGHT BUTTON */}

                  {cameraReady &&
                    !scanned &&
                    !cameraError && (
                      <Pressable
                        style={[
                          styles.flashButton,
                          flashlight &&
                            styles.flashButtonActive,
                        ]}
                        onPress={toggleFlashlight}
                        accessibilityRole="button"
                        accessibilityLabel={
                          flashlight
                            ? "Turn flashlight off"
                            : "Turn flashlight on"
                        }
                      >
                        <Ionicons
                          name={
                            flashlight
                              ? "flash"
                              : "flash-off-outline"
                          }
                          size={23}
                          color={colors.white}
                        />
                      </Pressable>
                    )}
                </View>

                {/* CAMERA STATUS */}

                <View style={styles.scannerStatus}>
                  <View
                    style={[
                      styles.statusDot,
                      {
                        backgroundColor: cameraError
                          ? colors.red
                          : scanned || !cameraReady
                          ? colors.orange
                          : colors.green,
                      },
                    ]}
                  />

                  <Text style={styles.scannerStatusText}>
                    {cameraError
                      ? "Camera unavailable"
                      : busy
                      ? "Processing QR code..."
                      : scanned
                      ? "Scanner paused"
                      : !cameraReady
                      ? "Initializing camera..."
                      : "Scanner active"}
                  </Text>
                </View>

                {/* CAMERA CONTROLS */}

                {!scanned && !cameraError && (
                  <View style={styles.cameraControls}>
                    <Pressable
                      style={styles.cameraControlButton}
                      disabled={!cameraReady || busy}
                      onPress={toggleFlashlight}
                    >
                      <Ionicons
                        name={
                          flashlight
                            ? "flash"
                            : "flash-off-outline"
                        }
                        size={21}
                        color={colors.primary}
                      />

                      <Text
                        style={styles.cameraControlText}
                      >
                        {flashlight
                          ? "Light On"
                          : "Light Off"}
                      </Text>
                    </Pressable>

                    <Pressable
                      style={styles.cameraControlButton}
                      disabled={busy}
                      onPress={restartCamera}
                    >
                      <Ionicons
                        name="refresh-outline"
                        size={21}
                        color={colors.primary}
                      />

                      <Text
                        style={styles.cameraControlText}
                      >
                        Restart Camera
                      </Text>
                    </Pressable>
                  </View>
                )}

                {/* CAMERA PREVIEW TROUBLESHOOTING */}

                {!scanned && !cameraError && (
                  <View style={styles.cameraTip}>
                    <Ionicons
                      name="information-circle-outline"
                      size={19}
                      color={colors.primary}
                    />

                    <Text style={styles.cameraTipText}>
                      If the camera preview appears dark,
                      move to a well-lit area or restart
                      the camera. Use the flashlight
                      when additional lighting is needed.
                    </Text>
                  </View>
                )}

                {scanned && !busy && (
                  <ActionButton
                    title="Scan Again"
                    icon="refresh-outline"
                    onPress={resetScanner}
                  />
                )}

                <ActionButton
                  title="Enter Order ID Instead"
                  icon="keypad-outline"
                  secondary
                  disabled={busy}
                  onPress={() =>
                    changeMode("manual")
                  }
                />
              </>
            )}
          </View>
        )}

        {/* ==================================
            MANUAL ORDER LOOKUP
        ================================== */}

        {mode === "manual" && (
          <View style={styles.card}>
            <View style={styles.manualIcon}>
              <Ionicons
                name="search-outline"
                size={32}
                color={colors.primary}
              />
            </View>

            <Text style={styles.sectionTitle}>
              Manual Order Lookup
            </Text>

            <Text style={styles.sectionDescription}>
              Enter the Order ID displayed on the
              customer's digital order ticket.
            </Text>

            <Text style={styles.inputLabel}>
              Order ID
            </Text>

            <View style={styles.inputContainer}>
              <Ionicons
                name="receipt-outline"
                size={21}
                color={colors.primary}
              />

              <TextInput
                style={styles.input}
                value={orderId}
                onChangeText={(value) => {
                  setOrderId(value);
                  setErrorMessage("");
                }}
                placeholder="Enter Order ID"
                placeholderTextColor="#94A3B8"
                autoCapitalize="characters"
                autoCorrect={false}
                editable={!busy}
                returnKeyType="search"
                onSubmitEditing={handleManualLookup}
              />

              {orderId.length > 0 && !busy && (
                <Pressable
                  onPress={() => {
                    setOrderId("");
                    setErrorMessage("");
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Clear Order ID"
                >
                  <Ionicons
                    name="close-circle"
                    size={21}
                    color={colors.secondary}
                  />
                </Pressable>
              )}
            </View>

            <Text style={styles.inputHint}>
              Example: 1001 or ORD-1001
            </Text>

            <ActionButton
              title={
                busy
                  ? "Searching Order..."
                  : "Find Order"
              }
              icon="search-outline"
              loading={busy}
              disabled={busy}
              onPress={handleManualLookup}
            />

            <ActionButton
              title="Return to QR Scanner"
              icon="scan-outline"
              secondary
              disabled={busy}
              onPress={() =>
                changeMode("camera")
              }
            />
          </View>
        )}

        {/* ==================================
            ERROR MESSAGE
        ================================== */}

        {Boolean(errorMessage) && (
          <View style={styles.errorCard}>
            <Ionicons
              name="alert-circle-outline"
              size={24}
              color={colors.red}
            />

            <View style={styles.flex}>
              <Text style={styles.errorTitle}>
                {mode === "camera"
                  ? "Scanner Notice"
                  : "Lookup Notice"}
              </Text>

              <Text style={styles.errorText}>
                {errorMessage}
              </Text>
            </View>
          </View>
        )}

        {/* ==================================
            SCANNING INSTRUCTIONS
        ================================== */}

        <View style={styles.card}>
          <View style={styles.infoHeader}>
            <View style={styles.infoIcon}>
              <Ionicons
                name="information-circle-outline"
                size={24}
                color={colors.primary}
              />
            </View>

            <View style={styles.flex}>
              <Text style={styles.infoTitle}>
                How It Works
              </Text>

              <Text style={styles.infoSubtitle}>
                Digital laundry order identification
              </Text>
            </View>
          </View>

          <View style={styles.divider} />

          <Instruction
            number="1"
            title="Request Order Ticket"
            description="Ask the customer to open their WashTrack Order QR Ticket."
          />

          <Instruction
            number="2"
            title="Scan the QR Code"
            description="Position the customer's QR code inside the camera scanning frame."
          />

          <Instruction
            number="3"
            title="Retrieve Laundry Order"
            description="WashTrack searches its stored records and opens the corresponding order details."
          />

          <Instruction
            number="4"
            title="Review and Verify"
            description="Check the laundry status, customer information, and payment status before releasing the order."
          />
        </View>

        {/* ==================================
            IMPORTANT NOTICE
        ================================== */}

        <View style={styles.warningCard}>
          <Ionicons
            name="shield-checkmark-outline"
            size={24}
            color={colors.orange}
          />

          <View style={styles.flex}>
            <Text style={styles.warningTitle}>
              Order Identification Only
            </Text>

            <Text style={styles.warningText}>
              Scanning a WashTrack QR ticket does not
              automatically confirm payment, update
              laundry status, or authorize order
              release.
            </Text>

            <Text style={styles.warningText}>
              GCash payment QR codes cannot be used
              as WashTrack order tickets.
            </Text>
          </View>
        </View>

        <Text style={styles.footer}>
          WASHTRACK DIGITAL ORDER MANAGEMENT
        </Text>
      </ScrollView>
    </View>
  );
}

// ========================================
// ACTION BUTTON COMPONENT
// ========================================

function ActionButton({
  title,
  icon,
  onPress,
  secondary = false,
  disabled = false,
  loading = false,
}) {
  return (
    <Pressable
      disabled={disabled || loading}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [
        styles.actionButton,
        secondary && styles.secondaryButton,
        (disabled || loading) &&
          styles.disabledButton,
        pressed && styles.pressedButton,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={
            secondary
              ? colors.primary
              : colors.white
          }
        />
      ) : (
        <Ionicons
          name={icon}
          size={20}
          color={
            secondary
              ? colors.primary
              : colors.white
          }
        />
      )}

      <Text
        style={[
          styles.actionButtonText,
          secondary &&
            styles.secondaryButtonText,
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

// ========================================
// INSTRUCTION COMPONENT
// ========================================

function Instruction({
  number,
  title,
  description,
}) {
  return (
    <View style={styles.instructionRow}>
      <View style={styles.stepNumber}>
        <Text style={styles.stepNumberText}>
          {number}
        </Text>
      </View>

      <View style={styles.flex}>
        <Text style={styles.instructionTitle}>
          {title}
        </Text>

        <Text style={styles.instructionDescription}>
          {description}
        </Text>
      </View>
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
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },

  loadingText: {
    marginTop: 13,
    fontSize: 13,
    color: colors.secondary,
  },

  flex: {
    flex: 1,
  },

  // ========================================
  // HEADER
  // ========================================

  header: {
    backgroundColor: colors.primary,
    paddingTop: 60,
    paddingBottom: 28,
    paddingHorizontal: 18,
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  backButton: {
    width: 43,
    height: 43,
    backgroundColor: colors.primaryDark,
    borderRadius: 13,
    justifyContent: "center",
    alignItems: "center",
  },

  headerContent: {
    flex: 1,
  },

  brand: {
    color: colors.blueLight,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 2,
    marginBottom: 7,
  },

  headerTitle: {
    color: colors.white,
    fontSize: 22,
    fontWeight: "800",
  },

  headerSubtitle: {
    color: colors.blueLight,
    fontSize: 11,
    marginTop: 5,
    lineHeight: 17,
  },

  headerIcon: {
    width: 50,
    height: 50,
    backgroundColor: colors.white,
    borderRadius: 15,
    justifyContent: "center",
    alignItems: "center",
  },

  content: {
    padding: 18,
    paddingBottom: 40,
  },

  // ========================================
  // ACCESS CARD
  // ========================================

  accessCard: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 15,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 18,
  },

  accessIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.greenLight,
    alignItems: "center",
    justifyContent: "center",
  },

  accessTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: colors.text,
  },

  accessSubtitle: {
    fontSize: 11,
    color: colors.secondary,
    marginTop: 4,
  },

  accessBadge: {
    backgroundColor: colors.greenLight,
    borderRadius: 20,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },

  accessBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: colors.green,
  },

  // ========================================
  // MODE SELECTOR
  // ========================================

  modeContainer: {
    flexDirection: "row",
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 5,
    gap: 5,
    marginBottom: 18,
  },

  modeButton: {
    flex: 1,
    paddingVertical: 13,
    paddingHorizontal: 5,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },

  activeModeButton: {
    backgroundColor: colors.primary,
  },

  modeText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.secondary,
  },

  activeModeText: {
    color: colors.white,
  },

  // ========================================
  // GENERAL CARD
  // ========================================

  card: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    padding: 17,
    marginBottom: 16,
  },

  sectionTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: colors.text,
  },

  sectionDescription: {
    fontSize: 12,
    color: colors.secondary,
    lineHeight: 20,
    marginTop: 7,
    marginBottom: 17,
  },

  // ========================================
  // CAMERA PREVIEW
  // ========================================

  cameraContainer: {
    width: "100%",
    height: 320,
    borderRadius: 17,
    overflow: "hidden",
    backgroundColor: "#000000",
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },

  camera: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: "100%",
    height: "100%",
  },

  cameraLoading: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#020617",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },

  // ========================================
  // CENTERED CAMERA OVERLAY
  // ========================================

  cameraOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },

  // ========================================
  // CENTERED QR SCANNING FRAME
  // ========================================

  scanFrame: {
    position: "absolute",
    width: FRAME_SIZE,
    height: FRAME_SIZE,
    top: "50%",
    left: "50%",
    transform: [
      { translateX: -(FRAME_SIZE / 2) },
      { translateY: -(FRAME_SIZE / 2) },
    ],
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "transparent",
  },

  // ========================================
  // SCANNING FRAME CORNERS
  // ========================================

  corner: {
    width: 35,
    height: 35,
    position: "absolute",
    borderColor: "#60A5FA",
  },

  topLeft: {
    top: 0,
    left: 0,
    borderTopWidth: 5,
    borderLeftWidth: 5,
    borderTopLeftRadius: 12,
  },

  topRight: {
    top: 0,
    right: 0,
    borderTopWidth: 5,
    borderRightWidth: 5,
    borderTopRightRadius: 12,
  },

  bottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 5,
    borderLeftWidth: 5,
    borderBottomLeftRadius: 12,
  },

  bottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 5,
    borderRightWidth: 5,
    borderBottomRightRadius: 12,
  },

  // ========================================
  // CENTERED SCANNING LINE
  // ========================================

  scanLine: {
    position: "absolute",
    left: 10,
    right: 10,
    top: "50%",
    height: 2,
    backgroundColor: "#60A5FA",
    transform: [{ translateY: -1 }],
  },

  // ========================================
  // CAMERA HINT
  // ========================================

  cameraHint: {
    position: "absolute",
    bottom: 17,
    left: 10,
    right: 10,
    alignItems: "center",
    justifyContent: "center",
  },

  cameraHintText: {
    color: colors.white,
    fontSize: 10,
    fontWeight: "600",
    textAlign: "center",
    backgroundColor: "rgba(0,0,0,0.65)",
    borderRadius: 20,
    paddingVertical: 9,
    paddingHorizontal: 14,
    overflow: "hidden",
  },

  // ========================================
  // FLASHLIGHT
  // ========================================

  flashButton: {
    position: "absolute",
    top: 13,
    right: 13,
    width: 43,
    height: 43,
    borderRadius: 22,
    backgroundColor: "rgba(0,0,0,0.65)",
    justifyContent: "center",
    alignItems: "center",
  },

  flashButtonActive: {
    backgroundColor: colors.primary,
  },

  // ========================================
  // CAMERA RESULT
  // ========================================

  resultOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.dark,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },

  resultTitle: {
    color: colors.white,
    fontSize: 19,
    fontWeight: "800",
    marginTop: 17,
    textAlign: "center",
  },

  resultSubtitle: {
    color: "#CBD5E1",
    fontSize: 12,
    marginTop: 8,
    textAlign: "center",
    lineHeight: 19,
  },

  cameraRetryButton: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingHorizontal: 17,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 20,
  },

  cameraRetryText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: "800",
  },

  // ========================================
  // CAMERA STATUS
  // ========================================

  scannerStatus: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingVertical: 15,
  },

  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },

  scannerStatusText: {
    color: colors.secondary,
    fontSize: 12,
    fontWeight: "600",
  },

  // ========================================
  // CAMERA CONTROLS
  // ========================================

  cameraControls: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 12,
  },

  cameraControlButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 6,
    gap: 6,
  },

  cameraControlText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: "800",
  },

  cameraTip: {
    backgroundColor: colors.background,
    borderRadius: 11,
    padding: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginBottom: 14,
  },

  cameraTipText: {
    flex: 1,
    color: colors.primary,
    fontSize: 11,
    lineHeight: 18,
  },

  // ========================================
  // CAMERA PERMISSION
  // ========================================

  permissionContainer: {
    backgroundColor: colors.background,
    borderRadius: 15,
    padding: 20,
    alignItems: "center",
  },

  permissionIcon: {
    width: 80,
    height: 80,
    borderRadius: 23,
    backgroundColor: colors.blueLight,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 15,
  },

  permissionTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: colors.text,
    textAlign: "center",
  },

  permissionText: {
    fontSize: 12,
    lineHeight: 20,
    color: colors.secondary,
    textAlign: "center",
    marginTop: 10,
    marginBottom: 18,
  },

  // ========================================
  // MANUAL LOOKUP
  // ========================================

  manualIcon: {
    width: 60,
    height: 60,
    borderRadius: 17,
    backgroundColor: colors.blueLight,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },

  inputLabel: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 9,
  },

  inputContainer: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    gap: 10,
  },

  input: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    paddingVertical: 15,
  },

  inputHint: {
    fontSize: 11,
    color: colors.secondary,
    marginTop: 8,
    marginBottom: 17,
  },

  // ========================================
  // ACTION BUTTONS
  // ========================================

  actionButton: {
    width: "100%",
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 15,
    paddingHorizontal: 12,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 9,
    marginBottom: 10,
  },

  actionButtonText: {
    fontSize: 13,
    fontWeight: "800",
    color: colors.white,
  },

  secondaryButton: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },

  secondaryButtonText: {
    color: colors.primary,
  },

  disabledButton: {
    opacity: 0.55,
  },

  pressedButton: {
    opacity: 0.8,
  },

  // ========================================
  // ERROR MESSAGE
  // ========================================

  errorCard: {
    backgroundColor: colors.redLight,
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: 14,
    padding: 15,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 16,
  },

  errorTitle: {
    color: colors.red,
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 5,
  },

  errorText: {
    color: "#991B1B",
    fontSize: 12,
    lineHeight: 19,
  },

  // ========================================
  // INSTRUCTIONS
  // ========================================

  infoHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },

  infoIcon: {
    width: 45,
    height: 45,
    borderRadius: 13,
    backgroundColor: colors.blueLight,
    justifyContent: "center",
    alignItems: "center",
  },

  infoTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.text,
  },

  infoSubtitle: {
    fontSize: 11,
    color: colors.secondary,
    marginTop: 5,
  },

  divider: {
    height: 1,
    backgroundColor: "#E2E8F0",
    marginVertical: 17,
  },

  instructionRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 18,
  },

  stepNumber: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.blueLight,
    justifyContent: "center",
    alignItems: "center",
  },

  stepNumberText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "800",
  },

  instructionTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: colors.text,
    marginBottom: 5,
  },

  instructionDescription: {
    fontSize: 12,
    color: colors.secondary,
    lineHeight: 19,
  },

  // ========================================
  // IMPORTANT NOTICE
  // ========================================

  warningCard: {
    backgroundColor: colors.orangeLight,
    borderWidth: 1,
    borderColor: "#FED7AA",
    borderRadius: 14,
    padding: 15,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 20,
  },

  warningTitle: {
    color: "#9A3412",
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 6,
  },

  warningText: {
    color: "#9A3412",
    fontSize: 11,
    lineHeight: 19,
    marginBottom: 5,
  },

  footer: {
    color: colors.secondary,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.5,
    textAlign: "center",
    marginTop: 5,
  },
});