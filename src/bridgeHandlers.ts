import * as Haptics from "expo-haptics";
import * as WebBrowser from "expo-web-browser";
import { Share } from "react-native";

import { BridgeMessage, HapticStyle } from "./bridge";
import { registerForPushNotifications } from "./notifications";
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
  /** Called with the Expo push token (or null) after a registration request. */
  onPushToken?: (token: string | null) => void;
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
      await Share.share(
        { message: body || message.url || "", title: message.title, url: message.url },
        message.title ? { dialogTitle: message.title } : undefined,
      );
      return;
    }
    case "OPEN_EXTERNAL":
      await openInBrowser(message.url);
      return;
    case "PUSH_REGISTER_REQUEST": {
      const token = await registerForPushNotifications();
      context.onPushToken?.(token);
      return;
    }
  }
}
