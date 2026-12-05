import { Pressable, View, type ViewProps } from "react-native";
import { useColors } from "../lib/prefs";
import { Icon } from "./Icon";
import { T } from "./Text";

/** The rounded surface every section sits on. */
export function Card({ style, ...rest }: ViewProps) {
  const c = useColors();
  return (
    <View
      style={[
        {
          backgroundColor: c.surface,
          borderRadius: 22,
          padding: 20,
          borderWidth: 1,
          borderColor: c.line,
        },
        style,
      ]}
      {...rest}
    />
  );
}

/** Section title with an optional link on the right. */
export function SectionHeader({
  title,
  link,
}: {
  title: string;
  link?: { label: string; onPress: () => void };
}) {
  const c = useColors();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
      }}
    >
      <T page size={22} accessibilityRole="header">
        {title}
      </T>
      {link && (
        <Pressable
          accessibilityRole="link"
          onPress={link.onPress}
          hitSlop={8}
          style={({ pressed }) => ({
            minHeight: 44,
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            paddingHorizontal: 8,
            borderRadius: 12,
            backgroundColor: pressed ? c.raised : "transparent",
          })}
        >
          <T weight="semibold" tone="accent">
            {link.label}
          </T>
          <Icon name="arrowRight" size={18} color={c.accent} />
        </Pressable>
      )}
    </View>
  );
}

/** Grey placeholder block while something loads. */
export function Skeleton({ height, radius = 28 }: { height: number; radius?: number }) {
  const c = useColors();
  return (
    <View style={{ height, borderRadius: radius, backgroundColor: c.surface, opacity: 0.7 }} />
  );
}

/** Inline "couldn't load" with a retry. */
export function LoadError({ title, onRetry }: { title: string; onRetry: () => void }) {
  const c = useColors();
  return (
    <Card accessibilityRole="alert" style={{ gap: 12, alignItems: "flex-start" }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Icon name="alert" size={20} color={c.muted} />
        <T size={17} weight="semibold">
          {title}
        </T>
      </View>
      <T tone="muted">Check your connection and try again.</T>
      <Pressable
        accessibilityRole="button"
        onPress={onRetry}
        style={{
          backgroundColor: c.accentSoft,
          borderRadius: 999,
          paddingHorizontal: 20,
          minHeight: 48,
          justifyContent: "center",
        }}
      >
        <T weight="medium">Try again</T>
      </Pressable>
    </Card>
  );
}
