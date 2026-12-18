import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { BackHandler, Linking, Platform, StyleSheet, View } from "react-native";
import { WebView, WebViewNavigation } from "react-native-webview";
import type {
  ShouldStartLoadRequest,
  WebViewErrorEvent,
  WebViewHttpErrorEvent,
  WebViewMessageEvent,
  WebViewOpenWindowEvent,
} from "react-native-webview/lib/WebViewTypes";

import { parseBridgeMessage } from "../bridge";
import { handleBridgeMessage, openInBrowser } from "../bridgeHandlers";
import { USER_AGENT_SUFFIX } from "../config";
import {
  INJECTED_JAVASCRIPT_AFTER_LOAD,
  INJECTED_JAVASCRIPT_BEFORE_CONTENT,
} from "../injected";
import { classifyNavigation, resolveDeepLink } from "../linking";
import { colors } from "../theme";
import { OfflineScreen } from "./OfflineScreen";

export interface PlatformWebViewHandle {
  navigate: (url: string) => void;
  reload: () => void;
}

interface Props {
  initialUrl: string;
  /** Fired once the first page has painted (load end, READY message, or error). */
  onFirstPaint: () => void;
}

interface LoadError {
  description: string | null;
}

export const PlatformWebView = forwardRef<PlatformWebViewHandle, Props>(function PlatformWebView(
  { initialUrl, onFirstPaint },
  ref,
) {
  const webViewRef = useRef<WebView>(null);
  const canGoBack = useRef(false);
  const firstPaintSent = useRef(false);
  const [sourceUrl, setSourceUrl] = useState(initialUrl);
  const [currentUrl, setCurrentUrl] = useState(initialUrl);
  const [sourceKey, setSourceKey] = useState(0);
  const [error, setError] = useState<LoadError | null>(null);

  const signalFirstPaint = useCallback(() => {
    if (firstPaintSent.current) return;
    firstPaintSent.current = true;
    onFirstPaint();
  }, [onFirstPaint]);

  const navigate = useCallback((url: string) => {
    setError(null);
    setSourceUrl(url);
    setCurrentUrl(url);
    setSourceKey((key) => key + 1);
  }, []);

  const dispatchWebEvent = useCallback((eventName: string, detail: Record<string, unknown>) => {
    if (!webViewRef.current) return;
    const payload = JSON.stringify(detail);
    webViewRef.current.injectJavaScript(
      `window.dispatchEvent(new CustomEvent(${JSON.stringify(eventName)}, { detail: ${payload} })); true;`,
    );
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      navigate,
      reload: () => webViewRef.current?.reload(),
    }),
    [navigate],
  );

  // Deep links that arrive after mount update the source.
  useEffect(() => {
    if (initialUrl !== sourceUrl) navigate(initialUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialUrl]);

  // Android hardware back walks WebView history first.
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (canGoBack.current && webViewRef.current) {
        webViewRef.current.goBack();
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, []);

  const onNavigationStateChange = useCallback((navState: WebViewNavigation) => {
    canGoBack.current = navState.canGoBack;
    if (navState.url && navState.url !== "about:blank") setCurrentUrl(navState.url);
  }, []);

  const onShouldStartLoadWithRequest = useCallback(
    (request: ShouldStartLoadRequest) => {
      // Sub-frame navigations (embedded content) are left to the WebView.
      if (request.isTopFrame === false) return true;
      const decision = classifyNavigation(request.url);
      switch (decision.kind) {
        case "internal":
        case "auth":
          return true;
        case "deeplink":
          navigate(decision.url);
          return false;
        case "external-browser":
          openInBrowser(request.url).catch(() => undefined);
          return false;
        case "system":
          Linking.openURL(request.url).catch(() => undefined);
          return false;
        case "block":
        default:
          return false;
      }
    },
    [navigate],
  );

  const onOpenWindow = useCallback(
    (event: WebViewOpenWindowEvent) => {
      const target = event.nativeEvent.targetUrl;
      const decision = classifyNavigation(target);
      if (decision.kind === "internal" || decision.kind === "auth") {
        navigate(target);
      } else if (decision.kind === "deeplink") {
        navigate(decision.url);
      } else if (decision.kind === "external-browser") {
        openInBrowser(target).catch(() => undefined);
      } else if (decision.kind === "system") {
        Linking.openURL(target).catch(() => undefined);
      }
    },
    [navigate],
  );

  const onMessage = useCallback(
    (event: WebViewMessageEvent) => {
      const result = parseBridgeMessage(event.nativeEvent.data);
      if (!result.ok) {
        if (__DEV__) console.warn("[repohive] rejected bridge message:", result.error);
        return;
      }
      if (result.message.type === "READY") signalFirstPaint();
      handleBridgeMessage(result.message, {
        onReady: signalFirstPaint,
        onPushToken: (pushResult) => {
          dispatchWebEvent("repohive:push-token", {
            type: "PUSH_TOKEN",
            ...pushResult,
          });
        },
        onShareResult: (shareResult) => {
          dispatchWebEvent("repohive:share-result", {
            type: "SHARE_RESULT",
            ...shareResult,
          });
        },
        onLocalNotificationResult: (notifResult) => {
          dispatchWebEvent("repohive:local-notification-result", {
            type: "LOCAL_NOTIFICATION_RESULT",
            ...notifResult,
          });
        },
      }).catch((err) => console.warn("[repohive] bridge handler failed", err));
    },
    [dispatchWebEvent, signalFirstPaint],
  );

  const onError = useCallback(
    (event: WebViewErrorEvent) => {
      setError({ description: event.nativeEvent.description ?? null });
      signalFirstPaint();
    },
    [signalFirstPaint],
  );

  const onHttpError = useCallback((event: WebViewHttpErrorEvent) => {
    const { statusCode, url } = event.nativeEvent;
    // Only treat failures of the main document as fatal.
    if (statusCode >= 500 && resolveDeepLink(url)) {
      setError({ description: `Server responded with HTTP ${statusCode}` });
    }
  }, []);

  const retry = useCallback(() => {
    setError(null);
    setSourceUrl(currentUrl);
    setSourceKey((key) => key + 1);
  }, [currentUrl]);

  return (
    <View style={styles.container}>
      <WebView
        key={sourceKey}
        ref={webViewRef}
        source={{ uri: sourceUrl }}
        style={styles.webview}
        containerStyle={styles.webview}
        originWhitelist={["https://*", "http://*", "repohive://*", "mailto:*", "tel:*", "about:*"]}
        applicationNameForUserAgent={USER_AGENT_SUFFIX}
        javaScriptEnabled
        domStorageEnabled
        cacheEnabled
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        pullToRefreshEnabled
        bounces
        allowsBackForwardNavigationGestures
        setSupportMultipleWindows
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        startInLoadingState={false}
        injectedJavaScriptBeforeContentLoaded={INJECTED_JAVASCRIPT_BEFORE_CONTENT}
        injectedJavaScript={INJECTED_JAVASCRIPT_AFTER_LOAD}
        onShouldStartLoadWithRequest={onShouldStartLoadWithRequest}
        onOpenWindow={onOpenWindow}
        onNavigationStateChange={onNavigationStateChange}
        onMessage={onMessage}
        onLoadEnd={signalFirstPaint}
        onError={onError}
        onHttpError={onHttpError}
        onContentProcessDidTerminate={() => webViewRef.current?.reload()}
      />
      {error ? (
        <OfflineScreen targetUrl={currentUrl} description={error.description} onRetry={retry} />
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  webview: { flex: 1, backgroundColor: colors.paper },
});
