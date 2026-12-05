// The journal's small Markdown: paragraphs, line breaks, lists (- * • or 1.),
// quotes (>), **bold**, *italic*, [links](https://…) and bare URLs. Nothing
// else: no headings, tables or images, because a journal isn't a document.
//
// Safety: the source is HTML-escaped first, and only http(s) and mailto links
// become anchors, so an entry can never inject markup or a javascript: URL.

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ESCAPES[c]!);

/** A list line: indent, marker (- * • 1. 1)), text. */
const LIST = /^(\s*)([-*•]|\d+[.)])\s+(.*)$/;
/** A quote line, after escaping. */
const QUOTE = /^&gt;\s?(.*)$/;
const HOLD = /\uE000(\d+)\uE000/g;

const shortUrl = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "");

/** Inline marks on one already-escaped line. `links`: clickable anchors, or plain spans (inside a button). */
function inline(text: string, links: boolean): string {
  const kept: string[] = [];
  const hold = (html: string) => `\uE000${kept.push(html) - 1}\uE000`;
  const anchor = (href: string, label: string) =>
    links
      ? `<a href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`
      : `<span class="link">${label}</span>`;

  let t = text.replace(
    /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/g,
    (_, label: string, url: string) => hold(anchor(url, label)),
  );
  t = t.replace(/\bhttps?:\/\/[^\s<\uE000]+[^\s<\uE000.,;:!?)]/g, (url) =>
    hold(anchor(url, shortUrl(url))),
  );
  t = t
    .replace(/\*\*([^*\n]+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*\w])\*([^*\s][^*\n]*?)\*(?![*\w])/g, "$1<em>$2</em>");
  return t.replace(HOLD, (_, i: string) => kept[Number(i)]!);
}

/** An entry as HTML blocks, for reading. */
export function renderMarkdown(src: string): string {
  const out: string[] = [];
  let list: { tag: "ul" | "ol"; start: number; items: string[] } | null = null;
  let para: string[] = [];
  let quote: string[] = [];

  const flushPara = () => {
    if (para.length) out.push(`<p>${para.map((l) => inline(l, true)).join("<br>")}</p>`);
    para = [];
  };
  const flushQuote = () => {
    if (quote.length)
      out.push(`<blockquote>${quote.map((l) => inline(l, true)).join("<br>")}</blockquote>`);
    quote = [];
  };
  const flushList = () => {
    if (list) {
      const start = list.tag === "ol" && list.start !== 1 ? ` start="${list.start}"` : "";
      const items = list.items.map((i) => `<li>${inline(i, true)}</li>`).join("");
      out.push(`<${list.tag}${start}>${items}</${list.tag}>`);
    }
    list = null;
  };

  for (const line of escapeHtml(src.replace(/\r\n?/g, "\n")).split("\n")) {
    const item = LIST.exec(line);
    const q = QUOTE.exec(line);
    if (item) {
      flushPara();
      flushQuote();
      const marker = item[2]!;
      const tag = /\d/.test(marker) ? "ol" : "ul";
      if (!list || list.tag !== tag) {
        flushList();
        list = { tag, start: tag === "ol" ? parseInt(marker, 10) : 1, items: [] };
      }
      list.items.push(item[3]!);
    } else if (q) {
      flushPara();
      flushList();
      quote.push(q[1]!);
    } else if (!line.trim()) {
      flushPara();
      flushQuote();
      flushList();
    } else {
      flushQuote();
      flushList();
      para.push(line);
    }
  }
  flushPara();
  flushQuote();
  flushList();
  return out.join("");
}

/**
 * An entry as one run of inline HTML, for cards in lists: same marks, line
 * breaks kept as "\n" (style with white-space: pre-line), links shown but not
 * clickable because the whole card is a button.
 */
export function renderMarkdownInline(src: string): string {
  return escapeHtml(src.replace(/\r\n?/g, "\n"))
    .split("\n")
    .map((line) => {
      const item = LIST.exec(line);
      if (item) {
        const marker = /\d/.test(item[2]!) ? item[2]! : "•";
        return `${item[1]}${marker} ${inline(item[3]!, false)}`;
      }
      const q = QUOTE.exec(line);
      if (q) return `<em>${inline(q[1]!, false)}</em>`;
      return inline(line, false);
    })
    .join("\n");
}

/** Plain text without marks: for search results, previews and exports' first lines. */
export function markdownToPlain(src: string): string {
  return src
    .replace(/\[([^\]\n]+)\]\([^)\s]+\)/g, "$1")
    .replace(/\*\*([^*\n]+)\*\*/g, "$1")
    .replace(/(^|[^*\w])\*([^*\s][^*\n]*?)\*(?![*\w])/g, "$1$2")
    .replace(/^(\s*)[-*]\s+/gm, "$1• ")
    .replace(/^>\s?/gm, "");
}

/**
 * Enter at the end of `line` while writing: what to do so lists keep going.
 * - `null`: not a list line, insert a normal line break
 * - `{ end: true }`: an empty item, so remove its marker and end the list
 * - `{ next }`: start the next line with this marker (numbers count up)
 */
export function continueList(line: string): null | { end: true } | { next: string } {
  const item = LIST.exec(line);
  if (!item) return null;
  if (!item[3]!.trim()) return { end: true };
  const marker = item[2]!;
  const next = /\d/.test(marker) ? `${parseInt(marker, 10) + 1}${marker.slice(-1)}` : marker;
  return { next: `${item[1]}${next} ` };
}
