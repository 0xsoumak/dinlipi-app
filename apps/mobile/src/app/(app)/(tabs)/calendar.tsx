// Calendar: a month of faces on a card (swipe to turn the page), gentle
// filters (dreams, one feeling), the chosen day's pages, On this day, and a
// random old page. Search lives in the round button beside the tabs.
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
import { useMemo, useState, type ReactNode } from "react";
import { PanResponder, Pressable, ScrollView, View } from "react-native";
import { api, today as todayOnPhone } from "../../../lib/api";
import { dayName, fullDay, monthName, plural, rangeWords } from "../../../lib/format";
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

  return (
    <Screen>
      <Header
        month={month}
        onNow={onNow}
        onShift={shift}
        onToday={() => {
          setMonth(monthOf(today));
          setDay(today);
        }}
      />

      <MonthCard
        month={month}
        today={today}
        selected={day}
        filters={filters}
        dreamsOnly={dreams}
        onSelect={setDay}
        onSwipe={shift}
      />

      <Filters
        dreams={dreams}
        mood={mood}
        onDreams={() => setDreams((d) => !d)}
        onMood={(m) => setMood((cur) => (cur === m ? null : m))}
        onClear={
          filtering
            ? () => {
                setDreams(false);
                setMood(null);
              }
            : undefined
        }
      />

      {day && monthOf(day) === month && (
        <DayList day={day} today={today} filters={filters} dreamsOnly={dreams} />
      )}
      {onNow && !filtering && <OnThisDay today={today} />}
      <RandomPage filters={filters} />
    </Screen>
  );
}

/* ---------- header ---------- */

function Header({
  month,
  onNow,
  onShift,
  onToday,
}: {
  month: LocalMonth;
  onNow: boolean;
  onShift: (dir: 1 | -1) => void;
  onToday: () => void;
}) {
  const { colors: c } = usePrefs();
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8, paddingTop: 4 }}>
      <View
        accessible
        accessibilityRole="header"
        accessibilityLiveRegion="polite"
        style={{ flex: 1 }}
      >
        <T size={14} tone="muted" weight="medium">
          {month.slice(0, 4)}
        </T>
        <T page size={34} style={{ lineHeight: 42 }}>
          {monthName(month)}
        </T>
      </View>
      {!onNow && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to this month"
          onPress={onToday}
          style={({ pressed }) => ({
            minHeight: 40,
            paddingHorizontal: 14,
            marginBottom: 4,
            borderRadius: 999,
            justifyContent: "center",
            borderWidth: 1,
            borderColor: c.line,
            backgroundColor: pressed ? c.raised : "transparent",
          })}
        >
          <T size={14} weight="medium">
            Today
          </T>
        </Pressable>
      )}
      <IconButton icon="chevronLeft" label="Previous month" onPress={() => onShift(-1)} />
      <IconButton icon="chevronRight" label="Next month" onPress={() => onShift(1)} />
    </View>
  );
}

/* ---------- the month ---------- */

function DayMark({ day, size }: { day: CalendarDay; size: number }) {
  const { colors: c } = usePrefs();
  if (day.low == null || day.high == null)
    return <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c.accent }} />;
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

function MonthCard({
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
  const mark = Math.min(24, Math.round(cell * 0.44));
  const written = data.data?.filter((d) => d.count > 0).length ?? 0;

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
      style={{
        backgroundColor: c.surface,
        borderRadius: 28,
        borderWidth: 1,
        borderColor: c.line,
        paddingHorizontal: 8,
        paddingTop: 14,
        paddingBottom: 10,
      }}
    >
      <View
        {...pan.panHandlers}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        accessibilityHint="Swipe left or right for another month"
        style={{ flexDirection: "row", flexWrap: "wrap", opacity: data.isFetching ? 0.75 : 1 }}
      >
        {WEEK.map((w, i) => (
          <View key={i} style={{ width: cell, alignItems: "center", paddingBottom: 8 }}>
            <T size={12} weight="semibold" tone="muted" importantForAccessibility="no">
              {w}
            </T>
          </View>
        ))}
        {Array.from({ length: grid.lead }, (_, i) => (
          <View key={`lead${i}`} style={{ width: cell, height: cell + 6 }} />
        ))}
        {width > 0 &&
          grid.days.map((date) => {
            const d = byDate.get(date);
            const isToday = date === today;
            const isSel = date === selected;
            const later = date > today;
            const label = [
              fullDay(date),
              d && plural(d.count, "page"),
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
                style={{ width: cell, height: cell + 6, padding: 2 }}
              >
                {({ pressed }) => (
                  <View
                    style={{
                      flex: 1,
                      borderRadius: 16,
                      alignItems: "center",
                      paddingTop: 5,
                      gap: 3,
                      backgroundColor: isSel ? c.bg : pressed ? c.raised : "transparent",
                      borderWidth: isSel ? 1.5 : 0,
                      borderColor: c.ink,
                      opacity: later ? 0.45 : 1,
                    }}
                  >
                    <View
                      style={{
                        minWidth: 22,
                        height: 22,
                        paddingHorizontal: 4,
                        borderRadius: 11,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: isToday ? c.ink : "transparent",
                      }}
                    >
                      <T
                        size={12}
                        weight={isToday || isSel ? "bold" : "medium"}
                        style={{ color: isToday ? c.bg : d ? c.ink : c.muted }}
                      >
                        {Number(date.slice(8))}
                      </T>
                    </View>
                    {d ? <DayMark day={d} size={mark} /> : null}
                    {d?.hasDream && !dreamsOnly && (
                      <View style={{ position: "absolute", top: 4, right: 4 }}>
                        <Moon size={9} color={c.accent} />
                      </View>
                    )}
                  </View>
                )}
              </Pressable>
            );
          })}
      </View>
      {data.data && (
        <T size={13} tone="muted" style={{ textAlign: "center", paddingTop: 6 }}>
          {written ? `Pages on ${plural(written, "day")}` : "Nothing here yet"}
        </T>
      )}
    </View>
  );
}

/* ---------- filters ---------- */

function Chip({
  on,
  label,
  hint,
  onPress,
  children,
}: {
  on: boolean;
  label: string;
  hint?: string;
  onPress: () => void;
  children: ReactNode;
}) {
  const { colors: c } = usePrefs();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel={hint ?? label}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        minHeight: 40,
        paddingHorizontal: 14,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: on ? c.ink : c.line,
        backgroundColor: on ? c.raised : pressed ? c.raised : c.surface,
      })}
    >
      {children}
      <T size={14} weight={on ? "semibold" : "medium"} tone={on ? "ink" : "muted"}>
        {label}
      </T>
    </Pressable>
  );
}

function Filters({
  dreams,
  mood,
  onDreams,
  onMood,
  onClear,
}: {
  dreams: boolean;
  mood: Feeling | null;
  onDreams: () => void;
  onMood: (m: Feeling) => void;
  onClear?: () => void;
}) {
  const { colors: c } = usePrefs();
  return (
    <View style={{ gap: 8 }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        // Bleed to the screen edges so chips scroll past the padding.
        style={{ marginHorizontal: -20 }}
        contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
      >
        <Chip on={dreams} label="Dreams" onPress={onDreams}>
          <Moon size={14} color={dreams ? c.ink : c.accent} />
        </Chip>
        {FEELING_VALUES.map((m) => (
          <Chip
            key={m}
            on={mood === m}
            label={FEELINGS[m]}
            hint={`Only ${FEELINGS[m].toLowerCase()} days`}
            onPress={() => onMood(m)}
          >
            <Face mood={m} size={16} />
          </Chip>
        ))}
      </ScrollView>
      {onClear && (
        <Pressable
          accessibilityRole="button"
          onPress={onClear}
          hitSlop={10}
          style={{ alignSelf: "flex-start", minHeight: 32, justifyContent: "center" }}
        >
          <T size={14} tone="muted" style={{ textDecorationLine: "underline" }}>
            Show everything
          </T>
        </Pressable>
      )}
    </View>
  );
}

/* ---------- lists ---------- */

function SectionTitle({ title, note }: { title: string; note?: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10 }}>
      <T page size={22} accessibilityRole="header" style={{ flexShrink: 1 }}>
        {title}
      </T>
      {note ? (
        <T size={13} tone="muted">
          {note}
        </T>
      ) : null}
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
  const { colors: c } = usePrefs();
  const list = useDay(day, filters);
  const count = list.data?.length ?? 0;
  return (
    <View style={{ gap: 10 }}>
      <SectionTitle title={dayName(day, today)} note={count ? plural(count, "page") : undefined} />
      {list.isError ? (
        <LoadError title="Couldn’t load this day" onRetry={() => void list.refetch()} />
      ) : count ? (
        list.data!.map((e) => <EntryCard key={e.id} entry={e} />)
      ) : list.data ? (
        <View
          style={{
            borderRadius: 22,
            borderWidth: 1,
            borderStyle: "dashed",
            borderColor: c.line,
            paddingVertical: 20,
            paddingHorizontal: 18,
          }}
        >
          <T tone="muted">{dreamsOnly ? "No dream written down." : "A quiet day."}</T>
        </View>
      ) : null}
    </View>
  );
}

function OnThisDay({ today }: { today: LocalDate }) {
  const list = useOnThisDay();
  if (!list.data?.length) return null;
  return (
    <View style={{ gap: 10 }}>
      <SectionTitle title="On this day" />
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

function RandomPage({ filters }: { filters: EntryFilters }) {
  const { colors: c } = usePrefs();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: busy, busy }}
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
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        padding: 16,
        borderRadius: 22,
        backgroundColor: pressed ? c.raised : c.surface,
        borderWidth: 1,
        borderColor: c.line,
        opacity: busy ? 0.6 : 1,
      })}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 20,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: c.accentSoft,
        }}
      >
        <Icon name="shuffle" size={18} color={c.ink} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T weight="medium">Visit an old page</T>
        <T size={13} tone="muted">
          A random one, at least a month old
        </T>
      </View>
      <Icon name="chevronRight" size={18} color={c.muted} />
    </Pressable>
  );
}
