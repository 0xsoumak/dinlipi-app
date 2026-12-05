// This phone's pages: the draft and the outbox (packages/api-client/src/pages.ts),
// one small file each in the app's private storage (never in Android backups:
// allowBackup is off). Reads are synchronous; writes go out in the background.
// Sends again when the connection returns or the app comes back to the front.
import {
  createPages,
  usePagesUser as usePagesUserOf,
  usePendingCount as usePending,
} from "@dinlipi/api-client/pages";
import NetInfo from "@react-native-community/netinfo";
import { Directory, File, Paths } from "expo-file-system";
import { AppState } from "react-native";
import { api, deviceTimeZone, queryClient } from "./api";

export { tooLong, type Draft, type PendingPage } from "@dinlipi/api-client/pages";

const dir = new Directory(Paths.document, "pages");
const fileFor = (key: string) => new File(dir, `${key.replace(/[^A-Za-z0-9._-]/g, "_")}.json`);

export const pages = createPages({
  api,
  timeZone: deviceTimeZone,
  storage: {
    get: (key) => {
      try {
        const f = fileFor(key);
        return f.exists ? f.textSync() : null;
      } catch {
        return null;
      }
    },
    set: (key, value) => {
      try {
        if (!dir.exists) dir.create({ intermediates: true });
        const f = fileFor(key);
        if (value === null) {
          if (f.exists) f.delete();
        } else {
          if (!f.exists) f.create();
          void f.write(value);
        }
        return true;
      } catch {
        return false;
      }
    },
  },
  onSaved: () => void queryClient.invalidateQueries({ queryKey: ["entries"] }),
});

export const usePendingCount = () => usePending(pages);
export const usePagesUser = () => usePagesUserOf(pages);

// Whose pages these are is kept too, so after a cold start with no connection
// the draft and the outbox open before the account has loaded.
const lastUser = () => fileFor("dinlipi:last-user");

/** Signed in as `id`: open their pages and remember whose they are. */
export function startPages(id: string) {
  if (pages.currentUser() !== id) {
    try {
      if (!dir.exists) dir.create({ intermediates: true });
      const f = lastUser();
      if (!f.exists) f.create();
      void f.write(id);
    } catch {
      // Only costs the offline cold start.
    }
  }
  pages.start(id);
}

/** At launch with a saved session: the last account's pages, before /auth/me answers. */
export function resumePages() {
  try {
    const f = lastUser();
    const id = f.exists ? f.textSync().trim() : "";
    if (id) pages.start(id);
  } catch {
    // Waits for the account instead.
  }
}

/** Signed out: the pages stay on the phone, but nothing opens them until the next sign-in. */
export function forgetPagesUser() {
  pages.stop();
  try {
    const f = lastUser();
    if (f.exists) f.delete();
  } catch {
    // Nothing to forget.
  }
}

NetInfo.addEventListener((s) => {
  if (s.isConnected) void pages.flush();
});
AppState.addEventListener("change", (s) => {
  if (s === "active") void pages.flush();
});
