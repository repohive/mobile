import * as Haptics from "expo-haptics";
import * as WebBrowser from "expo-web-browser";
import { Share } from "react-native";

import { BridgeMessage, HapticStyle } from "./bridge";
import {
  PushRegistrationResult,
  registerForPushNotifications,
  scheduleLocalTestNotification,
} from "./notifications";
import { colors } from "./theme";

async function triggerHaptic(style: HapticStyle): Promise<void> {
  switch (style) {
    case "success":
      return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    case "warning":
      return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    case "error":
      return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    case "selection":
      return Haptics.selectionAsync();
    case "medium":
      return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    case "heavy":
      return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    case "light":
    default:
      return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }
}

export async function openInBrowser(url: string): Promise<void> {
  await WebBrowser.openBrowserAsync(url, {
    toolbarColor: colors.paper,
    controlsColor: colors.accent,
    dismissButtonStyle: "close",
  });
}

export interface BridgeContext {
  onReady: () => void;
  /** Called with the structured push registration result after a request. */
  onPushToken?: (result: PushRegistrationResult) => void;
  /** Called after the native share sheet completes or is dismissed. */
  onShareResult?: (result: { action: "shared" | "dismissed" }) => void;
  /** Called after a local test notification is scheduled or declined. */
  onLocalNotificationResult?: (result: { scheduled: boolean }) => void;
}

/** Execute a validated bridge message using native APIs. */
export async function handleBridgeMessage(
  message: BridgeMessage,
  context: BridgeContext,
): Promise<void> {
  switch (message.type) {
    case "READY":
      context.onReady();
      return;
    case "HAPTIC":
      await triggerHaptic(message.style);
      return;
    case "SHARE": {
      const body = [message.message, message.url].filter(Boolean).join("\n");
      const shareResult = await Share.share(
        { message: body || message.url || "", title: message.title, url: message.url },
        message.title ? { dialogTitle: message.title } : undefined,
      );
      context.onShareResult?.({
        action: shareResult.action === Share.sharedAction ? "shared" : "dismissed",
      });
      return;
    }
    case "OPEN_EXTERNAL":
      await openInBrowser(message.url);
      return;
    case "PUSH_REGISTER_REQUEST": {
      const result = await registerForPushNotifications();
      context.onPushToken?.(result);
      return;
    }
    case "LOCAL_NOTIFICATION_TEST": {
      const scheduled = await scheduleLocalTestNotification({
        title: message.title,
        body: message.body,
        route: message.route,
      });
      context.onLocalNotificationResult?.({ scheduled });
      return;
    }
  }
}
