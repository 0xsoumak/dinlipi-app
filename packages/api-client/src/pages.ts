// The page being written, and pages put down but not yet saved. Shared by the
// web app (localStorage) and Android (a file in app storage).
//
// The draft is saved on the device on every keystroke. "Put it down" moves it
// to the outbox (also on the device) and only then clears the page, so a closed
// app, a lost connection or a failed request never loses writing. The outbox
// sends in order and retries quietly: when `flush()` is called (the connection
// came back, the app was shown again) and on a slow backoff. Entry ids are made
// on the device, so a retried save never writes twice.
import {
  LIMITS,
  newId,
  toLocalDate,
  type EntryKind,
  type Feeling,
  type LocalDate,
} from "@dinlipi/shared";
import { useSyncExternalStore } from "react";
import type { Api } from "./api";
import { ApiClientError } from "./client";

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

/** Synchronous key-value storage on the device. `set` returns false when it couldn't write. */
export interface PageStorage {
  get(key: string): string | null;
  set(key: string, value: string | null): boolean;
}

export interface PagesOptions {
  api: Pick<Api, "entries">;
  storage: PageStorage;
  /** The writer's timezone, for the day an entry belongs to. */
  timeZone: () => string;
  /** After pages were saved (refresh lists). */
  onSaved?: () => void;
}

const EMPTY: Draft = { body: "", kind: "thought" };

export const tooLong = (body: string) => body.length > LIMITS.body;

const isSessionEnded = (err: unknown) =>
  err instanceof ApiClientError &&
  err.status === 401 &&
  (err.reason === "expired" || err.reason === "untrusted");

export function createPages({ api, storage, timeZone, onSaved }: PagesOptions) {
  let userId: string | null = null;
  const draftKey = () => `dinlipi:draft:${userId}`;
  const outboxKey = () => `dinlipi:outbox:${userId}`;

  const read = <T>(key: string): T | null => {
    try {
      const raw = storage.get(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  };
  const write = (key: string, value: unknown) =>
    storage.set(key, value === null ? null : JSON.stringify(value));

  /* ---------- a tiny store, so the write screen can show "waiting to sync" ---------- */

  let outbox: PendingPage[] = [];
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((fn) => fn());
  const subscribe = (fn: () => void) => {
    listeners.add(fn);
    return () => void listeners.delete(fn);
  };

  function setOutbox(next: PendingPage[]): boolean {
    outbox = next;
    emit();
    return write(outboxKey(), next.length ? next : null);
  }

  /** Pages are kept per account, so a shared device never mixes two journals. */
  function start(id: string) {
    if (userId === id) return;
    userId = id;
    outbox = read<PendingPage[]>(outboxKey()) ?? [];
    emit();
    void flush();
  }

  /** Signed out: close the pages (they stay on the device for the next sign-in). */
  function stop() {
    userId = null;
    outbox = [];
    clearTimeout(retryTimer);
    emit();
  }

  /* ---------- the draft ---------- */

  function loadDraft(): Draft {
    const d = userId ? read<Partial<Draft>>(draftKey()) : null;
    return {
      body: typeof d?.body === "string" ? d.body : "",
      kind: d?.kind === "dream" ? "dream" : "thought",
    };
  }

  function saveDraft(d: Draft) {
    if (!userId) return;
    write(draftKey(), d.body || d.kind !== "thought" ? d : null);
  }

  /* ---------- sending ---------- */

  const inFlight = new Map<string, Promise<unknown>>();
  let flushing = false;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let failures = 0;

  async function sendNow(page: PendingPage) {
    const saved = await api.entries.create(page);
    if (saved.mood !== page.mood) await api.entries.update(saved.id, { mood: page.mood });
    return saved;
  }

  /** Sends every waiting page, oldest first. Safe to call any time. */
  async function flush(): Promise<void> {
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
      onSaved?.();
    }
  }

  /* ---------- putting it down ---------- */

  /**
   * Moves the draft to the outbox and starts saving it. Returns the page, or
   * null if it couldn't be kept anywhere (then the draft stays as it is).
   */
  async function putDown(draft: Draft): Promise<PendingPage | null> {
    if (!userId || !draft.body.trim() || tooLong(draft.body)) return null;
    const now = new Date();
    const page: PendingPage = {
      id: newId("ent", now.getTime()),
      body: draft.body,
      kind: draft.kind,
      mood: null,
      localDate: toLocalDate(now, timeZone()),
      writtenAt: now.toISOString(),
    };
    if (!setOutbox([...outbox, page])) {
      // The device can't hold it (storage full or blocked): send it straight
      // away, and only clear the page once it's saved.
      outbox = outbox.filter((p) => p.id !== page.id);
      emit();
      return sendNow(page).then(
        () => (onSaved?.(), page),
        () => null,
      );
    }
    saveDraft(EMPTY);
    void flush();
    return page;
  }

  /** The feeling chosen after putting it down: kept with the page until it's saved. */
  async function setMood(id: string, mood: Feeling | null) {
    if (outbox.some((p) => p.id === id)) {
      setOutbox(outbox.map((p) => (p.id === id ? { ...p, mood } : p)));
      if (!inFlight.has(id)) return;
    }
    await inFlight.get(id);
    if (outbox.some((p) => p.id === id)) return; // still queued: sent with it later
    await api.entries.update(id, { mood });
    onSaved?.();
  }

  /** True once the page is saved; false if it's still waiting (offline). */
  function whenSaved(id: string, timeoutMs = 4000): Promise<boolean> {
    if (!outbox.some((p) => p.id === id)) return Promise.resolve(true);
    void flush();
    return new Promise<boolean>((resolve) => {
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
  }

  return {
    start,
    stop,
    loadDraft,
    saveDraft,
    putDown,
    setMood,
    whenSaved,
    flush,
    subscribe,
    pendingCount: () => outbox.length,
    /** Whose pages are open (null before `start`). */
    currentUser: () => userId,
  };
}
export type Pages = ReturnType<typeof createPages>;

/** Whose pages are open, live: the write screen waits for `start`. */
export function usePagesUser(pages: Pages): string | null {
  return useSyncExternalStore(pages.subscribe, pages.currentUser, () => null);
}

/** How many pages are waiting to be saved, live. */
export function usePendingCount(pages: Pages): number {
  return useSyncExternalStore(pages.subscribe, pages.pendingCount, () => 0);
}
