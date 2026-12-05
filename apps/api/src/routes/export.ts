// /api/export: every live entry, oldest first, and the timezone to label them
// in. The device turns this into the Markdown zip (`exportZip` in
// @dinlipi/shared), so a big journal never runs into the Worker's CPU limit.
import { entries } from "@dinlipi/db";
import type { ExportData } from "@dinlipi/shared";
import { asc } from "drizzle-orm";
import { Hono } from "hono";
import { liveEntries, toEntry } from "../data/entries";
import { loadSettings } from "../data/settings";
import { requireAuth } from "../middleware";
import type { AppEnv } from "../types";

export const exportRoutes = new Hono<AppEnv>()
  .use(requireAuth)

  .get("/", async (c) => {
    const { userId } = c.get("auth");
    const db = c.get("db");
    const settings = await loadSettings(db, userId);
    const rows = await db
      .select()
      .from(entries)
      .where(liveEntries(userId))
      .orderBy(asc(entries.localDate), asc(entries.writtenAt), asc(entries.id))
      .all();
    const data: ExportData = { timezone: settings.timezone, entries: rows.map(toEntry) };
    c.header("Cache-Control", "no-store");
    return c.json(data);
  });
