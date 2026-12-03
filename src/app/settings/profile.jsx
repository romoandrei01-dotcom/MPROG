
import Ionicons from "@expo/vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Directory, File, Paths } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import {
  getMyProfile,
  updateMyProfile,
} from "../../utils/auth";

const COLORS = {
  primary: "#2563EB",
  background: "#EFF6FF",
  white: "#FFFFFF",
  text: "#0F172A",
  secondary: "#64748B",
  border: "#BFDBFE",
  lightBlue: "#DBEAFE",
  success: "#16A34A",
  danger: "#DC2626",
};

const getPhotoKey = (account) =>
  `washtrack:profile-photo:${String(
    account?.id || ""
  ).trim().toLowerCase()}`;

export default function ProfileScreen() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);

  const [profile, setProfile] = useState(null);
  const [photoUri, setPhotoUri] = useState(null);
  const [photoMenuVisible, setPhotoMenuVisible] =
    useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  // LOAD ACCOUNT AND PROFILE PHOTO
  const loadProfile = useCallback(async () => {
    try {
      const account = await getMyProfile();

      if (!account) {
        router.replace("/login");
        return;
      }

      const savedPhoto = await AsyncStorage.getItem(
        getPhotoKey(account)
      );

      setProfile(account);
      setName(account.name || "");
      setEmail(account.email || "");
      setPhotoUri(savedPhoto);
    } catch (error) {
      Alert.alert(
        "Error",
        error.message || "Unable to load profile."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [loadProfile])
  );

  // SAVE A SELECTED IMAGE PERMANENTLY
  const saveSelectedPhoto = async (uri) => {
    if (!profile?.id) {
      throw new Error("Account information is unavailable.");
    }

    const directory = new Directory(
      Paths.document,
      "washtrack-profile-photos"
    );

    directory.create({
      idempotent: true,
      intermediates: true,
    });

    const extension = uri
      .split("?")[0]
      .split(".")
      .pop()
      .toLowerCase();

    const safeExtension = ["jpg", "jpeg", "png", "webp"]
      .includes(extension)
      ? extension
      : "jpg";

    const destination = new File(
      directory,
      `profile-${profile.id}-${Date.now()}.${safeExtension}`
    );

    const source = new File(uri);
    source.copy(destination);

    const newUri = destination.uri;
    const previousUri = photoUri;

    try {
      await AsyncStorage.setItem(
        getPhotoKey(profile),
        newUri
      );
    } catch (error) {
      try {
        destination.delete();
      } catch (_) {}
      throw error;
    }

    setPhotoUri(newUri);

    if (previousUri && previousUri !== newUri) {
      try {
        new File(previousUri).delete();
      } catch (_) {}
    }
  };

  // TAKE PHOTO OR CHOOSE FROM GALLERY
  const handleChoosePhoto = async (source) => {
    if (photoBusy || !profile) return;

    setPhotoMenuVisible(false);
    setPhotoBusy(true);

    try {
      const permission =
        source === "camera"
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Permission Required",
          source === "camera"
            ? "Please allow camera access to take a photo."
            : "Please allow access to your photo library."
        );
        return;
      }

      const options = {
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      };

      const result =
        source === "camera"
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync(options);

      if (result.canceled) return;

      const selectedUri = result.assets?.[0]?.uri;

      if (!selectedUri) {
        throw new Error("No image was selected.");
      }

      await saveSelectedPhoto(selectedUri);

      Alert.alert(
        "Photo Updated",
        "Your profile picture has been saved."
      );
    } catch (error) {
      Alert.alert(
        "Photo Error",
        error.message || "Unable to save the photo."
      );
    } finally {
      setPhotoBusy(false);
    }
  };

  // REMOVE PROFILE PHOTO
  const handleRemovePhoto = () => {
    setPhotoMenuVisible(false);

    Alert.alert(
      "Remove Profile Photo",
      "Are you sure you want to remove your profile picture?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            if (!profile) return;

            setPhotoBusy(true);

            try {
              await AsyncStorage.removeItem(
                getPhotoKey(profile)
              );

              const previousUri = photoUri;
              setPhotoUri(null);

              if (previousUri) {
                try {
                  new File(previousUri).delete();
                } catch (_) {}
              }
            } catch (error) {
              Alert.alert(
                "Error",
                error.message || "Unable to remove photo."
              );
            } finally {
              setPhotoBusy(false);
            }
          },
        },
      ]
    );
  };

  // CHECK FOR UNSAVED CHANGES
  const hasChanges =
    name.trim() !== (profile?.name || "") ||
    email.trim().toLowerCase() !==
      (profile?.email || "").toLowerCase();

  // SAVE NAME AND EMAIL
  const handleSave = async () => {
    if (saving || !profile) return;

    const updatedName = name.trim();
    const updatedEmail = email.trim().toLowerCase();

    if (!updatedName) {
      Alert.alert(
        "Name Required",
        "Please enter your name."
      );
      return;
    }

    if (!updatedEmail) {
      Alert.alert(
        "Email Required",
        "Please enter your email address."
      );
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(updatedEmail)) {
      Alert.alert(
        "Invalid Email",
        "Please enter a valid email address."
      );
      return;
    }

    if (!hasChanges) {
      Alert.alert(
        "No Changes",
        "Your profile information is already up to date."
      );
      return;
    }

    setSaving(true);

    try {
      const updatedProfile = await updateMyProfile({
        name: updatedName,
        email: updatedEmail,
      });

      setProfile(updatedProfile);
      setName(updatedProfile.name);
      setEmail(updatedProfile.email);

      Alert.alert(
        "Profile Updated",
        "Your account information has been updated successfully.",
        [
          {
            text: "OK",
            onPress: () => router.back(),
          },
        ]
      );
    } catch (error) {
      Alert.alert(
        "Unable to Update",
        error.message || "Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  // CANCEL EDITING
  const handleCancel = () => {
    if (!hasChanges) {
      router.back();
      return;
    }

    Alert.alert(
      "Discard Changes?",
      "You have unsaved changes. Do you want to discard them?",
      [
        {
          text: "Keep Editing",
          style: "cancel",
        },
        {
          text: "Discard",
          style: "destructive",
          onPress: () => router.back(),
        },
      ]
    );
  };

  if (loading || !profile) {
    return (
      <View style={styles.center}>
        <ActivityIndicator
          size="large"
          color={COLORS.primary}
        />
      </View>
    );
  }

  const isAdmin = profile.role === "admin";

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* BACK NAVIGATION */}
        <Pressable
          style={styles.backRow}
          onPress={handleCancel}
        >
          <View style={styles.backIcon}>
            <Ionicons
              name="arrow-back"
              size={21}
              color={COLORS.primary}
            />
          </View>
          <Text style={styles.backText}>
            Back to Settings
          </Text>
        </Pressable>

        {/* HEADER */}
        <Text style={styles.title}>My Profile</Text>
        <Text style={styles.subtitle}>
          View and update your personal account information.
        </Text>

        {/* PROFILE CARD */}
        <View style={styles.profileCard}>
          <Pressable
            style={styles.avatarContainer}
            onPress={() => setPhotoMenuVisible(true)}
            disabled={photoBusy}
          >
            <View style={styles.avatar}>
              {photoUri ? (
                <Image
                  source={{ uri: photoUri }}
                  style={styles.avatarImage}
                />
              ) : (
                <Text style={styles.avatarText}>
                  {(profile.name || "U")
                    .charAt(0)
                    .toUpperCase()}
                </Text>
              )}
            </View>

            <View style={styles.cameraBadge}>
              {photoBusy ? (
                <ActivityIndicator
                  size="small"
                  color={COLORS.white}
                />
              ) : (
                <Ionicons
                  name="camera"
                  size={17}
                  color={COLORS.white}
                />
              )}
            </View>
          </Pressable>

          <Text style={styles.profileName}>
            {profile.name}
          </Text>
          <Text style={styles.profileEmail}>
            {profile.email}
          </Text>

          <View style={styles.roleBadge}>
            <Text style={styles.roleText}>
              {isAdmin ? "Administrator" : "Staff"}
            </Text>
          </View>

          <Pressable
            style={styles.changePhotoButton}
            onPress={() => setPhotoMenuVisible(true)}
            disabled={photoBusy}
          >
            <Ionicons
              name="camera-outline"
              size={17}
              color={COLORS.primary}
            />
            <Text style={styles.changePhotoText}>
              {photoUri ? "Change Profile Photo" : "Add Profile Photo"}
            </Text>
          </Pressable>
        </View>

        {/* PHOTO OPTIONS */}
        {photoMenuVisible && (
          <View style={styles.photoMenu}>
            <Text style={styles.photoMenuTitle}>
              Profile Photo
            </Text>

            <PhotoOption
              icon="camera-outline"
              title="Take Photo"
              onPress={() => handleChoosePhoto("camera")}
            />

            <PhotoOption
              icon="images-outline"
              title="Choose from Device"
              onPress={() => handleChoosePhoto("library")}
            />

            {photoUri && (
              <PhotoOption
                icon="trash-outline"
                title="Remove Photo"
                danger
                onPress={handleRemovePhoto}
              />
            )}

            <Pressable
              style={styles.photoCancel}
              onPress={() => setPhotoMenuVisible(false)}
            >
              <Text style={styles.photoCancelText}>
                Cancel
              </Text>
            </Pressable>
          </View>
        )}

        {/* PERSONAL INFORMATION */}
        <Text style={styles.sectionTitle}>
          Personal Information
        </Text>

        <View style={styles.formCard}>
          <Text style={styles.label}>Full Name</Text>

          <View style={styles.inputContainer}>
            <Ionicons
              name="person-outline"
              size={20}
              color={COLORS.secondary}
            />
            <TextInput
              style={styles.input}
              placeholder="Enter your full name"
              placeholderTextColor="#94A3B8"
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              maxLength={80}
            />
          </View>

          <Text style={styles.label}>
            Email Address
          </Text>

          <View style={styles.inputContainer}>
            <Ionicons
              name="mail-outline"
              size={20}
              color={COLORS.secondary}
            />
            <TextInput
              style={styles.input}
              placeholder="Enter your email"
              placeholderTextColor="#94A3B8"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <Text style={styles.helperText}>
            Your email address is used to sign in to WashTrack.
          </Text>
        </View>

        {/* ACCOUNT DETAILS */}
        <Text style={styles.sectionTitle}>
          Account Details
        </Text>

        <View style={styles.detailsCard}>
          <DetailRow
            label="Account ID"
            value={profile.id}
          />
          <View style={styles.divider} />
          <DetailRow
            label="Account Role"
            value={isAdmin ? "Administrator" : "Staff"}
          />
          <View style={styles.divider} />
          <DetailRow
            label="Account Status"
            value={profile.active ? "Active" : "Inactive"}
            status
          />
        </View>

        {/* SAVE CHANGES */}
        <Pressable
          style={[
            styles.saveButton,
            (!hasChanges || saving) && styles.disabledButton,
          ]}
          onPress={handleSave}
          disabled={!hasChanges || saving}
        >
          {saving ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <>
              <Ionicons
                name="checkmark-circle-outline"
                size={21}
                color={COLORS.white}
              />
              <Text style={styles.saveText}>
                Save Changes
              </Text>
            </>
          )}
        </Pressable>

        <Pressable
          style={styles.cancelButton}
          onPress={handleCancel}
          disabled={saving}
        >
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>

        <Text style={styles.footer}>
          WashTrack Account Management
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function PhotoOption({
  icon,
  title,
  onPress,
  danger = false,
}) {
  return (
    <Pressable
      style={styles.photoOption}
      onPress={onPress}
    >
      <Ionicons
        name={icon}
        size={22}
        color={danger ? COLORS.danger : COLORS.primary}
      />
      <Text
        style={[
          styles.photoOptionText,
          danger && { color: COLORS.danger },
        ]}
      >
        {title}
      </Text>
      <Ionicons
        name="chevron-forward"
        size={17}
        color={COLORS.secondary}
      />
    </Pressable>
  );
}

function DetailRow({ label, value, status = false }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <View style={styles.detailValueContainer}>
        {status && <View style={styles.statusDot} />}
        <Text style={styles.detailValue}>
          {String(value ?? "")}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: COLORS.background,
  },
  content: {
    padding: 20,
    paddingTop: 55,
    paddingBottom: 50,
  },
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 25,
  },
  backIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: COLORS.lightBlue,
    justifyContent: "center",
    alignItems: "center",
  },
  backText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: "700",
  },
  title: {
    color: COLORS.text,
    fontSize: 28,
    fontWeight: "800",
  },
  subtitle: {
    color: COLORS.secondary,
    fontSize: 14,
    marginTop: 7,
    marginBottom: 24,
    lineHeight: 21,
  },
  profileCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 18,
    padding: 24,
    alignItems: "center",
    marginBottom: 28,
  },
  avatarContainer: {
    position: "relative",
    marginBottom: 15,
  },
  avatar: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: COLORS.white,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
    borderWidth: 3,
    borderColor: COLORS.white,
  },
  avatarImage: {
    width: "100%",
    height: "100%",
    borderRadius: 46,
  },
  avatarText: {
    color: COLORS.primary,
    fontSize: 36,
    fontWeight: "800",
  },
  cameraBadge: {
    position: "absolute",
    right: -3,
    bottom: 0,
    backgroundColor: "#1D4ED8",
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: COLORS.white,
    justifyContent: "center",
    alignItems: "center",
  },
  profileName: {
    color: COLORS.white,
    fontSize: 20,
    fontWeight: "800",
    textAlign: "center",
  },
  profileEmail: {
    color: "#DBEAFE",
    fontSize: 13,
    marginTop: 6,
    textAlign: "center",
  },
  roleBadge: {
    backgroundColor: "rgba(255,255,255,0.18)",
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 7,
    marginTop: 14,
  },
  roleText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "700",
  },
  changePhotoButton: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 18,
  },
  changePhotoText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: "800",
  },
  photoMenu: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 15,
    padding: 15,
    marginBottom: 25,
  },
  photoMenuTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
    marginBottom: 12,
  },
  photoOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  photoOptionText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
  },
  photoCancel: {
    alignItems: "center",
    paddingVertical: 14,
  },
  photoCancelText: {
    color: COLORS.secondary,
    fontWeight: "700",
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: "800",
    marginBottom: 13,
  },
  formCard: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 15,
    padding: 20,
    marginBottom: 26,
  },
  label: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 9,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "#F8FAFC",
    borderRadius: 11,
    paddingHorizontal: 14,
    marginBottom: 19,
    gap: 11,
  },
  input: {
    flex: 1,
    paddingVertical: 14,
    color: COLORS.text,
    fontSize: 15,
  },
  helperText: {
    color: COLORS.secondary,
    fontSize: 12,
    lineHeight: 19,
  },
  detailsCard: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 15,
    paddingHorizontal: 18,
    marginBottom: 25,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 17,
    gap: 10,
  },
  detailLabel: {
    color: COLORS.secondary,
    fontSize: 13,
  },
  detailValueContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    flexShrink: 1,
  },
  detailValue: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
    textAlign: "right",
    flexShrink: 1,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.success,
  },
  divider: {
    height: 1,
    backgroundColor: "#E2E8F0",
  },
  saveButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  disabledButton: {
    opacity: 0.5,
  },
  saveText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "800",
  },
  cancelButton: {
    padding: 16,
    alignItems: "center",
    marginTop: 8,
  },
  cancelText: {
    color: COLORS.secondary,
    fontSize: 14,
    fontWeight: "700",
  },
  footer: {
    color: COLORS.secondary,
    fontSize: 12,
    textAlign: "center",
    marginTop: 25,
  },
});
