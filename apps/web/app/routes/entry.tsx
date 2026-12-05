import { ApiClientError } from "@dinlipi/api-client";
import {
  useDeleteEntry,
  useEntry,
  useRestoreEntry,
  useUpdateEntry,
} from "@dinlipi/api-client/react";
import { renderMarkdown, toLocalDate, type Entry, type Feeling } from "@dinlipi/shared";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { Moon } from "../components/Icon";
import { MoodPicker } from "../components/MoodPicker";
import { PageText } from "../components/PageText";
import { useToast } from "../components/Toast";
import { api, deviceTimeZone } from "../lib/api";
import { dayName, timeOf, wasEdited } from "../lib/format";
import { useDreamMode } from "../lib/look";
import { tooLong } from "../lib/pages";
import { typing } from "../lib/quiet";

export function meta() {
  return [{ title: "Entry · Dinlipi" }];
}

/** Where Back goes: the list this entry was opened from. */
function useBack() {
  const from = (useLocation().state as { from?: string } | null)?.from;
  const to = from ?? "/calendar";
  return { to, label: to.startsWith("/search") ? "Search" : "Calendar" };
}

export default function EntryScreen() {
  const { id = "" } = useParams();
  const entry = useEntry(id);
  const back = useBack();

  if (entry.isError) {
    const gone = entry.error instanceof ApiClientError && entry.error.status === 404;
    return (
      <section className="view">
        <Link to={back.to} className="back">
          ← {back.label}
        </Link>
        <p className="empty">
          {gone ? "This entry no longer exists." : "Couldn’t open this entry just now."}
        </p>
      </section>
    );
  }
  if (!entry.data) return <section className="view" aria-busy="true" />;
  return <Reader key={entry.data.id} entry={entry.data} back={back} />;
}

type SaveState = "idle" | "saving" | "saved" | "failed";

function Reader({ entry, back }: { entry: Entry; back: { to: string; label: string } }) {
  const dream = entry.kind === "dream";
  useDreamMode(dream);
  const today = toLocalDate(new Date(), deviceTimeZone());
  const navigate = useNavigate();
  const toast = useToast();
  const update = useUpdateEntry();
  const remove = useDeleteEntry();
  const restore = useRestoreEntry();

  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(entry.body);
  const [save, setSave] = useState<SaveState>("idle");
  const textRef = useRef<HTMLTextAreaElement>(null);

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
            action: {
              label: "Undo",
              onAction: () => void api.entries.restore(id).then(() => navigate(`/entry/${id}`)),
            },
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

  function edit() {
    setEditing(true);
    requestAnimationFrame(() => {
      const ta = textRef.current;
      if (!ta) return;
      ta.focus({ preventScroll: true });
      ta.setSelectionRange(ta.value.length, ta.value.length);
    });
  }

  function change(body: string) {
    setText(body);
    latest.current = body;
    typing();
    clearTimeout(timer.current);
    if (body.trim() && !tooLong(body)) timer.current = setTimeout(() => void saveBody(), 700);
  }

  // Escape: stop editing, then go back.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (document.querySelector("[popover]:popover-open")) return;
      if (document.activeElement === textRef.current) textRef.current?.blur();
      else navigate(back.to);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [navigate, back.to]);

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
        navigate(back.to);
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

  const status = editing
    ? tooLong(text)
      ? "Too long to save. Split it in two."
      : !text.trim()
        ? "Empty entries are removed when you leave."
        : save === "saving"
          ? "Saving…"
          : save === "failed"
            ? "Couldn’t save. Keep writing; it’ll try again."
            : save === "saved"
              ? "Saved"
              : "Changes save as you type"
    : "Tap the text to edit";

  return (
    <section className="view">
      <Link to={back.to} className="back">
        ← {back.label}
      </Link>
      <div className="rhead">
        <h1>{dayName(entry.localDate, today)}</h1>
        <span>
          {timeOf(entry.writtenAt)}
          {wasEdited(entry) && " · edited"}
        </span>
      </div>
      <p className="mb-4">
        <button type="button" className="kind" aria-pressed={dream} onClick={setKind}>
          <Moon />
          <span>{dream ? "Dream" : "Mark as a dream"}</span>
        </button>
      </p>
      <div className="feel">
        <span>{dream ? "How the dream felt" : "Feeling"}</span>
        <MoodPicker
          value={entry.mood}
          onChange={setMood}
          label={dream ? "How the dream felt" : "Feeling"}
        />
      </div>

      {editing ? (
        <PageText
          ref={textRef}
          aria-label="Entry"
          value={text}
          onValue={change}
          onBlur={() => {
            void saveBody();
            setEditing(false);
          }}
          className="min-h-[30vh]"
        />
      ) : (
        // A tap on the text edits it (keyboard: the Edit button below).
        <div
          className="page rendered"
          onClick={(e) => {
            if (!(e.target as Element).closest("a")) edit();
          }}
          // renderMarkdown escapes everything first; only its own tags remain.
          dangerouslySetInnerHTML={{ __html: renderMarkdown(text) }}
        />
      )}

      <div className="foot">
        <span className="status">{status}</span>
        {!editing && (
          <button type="button" className="btn ml-auto" onClick={edit}>
            Edit
          </button>
        )}
        <button type="button" className="btn" onClick={del} disabled={remove.isPending}>
          Delete
        </button>
      </div>
    </section>
  );
}
