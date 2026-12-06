// Three tabs at the bottom, within thumb reach: Write, Calendar, Settings, in a
// floating pill; beside it, one round button for Search. Hidden while typing.
import { router, Tabs } from "expo-router";
import type { BottomTabBarProps } from "expo-router/tabs";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePrefs } from "../../../lib/prefs";
import { Icon, type IconName } from "../../../ui/Icon";
import { useKeyboardHeight } from "../../../ui/Screen";
import { T } from "../../../ui/Text";

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: "Write", icon: "pen" },
  calendar: { label: "Calendar", icon: "calendar" },
  settings: { label: "Settings", icon: "sliders" },
};

/** The bar's height (the pill and the round button), above the bottom inset (see useTabBarSpace). */
const BAR_HEIGHT = 68;

export default function TabsLayout() {
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="calendar" />
      <Tabs.Screen name="settings" />
    </Tabs>
  );
}

function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const { colors: c } = usePrefs();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  if (keyboard) return null;

  const lift = {
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  } as const;

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingHorizontal: 16,
        paddingBottom: insets.bottom + 10,
      }}
    >
      <View
        accessibilityRole="tablist"
        style={{
          flex: 1,
          flexDirection: "row",
          height: BAR_HEIGHT,
          padding: 5,
          borderRadius: 999,
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.line,
          ...lift,
        }}
      >
        {state.routes.map((route, index) => {
          const tab = TABS[route.name];
          if (!tab) return null;
          const focused = state.index === index;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={tab.label}
              onPress={() => {
                if (!focused) navigateToTab(route.key);
              }}
              style={({ pressed }) => ({
                flex: 1,
                alignItems: "center",
                justifyContent: "center",
                gap: 2,
                borderRadius: 999,
                backgroundColor: focused ? c.raised : pressed ? c.raised : "transparent",
              })}
            >
              <Icon
                name={tab.icon}
                size={22}
                color={focused ? c.ink : c.muted}
                strokeWidth={focused ? 2.4 : 2}
              />
              <T
                size={12}
                weight={focused ? "semibold" : "medium"}
                tone={focused ? "ink" : "muted"}
              >
                {tab.label}
              </T>
            </Pressable>
          );
        })}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Search"
        onPress={() => router.push("/search")}
        style={({ pressed }) => ({
          width: BAR_HEIGHT,
          height: BAR_HEIGHT,
          borderRadius: 999,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: c.ink,
          opacity: pressed ? 0.85 : 1,
          ...lift,
        })}
      >
        <Icon name="search" size={26} color={c.bg} strokeWidth={2.4} />
      </Pressable>
    </View>
  );
}
