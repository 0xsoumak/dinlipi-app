import type { EntryFilters } from "@dinlipi/api-client";
import { useDay, useMonth, useOnThisDay, useYear, useYears } from "@dinlipi/api-client/react";
import {
  addMonths,
  FEELING_VALUES,
  FEELINGS,
  isValidLocalDate,
  isValidLocalMonth,
  monthGrid,
  monthOf,
  toLocalDate,
  yearGrid,
  yearsBetween,
  type CalendarDay,
  type Feeling,
  type LocalDate,
  type LocalMonth,
} from "@dinlipi/shared";
import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import { EntryCard } from "../components/EntryCard";
import { Face } from "../components/Face";
import { Icon, Moon } from "../components/Icon";
import { LoadError } from "../components/LoadError";
import { useToast } from "../components/Toast";
import { api, deviceTimeZone } from "../lib/api";
import { cx } from "../lib/cx";
import { dayName, fullDay, monthLabel, monthName, plural, rangeWords } from "../lib/format";

export function meta() {
  return [{ title: "Calendar · Dinlipi" }];
}

const WEEK = ["M", "T", "W", "T", "F", "S", "S"];

/** Everything the calendar shows lives in the address, so Back returns to the same place. */
function useCalendarState() {
  const [params, setParams] = useSearchParams();
  const today = toLocalDate(new Date(), deviceTimeZone());
  const m = params.get("m");
  const month: LocalMonth = m && isValidLocalMonth(m) ? m : monthOf(today);
  const d = params.get("d");
  const moodParam = Number(params.get("mood"));
  const state = {
    today,
    view: params.get("view") === "year" ? ("year" as const) : ("month" as const),
    month,
    year: Number(month.slice(0, 4)),
    /** The chosen day: from the address, else today when this month is showing. */
    day: d && isValidLocalDate(d) ? d : monthOf(today) === month ? today : null,
    dreams: params.get("dream") === "1",
    mood:
      params.has("mood") && FEELING_VALUES.includes(moodParam as Feeling)
        ? (moodParam as Feeling)
        : null,
  };
  const set = (patch: Partial<Omit<typeof state, "today" | "year">>) => {
    const next = { ...state, ...patch };
    const p = new URLSearchParams();
    if (next.view === "year") p.set("view", "year");
    if (next.month !== monthOf(today)) p.set("m", next.month);
    if (next.day && next.day !== today) p.set("d", next.day);
    if (next.dreams) p.set("dream", "1");
    if (next.mood != null) p.set("mood", String(next.mood));
    setParams(p, { replace: true, preventScrollReset: true });
  };
  return [state, set] as const;
}

export default function Calendar() {
  const [cal, set] = useCalendarState();
  const filters: EntryFilters = useMemo(
    () => ({ kind: cal.dreams ? "dream" : undefined, mood: cal.mood ?? undefined }),
    [cal.dreams, cal.mood],
  );
  const filtering = cal.dreams || cal.mood != null;
  const onNow =
    cal.view === "month"
      ? cal.month === monthOf(cal.today)
      : cal.year === Number(cal.today.slice(0, 4));

  const shift = (dir: 1 | -1) =>
    set(
      cal.view === "month"
        ? { month: addMonths(cal.month, dir), day: null }
        : { month: `${cal.year + dir}-${cal.month.slice(5)}`, day: null },
    );

  // Left and right arrows turn the page (not while a day or a field has focus).
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if ((e.target as Element).closest("input, textarea, .dc, [popover]")) return;
    shift(e.key === "ArrowLeft" ? -1 : 1);
  });
  useEffect(() => {
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const label = cal.view === "month" ? monthLabel(cal.month) : String(cal.year);
  const what =
    cal.mood != null
      ? cal.dreams
        ? `Dreams that felt ${FEELINGS[cal.mood].toLowerCase()}`
        : `${FEELINGS[cal.mood]} days`
      : "Dreams only";

  return (
    <section className="view">
      <div className="calbar">
        <div className="calnav">
          <button type="button" className="icon" aria-label="Previous" onClick={() => shift(-1)}>
            <Icon name="prev" />
          </button>
          <h1 aria-live="polite">{label}</h1>
          <button type="button" className="icon" aria-label="Next" onClick={() => shift(1)}>
            <Icon name="next" />
          </button>
        </div>
        <div className="flex items-center gap-2">
          <div className="seg">
            <button
              type="button"
              aria-pressed={cal.view === "month"}
              onClick={() => set({ view: "month" })}
            >
              Month
            </button>
            <button
              type="button"
              aria-pressed={cal.view === "year"}
              onClick={() => set({ view: "year" })}
            >
              Year
            </button>
          </div>
          <button
            type="button"
            className="icon ring"
            aria-pressed={cal.dreams}
            aria-label="Show dreams only"
            title="Dreams only"
            onClick={() => set({ dreams: !cal.dreams })}
          >
            <Moon className="size-[18px]" />
          </button>
          <Link to="/search" className="icon ring" aria-label="Search entries" title="Search">
            <Icon name="search" />
          </Link>
        </div>
      </div>

      <div className="calsub">
        {filtering && (
          <span>
            {what}{" "}
            <button
              type="button"
              className="linkbtn"
              onClick={() => set({ dreams: false, mood: null })}
            >
              Show everything
            </button>
          </span>
        )}
        {!onNow && (
          <button
            type="button"
            className="linkbtn"
            onClick={() => set({ month: monthOf(cal.today), day: null })}
          >
            Back to today
          </button>
        )}
        <RandomPage filters={filters} />
      </div>

      {cal.view === "month" ? (
        <MonthView
          month={cal.month}
          today={cal.today}
          selected={cal.day}
          filters={filters}
          dreamsOnly={cal.dreams}
          onSelect={(day) => set({ day })}
        />
      ) : (
        <YearView
          year={cal.year}
          today={cal.today}
          filters={filters}
          onOpen={(month) => set({ view: "month", month, day: null })}
          onYear={(y) => set({ month: `${y}-${cal.month.slice(5)}`, day: null })}
        />
      )}

      <Legend
        mood={cal.mood}
        showMoon={!cal.dreams && cal.view === "month"}
        onMood={(m) => set({ mood: cal.mood === m ? null : m })}
      />

      {cal.view === "month" && onNow && !filtering && <OnThisDay today={cal.today} />}

      {cal.view === "month" && cal.day && monthOf(cal.day) === cal.month && (
        <DayList day={cal.day} today={cal.today} filters={filters} dreamsOnly={cal.dreams} />
      )}
    </section>
  );
}

/* ---------- month ---------- */

function DayMark({ day }: { day: CalendarDay }) {
  if (day.low == null || day.high == null) return <i className="ink" />;
  if (day.low === day.high) return <Face mood={day.low} />;
  return (
    <span className="pair">
      <Face mood={day.low} />
      <Face mood={day.high} />
    </span>
  );
}

function MonthView({
  month,
  today,
  selected,
  filters,
  dreamsOnly,
  onSelect,
}: {
  month: LocalMonth;
  today: LocalDate;
  selected: LocalDate | null;
  filters: EntryFilters;
  dreamsOnly: boolean;
  onSelect: (day: LocalDate) => void;
}) {
  const data = useMonth(month, filters);
  const byDate = useMemo(() => new Map((data.data ?? []).map((d) => [d.date, d])), [data.data]);
  const grid = monthGrid(month);

  if (data.isError) return <LoadError onRetry={() => void data.refetch()} />;

  return (
    <div className="month-grid" aria-busy={data.isFetching || undefined}>
      {WEEK.map((w, i) => (
        <span key={i} className="wd" aria-hidden="true">
          {w}
        </span>
      ))}
      {Array.from({ length: grid.lead }, (_, i) => (
        <span key={`lead${i}`} />
      ))}
      {grid.days.map((date, i) => {
        const day = byDate.get(date);
        const label = [
          fullDay(date),
          day && plural(day.count, "entry", "entries"),
          day?.hasDream && "with a dream",
          day?.low != null && day.high != null && `feeling ${rangeWords(day.low, day.high)}`,
        ]
          .filter(Boolean)
          .join(", ");
        return (
          <button
            key={date}
            type="button"
            className={cx(
              "dc",
              date === today && "today",
              date === selected && "sel",
              !!day && "has",
            )}
            style={{ "--i": i + 1 } as React.CSSProperties}
            aria-label={label}
            aria-current={date === today ? "date" : undefined}
            aria-pressed={date === selected}
            onClick={() => {
              onSelect(date);
              requestAnimationFrame(() =>
                document.getElementById("day-list")?.scrollIntoView({ block: "nearest" }),
              );
            }}
          >
            <span className="dn">{Number(date.slice(8))}</span>
            {day?.hasDream && !dreamsOnly && <Moon className="badge" />}
            {day && <DayMark day={day} />}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- year ---------- */

const fill = (d: CalendarDay) =>
  d.low == null || d.high == null
    ? "var(--d-accent)"
    : d.low === d.high
      ? `var(--d-m${d.low})`
      : `linear-gradient(135deg, var(--d-m${d.low}) 50%, var(--d-m${d.high}) 50%)`;

function YearView({
  year,
  today,
  filters,
  onOpen,
  onYear,
}: {
  year: number;
  today: LocalDate;
  filters: EntryFilters;
  onOpen: (month: LocalMonth) => void;
  onYear: (year: number) => void;
}) {
  const data = useYear(year, filters);
  const years = useYears();
  const byDate = useMemo(() => new Map((data.data ?? []).map((d) => [d.date, d])), [data.data]);
  const thisYear = Number(today.slice(0, 4));
  const chips = [...new Set([...(years.data ?? []), thisYear])].sort((a, b) => b - a);

  if (data.isError) return <LoadError onRetry={() => void data.refetch()} />;

  return (
    <>
      <div className="year-grid" aria-busy={data.isFetching || undefined}>
        {yearGrid(year).map((g, i) => (
          <button
            key={g.month}
            type="button"
            className={cx("mini", g.month === monthOf(today) && "now")}
            style={{ "--i": i } as React.CSSProperties}
            aria-label={`Open ${monthLabel(g.month)}`}
            onClick={() => onOpen(g.month)}
          >
            <span className="mn">{monthName(g.month)}</span>
            <span className="mg" aria-hidden="true">
              {Array.from({ length: g.lead }, (_, j) => (
                <span key={`l${j}`} className="dt x" />
              ))}
              {g.days.map((date) => {
                const d = byDate.get(date);
                return (
                  <span key={date} className="dt" style={d ? { background: fill(d) } : undefined} />
                );
              })}
            </span>
          </button>
        ))}
      </div>
      {chips.length > 1 && (
        <div className="years">
          {chips.map((y) => (
            <button
              key={y}
              type="button"
              className="chip"
              aria-pressed={y === year}
              onClick={() => onYear(y)}
            >
              {y}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

/* ---------- legend, lists ---------- */

function Legend({
  mood,
  showMoon,
  onMood,
}: {
  mood: Feeling | null;
  showMoon: boolean;
  onMood: (m: Feeling) => void;
}) {
  return (
    <div className={`legend ${mood != null ? "filtering" : ""}`}>
      {FEELING_VALUES.map((m) => (
        <button
          key={m}
          type="button"
          className="lg"
          aria-pressed={mood === m}
          aria-label={`Show only ${FEELINGS[m].toLowerCase()} days`}
          onClick={() => onMood(m)}
        >
          <Face mood={m} className="size-[18px]" />
          {FEELINGS[m]}
        </button>
      ))}
      <span>
        <b className="split" />
        Mixed day
      </span>
      <span>
        <i className="dot" />
        Wrote, no feeling set
      </span>
      {showMoon && (
        <span>
          <Moon className="size-3.5 text-accent" />
          Dream
        </span>
      )}
    </div>
  );
}

function OnThisDay({ today }: { today: LocalDate }) {
  const list = useOnThisDay();
  if (!list.data?.length) return null;
  return (
    <div className="otd">
      <h2 className="day">On this day</h2>
      {list.data.map((e) => {
        const n = yearsBetween(e.localDate, today);
        return (
          <EntryCard
            key={e.id}
            entry={e}
            lead={n === 1 ? "A year ago" : `${n} years ago`}
            clamp={3}
          />
        );
      })}
    </div>
  );
}

function DayList({
  day,
  today,
  filters,
  dreamsOnly,
}: {
  day: LocalDate;
  today: LocalDate;
  filters: EntryFilters;
  dreamsOnly: boolean;
}) {
  const list = useDay(day, filters);
  return (
    <div id="day-list" className="scroll-mt-24">
      <h2 className="day">{dayName(day, today)}</h2>
      {list.isError ? (
        <LoadError onRetry={() => void list.refetch()} />
      ) : list.data?.length ? (
        list.data.map((e) => <EntryCard key={e.id} entry={e} />)
      ) : list.data ? (
        <p className="soft">{dreamsOnly ? "No dream written down." : "A quiet day."}</p>
      ) : null}
    </div>
  );
}

function RandomPage({ filters }: { filters: EntryFilters }) {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="linkbtn rand"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          const { entry } = await api.entries.random(filters);
          if (entry)
            navigate(`/entry/${entry.id}`, {
              state: { from: location.pathname + location.search },
            });
          else toast({ message: "Nothing old enough yet. Pages show up here after 30 days." });
        } catch {
          toast({ message: "Couldn’t open a page just now. Try again." });
        } finally {
          setBusy(false);
        }
      }}
    >
      <Icon name="shuffle" className="size-4" />
      Open a random old page
    </button>
  );
}
