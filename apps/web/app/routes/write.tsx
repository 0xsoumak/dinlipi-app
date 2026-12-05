import { useEffect, useMemo, useRef, useState } from "react";
import { FeelingCard } from "../components/FeelingCard";
import { Moon } from "../components/Icon";
import { PageText } from "../components/PageText";
import { useToast } from "../components/Toast";
import { writeLine, plural } from "../lib/format";
import { useDreamMode } from "../lib/look";
import {
  loadDraft,
  putDown,
  saveDraft,
  tooLong,
  usePendingCount,
  type Draft,
  type PendingPage,
} from "../lib/pages";
import { typing, wake } from "../lib/quiet";
import { PUT_DOWN_EVENT } from "./shell";

export function meta() {
  return [{ title: "Write · Dinlipi" }];
}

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
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The current minute, so the date line moves from morning to afternoon on its own. */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export default function Write() {
  const [draft, setDraft] = useState<Draft>(loadDraft);
  const [leaving, setLeaving] = useState(false);
  const [asking, setAsking] = useState<PendingPage | null>(null);
  const [tick, setTick] = useState(0);
  const pending = usePendingCount();
  const textRef = useRef<HTMLTextAreaElement>(null);
  const toast = useToast();
  const now = useNow();
  const dream = draft.kind === "dream";
  useDreamMode(dream);

  const prompt = useMemo(() => pick(dream ? DREAM_PROMPTS : PROMPTS), [dream]);
  const empty = !draft.body.trim();
  const long = tooLong(draft.body);

  useEffect(() => {
    const id = setTimeout(() => textRef.current?.focus({ preventScroll: true }), 60);
    return () => clearTimeout(id);
  }, []);

  function update(next: Draft) {
    setDraft(next);
    saveDraft(next);
  }

  async function done() {
    if (empty || long || leaving) return;
    const page = await putDown(draft);
    if (!page) {
      toast({ message: "Couldn’t keep that safe just now. It’s still here; try again." });
      return;
    }
    wake();
    window.dispatchEvent(new Event(PUT_DOWN_EVENT));
    setAsking(page);
    const clear = () => {
      setDraft({ body: "", kind: "thought" });
      setLeaving(false);
      textRef.current?.focus({ preventScroll: true });
    };
    if (reduced()) clear();
    else {
      setLeaving(true);
      setTimeout(clear, 460);
    }
  }

  const status = long
    ? "Too long for one page. Split it in two."
    : pending > 0
      ? `${plural(pending, "page")} waiting to sync`
      : empty
        ? ""
        : "Saved";

  const nudge = !dream && empty && isMorning(now);

  return (
    <section className="view">
      <div className="whead">
        <p className="when">
          {dream && "Dream · "}
          {writeLine(now)}
        </p>
        <button
          type="button"
          className={`kind ${nudge ? "nudge" : ""}`}
          aria-pressed={dream}
          onClick={() => {
            update({ ...draft, kind: dream ? "thought" : "dream" });
            textRef.current?.focus({ preventScroll: true });
          }}
        >
          <Moon />
          <span>{dream ? "Dream" : nudge ? "Last night’s dream?" : "Dream"}</span>
        </button>
      </div>

      <PageText
        ref={textRef}
        aria-label={dream ? "Write down the dream" : "Write"}
        placeholder={prompt}
        value={draft.body}
        className={`min-h-[52vh] ${leaving ? "leaving" : ""}`}
        readOnly={leaving}
        onValue={(body) => {
          update({ ...draft, body });
          setTick((t) => t + 1);
          typing();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            void done();
          }
        }}
      />

      <div className="foot">
        <span className="status" aria-live="polite">
          <i key={tick} className={tick ? "tick" : undefined} aria-hidden="true" />
          {status}
        </span>
        <span className="hint">Ctrl + Enter to put it down</span>
        <button
          type="button"
          className="btn main"
          disabled={empty || long}
          onClick={() => void done()}
        >
          Put it down
        </button>
      </div>

      {asking && <FeelingCard key={asking.id} page={asking} onClose={() => setAsking(null)} />}
    </section>
  );
}
