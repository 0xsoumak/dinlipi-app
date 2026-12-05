// /api/calendar: per-day summaries for the Month and Year views, aggregated in
// SQL. A day's feeling is its lowest and highest, never an average.
import { entries } from "@dinlipi/db";
import {
  calendarMonthQuerySchema,
  calendarYearQuerySchema,
  monthRange,
  yearRange,
  type CalendarDay,
  type EntryKind,
  type Feeling,
  type LocalDate,
} from "@dinlipi/shared";
import { and, asc, desc, gte, lte, sql } from "drizzle-orm";
import { Hono } from "hono";
import { liveEntries } from "../data/entries";
import { requireAuth } from "../middleware";
import type { AppEnv, AppVariables } from "../types";
import { queryParams } from "../validate";

async function days(
  db: AppVariables["db"],
  userId: string,
  range: { from: LocalDate; to: LocalDate },
  filters: { kind?: EntryKind; mood?: Feeling },
): Promise<CalendarDay[]> {
  const rows = await db
    .select({
      date: entries.localDate,
      count: sql<number>`count(*)`,
      low: sql<Feeling | null>`min(${entries.mood})`,
      high: sql<Feeling | null>`max(${entries.mood})`,
      dreams: sql<number>`sum(${entries.kind} = 'dream')`,
    })
    .from(entries)
    .where(
      and(
        liveEntries(userId, filters),
        gte(entries.localDate, range.from),
        lte(entries.localDate, range.to),
      ),
    )
    .groupBy(entries.localDate)
    .orderBy(asc(entries.localDate))
    .all();
  return rows.map(({ dreams, ...d }) => ({ ...d, hasDream: dreams > 0 }));
}

export const calendarRoutes = new Hono<AppEnv>()
  .use(requireAuth)

  /** Days that have entries in one month. Days without entries are left out. */
  .get("/month", queryParams(calendarMonthQuerySchema), async (c) => {
    const { month, ...filters } = c.req.valid("query");
    return c.json(await days(c.get("db"), c.get("auth").userId, monthRange(month), filters));
  })

  /** The same for a whole year: at most 366 small rows. */
  .get("/year", queryParams(calendarYearQuerySchema), async (c) => {
    const { year, ...filters } = c.req.valid("query");
    return c.json(await days(c.get("db"), c.get("auth").userId, yearRange(year), filters));
  })

  /** Years that have entries, newest first (the year jump). */
  .get("/years", async (c) => {
    const rows = await c
      .get("db")
      .selectDistinct({ year: sql<string>`substr(${entries.localDate}, 1, 4)` })
      .from(entries)
      .where(liveEntries(c.get("auth").userId))
      .orderBy(desc(sql`1`))
      .all();
    return c.json(rows.map((r) => Number(r.year)));
  });
