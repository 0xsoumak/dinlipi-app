// /api/search: plain-text search over the user's live entries, newest first,
// a page at a time. LIKE, not FTS5: D1 can't export a database holding a
// virtual table, and one person's journal is small enough to scan.
import { entries } from "@dinlipi/db";
import { searchQuerySchema, searchSnippet, type SearchPage } from "@dinlipi/shared";
import { and, desc, lt, or, sql, type SQL } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { liveEntries, toEntry } from "../data/entries";
import { invalid } from "../errors";
import { requireAuth } from "../middleware";
import type { AppEnv } from "../types";
import { queryParams } from "../validate";

/* ---------- cursor: the last hit's sort key, (local_date, written_at, id) descending ---------- */

const cursorSchema = z.tuple([z.string(), z.string(), z.string()]);
type Cursor = z.infer<typeof cursorSchema>;

const encodeCursor = (k: Cursor) =>
  btoa(JSON.stringify(k)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

function decodeCursor(cursor: string): Cursor {
  try {
    return cursorSchema.parse(JSON.parse(atob(cursor.replace(/-/g, "+").replace(/_/g, "/"))));
  } catch {
    throw invalid({ cursor: "That page link is no longer valid." });
  }
}

/** Strictly after `k` in newest-first order. */
function after([date, at, id]: Cursor): SQL {
  const e = entries;
  return or(
    lt(e.localDate, date),
    and(sql`${e.localDate} = ${date}`, lt(e.writtenAt, at)),
    and(sql`${e.localDate} = ${date}`, sql`${e.writtenAt} = ${at}`, lt(e.id, id)),
  )!;
}

/** `%` and `_` typed into search are literal, not wildcards (escaped with `!`). */
const likeContains = (q: string) => `%${q.replace(/[!%_]/g, (ch) => `!${ch}`)}%`;

export const searchRoutes = new Hono<AppEnv>()
  .use(requireAuth)

  .get("/", queryParams(searchQuerySchema), async (c) => {
    const { q, cursor, limit } = c.req.valid("query");
    const rows = await c
      .get("db")
      .select()
      .from(entries)
      .where(
        and(
          liveEntries(c.get("auth").userId),
          sql`${entries.body} LIKE ${likeContains(q)} ESCAPE '!'`,
          cursor ? after(decodeCursor(cursor)) : undefined,
        ),
      )
      .orderBy(desc(entries.localDate), desc(entries.writtenAt), desc(entries.id))
      .limit(limit + 1)
      .all();

    const page = rows.slice(0, limit);
    const last = page.at(-1);
    const result: SearchPage = {
      hits: page.map((r) => {
        const { body, ...entry } = toEntry(r);
        return { ...entry, ...searchSnippet(body, q) };
      }),
      next:
        rows.length > limit && last
          ? encodeCursor([last.localDate, last.writtenAt, last.id])
          : null,
    };
    return c.json(result);
  });
