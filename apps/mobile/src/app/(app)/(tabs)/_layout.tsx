// Three tabs at the bottom, within thumb reach: Write, Calendar, Settings.
import { Tabs } from "expo-router";
import type { BottomTabBarProps } from "expo-router/tabs";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePrefs } from "../../../lib/prefs";
import { Icon, type IconName } from "../../../ui/Icon";
import { T } from "../../../ui/Text";

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: "Write", icon: "pen" },
  calendar: { label: "Calendar", icon: "calendar" },
  settings: { label: "Settings", icon: "sliders" },
};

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
  return (
    <View
      accessibilityRole="tablist"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        flexDirection: "row",
        paddingHorizontal: 12,
        paddingBottom: insets.bottom,
        paddingTop: 4,
        backgroundColor: c.bg,
        borderTopWidth: 1,
        borderColor: c.line,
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
            style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 3, height: 60 }}
          >
            <View
              style={{
                width: 56,
                height: 30,
                borderRadius: 99,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: focused ? c.accentSoft : "transparent",
              }}
            >
              <Icon name={tab.icon} size={22} color={focused ? c.ink : c.muted} />
            </View>
            <T size={12} weight="medium" tone={focused ? "ink" : "muted"}>
              {tab.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}
