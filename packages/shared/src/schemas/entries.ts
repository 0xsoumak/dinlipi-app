import { z } from "zod";
import { ENTRY_KINDS, FEELING_VALUES, LIMITS } from "../constants";
import { diffDays } from "../dates";
import { idSchema, localDateSchema, localMonthSchema, nonEmpty, timestampSchema } from "./common";

/** 0 Heavy … 4 Bright, or null when no feeling was set. */
export const feelingSchema = z
  .literal(FEELING_VALUES)
  .nullable()
  .meta({ description: "0 Heavy, 1 Low, 2 Okay, 3 Good, 4 Bright" });

export const entryKindSchema = z.enum(ENTRY_KINDS);

/**
 * What was written. Kept exactly as typed (no trimming: leading spaces can be
 * list indents), but it must contain something: an emptied entry is deleted.
 */
export const entryBodySchema = z
  .string()
  .max(LIMITS.body, { error: "That entry is too long to save in one piece." })
  .refine((s) => s.trim().length > 0, { error: "There's nothing written yet." });

export const entrySchema = z.object({
  id: idSchema,
  body: z.string(),
  kind: entryKindSchema,
  mood: feelingSchema,
  /** The day it belongs to in the calendar, fixed when written. */
  localDate: localDateSchema,
  /** When it was put down (UTC). */
  writtenAt: timestampSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});
export type Entry = z.infer<typeof entrySchema>;

/**
 * POST /entries. The client picks the id, so a save retried after a lost
 * response finds the entry already there instead of writing it twice. The
 * client also sends the day in its own timezone, which must be within a day
 * of `writtenAt` (every timezone on Earth is).
 */
export const entryCreateSchema = z
  .object({
    id: idSchema,
    body: entryBodySchema,
    kind: entryKindSchema.default("thought"),
    mood: feelingSchema.default(null),
    localDate: localDateSchema,
    writtenAt: timestampSchema,
  })
  .refine((e) => Math.abs(diffDays(e.writtenAt.slice(0, 10), e.localDate)) <= 1, {
    error: "The day doesn't match the time it was written.",
    path: ["localDate"],
  });
export type EntryCreate = z.input<typeof entryCreateSchema>;

/** PATCH /entries/:id. */
export const entryPatchSchema = z
  .object({
    body: entryBodySchema.optional(),
    kind: entryKindSchema.optional(),
    mood: feelingSchema.optional(),
  })
  .refine(nonEmpty, { error: "Nothing to change." });
export type EntryPatch = z.input<typeof entryPatchSchema>;

/** Filters shared by the entry list, calendar, and random page. */
export const entryFilterSchema = z.object({
  kind: entryKindSchema.optional(),
  mood: z.coerce.number().pipe(z.literal(FEELING_VALUES)).optional(),
});

/** GET /entries: at most about a year at a time, so a response stays small. */
export const entryListQuerySchema = entryFilterSchema
  .extend({ from: localDateSchema, to: localDateSchema })
  .refine((q) => q.from <= q.to, { error: "The start must be before the end.", path: ["to"] })
  .refine((q) => diffDays(q.from, q.to) <= 366, {
    error: "Ask for a year or less at a time.",
    path: ["to"],
  });

/** GET /calendar/month. */
export const calendarMonthQuerySchema = entryFilterSchema.extend({ month: localMonthSchema });

/** GET /calendar/year. */
export const calendarYearQuerySchema = entryFilterSchema.extend({
  year: z.coerce.number().int().min(1970).max(9999),
});

/** One day in the calendar: never an average, so the lowest and highest feeling. */
export const calendarDaySchema = z.object({
  date: localDateSchema,
  count: z.int().positive(),
  low: feelingSchema,
  high: feelingSchema,
  hasDream: z.boolean(),
});
export type CalendarDay = z.infer<typeof calendarDaySchema>;

/** GET /entries/random. */
export const randomQuerySchema = entryFilterSchema;

/** GET /search. */
export const searchQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(1, { error: "Type something to search for." })
    .max(LIMITS.search, { error: "That search is too long." }),
  /** Opaque, from the previous page's `next`. */
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(LIMITS.pageSizeMax).default(LIMITS.pageSizeDefault),
});

/** One search hit: the entry without its full body, and a snippet with highlights. */
export const searchHitSchema = entrySchema.omit({ body: true }).extend({
  /** Plain text (Markdown marks removed) around the first match, "…" where cut. */
  snippet: z.string(),
  /** [start, end) character ranges of `snippet` that match the query. */
  highlights: z.array(z.tuple([z.int().nonnegative(), z.int().nonnegative()])),
});
export type SearchHit = z.infer<typeof searchHitSchema>;

export const searchPageSchema = z.object({
  hits: z.array(searchHitSchema),
  /** Cursor for the next page, or null at the end. */
  next: z.string().nullable(),
});
export type SearchPage = z.infer<typeof searchPageSchema>;

/** GET /export: everything needed to build the Markdown zip on the device. */
export const exportDataSchema = z.object({
  /** Times in the files are written in this timezone. */
  timezone: z.string(),
  /** Every live entry, oldest first. */
  entries: z.array(entrySchema),
});
export type ExportData = z.infer<typeof exportDataSchema>;
