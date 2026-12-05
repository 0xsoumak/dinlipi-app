// Typed Hono RPC client. Route types come straight from the Worker's
// `AppType`, so a changed endpoint breaks the client at compile time, with no
// codegen step. Auth headers and TanStack Query hooks arrive with Phase 3–5.
import type { AppType } from "@dinlipi/api";
import { hc } from "hono/client";

export interface ClientOptions {
  /** Origin the API lives on. Web: "" (same origin). Android: EXPO_PUBLIC_API_URL. */
  baseUrl?: string;
  /** Swap the transport (tests). */
  fetch?: typeof fetch;
}

export function createClient({ baseUrl = "", fetch: fetchImpl }: ClientOptions = {}) {
  return hc<AppType>(baseUrl || "/", {
    fetch: fetchImpl,
    init: { credentials: "same-origin" },
  });
}
export type Client = ReturnType<typeof createClient>;
