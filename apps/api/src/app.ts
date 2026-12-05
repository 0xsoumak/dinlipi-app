import { Hono } from "hono";
import { errorResponse, notFound, onError } from "./errors";
import { csrf, requestContext } from "./middleware";
import { authRoutes } from "./routes/auth";
import { calendarRoutes } from "./routes/calendar";
import { deviceRoutes } from "./routes/devices";
import { entryRoutes } from "./routes/entries";
import { exportRoutes } from "./routes/export";
import { searchRoutes } from "./routes/search";
import { securityRoutes } from "./routes/security";
import { settingsRoutes } from "./routes/settings";
import type { AppEnv } from "./types";

export interface AppOptions {
  /** Clock in ms. Tests pass a fake one to step through expiries and cooldowns. */
  now?: () => number;
}

export function createApp({ now = Date.now }: AppOptions = {}) {
  const app = new Hono<AppEnv>().basePath("/api");
  app.use(requestContext(now));
  app.use(csrf);
  app.onError(onError);
  app.notFound((c) => errorResponse(c, notFound()));

  return (
    app
      // Liveness and a D1 round trip, used by the deploy smoke test.
      .get("/health", async (c) => {
        await c.env.DB.prepare("SELECT 1").first();
        return c.json({ ok: true as const });
      })
      .route("/auth", authRoutes)
      .route("/devices", deviceRoutes)
      .route("/security", securityRoutes)
      .route("/settings", settingsRoutes)
      .route("/entries", entryRoutes)
      .route("/calendar", calendarRoutes)
      .route("/search", searchRoutes)
      .route("/export", exportRoutes)
  );
}

/** For the Hono RPC client in `packages/api-client`. */
export type AppType = ReturnType<typeof createApp>;
