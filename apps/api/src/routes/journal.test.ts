// The journal API against the real migrations (SQLite D1 shim) and a fake
// clock. The dev user gets the real dev seed (~2 years); the prod user starts
// empty and must never see a single dev row.
import { buildDevSeedSql, generateDevData, type DevData } from "@dinlipi/db/seed";
import {
  addDays,
  crc32,
  dayFeelingRange,
  exportZip,
  monthRange,
  newId,
  onThisDayDates,
  type CalendarDay,
  type Entry,
  type Feeling,
} from "@dinlipi/shared";
import { beforeEach, describe, expect, it } from "vitest";
import { runMaintenance } from "../maintenance";
import { setup, START, type TestUser } from "../test/harness";

const DAY = 86_400_000;
/** START (harness) is 2026-11-30 12:00 IST. */
const TODAY = "2026-11-30";

let t: ReturnType<typeof setup>;
let prod: TestUser;
let dev: TestUser;
let data: DevData;
let me: ReturnType<ReturnType<typeof setup>["client"]>;
let devWeb: ReturnType<ReturnType<typeof setup>["client"]>;

const live = () => data.entries.filter((e) => !e.deletedAt);

beforeEach(async () => {
  t = setup();
  prod = await t.createUser("me@example.com");
  dev = await t.createUser("test@dinlipi.app", { isDev: true, pin: "111111" });
  data = generateDevData({ today: TODAY });
  await t.env.DB.exec(
    buildDevSeedSql({
      userId: dev.id,
      email: dev.email,
      userExists: true,
      data,
      now: "2026-11-30T00:00:00.000Z",
    }),
  );
  me = t.client();
  devWeb = t.client("web", "198.51.100.3");
  await me.signIn(prod);
  await devWeb.signIn(dev);
});

const draft = (over: Partial<Entry> = {}) => ({
  id: newId("ent", START),
  body: "Rain all afternoon.",
  localDate: TODAY,
  writtenAt: new Date(START).toISOString(),
  ...over,
});

describe("putting an entry down", () => {
  it("creates it as a thought with no feeling, then lists and reads it", async () => {
    const d = draft();
    const r = await me.post("/entries", d);
    expect(r.status).toBe(201);
    expect(r.json).toMatchObject({ id: d.id, body: d.body, kind: "thought", mood: null });
    expect((await me.get(`/entries/${d.id}`)).json.body).toBe(d.body);
    const list = await me.get(`/entries?from=${TODAY}&to=${TODAY}`);
    expect(list.json.map((e: Entry) => e.id)).toEqual([d.id]);
  });

  it("a retried save gets the same entry back, never a second copy", async () => {
    const d = draft();
    expect((await me.post("/entries", d)).status).toBe(201);
    const again = await me.post("/entries", { ...d, body: "changed in flight" });
    expect(again.status).toBe(200);
    expect(again.json.body).toBe(d.body);
    expect(t.row<{ n: number }>("SELECT count(*) AS n FROM entries WHERE id = ?", d.id).n).toBe(1);
  });

  it("an id another user already has is refused without revealing anything", async () => {
    const r = await me.post("/entries", draft({ id: data.entries[0]!.id }));
    expect(r.status).toBe(409);
    expect(JSON.stringify(r.json)).not.toContain(data.entries[0]!.body);
  });

  it("refuses an empty page and a day far from the time written", async () => {
    expect((await me.post("/entries", draft({ body: "  \n" }))).json.error.fields).toHaveProperty(
      "body",
    );
    expect(
      (await me.post("/entries", draft({ localDate: "2026-11-20" }))).json.error.fields,
    ).toHaveProperty("localDate");
  });

  it("keeps a dream and a feeling", async () => {
    const r = await me.post("/entries", { ...draft(), kind: "dream", mood: 3 });
    expect(r.json).toMatchObject({ kind: "dream", mood: 3 });
  });
});

describe("editing", () => {
  it("changes the body, the kind and the feeling, and can clear the feeling", async () => {
    const d = draft();
    await me.post("/entries", { ...d, mood: 1 });
    t.advance(60_000);
    const r = await me.patch(`/entries/${d.id}`, { body: "Better now.", kind: "dream", mood: 4 });
    expect(r.json).toMatchObject({ body: "Better now.", kind: "dream", mood: 4 });
    expect(r.json.updatedAt > r.json.createdAt).toBe(true);
    expect((await me.patch(`/entries/${d.id}`, { mood: null })).json.mood).toBeNull();
  });

  it("refuses an emptied body (the client deletes instead) and an empty patch", async () => {
    const d = draft();
    await me.post("/entries", d);
    expect((await me.patch(`/entries/${d.id}`, { body: "" })).status).toBe(400);
    expect((await me.patch(`/entries/${d.id}`, {})).status).toBe(400);
  });
});

describe("delete and undo", () => {
  it("hides the entry, and restore brings it back", async () => {
    const d = draft();
    await me.post("/entries", d);
    expect((await me.del(`/entries/${d.id}`)).json).toEqual({ ok: true });
    expect((await me.get(`/entries/${d.id}`)).status).toBe(404);
    expect((await me.get(`/entries?from=${TODAY}&to=${TODAY}`)).json).toEqual([]);
    expect((await me.del(`/entries/${d.id}`)).status).toBe(404);
    expect((await me.post(`/entries/${d.id}/restore`)).json.id).toBe(d.id);
    expect((await me.get(`/entries/${d.id}`)).status).toBe(200);
  });

  it("maintenance purges deletes older than 30 days and keeps newer ones", async () => {
    const old = draft();
    const recent = draft({ id: newId("ent", START + 1) });
    await me.post("/entries", old);
    await me.post("/entries", recent);
    await me.del(`/entries/${old.id}`);
    t.advance(20 * DAY);
    await me.signIn(prod);
    await me.del(`/entries/${recent.id}`);
    t.advance(11 * DAY);

    const result = await runMaintenance(t.env.DB, t.clock.now);
    // `old`, and the dev seed's own deleted entry (deleted 3 days before START).
    expect(result.entries).toBe(2);
    expect(t.row("SELECT id FROM entries WHERE id = ?", old.id)).toBeUndefined();
    await me.signIn(prod);
    expect((await me.post(`/entries/${old.id}/restore`)).status).toBe(404);
    expect((await me.post(`/entries/${recent.id}/restore`)).status).toBe(200);
  });
});

describe("user scoping", () => {
  it("prod never sees, edits, deletes or restores a dev entry", async () => {
    const devEntry = live()[0]!;
    const deleted = data.entries.find((e) => e.deletedAt)!;
    expect((await me.get(`/entries/${devEntry.id}`)).status).toBe(404);
    expect((await me.patch(`/entries/${devEntry.id}`, { body: "x" })).status).toBe(404);
    expect((await me.del(`/entries/${devEntry.id}`)).status).toBe(404);
    expect((await me.post(`/entries/${deleted.id}/restore`)).status).toBe(404);
    expect((await devWeb.get(`/entries/${devEntry.id}`)).json.body).toBe(devEntry.body);
  });

  it("prod's lists, calendar, search, random, on-this-day and export are empty", async () => {
    const from = addDays(TODAY, -365);
    expect((await me.get(`/entries?from=${from}&to=${TODAY}`)).json).toEqual([]);
    expect((await me.get("/calendar/month?month=2026-11")).json).toEqual([]);
    expect((await me.get("/calendar/year?year=2026")).json).toEqual([]);
    expect((await me.get("/calendar/years")).json).toEqual([]);
    expect((await me.get("/search?q=the")).json).toEqual({ hits: [], next: null });
    expect((await me.get("/entries/random")).json).toEqual({ entry: null });
    expect((await me.get("/entries/on-this-day")).json).toEqual([]);
    expect((await me.get("/export")).json).toEqual({ timezone: "Asia/Kolkata", entries: [] });
  });

  it("every journal route needs a session", async () => {
    const anon = t.client();
    for (const path of [
      `/entries?from=${TODAY}&to=${TODAY}`,
      "/calendar/years",
      "/search?q=a",
      "/export",
      "/entries/random",
    ]) {
      expect((await anon.get(path)).status, path).toBe(401);
    }
    expect((await anon.post("/entries", draft())).status).toBe(401);
  });
});

describe("listing a range", () => {
  it("returns live entries oldest first, with kind and feeling filters", async () => {
    const { from, to } = monthRange("2026-10");
    const inRange = live().filter((e) => e.localDate >= from && e.localDate <= to);
    const all = (await devWeb.get(`/entries?from=${from}&to=${to}`)).json as Entry[];
    expect(all.map((e) => e.id).sort()).toEqual(inRange.map((e) => e.id).sort());
    expect(all.map((e) => e.localDate)).toEqual([...all.map((e) => e.localDate)].sort());

    const dreams = (await devWeb.get(`/entries?from=${from}&to=${to}&kind=dream`)).json as Entry[];
    expect(dreams.every((e) => e.kind === "dream")).toBe(true);
    const good = (await devWeb.get(`/entries?from=${from}&to=${to}&mood=3`)).json as Entry[];
    expect(good.length).toBe(inRange.filter((e) => e.mood === 3).length);
  });

  it("refuses a backwards range or one over a year", async () => {
    expect((await devWeb.get("/entries?from=2026-11-30&to=2026-11-01")).status).toBe(400);
    expect((await devWeb.get("/entries?from=2024-01-01&to=2026-01-01")).status).toBe(400);
  });
});

describe("calendar", () => {
  /** What the calendar should say, worked out in JS from the seed. */
  function expected(from: string, to: string, keep: (e: Entry) => boolean = () => true) {
    const days = new Map<string, Entry[]>();
    for (const e of live().filter((e) => e.localDate >= from && e.localDate <= to && keep(e))) {
      days.set(e.localDate, [...(days.get(e.localDate) ?? []), e]);
    }
    return [...days]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, list]): CalendarDay => {
        const range = dayFeelingRange(list.map((e) => e.mood));
        return {
          date,
          count: list.length,
          low: range?.[0] ?? null,
          high: range?.[1] ?? null,
          hasDream: list.some((e) => e.kind === "dream"),
        };
      });
  }

  it("month: count, lowest and highest feeling (never an average), dreams", async () => {
    const r = await devWeb.get("/calendar/month?month=2026-11");
    const { from, to } = monthRange("2026-11");
    expect(r.json).toEqual(expected(from, to));
    expect((r.json as CalendarDay[]).some((d) => d.low !== d.high)).toBe(true);
  });

  it("year, with the dream and feeling filters", async () => {
    const all = await devWeb.get("/calendar/year?year=2025");
    expect(all.json).toEqual(expected("2025-01-01", "2025-12-31"));
    const dreams = await devWeb.get("/calendar/year?year=2025&kind=dream");
    expect(dreams.json).toEqual(expected("2025-01-01", "2025-12-31", (e) => e.kind === "dream"));
    const heavy = await devWeb.get("/calendar/year?year=2025&mood=0");
    expect(heavy.json).toEqual(expected("2025-01-01", "2025-12-31", (e) => e.mood === 0));
  });

  it("lists the years that have entries, newest first", async () => {
    const years = [...new Set(live().map((e) => Number(e.localDate.slice(0, 4))))].sort(
      (a, b) => b - a,
    );
    expect((await devWeb.get("/calendar/years")).json).toEqual(years);
  });

  it("refuses a bad month or feeling", async () => {
    expect((await devWeb.get("/calendar/month?month=2026-13")).status).toBe(400);
    expect((await devWeb.get("/calendar/month?month=2026-11&mood=7")).status).toBe(400);
  });
});

describe("looking back", () => {
  it("on this day: the same date in earlier years, newest first", async () => {
    const dates = new Set(onThisDayDates(TODAY, "2000-01-01"));
    const want = live().filter((e) => dates.has(e.localDate));
    const r = (await devWeb.get("/entries/on-this-day")).json as Entry[];
    expect(r.length).toBeGreaterThanOrEqual(2);
    expect(r.map((e) => e.id).sort()).toEqual(want.map((e) => e.id).sort());
    expect(r[0]!.localDate > r.at(-1)!.localDate).toBe(true);
  });

  it("random: always at least 30 days old and inside the filter", async () => {
    const limit = addDays(TODAY, -30);
    for (let i = 0; i < 15; i++) {
      const { entry } = (await devWeb.get("/entries/random?kind=dream&mood=3")).json;
      expect(entry.localDate <= limit).toBe(true);
      expect(entry).toMatchObject({ kind: "dream", mood: 3 });
    }
  });
});

describe("search", () => {
  it("finds entries containing the text, any case, newest first, with highlights", async () => {
    const r = await devWeb.get("/search?q=LIBRARY");
    const want = live().filter((e) => e.body.toLowerCase().includes("library"));
    expect(r.json.hits.map((h: Entry) => h.id).sort()).toEqual(want.map((e) => e.id).sort());
    for (const h of r.json.hits) {
      expect(h).not.toHaveProperty("body");
      const [a, b] = h.highlights[0];
      expect(h.snippet.slice(a, b).toLowerCase()).toBe("library");
    }
  });

  it("treats % and _ as text, not wildcards", async () => {
    expect((await devWeb.get("/search?q=%25")).json.hits).toEqual([]);
    expect((await devWeb.get("/search?q=_")).json.hits).toEqual([]);
    expect((await devWeb.get("/search?q=!")).json.hits).toEqual([]);
  });

  it("pages through every hit exactly once", async () => {
    const want = live().filter((e) => e.body.toLowerCase().includes("the"));
    const seen: string[] = [];
    let cursor = "";
    for (let i = 0; i < 50; i++) {
      const r = await devWeb.get(`/search?q=the&limit=25${cursor ? `&cursor=${cursor}` : ""}`);
      seen.push(...r.json.hits.map((h: Entry) => h.id));
      if (!r.json.next) break;
      cursor = r.json.next;
    }
    expect(seen.length).toBe(want.length);
    expect(new Set(seen).size).toBe(seen.length);
  });

  it("refuses an empty query and a broken cursor", async () => {
    expect((await devWeb.get("/search?q=")).status).toBe(400);
    expect((await devWeb.get("/search?q=a&cursor=nope")).status).toBe(400);
  });
});

/** Reads a stored (uncompressed) zip: names and text, checking each CRC. */
function unzip(bytes: Uint8Array): { name: string; text: string }[] {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const end = bytes.length - 22;
  expect(v.getUint32(end, true)).toBe(0x06054b50);
  const count = v.getUint16(end + 10, true);
  let p = v.getUint32(end + 16, true);
  const out: { name: string; text: string }[] = [];
  for (let i = 0; i < count; i++) {
    const crc = v.getUint32(p + 16, true);
    const size = v.getUint32(p + 24, true);
    const nameLen = v.getUint16(p + 28, true);
    const local = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nameLen));
    const start = local + 30 + v.getUint16(local + 26, true);
    const data = bytes.subarray(start, start + size);
    expect(crc32(data)).toBe(crc);
    out.push({ name, text: new TextDecoder().decode(data) });
    p += 46 + nameLen;
  }
  return out;
}

describe("export", () => {
  it("returns every live entry, oldest first, never cached", async () => {
    const r = await devWeb.get("/export");
    expect(r.headers.get("Cache-Control")).toBe("no-store");
    expect(r.json.timezone).toBe("Asia/Kolkata");
    const ids = (r.json.entries as Entry[]).map((e) => e.id);
    expect(ids.sort()).toEqual(
      live()
        .map((e) => e.id)
        .sort(),
    );
    const dates = (r.json.entries as Entry[]).map((e) => e.localDate);
    expect(dates).toEqual([...dates].sort());
  });

  it("builds a zip with one Markdown file per day, every entry inside", async () => {
    const { entries, timezone } = (await devWeb.get("/export")).json;
    const files = unzip(exportZip(entries, timezone));
    expect(files.length).toBe(new Set(live().map((e) => e.localDate)).size);
    const all = files.map((f) => f.text).join("\n");
    for (const e of live()) expect(all).toContain(e.body.trim());
    expect(all).not.toContain(data.entries.find((e) => e.deletedAt)!.body);

    const day = files.find((f) => f.name === "2026/2026-11-28.md")!;
    expect(day.text).toMatch(/^# Saturday, 28 November 2026\n/);
    expect(day.text).toContain("## 07:05 · Dream · Good");
  });
});

describe("zip", () => {
  it("uses the standard CRC-32", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });
});

it("feelings in tests stay in range", () => {
  const moods = live().map((e) => e.mood);
  expect(moods.every((m: Feeling | null) => m === null || (m >= 0 && m <= 4))).toBe(true);
});
