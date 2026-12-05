// The Markdown export: every entry, one file per day (YYYY/YYYY-MM-DD.md), in
// a zip. Built on the device (web or Android) from GET /api/export, so the
// Worker never spends its CPU budget on it. Readable without Dinlipi, forever.
import { FEELINGS } from "./constants";
import type { Entry } from "./schemas";
import type { LocalDate } from "./types";
import { zip, type ZipFile } from "./zip";

// Formatters are built once: making one per entry is the slow part of Intl.
const dayFmt = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const dayTitle = (date: LocalDate) => dayFmt.format(new Date(`${date}T12:00:00Z`));

const timeFmts = new Map<string, Intl.DateTimeFormat>();
function timeFmt(timeZone: string) {
  let f = timeFmts.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone });
    timeFmts.set(timeZone, f);
  }
  return f;
}

/** One day's file: a title, then each entry under its time, kind and feeling. */
export function dayMarkdown(date: LocalDate, list: Entry[], timeZone: string): string {
  const parts = [`# ${dayTitle(date)}`];
  for (const e of list) {
    const label = [
      timeFmt(timeZone).format(new Date(e.writtenAt)),
      e.kind === "dream" ? "Dream" : null,
      e.mood !== null ? FEELINGS[e.mood] : null,
    ]
      .filter(Boolean)
      .join(" · ");
    parts.push(`## ${label}\n\n${e.body.replace(/\r\n?/g, "\n").trim()}`);
  }
  return `${parts.join("\n\n")}\n`;
}

/** Entries (oldest first) → one Markdown file per day. */
export function exportFiles(all: Entry[], timeZone: string): ZipFile[] {
  const byDay = new Map<LocalDate, Entry[]>();
  for (const e of all) {
    const list = byDay.get(e.localDate);
    if (list) list.push(e);
    else byDay.set(e.localDate, [e]);
  }
  return [...byDay].map(([date, list]) => ({
    name: `${date.slice(0, 4)}/${date}.md`,
    content: dayMarkdown(date, list, timeZone),
    date: new Date(list.at(-1)!.updatedAt),
  }));
}

/** The whole export as zip bytes, ready to save as `dinlipi-YYYY-MM-DD.zip`. */
export function exportZip(all: Entry[], timeZone: string): Uint8Array {
  return zip(exportFiles(all, timeZone));
}
