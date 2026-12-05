import { Hono } from "hono";
import type { AppEnv } from "./types";

export function createApp() {
  const app = new Hono<AppEnv>().basePath("/api");
  app.notFound((c) => c.json({ error: { code: "not_found", message: "No such endpoint" } }, 404));

  // Liveness and a D1 round trip, used by the deploy smoke test.
  return app.get("/health", async (c) => {
    await c.env.DB.prepare("SELECT 1").first();
    return c.json({ ok: true as const });
  });
}

/** For the Hono RPC client in `packages/api-client`. */
export type AppType = ReturnType<typeof createApp>;
