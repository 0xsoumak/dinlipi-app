// This browser's pages: the draft and the outbox (packages/api-client/src/pages.ts),
// kept in localStorage. Sends again when the connection returns or the tab is shown.
import { createPages, usePendingCount as usePending } from "@dinlipi/api-client/pages";
import { api, deviceTimeZone, queryClient } from "./api";
import { storage } from "./storage";

export { tooLong, type Draft, type PendingPage } from "@dinlipi/api-client/pages";

export const pages = createPages({
  api,
  timeZone: deviceTimeZone,
  storage: {
    get: (key) => storage()?.getItem(key) ?? null,
    set: (key, value) => {
      try {
        const s = storage();
        if (!s) return false;
        if (value === null) s.removeItem(key);
        else s.setItem(key, value);
        return true;
      } catch {
        return false;
      }
    },
  },
  onSaved: () => void queryClient.invalidateQueries({ queryKey: ["entries"] }),
});

// Whose pages these are is kept too, so a page opened with no connection
// (the app shell comes from the service worker) can still write.
const LAST_USER = "dinlipi:last-user";

/** Signed in as `id`: open their pages and remember whose they are. */
export function startPages(id: string) {
  try {
    storage()?.setItem(LAST_USER, id);
  } catch {
    // Only costs opening offline.
  }
  pages.start(id);
}

/** No connection to ask who's signed in: the last account's pages. False if none. */
export function resumePages(): boolean {
  const id = storage()?.getItem(LAST_USER);
  if (id) pages.start(id);
  return !!id;
}

/** Signed out: the pages stay here, but nothing opens them until the next sign-in. */
export function forgetPagesUser() {
  pages.stop();
  storage()?.removeItem(LAST_USER);
}
export const loadDraft = pages.loadDraft;
export const saveDraft = pages.saveDraft;
export const putDown = pages.putDown;
export const setPageMood = pages.setMood;
export const whenSaved = pages.whenSaved;
export const flush = pages.flush;
export const usePendingCount = () => usePending(pages);

if (typeof window !== "undefined") {
  window.addEventListener("online", () => void flush());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void flush();
  });
}
