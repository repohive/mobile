import type { ConfigContext, ExpoConfig } from "expo/config";

const PAPER = "#F7F5F0";
const OBSIDIAN = "#181816";
const VERMILION = "#C23E1B";
const PLATFORM_HOST = "platform.repohive.stashdev.com";

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: "RepoHive",
  slug: "repohive",
  scheme: "repohive",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "light",
  backgroundColor: PAPER,
  primaryColor: VERMILION,
  newArchEnabled: true,
  ios: {
    supportsTablet: true,
    bundleIdentifier: "com.repohive.app",
    backgroundColor: PAPER,
    associatedDomains: [`applinks:${PLATFORM_HOST}`],
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    package: "com.repohive.app",
    backgroundColor: PAPER,
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon.png",
      backgroundColor: PAPER,
    },
    edgeToEdgeEnabled: true,
    predictiveBackGestureEnabled: false,
    intentFilters: [
      {
        action: "VIEW",
        autoVerify: true,
        data: [
          {
            scheme: "https",
            host: PLATFORM_HOST,
            pathPrefix: "/",
          },
        ],
        category: ["BROWSABLE", "DEFAULT"],
      },
    ],
  },
  web: {
    favicon: "./assets/favicon.png",
  },
  plugins: [
    [
      "expo-splash-screen",
      {
        image: "./assets/splash-icon.png",
        imageWidth: 160,
        resizeMode: "contain",
        backgroundColor: PAPER,
        dark: {
          image: "./assets/splash-icon.png",
          backgroundColor: OBSIDIAN,
        },
      },
    ],
    "expo-web-browser",
    [
      "expo-notifications",
      {
        icon: "./assets/icon.png",
        color: VERMILION,
        defaultChannel: "runs",
      },
    ],
  ],
  extra: {
    platformUrl: `https://${PLATFORM_HOST}`,
  },
});
