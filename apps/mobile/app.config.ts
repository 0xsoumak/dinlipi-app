import type { ExpoConfig } from "expo/config";

// Android only (no iOS). The API URL comes from EXPO_PUBLIC_API_URL at bundle
// time: see .env.example (local) and eas.json (builds).

// The EAS project this app belongs to (from `eas init`, see docs/deploy.md).
// Not a secret. Builds and over-the-air updates need it; until it's set,
// `expo start` still works.
const EAS_PROJECT_ID: string = "1b37ed3c-33cf-43e0-b500-61758734648e"; // from `eas init`

// Paper, the default palette (light), behind the icon and the splash screen.
const PAPER = "#f7f4ee";

const config: ExpoConfig = {
  name: "Dinlipi",
  slug: "dinlipi",
  owner: "soumak",
  scheme: "dinlipi",
  version: "1.0.0",
  orientation: "portrait",
  userInterfaceStyle: "automatic",
  backgroundColor: PAPER,
  platforms: ["android"],
  // Rendered by apps/web/scripts/icons.mjs (pnpm --filter @dinlipi/web icons).
  icon: "./assets/icon.png",
  // Over-the-air updates only reach builds with the same native layer: the
  // runtime version is a hash of it, so a native change needs a new APK.
  runtimeVersion: { policy: "fingerprint" },
  ...(EAS_PROJECT_ID && {
    extra: { eas: { projectId: EAS_PROJECT_ID } },
    updates: { url: `https://u.expo.dev/${EAS_PROJECT_ID}` },
  }),
  android: {
    package: "app.dinlipi",
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon.png",
      monochromeImage: "./assets/monochrome-icon.png",
      backgroundColor: PAPER,
    },
    // The keyboard is handled by the screens (Put it down stays above it).
    softwareKeyboardLayoutMode: "resize",
    // Tokens live in the Keystore-backed secure store; entries and drafts in
    // app storage. Never in Android backups.
    allowBackup: false,
  },
  plugins: [
    "expo-router",
    "expo-secure-store",
    "expo-font",
    "expo-local-authentication",
    [
      "expo-splash-screen",
      {
        backgroundColor: PAPER,
        image: "./assets/splash-icon.png",
        imageWidth: 120,
        dark: { backgroundColor: "#1f1d1a", image: "./assets/splash-icon.png" },
      },
    ],
  ],
};

export default config;
