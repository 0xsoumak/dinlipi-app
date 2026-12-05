// The page being written, and pages put down but not yet saved.
//
// The draft is saved on this device on every keystroke. "Put it down" moves
// it to the outbox (also on this device) and only then clears the page, so a
// closed tab, a lost connection or a failed request never loses writing.
// The outbox sends in order and retries quietly: when the connection comes
// back, when the tab is shown again, and on a slow backoff. Entry ids are
// made here, so a retried save never writes twice.
import { ApiClientError } from "@dinlipi/api-client";
import {
  LIMITS,
  newId,
  toLocalDate,
  type EntryKind,
  type Feeling,
  type LocalDate,
} from "@dinlipi/shared";
import { useSyncExternalStore } from "react";
import { api, deviceTimeZone, isSessionEnded, queryClient } from "./api";
import { readJson, writeJson } from "./storage";

export interface Draft {
  body: string;
  kind: EntryKind;
}

export interface PendingPage {
  id: string;
  body: string;
  kind: EntryKind;
  mood: Feeling | null;
  localDate: LocalDate;
  writtenAt: string;
}

const EMPTY: Draft = { body: "", kind: "thought" };

let userId: string | null = null;
const draftKey = () => `dinlipi:draft:${userId}`;
const outboxKey = () => `dinlipi:outbox:${userId}`;

/* ---------- a tiny store, so the write screen can show "Waiting to save" ---------- */

let outbox: PendingPage[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());

function setOutbox(next: PendingPage[]): boolean {
  outbox = next;
  emit();
  return writeJson(outboxKey(), next.length ? next : null);
}

export function usePendingCount(): number {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => outbox.length,
    () => 0,
  );
}

/** Pages are kept per account, so a shared browser never mixes two journals. */
export function startPages(id: string) {
  if (userId === id) return;
  userId = id;
  outbox = readJson<PendingPage[]>(outboxKey()) ?? [];
  emit();
  void flush();
}

/* ---------- the draft ---------- */

export function loadDraft(): Draft {
  const d = userId ? readJson<Partial<Draft>>(draftKey()) : null;
  return {
    body: typeof d?.body === "string" ? d.body : "",
    kind: d?.kind === "dream" ? "dream" : "thought",
  };
}

export function saveDraft(d: Draft) {
  if (!userId) return;
  writeJson(draftKey(), d.body || d.kind !== "thought" ? d : null);
}

/* ---------- putting it down ---------- */

export const tooLong = (body: string) => body.length > LIMITS.body;

/**
 * Moves the draft to the outbox and starts saving it. Returns the page, or
 * null if it couldn't be kept anywhere (then the draft stays as it is).
 */
export async function putDown(draft: Draft): Promise<PendingPage | null> {
  if (!userId || !draft.body.trim() || tooLong(draft.body)) return null;
  const now = new Date();
  const page: PendingPage = {
    id: newId("ent", now.getTime()),
    body: draft.body,
    kind: draft.kind,
    mood: null,
    localDate: toLocalDate(now, deviceTimeZone()),
    writtenAt: now.toISOString(),
  };
  if (!setOutbox([...outbox, page])) {
    // This device can't hold it (storage full or blocked): send it straight
    // away, and only clear the page once it's saved.
    outbox = outbox.filter((p) => p.id !== page.id);
    emit();
    return sendNow(page).then(
      () => (void queryClient.invalidateQueries({ queryKey: ["entries"] }), page),
      () => null,
    );
  }
  saveDraft(EMPTY);
  void flush();
  return page;
}

/** The feeling chosen after putting it down: kept with the page until it's saved. */
export async function setPageMood(id: string, mood: Feeling | null) {
  if (outbox.some((p) => p.id === id)) {
    setOutbox(outbox.map((p) => (p.id === id ? { ...p, mood } : p)));
    if (!inFlight.has(id)) return;
  }
  await inFlight.get(id);
  if (outbox.some((p) => p.id === id)) return; // still queued: sent with it later
  await api.entries.update(id, { mood });
  void queryClient.invalidateQueries({ queryKey: ["entries"] });
}

/** True once the page is saved; false if it's still waiting (offline). */
export async function whenSaved(id: string, timeoutMs = 4000): Promise<boolean> {
  if (!outbox.some((p) => p.id === id)) return true;
  void flush();
  const done = new Promise<boolean>((resolve) => {
    const check = () => {
      if (!outbox.some((p) => p.id === id)) {
        listeners.delete(check);
        resolve(true);
      }
    };
    listeners.add(check);
    setTimeout(() => {
      listeners.delete(check);
      resolve(!outbox.some((p) => p.id === id));
    }, timeoutMs);
  });
  return done;
}

/* ---------- sending ---------- */

const inFlight = new Map<string, Promise<unknown>>();
let flushing = false;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let failures = 0;

async function sendNow(page: PendingPage) {
  const { mood, ...rest } = page;
  const saved = await api.entries.create({ ...rest, mood });
  if (saved.mood !== mood) await api.entries.update(saved.id, { mood });
  return saved;
}

/** Sends every waiting page, oldest first. Safe to call any time. */
export async function flush(): Promise<void> {
  if (flushing || !userId || !outbox.length) return;
  flushing = true;
  clearTimeout(retryTimer);
  try {
    while (outbox.length) {
      const page = outbox[0]!;
      const sending = sendNow(page);
      inFlight.set(page.id, sending);
      try {
        const saved = await sending;
        // A feeling chosen while it was on its way.
        const now = outbox.find((p) => p.id === page.id);
        if (now && now.mood !== saved.mood) await api.entries.update(page.id, { mood: now.mood });
        setOutbox(outbox.filter((p) => p.id !== page.id));
        failures = 0;
      } catch (err) {
        if (isSessionEnded(err)) return; // sent after the next sign-in
        if (err instanceof ApiClientError && err.status === 409) {
          // The id is taken (a deleted page reused it): same page, new id.
          setOutbox(outbox.map((p) => (p.id === page.id ? { ...p, id: newId("ent") } : p)));
          continue;
        }
        if (err instanceof ApiClientError && err.status < 500) {
          // The server will never take it as it is: back onto the page, nothing lost.
          const draft = loadDraft();
          saveDraft({ ...draft, body: draft.body ? `${page.body}\n\n${draft.body}` : page.body });
          setOutbox(outbox.filter((p) => p.id !== page.id));
          continue;
        }
        failures++;
        retryTimer = setTimeout(() => void flush(), Math.min(5 * 60_000, 5000 * 2 ** failures));
        return;
      } finally {
        inFlight.delete(page.id);
      }
    }
  } finally {
    flushing = false;
    void queryClient.invalidateQueries({ queryKey: ["entries"] });
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("online", () => void flush());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void flush();
  });
}
