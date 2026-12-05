// One entry: the text is always editable and saves as you type. Feeling and
// dream can be changed; Delete has Undo; an entry emptied out is removed on leaving.
import { ApiClientError } from "@dinlipi/api-client";
import {
  useDeleteEntry,
  useEntry,
  useRestoreEntry,
  useUpdateEntry,
} from "@dinlipi/api-client/react";
import type { Entry, Feeling } from "@dinlipi/shared";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, TextInput, View } from "react-native";
import { api, today } from "../../../lib/api";
import { dayName, timeOf, wasEdited } from "../../../lib/format";
import { tooLong } from "../../../lib/pages";
import { useDreamMode, usePrefs } from "../../../lib/prefs";
import { Button, IconButton } from "../../../ui/Button";
import { MoodPicker } from "../../../ui/Face";
import { Moon } from "../../../ui/Icon";
import { Top, useKeyboardHeight } from "../../../ui/Screen";
import { T } from "../../../ui/Text";
import { useToast } from "../../../ui/Toast";

const back = () => (router.canGoBack() ? router.back() : router.replace("/calendar"));

export default function EntryScreen() {
  const { id = "" } = useLocalSearchParams<{ id: string }>();
  const entry = useEntry(id);
  const { colors: c } = usePrefs();

  if (entry.isError) {
    const gone = entry.error instanceof ApiClientError && entry.error.status === 404;
    return (
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <Top />
        <View style={{ padding: 20, gap: 20 }}>
          <IconButton icon="chevronLeft" label="Back" onPress={back} />
          <T tone="muted">
            {gone ? "This entry no longer exists." : "Couldn’t open this entry just now."}
          </T>
          {!gone && (
            <Button
              variant="secondary"
              title="Try again"
              onPress={() => void entry.refetch()}
              style={{ alignSelf: "flex-start" }}
            />
          )}
        </View>
      </View>
    );
  }
  if (!entry.data) return <View style={{ flex: 1, backgroundColor: c.bg }} />;
  return <Reader key={entry.data.id} entry={entry.data} />;
}

type SaveState = "idle" | "saving" | "saved" | "failed";

function Reader({ entry }: { entry: Entry }) {
  const { colors: c, page } = usePrefs();
  const dream = entry.kind === "dream";
  useDreamMode(dream);
  const toast = useToast();
  const update = useUpdateEntry();
  const remove = useDeleteEntry();
  const restore = useRestoreEntry();
  const keyboard = useKeyboardHeight();

  const [text, setText] = useState(entry.body);
  const [save, setSave] = useState<SaveState>("idle");
  const [touched, setTouched] = useState(false);

  // What the server has, and the timer for the next save. Refs, so leaving the
  // screen can still save the last change and spot an emptied entry.
  const saved = useRef(entry.body);
  const latest = useRef(entry.body);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const deleted = useRef(false);

  async function saveBody() {
    clearTimeout(timer.current);
    const body = latest.current;
    if (body === saved.current || !body.trim() || tooLong(body)) return;
    setSave("saving");
    try {
      await update.mutateAsync({ id: entry.id, patch: { body } });
      saved.current = body;
      setSave((s) => (latest.current === body ? "saved" : s));
    } catch {
      setSave("failed");
      // Keeps trying quietly while the screen is open.
      timer.current = setTimeout(() => void saveBody(), 5000);
    }
  }

  // Leaving: save the last change, or remove an emptied entry (with Undo).
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      if (deleted.current) return;
      if (!latest.current.trim()) {
        const { id } = entry;
        void api.entries.remove(id).then(() =>
          toast({
            message: "Empty entry removed.",
            action: { label: "Undo", onAction: () => restore.mutate(id) },
          }),
        );
      } else if (latest.current !== saved.current && !tooLong(latest.current)) {
        api.entries
          .update(entry.id, { body: latest.current })
          .catch(() =>
            toast({ message: "Couldn’t save your last change. Open the entry to try again." }),
          );
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once, on leaving
    [],
  );

  function change(body: string) {
    setText(body);
    setTouched(true);
    latest.current = body;
    clearTimeout(timer.current);
    if (body.trim() && !tooLong(body)) timer.current = setTimeout(() => void saveBody(), 700);
  }

  function setKind() {
    update.mutate(
      { id: entry.id, patch: { kind: dream ? "thought" : "dream" } },
      { onError: () => toast({ message: "Couldn’t change that. Try again." }) },
    );
  }

  function setMood(mood: Feeling | null) {
    update.mutate(
      { id: entry.id, patch: { mood } },
      { onError: () => toast({ message: "Couldn’t save the feeling. Try again." }) },
    );
  }

  function del() {
    deleted.current = true;
    clearTimeout(timer.current);
    const { id } = entry;
    remove.mutate(id, {
      onSuccess: () => {
        back();
        toast({
          message: "Entry deleted.",
          action: { label: "Undo", onAction: () => restore.mutate(id) },
        });
      },
      onError: () => {
        deleted.current = false;
        toast({ message: "Couldn’t delete it just now. Try again." });
      },
    });
  }

  const status = tooLong(text)
    ? "Too long to save. Split it in two."
    : !text.trim()
      ? "Empty entries are removed when you leave."
      : save === "saving"
        ? "Saving…"
        : save === "failed"
          ? "Couldn’t save. Keep writing; it’ll try again."
          : save === "saved"
            ? "Saved"
            : touched
              ? ""
              : "Tap the text to edit. Changes save as you type.";

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Top />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 8,
          paddingBottom: keyboard + 40,
          gap: 16,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <IconButton icon="chevronLeft" label="Back" onPress={back} />
          <View style={{ flex: 1 }}>
            <T page size={24} accessibilityRole="header">
              {dayName(entry.localDate, today())}
            </T>
            <T size={13} tone="muted">
              {timeOf(entry.writtenAt)}
              {wasEdited(entry) && " · edited"}
            </T>
          </View>
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: dream }}
            accessibilityLabel="Dream"
            onPress={setKind}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              minHeight: 40,
              paddingHorizontal: 14,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: dream ? c.accent : c.line,
              backgroundColor: dream ? c.accentSoft : pressed ? c.raised : "transparent",
            })}
          >
            <Moon size={14} color={dream ? c.ink : c.accent} />
            <T size={14} tone={dream ? "ink" : "muted"}>
              {dream ? "Dream" : "Mark as a dream"}
            </T>
          </Pressable>
        </View>

        <View style={{ gap: 4 }}>
          <T size={13} tone="muted">
            {dream ? "How the dream felt" : "Feeling"}
          </T>
          <MoodPicker
            value={entry.mood}
            onChange={setMood}
            label={dream ? "How the dream felt" : "Feeling"}
          />
        </View>

        <TextInput
          multiline
          scrollEnabled={false}
          accessibilityLabel="Entry"
          value={text}
          onChangeText={change}
          onBlur={() => void saveBody()}
          cursorColor={c.accent}
          selectionColor={c.accentSoft}
          textAlignVertical="top"
          style={{
            minHeight: 200,
            color: c.ink,
            fontFamily: page.family,
            fontSize: page.size,
            lineHeight: Math.round(page.size * 1.65),
          }}
        />

        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <T size={14} tone="muted" style={{ flex: 1 }} accessibilityLiveRegion="polite">
            {status}
          </T>
          <Button variant="secondary" title="Delete" busy={remove.isPending} onPress={del} />
        </View>
      </ScrollView>
    </View>
  );
}
