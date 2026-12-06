// Write: one page, nothing to fill in. The draft is kept on the phone with
// every keystroke; "Put it down" moves it to the outbox and clears the page.
// Then a small card asks how it felt, and goes away on its own.
import { useEffect, useMemo, useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { FeelingCard } from "../../../features/FeelingCard";
import { plural, writeLine } from "../../../lib/format";
import {
  pages,
  tooLong,
  usePagesUser,
  usePendingCount,
  type Draft,
  type PendingPage,
} from "../../../lib/pages";
import { useDreamMode, usePrefs } from "../../../lib/prefs";
import { Button } from "../../../ui/Button";
import { Moon } from "../../../ui/Icon";
import { Top, useFocused, useKeyboardHeight, useTabBarSpace } from "../../../ui/Screen";
import { T } from "../../../ui/Text";
import { useToast } from "../../../ui/Toast";

const PROMPTS = [
  "What’s on your mind?",
  "Just start. It doesn’t have to make sense.",
  "How are you, really?",
  "What’s taking up space today?",
  "Put it down here.",
  "What happened, and how did it feel?",
];
const DREAM_PROMPTS = [
  "What do you remember? Even fragments are enough.",
  "Where were you? Who was there?",
  "Write it before it fades.",
];
const pick = (list: string[]) => list[Math.floor(Math.random() * list.length)]!;
const isMorning = (d: Date) => d.getHours() >= 4 && d.getHours() < 11;

/** The current minute, so the date line moves from morning to afternoon on its own. */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export default function WriteTab() {
  const user = usePagesUser();
  const { colors: c } = usePrefs();
  // The pages open once the account is known (or straight away from the last session).
  if (!user) return <View style={{ flex: 1, backgroundColor: c.bg }} />;
  return <Write key={user} />;
}

function Write() {
  const { colors: c, page } = usePrefs();
  const [draft, setDraft] = useState<Draft>(pages.loadDraft);
  const [asking, setAsking] = useState<PendingPage | null>(null);
  const pending = usePendingCount();
  const toast = useToast();
  const now = useNow();
  const focused = useFocused();
  const keyboard = useKeyboardHeight();
  const tabBar = useTabBarSpace();
  const dream = draft.kind === "dream";
  useDreamMode(dream, focused);

  const prompt = useMemo(() => pick(dream ? DREAM_PROMPTS : PROMPTS), [dream]);
  const empty = !draft.body.trim();
  const long = tooLong(draft.body);

  function update(next: Draft) {
    setDraft(next);
    pages.saveDraft(next);
  }

  async function done() {
    if (empty || long) return;
    // Anything that throws here must still say so: a silent failure looks like
    // a button that does nothing, with the page left as it was.
    const saved = await pages.putDown(draft).catch(() => null);
    if (!saved) {
      toast({ message: "Couldn’t keep that safe just now. It’s still here; try again." });
      return;
    }
    setDraft({ body: "", kind: "thought" });
    setAsking(saved);
  }

  const status = long
    ? "Too long for one page. Split it in two."
    : pending > 0
      ? `${plural(pending, "page")} waiting to sync`
      : empty
        ? ""
        : "Kept on this phone";

  const nudge = !dream && empty && isMorning(now);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Top />
      <View
        style={{
          flex: 1,
          paddingHorizontal: 22,
          paddingTop: 14,
          // Above the keyboard while it's open (the tabs hide), above the floating tabs otherwise.
          paddingBottom: keyboard ? keyboard + 10 : tabBar - 4,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 }}>
          <T size={15} tone="muted" style={{ flex: 1 }}>
            {dream && "Dream · "}
            {writeLine(now)}
          </T>
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: dream }}
            accessibilityLabel="Dream"
            accessibilityHint="Marks this page as a dream"
            onPress={() => update({ ...draft, kind: dream ? "thought" : "dream" })}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              minHeight: 40,
              paddingHorizontal: 14,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: dream || nudge ? c.accent : c.line,
              backgroundColor: dream ? c.accentSoft : pressed ? c.raised : "transparent",
            })}
          >
            <Moon size={15} color={dream ? c.ink : c.accent} />
            <T size={14} tone={dream ? "ink" : "muted"}>
              {nudge ? "Last night’s dream?" : "Dream"}
            </T>
          </Pressable>
        </View>

        <TextInput
          multiline
          accessibilityLabel={dream ? "Write down the dream" : "Write"}
          placeholder={prompt}
          placeholderTextColor={c.muted}
          value={draft.body}
          onChangeText={(body) => update({ ...draft, body })}
          cursorColor={c.accent}
          selectionColor={c.accentSoft}
          textAlignVertical="top"
          autoCapitalize="sentences"
          style={{
            flex: 1,
            marginTop: 10,
            paddingVertical: 8,
            color: c.ink,
            fontFamily: page.family,
            fontSize: page.size,
            lineHeight: Math.round(page.size * 1.65),
          }}
        />

        {asking ? (
          <FeelingCard key={asking.id} page={asking} onClose={() => setAsking(null)} />
        ) : (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 8 }}>
            <T size={14} tone="muted" style={{ flex: 1 }} accessibilityLiveRegion="polite">
              {status}
            </T>
            <Button title="Put it down" disabled={empty || long} onPress={() => void done()} />
          </View>
        )}
      </View>
    </View>
  );
}
