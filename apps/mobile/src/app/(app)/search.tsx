// Search everything written, newest first, grouped by day.
import { useSearch } from "@dinlipi/api-client/react";
import type { SearchHit } from "@dinlipi/shared";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, TextInput, View } from "react-native";
import { today } from "../../lib/api";
import { dayName } from "../../lib/format";
import { usePrefs } from "../../lib/prefs";
import { Button, IconButton } from "../../ui/Button";
import { LoadError } from "../../ui/Card";
import { EntryCard } from "../../ui/EntryCard";
import { Top, useKeyboardHeight } from "../../ui/Screen";
import { T } from "../../ui/Text";

/** Typing settles for a moment before searching, so each key isn't a request. */
function useSettled(value: string, ms = 300) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return settled;
}

function groupByDay(hits: SearchHit[]): [string, SearchHit[]][] {
  const out: [string, SearchHit[]][] = [];
  for (const h of hits) {
    const last = out[out.length - 1];
    if (last && last[0] === h.localDate) last[1].push(h);
    else out.push([h.localDate, [h]]);
  }
  return out;
}

export default function Search() {
  const { colors: c } = usePrefs();
  const [text, setText] = useState("");
  const q = useSettled(text.trim());
  const results = useSearch(q);
  const keyboard = useKeyboardHeight();
  const hits = results.data?.pages.flatMap((p) => p.hits) ?? [];
  const now = today();

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Top />
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          paddingHorizontal: 16,
          paddingTop: 8,
        }}
      >
        <IconButton
          icon="chevronLeft"
          label="Back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/calendar"))}
        />
        <TextInput
          autoFocus
          value={text}
          onChangeText={setText}
          placeholder="Search everything you wrote"
          placeholderTextColor={c.muted}
          accessibilityLabel="Search entries"
          returnKeyType="search"
          autoCorrect={false}
          cursorColor={c.accent}
          selectionColor={c.accentSoft}
          style={{
            flex: 1,
            minHeight: 48,
            paddingHorizontal: 18,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: c.line,
            backgroundColor: c.surface,
            color: c.ink,
            fontFamily: "Figtree_400Regular",
            fontSize: 16,
          }}
        />
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 20, paddingBottom: keyboard + 40, gap: 12 }}
      >
        {!q ? (
          <T tone="muted">Words, names, places: anything you remember writing.</T>
        ) : results.isError ? (
          <LoadError title="Couldn’t search just now" onRetry={() => void results.refetch()} />
        ) : results.data && hits.length === 0 ? (
          <T tone="muted">Nothing matches that.</T>
        ) : (
          groupByDay(hits).map(([date, list]) => (
            <View key={date} style={{ gap: 10 }}>
              <T page size={19} accessibilityRole="header">
                {dayName(date, now)}
              </T>
              {list.map((hit) => (
                <EntryCard key={hit.id} entry={hit} />
              ))}
            </View>
          ))
        )}
        {q && results.hasNextPage ? (
          <Button
            variant="secondary"
            title={results.isFetchingNextPage ? "Looking…" : "Show older"}
            disabled={results.isFetchingNextPage}
            onPress={() => void results.fetchNextPage()}
            style={{ alignSelf: "center" }}
          />
        ) : null}
      </ScrollView>
    </View>
  );
}
