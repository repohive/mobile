import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { useEffect } from "react";
import { Platform } from "react-native";

import {
  extractNotificationUrl,
  NOTIFICATION_CHANNELS,
  PushRegistrationResult,
} from "./notificationRouting";
import { colors } from "./theme";

export type { PushRegistrationResult } from "./notificationRouting";
export { extractNotificationUrl, NOTIFICATION_CHANNELS } from "./notificationRouting";

let configured = false;

/**
 * Configure foreground notification presentation and Android notification
 * channels. Safe to call multiple times.
 */
export async function configureNotifications(): Promise<void> {
  if (!configured) {
    configured = true;
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });
  }

  if (Platform.OS === "android") {
    await Promise.all([
      Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.approvals.id, {
        name: NOTIFICATION_CHANNELS.approvals.name,
        description: NOTIFICATION_CHANNELS.approvals.description,
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 200, 250],
        lightColor: colors.accent,
      }),
      Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.runs.id, {
        name: NOTIFICATION_CHANNELS.runs.name,
        description: NOTIFICATION_CHANNELS.runs.description,
        importance: Notifications.AndroidImportance.DEFAULT,
        lightColor: colors.accent,
      }),
      Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.alerts.id, {
        name: NOTIFICATION_CHANNELS.alerts.name,
        description: NOTIFICATION_CHANNELS.alerts.description,
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 300, 150, 300],
        lightColor: colors.accent,
      }),
    ]);
  }
}

/**
 * Request OS notification permissions and fetch an Expo push token.
 * Always returns a structured result so the web UI can display accurate status
 * even when permission is denied or EAS projectId is not yet configured.
 */
export async function registerForPushNotifications(): Promise<PushRegistrationResult> {
  const platform: "ios" | "android" = Platform.OS === "ios" ? "ios" : "android";

  try {
    await configureNotifications();

    const current = await Notifications.getPermissionsAsync();
    let status = current.status;
    if (status !== "granted") {
      status = (await Notifications.requestPermissionsAsync()).status;
    }
    if (status !== "granted") {
      return {
        status: "denied",
        platform,
        reason: "Notification permission was denied in system settings.",
      };
    }

    const projectId: string | undefined =
      Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) {
      return {
        status: "unconfigured",
        platform,
        reason: "EAS projectId is not configured in this build yet.",
      };
    }

    const token = await Notifications.getExpoPushTokenAsync({ projectId });
    return {
      status: "granted",
      token: token.data,
      platform,
    };
  } catch (error) {
    console.warn("[repohive] push registration unavailable", error);
    return {
      status: "unconfigured",
      platform,
      reason: error instanceof Error ? error.message : "Push registration failed.",
    };
  }
}

/**
 * Schedule an immediate local test notification so notifications can be
 * verified on-device even before an EAS projectId is configured.
 */
export async function scheduleLocalTestNotification(options?: {
  title?: string;
  body?: string;
  route?: string;
}): Promise<boolean> {
  try {
    await configureNotifications();
    const current = await Notifications.getPermissionsAsync();
    let status = current.status;
    if (status !== "granted") {
      status = (await Notifications.requestPermissionsAsync()).status;
    }
    if (status !== "granted") return false;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: options?.title ?? "RepoHive Notifications Ready",
        body: options?.body ?? "Tap to open Approvals in RepoHive.",
        sound: true,
        data: { route: options?.route ?? "/dashboard/approvals" },
        ...(Platform.OS === "android"
          ? { channelId: NOTIFICATION_CHANNELS.approvals.id }
          : {}),
      },
      trigger: null,
    });
    return true;
  } catch (error) {
    console.warn("[repohive] local test notification failed", error);
    return false;
  }
}

/**
 * Subscribe to cold-start and warm-start notification taps and navigate the
 * WebView to the target screen resolved from `notification.data`.
 */
export function useNotificationDeepLinks(onNavigate: (url: string) => void): void {
  useEffect(() => {
    let cancelled = false;

    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (cancelled || !response) return;
        const target = extractNotificationUrl(response.notification.request.content.data);
        if (target) onNavigate(target);
      })
      .catch(() => undefined);

    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const target = extractNotificationUrl(response.notification.request.content.data);
      if (target) onNavigate(target);
    });

    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, [onNavigate]);
}
