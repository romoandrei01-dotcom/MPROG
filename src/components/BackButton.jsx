
import { router } from "expo-router";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { getSession } from "../utils/auth";

export default function BackButton({
  title = "Back to Dashboard",
  destination,
}) {
  const handleBack = async () => {
    try {
      if (destination) {
        router.replace(destination);
        return;
      }

      const session = await getSession();

      if (!session) {
        router.replace("/login");
        return;
      }

      if (session.role === "admin") {
        router.replace("/admin");
      } else if (session.role === "staff") {
        router.replace("/staff");
      } else {
        router.replace("/login");
      }
    } catch (error) {
      console.error("Navigation error:", error);
      router.replace("/login");
    }
  };

  return (
    <Pressable
      style={styles.button}
      onPress={handleBack}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      <View style={styles.icon}>
        <Text style={styles.arrow}>
          ‹
        </Text>
      </View>

      <Text style={styles.label}>
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    paddingVertical: 10,
    marginBottom: 12,
  },

  icon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: "#DBEAFE",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },

  arrow: {
    color: "#2563EB",
    fontSize: 28,
    lineHeight: 32,
    fontWeight: "600",
  },

  label: {
    color: "#2563EB",
    fontSize: 15,
    fontWeight: "700",
  },
});
