import type { ExpoConfig } from "expo/config";

// Android only (no iOS). The API URL comes from EXPO_PUBLIC_API_URL at bundle
// time; see .env.example. Phase 7 adds the EAS project id, icons, splash,
// fingerprint lock and over-the-air updates (as in Kharcha).
const config: ExpoConfig = {
  name: "Dinlipi",
  slug: "dinlipi",
  scheme: "dinlipi",
  version: "1.0.0",
  orientation: "portrait",
  userInterfaceStyle: "automatic",
  backgroundColor: "#f7f4ee",
  platforms: ["android"],
  android: {
    package: "app.dinlipi",
    // Entries and tokens never go into Android backups.
    allowBackup: false,
  },
  plugins: ["expo-router"],
};

export default config;
