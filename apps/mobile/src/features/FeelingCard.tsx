import type { Feeling } from "@dinlipi/shared";
import { router } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import Animated, { FadeInDown, FadeOutDown, ReduceMotion } from "react-native-reanimated";
import { feelingWord } from "../lib/format";
import { pages, type PendingPage } from "../lib/pages";
import { usePrefs } from "../lib/prefs";
import { MoodPicker } from "../ui/Face";
import { T } from "../ui/Text";
import { useToast } from "../ui/Toast";

/**
 * After putting a page down: asks how it felt, never blocks. Goes away on its
 * own after 9 seconds (1.4 once a feeling is chosen); a touch keeps it a little longer.
 */
export function FeelingCard({ page, onClose }: { page: PendingPage; onClose: () => void }) {
  const { colors: c } = usePrefs();
  const dream = page.kind === "dream";
  const [mood, setMood] = useState<Feeling | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const toast = useToast();

  const arm = useCallback(
    (ms: number) => {
      clearTimeout(timer.current);
      timer.current = setTimeout(onClose, ms);
    },
    [onClose],
  );

  useEffect(() => {
    arm(9000);
    return () => clearTimeout(timer.current);
  }, [arm]);

  function choose(m: Feeling | null) {
    setMood(m);
    pages
      .setMood(page.id, m)
      .catch(() =>
        toast({ message: "Couldn’t save the feeling. You can set it on the entry later." }),
      );
    arm(m == null ? 9000 : 1400);
  }

  async function view() {
    onClose();
    if (await pages.whenSaved(page.id)) router.push(`/entry/${page.id}`);
    else toast({ message: "It’s safe on this phone and will show up once you’re online." });
  }

  return (
    <Animated.View
      entering={FadeInDown.duration(220).reduceMotion(ReduceMotion.System)}
      exiting={FadeOutDown.duration(180).reduceMotion(ReduceMotion.System)}
      onTouchStart={() => arm(6000)}
      accessibilityViewIsModal={false}
      accessibilityLiveRegion="polite"
      style={{
        backgroundColor: c.surface,
        borderColor: c.line,
        borderWidth: 1,
        borderRadius: 22,
        paddingTop: 16,
        paddingHorizontal: 12,
        paddingBottom: 6,
        gap: 8,
        elevation: 4,
      }}
    >
      <T page size={18} style={{ textAlign: "center" }}>
        {mood != null
          ? `Noted: ${feelingWord(mood)}.`
          : dream
            ? "Put down. How did the dream feel?"
            : "Put down. How did that feel?"}
      </T>
      <View style={{ alignItems: "center" }}>
        <MoodPicker value={mood} onChange={choose} label="How did that feel?" />
      </View>
      <View style={{ flexDirection: "row", justifyContent: "center", gap: 8 }}>
        <Small label="View entry" onPress={() => void view()} />
        <Small label="Skip" onPress={onClose} />
      </View>
    </Animated.View>
  );
}

function Small({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors: c } = usePrefs();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 44,
        paddingHorizontal: 16,
        justifyContent: "center",
        borderRadius: 999,
        backgroundColor: pressed ? c.raised : "transparent",
      })}
    >
      <T size={15} tone="muted">
        {label}
      </T>
    </Pressable>
  );
}
