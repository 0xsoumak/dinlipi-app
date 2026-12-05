// The one API client and QueryClient for the web app. Same origin as the
// Worker, so the session lives in HttpOnly cookies and nothing here sees it.
import { ApiClientError, createApi } from "@dinlipi/api-client";
import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";

export const api = createApi();

/* ---------- session ended (expired, revoked, signed out elsewhere) ---------- */

type Listener = () => void;
const sessionListeners = new Set<Listener>();

/** Called once when any request finds the session gone. Returns an unsubscribe. */
export function onSessionEnded(fn: Listener): () => void {
  sessionListeners.add(fn);
  return () => sessionListeners.delete(fn);
}

/**
 * Wrong PINs and codes are 401s too (reason "invalid"); only these mean the
 * session is gone.
 */
export const isSessionEnded = (err: unknown) =>
  err instanceof ApiClientError &&
  err.status === 401 &&
  (err.reason === "expired" || err.reason === "untrusted");

export function handleError(err: unknown) {
  if (isSessionEnded(err)) endSession();
}

/**
 * Once per session: drop every cached query and (with `notify`) tell the
 * shell to go to sign-in. Later 401s are ignored until `sessionStarted()`.
 */
let ended = false;
export function endSession({ notify = true }: { notify?: boolean } = {}) {
  if (ended) return;
  ended = true;
  void queryClient.cancelQueries();
  queryClient.clear();
  if (notify) sessionListeners.forEach((fn) => fn());
}

export function sessionStarted() {
  ended = false;
}

/** Client errors (4xx) won't change on retry; network blips and 5xx get two more tries. */
const retry = (failures: number, err: unknown) =>
  !(err instanceof ApiClientError && err.status < 500) && failures < 2;

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: handleError }),
  mutationCache: new MutationCache({ onError: handleError }),
  defaultOptions: {
    // No polling: refetch on focus and after changes only (free-tier rule).
    queries: { staleTime: 30_000, retry, refetchOnWindowFocus: true },
    mutations: { retry: false },
  },
});

/**
 * What to show for a failed request: the API's own message (written to be
 * shown as-is, field messages first), or `fallback` for network and server
 * errors.
 */
export function errorMessage(err: unknown, fallback: string): string {
  if (!(err instanceof ApiClientError) || err.status >= 500) return fallback;
  return Object.values(err.fields)[0] ?? err.message;
}

/** This device's timezone: the day an entry belongs to is the writer's day. */
export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}
