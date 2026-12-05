// Calendar helpers. A LocalDate is a day in the writer's timezone; all maths
// here works on the date itself (as UTC midnight), so it never drifts with DST
// or the device's own zone.
import { DEFAULT_TIMEZONE } from "./constants";
import type { LocalDate, LocalMonth } from "./types";

const DAY_MS = 86_400_000;
const pad = (n: number) => String(n).padStart(2, "0");

const formatters = new Map<string, Intl.DateTimeFormat>();

/** Calendar date of `instant` in `timeZone`, as `YYYY-MM-DD`. */
export function toLocalDate(instant: Date, timeZone = DEFAULT_TIMEZONE): LocalDate {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "numeric",
      day: "numeric",
    });
    formatters.set(timeZone, f);
  }
  // Read the parts rather than trusting a locale's layout: Hermes on Android
  // formats with the phone's ICU data, which differs between Android versions.
  const parts = f.formatToParts(instant);
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return makeLocalDate(part("year"), part("month"), part("day"));
}

export function todayLocal(timeZone = DEFAULT_TIMEZONE): LocalDate {
  return toLocalDate(new Date(), timeZone);
}

/** `m` is 1–12. */
export function parseLocalDate(date: LocalDate): { y: number; m: number; d: number } {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return { y, m, d };
}

/** `m` is 1–12. */
export function makeLocalDate(y: number, m: number, d: number): LocalDate {
  return `${y}-${pad(m)}-${pad(d)}`;
}

/** True for a real calendar date written exactly as `YYYY-MM-DD` (rejects 2026-02-30). */
export function isValidLocalDate(value: string): value is LocalDate {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const { y, m, d } = parseLocalDate(value);
  return m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}

/** True for `YYYY-MM` with a real month. */
export function isValidLocalMonth(value: string): value is LocalMonth {
  if (!/^\d{4}-\d{2}$/.test(value)) return false;
  const m = Number(value.slice(5));
  return m >= 1 && m <= 12;
}

const toUtcMs = (date: LocalDate) => {
  const { y, m, d } = parseLocalDate(date);
  return Date.UTC(y, m - 1, d);
};

const fromUtcMs = (ms: number): LocalDate => {
  const dt = new Date(ms);
  return makeLocalDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
};

export function addDays(date: LocalDate, n: number): LocalDate {
  return fromUtcMs(toUtcMs(date) + n * DAY_MS);
}

/** Whole days from `a` to `b` (positive when `b` is later). */
export function diffDays(a: LocalDate, b: LocalDate): number {
  return Math.round((toUtcMs(b) - toUtcMs(a)) / DAY_MS);
}

/** `m` is 1–12. */
export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export const isLeapYear = (y: number) => daysInMonth(y, 2) === 29;

/** Monday = 0 … Sunday = 6. */
export function weekdayMondayFirst(date: LocalDate): number {
  return (new Date(toUtcMs(date)).getUTCDay() + 6) % 7;
}

export function monthOf(date: LocalDate): LocalMonth {
  return date.slice(0, 7);
}

/** `month` shifted by `n` months (negative goes back). */
export function addMonths(month: LocalMonth, n: number): LocalMonth {
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5)) - 1 + n;
  const yy = y + Math.floor(m / 12);
  return `${yy}-${pad((((m % 12) + 12) % 12) + 1)}`;
}

/** First and last day of a month, inclusive. */
export function monthRange(month: LocalMonth): { from: LocalDate; to: LocalDate } {
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5));
  return { from: makeLocalDate(y, m, 1), to: makeLocalDate(y, m, daysInMonth(y, m)) };
}

/** First and last day of a year, inclusive. */
export function yearRange(year: number): { from: LocalDate; to: LocalDate } {
  return { from: makeLocalDate(year, 1, 1), to: makeLocalDate(year, 12, 31) };
}

export interface MonthGrid {
  month: LocalMonth;
  /** Empty cells before the 1st, in a Monday-first week. */
  lead: number;
  /** Every day of the month, in order. */
  days: LocalDate[];
}

/** One month laid out Monday-first, as the calendar draws it. */
export function monthGrid(month: LocalMonth): MonthGrid {
  const { from, to } = monthRange(month);
  const days: LocalDate[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  return { month, lead: weekdayMondayFirst(from), days };
}

/** The twelve month grids of a year (the Year view). */
export function yearGrid(year: number): MonthGrid[] {
  return Array.from({ length: 12 }, (_, i) => monthGrid(`${year}-${pad(i + 1)}`));
}

/**
 * The dates that count as "this day" in earlier years, newest first, back to
 * `since`. 29 February is remembered on 28 February in years that lack it.
 */
export function onThisDayDates(today: LocalDate, since: LocalDate): LocalDate[] {
  const { y, m, d } = parseLocalDate(today);
  const out: LocalDate[] = [];
  for (let year = y - 1; year >= Number(since.slice(0, 4)); year--) {
    if (m === 2 && d === 29 && !isLeapYear(year)) continue; // no 29th that year
    const date = makeLocalDate(year, m, d);
    if (date < since) break;
    out.push(date);
    if (m === 2 && d === 28 && !isLeapYear(y) && isLeapYear(year)) {
      out.push(makeLocalDate(year, 2, 29));
    }
  }
  return out;
}

/**
 * The same as `onThisDayDates`, as month-days ("12-05"): matched against
 * earlier years in one query, however many years there are (D1 allows only
 * 100 bound values per query).
 */
export function onThisDayKeys(today: LocalDate): string[] {
  const { y, m, d } = parseLocalDate(today);
  const key = today.slice(5);
  // 28 February in a year without a 29th also remembers the 29ths.
  return m === 2 && d === 28 && !isLeapYear(y) ? [key, "02-29"] : [key];
}

/** Whole years between two dates, for "A year ago" / "3 years ago". */
export function yearsBetween(earlier: LocalDate, later: LocalDate): number {
  return Number(later.slice(0, 4)) - Number(earlier.slice(0, 4));
}
