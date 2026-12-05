// Entry rows ↔ API shape, and the conditions every journal query starts from.
import { entries } from "@dinlipi/db";
import type { Entry, EntryKind, Feeling } from "@dinlipi/shared";
import { and, eq, isNull, type SQL } from "drizzle-orm";

export type EntryRow = typeof entries.$inferSelect;

export const toEntry = (r: EntryRow): Entry => ({
  id: r.id,
  body: r.body,
  kind: r.kind,
  // The CHECK constraint keeps it to 0–4 or null.
  mood: r.mood as Feeling | null,
  localDate: r.localDate,
  writtenAt: r.writtenAt,
  createdAt: r.createdAt,
  updatedAt: r.updatedAt,
});

/** This user's live (not deleted) entries, narrowed by the optional filters. */
export function liveEntries(
  userId: string,
  filters: { kind?: EntryKind; mood?: Feeling } = {},
): SQL {
  const conds: SQL[] = [eq(entries.userId, userId), isNull(entries.deletedAt)];
  if (filters.kind) conds.push(eq(entries.kind, filters.kind));
  if (filters.mood !== undefined) conds.push(eq(entries.mood, filters.mood));
  return and(...conds)!;
}

/** Newest first, the order every list uses. */
export const NEWEST = [entries.localDate, entries.writtenAt, entries.id] as const;
