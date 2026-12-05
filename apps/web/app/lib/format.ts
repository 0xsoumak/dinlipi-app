// How dates and times read on screen, in the browser's language. LocalDates
// are formatted at noon UTC with timeZone UTC, so the day never shifts.
import { addDays, FEELINGS, type Feeling, type LocalDate, type LocalMonth } from "@dinlipi/shared";

const at = (date: string) => new Date(`${date.length === 7 ? `${date}-01` : date}T12:00:00Z`);
const fmt = (o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(undefined, { ...o, timeZone: "UTC" });

const F = {
  long: fmt({ weekday: "long", day: "numeric", month: "long" }),
  longYear: fmt({ weekday: "long", day: "numeric", month: "long", year: "numeric" }),
  month: fmt({ month: "long", year: "numeric" }),
  monthOnly: fmt({ month: "long" }),
};
const time = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });

/** "Today", "Yesterday", or "Saturday, 5 December" (with the year when it isn't this one). */
export function dayName(date: LocalDate, today: LocalDate): string {
  if (date === today) return "Today";
  if (date === addDays(today, -1)) return "Yesterday";
  return (date.slice(0, 4) === today.slice(0, 4) ? F.long : F.longYear).format(at(date));
}

/** "Saturday, 5 December 2026", for labels that must stand alone. */
export const fullDay = (date: LocalDate) => F.longYear.format(at(date));
export const monthLabel = (month: LocalMonth) => F.month.format(at(month));
export const monthName = (month: LocalMonth) => F.monthOnly.format(at(month));
export const timeOf = (iso: string) => time.format(new Date(iso));

export const partOfDay = (h: number) =>
  h < 5 ? "night" : h < 12 ? "morning" : h < 17 ? "afternoon" : h < 21 ? "evening" : "night";

/** "Saturday evening · 5 December" (the write screen's date line). */
export function writeLine(now: Date): string {
  const weekday = now.toLocaleDateString(undefined, { weekday: "long" });
  const day = now.toLocaleDateString(undefined, { day: "numeric", month: "long" });
  return `${weekday} ${partOfDay(now.getHours())} · ${day}`;
}

export const feelingWord = (m: Feeling) => FEELINGS[m].toLowerCase();

/** "heavy", or "heavy and bright" for a mixed day. */
export const rangeWords = (low: Feeling, high: Feeling) =>
  low === high ? feelingWord(low) : `${feelingWord(low)} and ${feelingWord(high)}`;

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Edited if changed more than a minute after it was written. */
export const wasEdited = (e: { writtenAt: string; updatedAt: string }) =>
  Date.parse(e.updatedAt) - Date.parse(e.writtenAt) > 60_000;
