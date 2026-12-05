// The journal itself. An entry is text, a time, and optionally a feeling and
// a kind: no titles, tags or folders. Timestamps are UTC ISO strings;
// local_date is the day it belongs to in the writer's timezone, fixed when
// written so the calendar never shifts when travelling.
import { ENTRY_KINDS, LIMITS } from "@dinlipi/shared";
import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { users } from "./identity";
import { inList, isLocalDate, nowIso } from "./util";

export const entries = sqliteTable(
  "entries",
  {
    /** Chosen by the client, so a retried save can't write the entry twice. */
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Light Markdown, exactly as typed. */
    body: text("body").notNull(),
    kind: text("kind", { enum: ENTRY_KINDS }).notNull().default("thought"),
    /** 0 Heavy … 4 Bright; null when no feeling was set. */
    mood: integer("mood"),
    localDate: text("local_date").notNull(),
    writtenAt: text("written_at").notNull(),
    createdAt: text("created_at").notNull().default(nowIso),
    updatedAt: text("updated_at").notNull().default(nowIso),
    /** Soft delete (powers Undo); purged after 30 days. */
    deletedAt: text("deleted_at"),
  },
  (t) => [
    // Calendar, lists, on this day and search: live rows by day.
    index("entries_user_date")
      .on(t.userId, t.localDate)
      .where(sql`${t.deletedAt} IS NULL`),
    // Dreams-only views.
    index("entries_user_kind_date").on(t.userId, t.kind, t.localDate),
    // Daily purge of soft-deleted rows.
    index("entries_deleted")
      .on(t.deletedAt)
      .where(sql`${t.deletedAt} IS NOT NULL`),
    check("entries_kind", inList(t.kind, ENTRY_KINDS)),
    check("entries_mood", sql`${t.mood} IS NULL OR ${t.mood} BETWEEN 0 AND 4`),
    check("entries_local_date", isLocalDate(t.localDate)),
    check(
      "entries_body_length",
      sql`length(${t.body}) BETWEEN 1 AND ${sql.raw(String(LIMITS.body))}`,
    ),
  ],
);
