import { Linking, Pressable, StyleSheet, Text, View } from "react-native";

import { PLATFORM_HOME_URL } from "../config";
import { colors } from "../theme";
import { BrandMark } from "./BrandMark";

interface Props {
  targetUrl: string;
  description?: string | null;
  onRetry: () => void;
}

export function OfflineScreen({ targetUrl, description, onRetry }: Props) {
  const browserUrl = targetUrl.startsWith("https://") ? targetUrl : PLATFORM_HOME_URL;
  return (
    <View style={styles.container} accessibilityRole="alert">
      <View style={styles.mark}>
        <BrandMark size={88} />
      </View>
      <Text style={styles.title}>Can&apos;t reach RepoHive</Text>
      <Text style={styles.body}>
        Check your internet connection, then try again. Your session stays signed in on this device.
      </Text>
      {description ? <Text style={styles.detail}>{description}</Text> : null}
      <Pressable
        onPress={onRetry}
        accessibilityRole="button"
        style={({ pressed }) => [styles.primary, pressed && styles.primaryPressed]}
      >
        <Text style={styles.primaryText}>Try again</Text>
      </Pressable>
      <Pressable
        onPress={() => {
          Linking.openURL(browserUrl).catch(() => undefined);
        }}
        accessibilityRole="link"
        style={({ pressed }) => [styles.secondary, pressed && styles.secondaryPressed]}
      >
        <Text style={styles.secondaryText}>Open in browser</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.paper,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    zIndex: 20,
  },
  mark: { marginBottom: 24, opacity: 0.95 },
  title: { fontSize: 24, fontWeight: "600", color: colors.ink, textAlign: "center" },
  body: {
    marginTop: 10,
    fontSize: 15,
    lineHeight: 22,
    color: colors.inkMuted,
    textAlign: "center",
    maxWidth: 340,
  },
  detail: { marginTop: 8, fontSize: 12, color: colors.borderStrong, textAlign: "center" },
  primary: {
    marginTop: 28,
    backgroundColor: colors.accent,
    paddingVertical: 13,
    paddingHorizontal: 36,
    borderRadius: 10,
    minWidth: 200,
    alignItems: "center",
  },
  primaryPressed: { backgroundColor: colors.accentHover },
  primaryText: { color: colors.paper, fontSize: 16, fontWeight: "600" },
  secondary: {
    marginTop: 12,
    paddingVertical: 12,
    paddingHorizontal: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    minWidth: 200,
    alignItems: "center",
  },
  secondaryPressed: { backgroundColor: colors.stone },
  secondaryText: { color: colors.ink, fontSize: 16, fontWeight: "500" },
});
