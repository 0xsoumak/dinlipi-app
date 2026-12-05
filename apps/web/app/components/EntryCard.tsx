import { FEELINGS, renderMarkdownInline, type Entry, type SearchHit } from "@dinlipi/shared";
import type { ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { timeOf } from "../lib/format";
import { Face } from "./Face";
import { Moon } from "./Icon";

/** Marks the [start, end) ranges of a search snippet. */
function Highlighted({ text, ranges }: { text: string; ranges: [number, number][] }) {
  const out: ReactNode[] = [];
  let at = 0;
  for (const [s, e] of ranges) {
    if (s > at) out.push(text.slice(at, s));
    out.push(<mark key={s}>{text.slice(s, e)}</mark>);
    at = e;
  }
  out.push(text.slice(at));
  return <>{out}</>;
}

/**
 * One entry in a list: time (or `lead`), dream, feeling, then the start of
 * the text. The whole card opens the entry; links inside show but don't open.
 */
export function EntryCard({
  entry,
  lead,
  clamp = 4,
}: {
  entry: Entry | SearchHit;
  lead?: string;
  clamp?: 3 | 4;
}) {
  const location = useLocation();
  return (
    <Link
      to={`/entry/${entry.id}`}
      state={{ from: location.pathname + location.search }}
      className="entry"
    >
      <span className="meta">
        <span>{lead ?? timeOf(entry.writtenAt)}</span>
        {entry.kind === "dream" && (
          <span>
            <Moon className="size-3.5 text-accent" />
            Dream
          </span>
        )}
        {entry.mood != null && (
          <span>
            <Face mood={entry.mood} className="size-[18px]" />
            {FEELINGS[entry.mood]}
          </span>
        )}
      </span>
      {"snippet" in entry ? (
        <span className={`txt clamp-${clamp}`}>
          <Highlighted text={entry.snippet} ranges={entry.highlights} />
        </span>
      ) : (
        <span
          className={`txt clamp-${clamp}`}
          // renderMarkdownInline escapes everything first; links become plain spans.
          dangerouslySetInnerHTML={{ __html: renderMarkdownInline(entry.body) }}
        />
      )}
    </Link>
  );
}
