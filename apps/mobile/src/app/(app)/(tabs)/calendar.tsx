// Calendar: a month of faces (swipe to turn the page), the chosen day's
// entries, On this day, and gentle filters (dreams, one feeling).
import type { EntryFilters } from "@dinlipi/api-client";
import { useDay, useMonth, useOnThisDay } from "@dinlipi/api-client/react";
import {
  addMonths,
  FEELING_VALUES,
  FEELINGS,
  monthGrid,
  monthOf,
  yearsBetween,
  type CalendarDay,
  type Feeling,
  type LocalDate,
  type LocalMonth,
} from "@dinlipi/shared";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { PanResponder, Pressable, View } from "react-native";
import { api, today as todayOnPhone } from "../../../lib/api";
import { dayName, fullDay, monthLabel, plural, rangeWords } from "../../../lib/format";
import { usePrefs } from "../../../lib/prefs";
import { IconButton } from "../../../ui/Button";
import { LoadError } from "../../../ui/Card";
import { EntryCard } from "../../../ui/EntryCard";
import { Face } from "../../../ui/Face";
import { Icon, Moon } from "../../../ui/Icon";
import { Screen } from "../../../ui/Screen";
import { T } from "../../../ui/Text";
import { useToast } from "../../../ui/Toast";

const WEEK = ["M", "T", "W", "T", "F", "S", "S"];

export default function Calendar() {
  const today = todayOnPhone();
  const [month, setMonth] = useState<LocalMonth>(monthOf(today));
  const [day, setDay] = useState<LocalDate | null>(today);
  const [dreams, setDreams] = useState(false);
  const [mood, setMood] = useState<Feeling | null>(null);
  const filters: EntryFilters = useMemo(
    () => ({ kind: dreams ? "dream" : undefined, mood: mood ?? undefined }),
    [dreams, mood],
  );
  const filtering = dreams || mood != null;
  const onNow = month === monthOf(today);

  const shift = (dir: 1 | -1) => {
    const next = addMonths(month, dir);
    setMonth(next);
    setDay(next === monthOf(today) ? today : null);
  };

  const what =
    mood != null
      ? dreams
        ? `Dreams that felt ${FEELINGS[mood].toLowerCase()}`
        : `${FEELINGS[mood]} days`
      : "Dreams only";

  return (
    <Screen>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
        <IconButton icon="chevronLeft" label="Previous month" onPress={() => shift(-1)} />
        <T
          page
          size={24}
          accessibilityRole="header"
          accessibilityLiveRegion="polite"
          style={{ flex: 1, textAlign: "center" }}
        >
          {monthLabel(month)}
        </T>
        <IconButton icon="chevronRight" label="Next month" onPress={() => shift(1)} />
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <Toggle on={dreams} label="Dreams only" onPress={() => setDreams((d) => !d)} />
        <Pill label="Search" icon="search" onPress={() => router.push("/search")} />
        <RandomPage filters={filters} />
      </View>

      {(filtering || !onNow) && (
        <View style={{ flexDirection: "row", gap: 16, flexWrap: "wrap", alignItems: "center" }}>
          {filtering && (
            <T size={14} tone="muted">
              {what}
            </T>
          )}
          {filtering && (
            <Link
              label="Show everything"
              onPress={() => {
                setDreams(false);
                setMood(null);
              }}
            />
          )}
          {!onNow && (
            <Link
              label="Back to today"
              onPress={() => {
                setMonth(monthOf(today));
                setDay(today);
              }}
            />
          )}
        </View>
      )}

      <MonthGrid
        month={month}
        today={today}
        selected={day}
        filters={filters}
        dreamsOnly={dreams}
        onSelect={setDay}
        onSwipe={shift}
      />

      <Legend mood={mood} onMood={(m) => setMood((cur) => (cur === m ? null : m))} />

      {onNow && !filtering && <OnThisDay today={today} />}
      {day && monthOf(day) === month && (
        <DayList day={day} today={today} filters={filters} dreamsOnly={dreams} />
      )}
    </Screen>
  );
}

/* ---------- small controls ---------- */

function Toggle({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  const { colors: c } = usePrefs();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        minHeight: 40,
        paddingHorizontal: 14,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: on ? c.accent : c.line,
        backgroundColor: on ? c.accentSoft : pressed ? c.raised : "transparent",
      })}
    >
      <Moon size={14} color={on ? c.ink : c.accent} />
      <T size={14} tone={on ? "ink" : "muted"}>
        Dreams
      </T>
    </Pressable>
  );
}

function Pill({
  label,
  icon,
  onPress,
  disabled,
}: {
  label: string;
  icon: "search" | "shuffle";
  onPress: () => void;
  disabled?: boolean;
}) {
  const { colors: c } = usePrefs();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        minHeight: 40,
        paddingHorizontal: 14,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: c.line,
        backgroundColor: pressed ? c.raised : "transparent",
        opacity: disabled ? 0.6 : 1,
      })}
    >
      <Icon name={icon} size={16} color={c.muted} />
      <T size={14} tone="muted">
        {label}
      </T>
    </Pressable>
  );
}

function Link({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      hitSlop={10}
      style={{ minHeight: 32, justifyContent: "center" }}
    >
      <T size={14} tone="accent" style={{ textDecorationLine: "underline" }}>
        {label}
      </T>
    </Pressable>
  );
}

/* ---------- the month ---------- */

function DayMark({ day, size }: { day: CalendarDay; size: number }) {
  const { colors: c } = usePrefs();
  if (day.low == null || day.high == null)
    return <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: c.accent }} />;
  if (day.low === day.high) return <Face mood={day.low} size={size} />;
  const half = Math.round(size * 0.72);
  return (
    <View style={{ flexDirection: "row" }}>
      <Face mood={day.low} size={half} />
      <View style={{ marginLeft: -half * 0.25 }}>
        <Face mood={day.high} size={half} />
      </View>
    </View>
  );
}

function MonthGrid({
  month,
  today,
  selected,
  filters,
  dreamsOnly,
  onSelect,
  onSwipe,
}: {
  month: LocalMonth;
  today: LocalDate;
  selected: LocalDate | null;
  filters: EntryFilters;
  dreamsOnly: boolean;
  onSelect: (day: LocalDate) => void;
  onSwipe: (dir: 1 | -1) => void;
}) {
  const { colors: c } = usePrefs();
  const data = useMonth(month, filters);
  const byDate = useMemo(() => new Map((data.data ?? []).map((d) => [d.date, d])), [data.data]);
  const grid = monthGrid(month);
  const [width, setWidth] = useState(0);
  const cell = width / 7;

  // A sideways swipe turns the page; vertical drags still scroll the screen.
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
          Math.abs(g.dx) > 18 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
        onPanResponderRelease: (_, g) => {
          if (g.dx < -50) onSwipe(1);
          else if (g.dx > 50) onSwipe(-1);
        },
        onPanResponderTerminationRequest: () => false,
      }),
    [onSwipe],
  );

  if (data.isError)
    return <LoadError title="Couldn’t load this month" onRetry={() => void data.refetch()} />;

  return (
    <View
      {...pan.panHandlers}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessibilityHint="Swipe left or right for another month"
      style={{ flexDirection: "row", flexWrap: "wrap", opacity: data.isFetching ? 0.75 : 1 }}
    >
      {WEEK.map((w, i) => (
        <View key={i} style={{ width: cell, alignItems: "center", paddingBottom: 6 }}>
          <T size={12} tone="muted" importantForAccessibility="no">
            {w}
          </T>
        </View>
      ))}
      {Array.from({ length: grid.lead }, (_, i) => (
        <View key={`lead${i}`} style={{ width: cell, height: cell }} />
      ))}
      {width > 0 &&
        grid.days.map((date) => {
          const d = byDate.get(date);
          const isToday = date === today;
          const isSel = date === selected;
          const label = [
            fullDay(date),
            d && plural(d.count, "entry", "entries"),
            d?.hasDream && "with a dream",
            d?.low != null && d.high != null && `feeling ${rangeWords(d.low, d.high)}`,
          ]
            .filter(Boolean)
            .join(", ");
          return (
            <Pressable
              key={date}
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityState={{ selected: isSel }}
              onPress={() => onSelect(date)}
              style={{ width: cell, height: cell, padding: 2 }}
            >
              <View
                style={{
                  flex: 1,
                  borderRadius: 14,
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 2,
                  borderWidth: isSel || isToday ? 1.5 : 0,
                  borderColor: isSel ? c.ink : c.accent,
                  backgroundColor: isSel ? c.raised : "transparent",
                }}
              >
                <T
                  size={11}
                  tone={isToday ? "accent" : "muted"}
                  weight={isToday ? "bold" : "regular"}
                >
                  {Number(date.slice(8))}
                </T>
                {d ? (
                  <DayMark day={d} size={Math.min(26, Math.round(cell * 0.46))} />
                ) : (
                  <View style={{ height: Math.min(26, Math.round(cell * 0.46)) }} />
                )}
                {d?.hasDream && !dreamsOnly && (
                  <View style={{ position: "absolute", top: 4, right: 5 }}>
                    <Moon size={9} color={c.accent} />
                  </View>
                )}
              </View>
            </Pressable>
          );
        })}
    </View>
  );
}

/* ---------- legend, lists ---------- */

function Legend({ mood, onMood }: { mood: Feeling | null; onMood: (m: Feeling) => void }) {
  const { colors: c } = usePrefs();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
      {FEELING_VALUES.map((m) => (
        <Pressable
          key={m}
          accessibilityRole="button"
          accessibilityState={{ selected: mood === m }}
          accessibilityLabel={`Show only ${FEELINGS[m].toLowerCase()} days`}
          onPress={() => onMood(m)}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 5,
            minHeight: 36,
            paddingHorizontal: 10,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: mood === m ? c.accent : "transparent",
            backgroundColor: mood === m ? c.accentSoft : "transparent",
            opacity: mood != null && mood !== m ? 0.55 : 1,
          }}
        >
          <Face mood={m} size={16} />
          <T size={13} tone="muted">
            {FEELINGS[m]}
          </T>
        </Pressable>
      ))}
    </View>
  );
}

function OnThisDay({ today }: { today: LocalDate }) {
  const list = useOnThisDay();
  if (!list.data?.length) return null;
  return (
    <View style={{ gap: 10 }}>
      <T page size={20} accessibilityRole="header">
        On this day
      </T>
      {list.data.map((e) => {
        const n = yearsBetween(e.localDate, today);
        return (
          <EntryCard
            key={e.id}
            entry={e}
            lead={n === 1 ? "A year ago" : `${n} years ago`}
            lines={3}
          />
        );
      })}
    </View>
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
    <View style={{ gap: 10 }}>
      <T page size={20} accessibilityRole="header">
        {dayName(day, today)}
      </T>
      {list.isError ? (
        <LoadError title="Couldn’t load this day" onRetry={() => void list.refetch()} />
      ) : list.data?.length ? (
        list.data.map((e) => <EntryCard key={e.id} entry={e} />)
      ) : list.data ? (
        <T tone="muted">{dreamsOnly ? "No dream written down." : "A quiet day."}</T>
      ) : null}
    </View>
  );
}

function RandomPage({ filters }: { filters: EntryFilters }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <Pill
      label="Random old page"
      icon="shuffle"
      disabled={busy}
      onPress={async () => {
        setBusy(true);
        try {
          const { entry } = await api.entries.random(filters);
          if (entry) router.push(`/entry/${entry.id}`);
          else toast({ message: "Nothing old enough yet. Pages show up here after 30 days." });
        } catch {
          toast({ message: "Couldn’t open a page just now. Try again." });
        } finally {
          setBusy(false);
        }
      }}
    />
  );
}
