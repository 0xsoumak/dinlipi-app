import { useSearch } from "@dinlipi/api-client/react";
import { toLocalDate, type SearchHit } from "@dinlipi/shared";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { EntryCard } from "../components/EntryCard";
import { Icon } from "../components/Icon";
import { LoadError } from "../components/LoadError";
import { deviceTimeZone } from "../lib/api";
import { dayName } from "../lib/format";

export function meta() {
  return [{ title: "Search · Dinlipi" }];
}

/** Typing settles for a moment before searching, so each key isn't a request. */
function useSettled(value: string, ms = 300) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return settled;
}

export default function Search() {
  const [params, setParams] = useSearchParams();
  const [text, setText] = useState(params.get("q") ?? "");
  const q = useSettled(text.trim());
  const results = useSearch(q);
  const inputRef = useRef<HTMLInputElement>(null);
  const today = toLocalDate(new Date(), deviceTimeZone());

  // The search lives in the address, so Back from an entry returns to it.
  useEffect(() => {
    setParams(q ? { q } : {}, { replace: true, preventScrollReset: true });
  }, [q, setParams]);

  useEffect(() => {
    const id = setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 60);
    return () => clearTimeout(id);
  }, []);

  const hits = results.data?.pages.flatMap((p) => p.hits) ?? [];

  return (
    <section className="view">
      <div className="lbar">
        <Link to="/calendar" className="icon ring" aria-label="Back to calendar" title="Calendar">
          <Icon name="calendar" />
        </Link>
        <input
          ref={inputRef}
          type="search"
          className="search"
          placeholder="Search everything you wrote"
          aria-label="Search entries"
          autoComplete="off"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>

      {!q ? (
        <p className="empty">Words, names, places: anything you remember writing.</p>
      ) : results.isError ? (
        <LoadError onRetry={() => void results.refetch()} />
      ) : results.data && hits.length === 0 ? (
        <p className="empty">Nothing matches that.</p>
      ) : (
        <div aria-busy={results.isFetching || undefined}>
          {groupByDay(hits).map(([date, list]) => (
            <div key={date}>
              <h2 className="day">{dayName(date, today)}</h2>
              {list.map((hit) => (
                <EntryCard key={hit.id} entry={hit} />
              ))}
            </div>
          ))}
          {results.hasNextPage && (
            <p className="mt-4 text-center">
              <button
                type="button"
                className="btn"
                disabled={results.isFetchingNextPage}
                onClick={() => void results.fetchNextPage()}
              >
                {results.isFetchingNextPage ? "Looking…" : "Show older"}
              </button>
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function groupByDay(hits: SearchHit[]): [string, SearchHit[]][] {
  const out: [string, SearchHit[]][] = [];
  for (const h of hits) {
    const last = out.at(-1);
    if (last && last[0] === h.localDate) last[1].push(h);
    else out.push([h.localDate, [h]]);
  }
  return out;
}
