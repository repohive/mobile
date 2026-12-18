import { useEffect, useRef } from "react";
import { ActivityIndicator, Animated, Easing, StyleSheet, Text, View } from "react-native";

import { colors } from "../theme";
import { BrandMark } from "./BrandMark";

interface Props {
  visible: boolean;
  onHidden?: () => void;
}

/** Full-screen alabaster overlay with a gently pulsing honeycomb mark. */
export function LoadingOverlay({ visible, onHidden }: Props) {
  const opacity = useRef(new Animated.Value(1)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => {
      mounted.current = false;
      loop.stop();
    };
  }, [pulse]);

  useEffect(() => {
    if (visible) {
      opacity.setValue(1);
      return;
    }
    Animated.timing(opacity, {
      toValue: 0,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && mounted.current) onHidden?.();
    });
  }, [visible, opacity, onHidden]);

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] });
  const markOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] });

  return (
    <Animated.View
      pointerEvents={visible ? "auto" : "none"}
      style={[styles.overlay, { opacity }]}
      accessibilityRole="progressbar"
      accessibilityLabel="Loading RepoHive"
    >
      <View style={styles.center}>
        <Animated.View style={{ transform: [{ scale }], opacity: markOpacity }}>
          <BrandMark size={104} />
        </Animated.View>
        <Text style={styles.wordmark}>RepoHive</Text>
        <ActivityIndicator color={colors.accent} style={styles.spinner} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.paper,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
  },
  center: { alignItems: "center" },
  wordmark: {
    marginTop: 18,
    fontSize: 22,
    fontWeight: "600",
    letterSpacing: 0.3,
    color: colors.ink,
  },
  spinner: { marginTop: 22 },
});
