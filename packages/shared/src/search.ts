// Search highlighting, shared so web and Android show matches the same way
// and the API can cut snippets.
import { markdownToPlain } from "./markdown";

/** Every case-insensitive occurrence of `q` in `text`, as [start, end) ranges. */
export function findMatches(text: string, q: string): [number, number][] {
  const needle = q.trim().toLocaleLowerCase();
  if (!needle) return [];
  const hay = text.toLocaleLowerCase();
  // Lowercasing can change length for a few scripts; fall back to no highlight then.
  if (hay.length !== text.length) return [];
  const out: [number, number][] = [];
  for (let i = hay.indexOf(needle); i !== -1; i = hay.indexOf(needle, i + needle.length)) {
    out.push([i, i + needle.length]);
  }
  return out;
}

/**
 * A short plain-text window around the first match of `q` in a Markdown body,
 * cut at word boundaries, with "…" where text was left out, and the match
 * ranges inside the snippet.
 */
export function searchSnippet(
  body: string,
  q: string,
  width = 160,
): { snippet: string; highlights: [number, number][] } {
  const plain = markdownToPlain(body).replace(/\s+/g, " ").trim();
  const first = findMatches(plain, q)[0];
  let start = 0;
  let end = Math.min(plain.length, width);
  if (first && first[1] > end) {
    const lead = Math.floor((width - (first[1] - first[0])) / 3);
    start = Math.max(0, first[0] - lead);
    end = Math.min(plain.length, start + width);
  }
  // Don't cut words in half.
  if (start > 0) {
    const space = plain.indexOf(" ", start);
    if (space !== -1 && space < (first?.[0] ?? end)) start = space + 1;
  }
  if (end < plain.length) {
    const space = plain.lastIndexOf(" ", end);
    if (space > (first?.[1] ?? start)) end = space;
  }
  const pre = start > 0 ? "…" : "";
  const snippet = pre + plain.slice(start, end) + (end < plain.length ? "…" : "");
  return { snippet, highlights: findMatches(snippet, q) };
}
