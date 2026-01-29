import React, { useEffect } from "react";
import { View, Text, Button, Platform } from "react-native";
import * as Notifications from "expo-notifications";

export default function Test_UserNotification() {

  useEffect(() => {
    // Configure how notifications behave when app is foreground
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  }, []);

  const showNotification = async () => {
    // Ask permission
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== "granted") {
      alert("Permission not granted!");
      return;
    }

    // Android channel
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "default",
        importance: Notifications.AndroidImportance.MAX,
      });
    }

    // Show notification
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "New Message 🔔",
        body: "This is a test bar notification",
        sound: true,
      },
      trigger: null, // show immediately
    });
  };

  return (
    <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
      <Text style={{ fontSize: 18, marginBottom: 20 }}>
        🔔 Expo Notification Test
      </Text>

      <Button title="Show Bar Notification" onPress={showNotification} />
    </View>
  );
}
