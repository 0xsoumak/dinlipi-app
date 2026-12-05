// Signed in: the tabs, plus an entry and search over them. Starts this
// account's pages (draft and outbox), keeps the app lock in step with the
// account, adopts the account's look once (changes here are saved back), and
// moves the account's timezone to this phone's.
import { useMe, useUpdateSettings } from "@dinlipi/api-client/react";
import { Stack } from "expo-router";
import { useEffect, useRef } from "react";
import { deviceTimeZone } from "../../lib/api";
import { startPages } from "../../lib/pages";
import { usePrefs } from "../../lib/prefs";
import { setAutoLockSeconds } from "../../lib/session";

export default function AppLayout() {
  const { colors: c, setLook, onChange } = usePrefs();
  const me = useMe();
  const update = useUpdateSettings();
  const save = update.mutate;
  const adopted = useRef(false);
  const settings = me.data?.settings;
  const userId = me.data?.id;

  useEffect(() => {
    if (userId) startPages(userId);
  }, [userId]);

  useEffect(() => {
    if (!settings) return;
    setAutoLockSeconds(settings.autoLockSeconds);
    if (adopted.current) return;
    adopted.current = true;
    const { palette, mode, font, textSize } = settings;
    setLook({ palette, mode, font, textSize }, { save: false });
    const tz = deviceTimeZone();
    if (tz !== settings.timezone) save({ timezone: tz });
  }, [settings, setLook, save]);

  useEffect(() => {
    onChange((patch) => save(patch));
    return () => onChange(null);
  }, [onChange, save]);

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="entry/[id]" options={{ animation: "slide_from_right" }} />
      <Stack.Screen name="search" options={{ animation: "fade" }} />
    </Stack>
  );
}
