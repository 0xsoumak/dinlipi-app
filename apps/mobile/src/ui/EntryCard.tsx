import { FEELINGS, markdownToPlain, type Entry, type SearchHit } from "@dinlipi/shared";
import { router } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { timeOf } from "../lib/format";
import { usePrefs } from "../lib/prefs";
import { Face } from "./Face";
import { Moon } from "./Icon";
import { T } from "./Text";

/** Marks the [start, end) ranges of a search snippet. */
function Highlighted({ text, ranges }: { text: string; ranges: [number, number][] }) {
  const { colors: c } = usePrefs();
  const out: ReactNode[] = [];
  let at = 0;
  for (const [s, e] of ranges) {
    if (s > at) out.push(text.slice(at, s));
    out.push(
      <T key={s} page style={{ backgroundColor: c.accentSoft }}>
        {text.slice(s, e)}
      </T>,
    );
    at = e;
  }
  out.push(text.slice(at));
  return <>{out}</>;
}

/** One entry in a list: time (or `lead`), dream, feeling, then the start of the text. */
export function EntryCard({
  entry,
  lead,
  lines = 4,
}: {
  entry: Entry | SearchHit;
  lead?: string;
  lines?: number;
}) {
  const { colors: c, page } = usePrefs();
  const size = Math.round(page.size * 0.9);
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityHint="Opens the entry"
      onPress={() => router.push(`/entry/${entry.id}`)}
      style={({ pressed }) => ({
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: c.line,
        backgroundColor: pressed ? c.raised : c.surface,
        gap: 6,
      })}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <T size={13} tone="muted">
          {lead ?? timeOf(entry.writtenAt)}
        </T>
        {entry.kind === "dream" && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Moon size={12} color={c.accent} />
            <T size={13} tone="muted">
              Dream
            </T>
          </View>
        )}
        {entry.mood != null && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            <Face mood={entry.mood} size={16} />
            <T size={13} tone="muted">
              {FEELINGS[entry.mood]}
            </T>
          </View>
        )}
      </View>
      <T page size={size} numberOfLines={lines} style={{ lineHeight: Math.round(size * 1.5) }}>
        {"snippet" in entry ? (
          <Highlighted text={entry.snippet} ranges={entry.highlights} />
        ) : (
          markdownToPlain(entry.body)
        )}
      </T>
    </Pressable>
  );
}
