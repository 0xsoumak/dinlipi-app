// /api/entries: read a range, one, on this day and a random old page; create
// (idempotent by the client's id), edit, soft delete and restore. Every query
// is scoped to the signed-in user; another user's ids look exactly like
// missing ones.
import { entries } from "@dinlipi/db";
import {
  addDays,
  entryCreateSchema,
  entryListQuerySchema,
  entryPatchSchema,
  onThisDayKeys,
  RANDOM_MIN_AGE_DAYS,
  randomQuerySchema,
} from "@dinlipi/shared";
import { and, asc, desc, eq, gte, inArray, isNull, lt, lte, sql } from "drizzle-orm";
import { Hono } from "hono";
import { iso } from "../auth/session";
import { liveEntries, toEntry } from "../data/entries";
import { loadSettings, localToday } from "../data/settings";
import { conflict, notFound } from "../errors";
import { requireAuth } from "../middleware";
import type { AppEnv } from "../types";
import { jsonBody, queryParams } from "../validate";

const GONE = "This entry no longer exists.";

export const entryRoutes = new Hono<AppEnv>()
  .use(requireAuth)

  /** A date range, oldest first (the calendar's day list and month views). */
  .get("/", queryParams(entryListQuerySchema), async (c) => {
    const { from, to, ...filters } = c.req.valid("query");
    const rows = await c
      .get("db")
      .select()
      .from(entries)
      .where(
        and(
          liveEntries(c.get("auth").userId, filters),
          gte(entries.localDate, from),
          lte(entries.localDate, to),
        ),
      )
      .orderBy(asc(entries.localDate), asc(entries.writtenAt), asc(entries.id))
      .all();
    return c.json(rows.map(toEntry));
  })

  /** The same date in earlier years, newest first. */
  .get("/on-this-day", async (c) => {
    const { userId } = c.get("auth");
    const db = c.get("db");
    const today = localToday(c.get("now"), await loadSettings(db, userId));
    // Earlier years only, the same month and day (see onThisDayKeys).
    const rows = await db
      .select()
      .from(entries)
      .where(
        and(
          liveEntries(userId),
          lt(entries.localDate, `${today.slice(0, 4)}-01-01`),
          inArray(sql<string>`substr(${entries.localDate}, 6)`, onThisDayKeys(today)),
        ),
      )
      .orderBy(desc(entries.localDate), asc(entries.writtenAt))
      .all();
    return c.json(rows.map(toEntry));
  })

  /** One random entry at least 30 days old, within the filters; null when there is none. */
  .get("/random", queryParams(randomQuerySchema), async (c) => {
    const { userId } = c.get("auth");
    const db = c.get("db");
    const today = localToday(c.get("now"), await loadSettings(db, userId));
    const row = await db
      .select()
      .from(entries)
      .where(
        and(
          liveEntries(userId, c.req.valid("query")),
          lte(entries.localDate, addDays(today, -RANDOM_MIN_AGE_DAYS)),
        ),
      )
      .orderBy(sql`random()`)
      .limit(1)
      .get();
    return c.json({ entry: row ? toEntry(row) : null });
  })

  .get("/:id", async (c) => {
    const row = await c
      .get("db")
      .select()
      .from(entries)
      .where(and(eq(entries.id, c.req.param("id")), liveEntries(c.get("auth").userId)))
      .get();
    if (!row) throw notFound(GONE);
    return c.json(toEntry(row));
  })

  /**
   * Put it down. The client chose the id, so a save retried after a lost
   * response finds its entry already there and gets it back (200), never a
   * second copy.
   */
  .post("/", jsonBody(entryCreateSchema), async (c) => {
    const { userId } = c.get("auth");
    const db = c.get("db");
    const input = c.req.valid("json");
    const now = iso(c.get("now"));

    const row = await db
      .insert(entries)
      .values({ ...input, userId, createdAt: now, updatedAt: now })
      .onConflictDoNothing({ target: entries.id })
      .returning()
      .get();
    if (row) return c.json(toEntry(row), 201);

    const existing = await db
      .select()
      .from(entries)
      .where(and(eq(entries.id, input.id), liveEntries(userId)))
      .get();
    // Taken by another user, or deleted since: either way, not this save's.
    if (!existing) throw conflict("That entry id is already in use. Try saving again.");
    return c.json(toEntry(existing), 200);
  })

  .patch("/:id", jsonBody(entryPatchSchema), async (c) => {
    const row = await c
      .get("db")
      .update(entries)
      .set({ ...c.req.valid("json"), updatedAt: iso(c.get("now")) })
      .where(and(eq(entries.id, c.req.param("id")), liveEntries(c.get("auth").userId)))
      .returning()
      .get();
    if (!row) throw notFound(GONE);
    return c.json(toEntry(row));
  })

  /** Soft delete: the row stays for 30 days so Undo (restore) works. */
  .delete("/:id", async (c) => {
    const row = await c
      .get("db")
      .update(entries)
      .set({ deletedAt: iso(c.get("now")) })
      .where(
        and(
          eq(entries.id, c.req.param("id")),
          eq(entries.userId, c.get("auth").userId),
          isNull(entries.deletedAt),
        ),
      )
      .returning({ id: entries.id })
      .get();
    if (!row) throw notFound(GONE);
    return c.json({ ok: true as const });
  })

  /** Undo. Restoring a live entry is a no-op; one already purged is gone. */
  .post("/:id/restore", async (c) => {
    const row = await c
      .get("db")
      .update(entries)
      .set({ deletedAt: null })
      .where(and(eq(entries.id, c.req.param("id")), eq(entries.userId, c.get("auth").userId)))
      .returning()
      .get();
    if (!row) throw notFound("That entry can't be restored any more.");
    return c.json(toEntry(row));
  });
