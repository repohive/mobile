import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

/**
 * Push-notification hook for approvals, failed runs, and kill-switch alerts.
 * Triggered by the bridge message `PUSH_REGISTER_REQUEST`.
 *
 * Returns the Expo push token, or `null` when permission is denied or the
 * build has no EAS projectId configured yet.
 */
export async function registerForPushNotifications(): Promise<string | null> {
  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("repohive-alerts", {
        name: "RepoHive alerts",
        importance: Notifications.AndroidImportance.HIGH,
        lightColor: "#C23E1B",
      });
    }
    const current = await Notifications.getPermissionsAsync();
    let status = current.status;
    if (status !== "granted") {
      status = (await Notifications.requestPermissionsAsync()).status;
    }
    if (status !== "granted") return null;

    const projectId: string | undefined =
      Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const token = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined,
    );
    return token.data;
  } catch (error) {
    console.warn("[repohive] push registration unavailable", error);
    return null;
  }
}
