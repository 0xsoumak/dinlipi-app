// Realistic sample journal for the dev user: about two years of thoughts and
// dreams (the prototype's generator), a few hand-written recent days, entries
// "on this day" one and two years back, Markdown to render, a soft-deleted
// entry for the purge. Deterministic: same `today` + `seed` → same rows.
import {
  addDays,
  DEFAULT_AUTO_LOCK_SECONDS,
  DEFAULT_LOOK,
  DEFAULT_TIMEZONE,
  type Entry,
  type EntryKind,
  type Feeling,
  type LocalDate,
  type Settings,
} from "@dinlipi/shared";

export interface DevEntry extends Entry {
  deletedAt: string | null;
}

export interface DevData {
  settings: Settings;
  entries: DevEntry[];
}

export interface DevDataOptions {
  today: LocalDate;
  /** Days back to generate (the prototype used ~740, about two years). */
  days?: number;
  seed?: number;
}

/** Ids are `<kind>_dev_<n>` so they can never collide with real ids. */
export const devId = (kind: string, key: string | number) => `${kind}_dev_${key}`;

const POOL = [
  "Quiet day. Did the dishes slowly and it was oddly nice.",
  "Too many tabs open, in the browser and in my head. Closing some of both.",
  "Rain all afternoon. Read on the floor by the window like I used to as a kid.",
  "Felt left out in the group chat again. Probably nothing. Still stung a little.",
  "Finished the thing I'd been avoiding for two weeks. It took forty minutes. Every time.",
  "Couldn't focus at all today. Started four things, finished none. Being kind to myself about it.",
  "Long walk with no music. Noticed a tree I've walked past a hundred times.",
  "Good conversation with an old friend. The kind where you lose track of time.",
  "Tired in the bones. Going to bed early and not apologising for it.",
  "Cooked something new. It was average. I was proud anyway.",
  "Anxious for no clear reason. Wrote it down here and it feels a bit smaller.",
  "Small win: replied to all the messages I'd been sitting on.",
  "The sky at 6pm was ridiculous. Pink and gold. Nobody else looked up.",
  "Overthinking something I said in a meeting. Letting it go here.",
  "Spent the whole evening alone and it was exactly what I needed.",
  "Music on loud, cleaned the room, felt like a reset.",
];

const DREAMS = [
  "I was back in school but the corridors kept getting longer. Everyone else knew where the exam was. I didn't mind as much as I usually do.",
  "Flying again, but low, just above the rooftops. I could see into people's kitchens. Someone waved.",
  "A house I've never seen but knew was mine. There was a room behind the bookshelf full of plants.",
  "Something about a train I kept missing. Ma was on the platform holding my bag. Woke up a little anxious.",
  "Swimming in a dark lake, completely calm. The water was warm. Fish that glowed.",
  "My teeth were loose. Classic. Woke up and checked, obviously.",
  "An old friend I haven't spoken to in years was cooking in my kitchen like it was normal. We laughed a lot.",
  "Fragments only: a red door, rain, someone saying my name from very far away.",
];

/** Hand-written days near `today`: [days ago, hour, minute, body, feeling, kind]. */
const RECENT: [number, number, number, string, Feeling | null, EntryKind][] = [
  [
    0,
    7,
    40,
    "Woke up before the alarm for once. The light through the window was that thin winter yellow. Sat with tea for ten minutes and didn't touch my phone. I want more mornings like this, and I think the trick is just going to bed before I'm tired, not after.",
    4,
    "thought",
  ],
  [
    1,
    22,
    15,
    "Long day. The meeting went fine but I keep replaying the one moment where I hesitated. Nobody noticed. I noticed.\n\nWriting it here so I can stop carrying it around.",
    1,
    "thought",
  ],
  [
    1,
    13,
    5,
    "Lunch walk. Saw an old man feeding pigeons with the kind of patience I don't have with anything. He was talking to them.",
    3,
    "thought",
  ],
  [
    2,
    7,
    5,
    "Long dream about a library with no ceiling. It just went up into the sky. I was looking for one specific book and I knew it would be blue. Didn't find it, but I wasn't worried.",
    3,
    "dream",
  ],
  [
    3,
    23,
    30,
    "Can't sleep. Thinking about whether I actually want to move cities next year or whether I just want something to change. Those are different things. One is a plan and the other is a mood.",
    0,
    "thought",
  ],
  [
    4,
    20,
    10,
    "Things that helped today:\n- a long shower\n- **not** checking email after 7\n- the song Ma used to hum, found it again: https://example.com/song\n\n> be gentle, it's a long life\n\nSomeone said that once. *Keeping it.*",
    3,
    "thought",
  ],
  [
    6,
    18,
    50,
    "Called Ma. She sounded tired but happy. She told the same story about the neighbour's dog again and I laughed anyway, because it's still funny the way she tells it.",
    3,
    "thought",
  ],
];

/** How often each feeling comes up, Heavy → Bright. */
const WEIGHTS = [0.1, 0.17, 0.3, 0.28, 0.15];

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A local (India) time that day, as a UTC ISO string. */
const atIst = (date: LocalDate, h: number, m: number) =>
  new Date(
    `${date}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00+05:30`,
  ).toISOString();

export function generateDevData(opts: DevDataOptions): DevData {
  const rand = mulberry32(opts.seed ?? 20261205);
  const int = (n: number) => Math.floor(rand() * n);
  const pick = <T>(items: readonly T[]): T => items[int(items.length)]!;
  const feeling = (): Feeling => {
    let r = rand();
    let m = 0;
    while (m < 4 && r > WEIGHTS[m]!) {
      r -= WEIGHTS[m]!;
      m++;
    }
    return m as Feeling;
  };

  const entries: DevEntry[] = [];
  const add = (
    date: LocalDate,
    h: number,
    m: number,
    body: string,
    mood: Feeling | null,
    kind: EntryKind,
    deletedAt: string | null = null,
  ) => {
    const ts = atIst(date, h, m);
    entries.push({
      id: devId("ent", String(entries.length + 1).padStart(5, "0")),
      body,
      kind,
      mood,
      localDate: date,
      writtenAt: ts,
      createdAt: ts,
      updatedAt: ts,
      deletedAt,
    });
  };

  const { today } = opts;
  const yearsAgo = (n: number) => `${Number(today.slice(0, 4)) - n}${today.slice(4)}`;
  const safeDay = (d: string) => (d.endsWith("-02-29") ? d.replace("-29", "-28") : d);

  for (const [ago, h, m, body, mood, kind] of RECENT)
    add(addDays(today, -ago), h, m, body, mood, kind);
  add(
    safeDay(yearsAgo(1)),
    21,
    10,
    "First cold evening of the year. Bought the good coffee beans even though they cost too much. Worth it. Feels like the start of something, not sure what.",
    3,
    "thought",
  );
  add(
    safeDay(yearsAgo(2)),
    21,
    10,
    "Starting this. Writing things down instead of letting them loop. Not sure it'll stick. Trying anyway.",
    2,
    "thought",
  );
  // Deleted three days ago: still restorable, purged after 30 days.
  add(
    addDays(today, -5),
    12,
    0,
    "Never mind, I didn't mean this one.",
    null,
    "thought",
    atIst(addDays(today, -3), 9, 0),
  );

  const span = opts.days ?? 740;
  for (let ago = 8; ago < span; ago++) {
    if (rand() > 0.34) continue; // most days nothing is written, and that's fine
    const date = addDays(today, -ago);
    const mood = feeling();
    if (rand() < 0.17) {
      add(date, 6 + int(3), int(60), pick(DREAMS), rand() < 0.2 ? null : mood, "dream");
    } else {
      add(date, 9 + int(14), int(60), pick(POOL), rand() < 0.12 ? null : mood, "thought");
    }
  }

  entries.sort((a, b) => a.writtenAt.localeCompare(b.writtenAt));
  return {
    settings: {
      timezone: DEFAULT_TIMEZONE,
      ...DEFAULT_LOOK,
      autoLockSeconds: DEFAULT_AUTO_LOCK_SECONDS,
    },
    entries,
  };
}
