import { Hono } from "hono";
import type { AppEnv } from "./types";

export function createApp() {
  const app = new Hono<AppEnv>().basePath("/api");
  app.notFound((c) => c.json({ error: { code: "not_found", message: "No such endpoint" } }, 404));

  // Liveness, used by the deploy smoke test. Checks D1 too once Phase 2 adds it.
  return app.get("/health", (c) => c.json({ ok: true as const }));
}

/** For the Hono RPC client in `packages/api-client`. */
export type AppType = ReturnType<typeof createApp>;
