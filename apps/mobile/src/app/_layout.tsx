// Root: fonts, saved tokens and the look load behind the splash screen; then
// either sign-in or the app, with the lock screen over the app when locked.
// Screenshots are blocked and the recents preview is blank everywhere (FLAG_SECURE).
// One file per font weight: the package index would bundle every weight and italic.
import { Figtree_400Regular } from "@expo-google-fonts/figtree/400Regular";
import { Figtree_500Medium } from "@expo-google-fonts/figtree/500Medium";
import { Figtree_600SemiBold } from "@expo-google-fonts/figtree/600SemiBold";
import { Figtree_700Bold } from "@expo-google-fonts/figtree/700Bold";
import { Fraunces_400Regular } from "@expo-google-fonts/fraunces/400Regular";
import { Literata_400Regular } from "@expo-google-fonts/literata/400Regular";
import { Lora_400Regular } from "@expo-google-fonts/lora/400Regular";
import { ShantellSans_400Regular } from "@expo-google-fonts/shantell-sans/400Regular";
import { ApiProvider } from "@dinlipi/api-client/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { usePreventScreenCapture } from "expo-screen-capture";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useEffect, useState } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { LockScreen } from "../features/LockScreen";
import { api, queryClient } from "../lib/api";
import { PrefsProvider, loadPrefs, usePrefs, type Look } from "../lib/prefs";
import { bootSession, useSession } from "../lib/session";
import { ToastProvider } from "../ui/Toast";

void SplashScreen.preventAutoHideAsync();

export default function Root() {
  usePreventScreenCapture();
  const [fontsLoaded, fontError] = useFonts({
    Figtree_400Regular,
    Figtree_500Medium,
    Figtree_600SemiBold,
    Figtree_700Bold,
    Literata_400Regular,
    Fraunces_400Regular,
    Lora_400Regular,
    ShantellSans_400Regular,
  });
  const [look, setLook] = useState<Look | null>(null);
  const session = useSession();

  useEffect(() => {
    void Promise.all([bootSession(), loadPrefs().then(setLook)]);
  }, []);

  // A font that fails to load falls back to the system font rather than blocking the app.
  const ready = (fontsLoaded || !!fontError) && !!look && session.status !== "loading";
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready || !look) return null;

  return (
    <SafeAreaProvider>
      <PrefsProvider initial={look}>
        <QueryClientProvider client={queryClient}>
          <ApiProvider api={api}>
            <ToastProvider>
              <Navigator signedIn={session.status === "signedIn"} />
              {session.status === "signedIn" && session.locked && <LockScreen />}
            </ToastProvider>
          </ApiProvider>
        </QueryClientProvider>
      </PrefsProvider>
    </SafeAreaProvider>
  );
}

function Navigator({ signedIn }: { signedIn: boolean }) {
  const { colors: c, dark } = usePrefs();
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(c.bg);
  }, [c.bg]);

  return (
    <>
      <StatusBar style={dark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: c.bg },
          animation: "fade",
        }}
      >
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
      </Stack>
    </>
  );
}
