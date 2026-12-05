import { useQueryClient } from "@tanstack/react-query";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Keyboard, RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePrefs } from "../lib/prefs";
import { OfflineBanner } from "./OfflineBanner";
import { T } from "./Text";

/** "Dinlipi" in the writing font, with a small accent dot. */
export function Brand({ size = 24 }: { size?: number }) {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="Dinlipi">
      <T page size={size}>
        Dinlipi
        <T page size={size} tone="accent">
          .
        </T>
      </T>
    </View>
  );
}

/** Pull-to-refresh that refetches everything on screen (no polling anywhere). */
export function useRefresh() {
  const qc = useQueryClient();
  const { colors: c } = usePrefs();
  const [refreshing, setRefreshing] = useState(false);
  return (
    <RefreshControl
      refreshing={refreshing}
      colors={[c.ink]}
      progressBackgroundColor={c.surface}
      onRefresh={async () => {
        setRefreshing(true);
        await qc.invalidateQueries().catch(() => {});
        setRefreshing(false);
      }}
    />
  );
}

/** Bottom padding that clears the tab bar. */
export const useTabBarSpace = () => useSafeAreaInsets().bottom + 96;

/** The space above content: status bar, then the offline banner when offline. */
export function Top() {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top }}>
      <OfflineBanner />
    </View>
  );
}

/** A scrolling screen with pull-to-refresh and an optional page-font title. */
export function Screen({
  children,
  title,
  refresh = true,
}: {
  children: ReactNode;
  title?: string;
  refresh?: boolean;
}) {
  const { colors: c } = usePrefs();
  const control = useRefresh();
  const bottom = useTabBarSpace();

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Top />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 20, paddingBottom: bottom, gap: 20 }}
        refreshControl={refresh ? control : undefined}
      >
        {title ? (
          <T page size={32} accessibilityRole="header">
            {title}
          </T>
        ) : null}
        {children}
      </ScrollView>
    </View>
  );
}

/** The keyboard's height while it's open (0 when closed). */
export function useKeyboardHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", (e) => setHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener("keyboardDidHide", () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}

/** True while this screen is the one showing (dream mode only tints the screen in front). */
export function useFocused() {
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  return focused;
}
