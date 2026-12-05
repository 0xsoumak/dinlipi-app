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

export const startPages = pages.start;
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
