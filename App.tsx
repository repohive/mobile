import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import { LoadingOverlay } from "./src/components/LoadingOverlay";
import { PlatformWebView, PlatformWebViewHandle } from "./src/components/PlatformWebView";
import { configureNotifications, useNotificationDeepLinks } from "./src/notifications";
import { colors } from "./src/theme";
import { useDeepLinks } from "./src/useDeepLinks";

// Keep the native splash visible until React has mounted the branded overlay.
SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** Safety timeout: never keep the loading overlay up longer than this. */
const LOADER_TIMEOUT_MS = 12_000;

export default function App() {
  const { url: deepLinkUrl } = useDeepLinks();
  const [notificationUrl, setNotificationUrl] = useState<string | null>(null);
  const [firstPaint, setFirstPaint] = useState(false);
  const [overlayMounted, setOverlayMounted] = useState(true);
  const webView = useRef<PlatformWebViewHandle>(null);

  useEffect(() => {
    // The overlay uses the same alabaster background and mark as the native
    // splash, so the hand-off is seamless.
    SplashScreen.hideAsync().catch(() => undefined);
    configureNotifications().catch(() => undefined);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setFirstPaint(true), LOADER_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, []);

  const handleNotificationNavigate = useCallback((targetUrl: string) => {
    setNotificationUrl(targetUrl);
    webView.current?.navigate(targetUrl);
  }, []);

  useNotificationDeepLinks(handleNotificationNavigate);

  const onFirstPaint = useCallback(() => setFirstPaint(true), []);
  const onOverlayHidden = useCallback(() => setOverlayMounted(false), []);

  const activeUrl = notificationUrl ?? deepLinkUrl;

  return (
    <SafeAreaProvider>
      <View style={styles.root}>
        <StatusBar style="dark" backgroundColor={colors.paper} />
        <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
          {activeUrl ? (
            <PlatformWebView ref={webView} initialUrl={activeUrl} onFirstPaint={onFirstPaint} />
          ) : null}
        </SafeAreaView>
        {overlayMounted ? (
          <LoadingOverlay visible={!firstPaint} onHidden={onOverlayHidden} />
        ) : null}
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
  safeArea: { flex: 1, backgroundColor: colors.paper },
});
