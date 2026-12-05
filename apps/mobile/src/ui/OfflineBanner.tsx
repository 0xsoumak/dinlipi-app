import { onlineManager } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { View } from "react-native";
import { useColors } from "../lib/prefs";
import { Icon } from "./Icon";
import { T } from "./Text";

export const useOnline = () =>
  useSyncExternalStore(
    (fn) => onlineManager.subscribe(fn),
    () => onlineManager.isOnline(),
  );

/** Offline: writing still keeps on the phone and saves once the connection is back. */
export function OfflineBanner() {
  const c = useColors();
  const online = useOnline();
  if (online) return null;
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        backgroundColor: c.raised,
        paddingHorizontal: 16,
        paddingVertical: 10,
      }}
    >
      <Icon name="wifiOff" size={18} color={c.muted} />
      <T size={14} tone="muted" style={{ flex: 1 }}>
        You’re offline. Your writing is kept on this phone and saves when you’re back.
      </T>
    </View>
  );
}
