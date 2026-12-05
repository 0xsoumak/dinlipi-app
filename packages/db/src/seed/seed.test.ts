// Runs the real migrations and seed SQL against an in-memory SQLite (Node's
// built-in driver, the same engine D1 runs) to prove the seed is valid,
// realistic, and never touches anyone but the dev user.
import { addDays, entrySchema, onThisDayDates, settingsSchema } from "@dinlipi/shared";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { beforeEach, describe, expect, it } from "vitest";
import { buildDevSeedSql, generateDevData, sqlValue } from "./index";

const MIGRATIONS = join(import.meta.dirname, "../../migrations");
const TODAY = "2026-12-05";
const NOW = "2026-12-05T06:30:00.000Z";

function migratedDb() {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON;"); // D1 enforces foreign keys
  for (const f of readdirSync(MIGRATIONS)
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    db.exec(readFileSync(join(MIGRATIONS, f), "utf8"));
  }
  return db;
}

const count = (db: DatabaseSync, table: string, userId: string) =>
  (db.prepare(`SELECT count(*) AS n FROM ${table} WHERE user_id = ?`).get(userId) as { n: number })
    .n;

function addProdUser(db: DatabaseSync) {
  db.exec(`
    INSERT INTO users (id, email, is_dev, pin_hash) VALUES ('usr_prod', 'me@example.com', 0, 'hash');
    INSERT INTO settings (user_id) VALUES ('usr_prod');
    INSERT INTO entries (id, user_id, body, local_date, written_at)
      VALUES ('ent_prod_00001', 'usr_prod', 'A real thought.', '2026-12-04', '2026-12-04T15:00:00.000Z');
  `);
}

const snapshotProd = (db: DatabaseSync) =>
  ["settings", "entries"].map((t) =>
    db.prepare(`SELECT * FROM ${t} WHERE user_id = 'usr_prod' ORDER BY 1`).all(),
  );

const data = generateDevData({ today: TODAY });
const seed = (userExists: boolean, d = data) =>
  buildDevSeedSql({ userId: "usr_dev", email: "test@dinlipi.app", userExists, data: d, now: NOW });

describe("dev data", () => {
  it("is valid against the shared schemas", () => {
    expect(settingsSchema.safeParse(data.settings).success).toBe(true);
    for (const e of data.entries) {
      const { deletedAt: _, ...entry } = e;
      expect(entrySchema.safeParse(entry).success, e.id).toBe(true);
    }
  });

  it("covers about two years, with dreams, feelings and unfelt entries", () => {
    const dates = data.entries.map((e) => e.localDate).sort();
    expect(dates[0]! <= addDays(TODAY, -700)).toBe(true);
    expect(dates.at(-1)).toBe(TODAY);
    expect(data.entries.length).toBeGreaterThan(200);
    expect(data.entries.some((e) => e.kind === "dream")).toBe(true);
    expect(data.entries.some((e) => e.mood === null)).toBe(true);
    for (const m of [0, 1, 2, 3, 4]) expect(data.entries.some((e) => e.mood === m)).toBe(true);
  });

  it("has something on this day in earlier years, and Markdown to render", () => {
    const otd = new Set(onThisDayDates(TODAY, "2000-01-01"));
    expect(data.entries.filter((e) => otd.has(e.localDate)).length).toBeGreaterThanOrEqual(2);
    expect(data.entries.some((e) => e.body.includes("\n- ") && e.body.includes("**"))).toBe(true);
  });

  it("has one soft-deleted entry", () => {
    expect(data.entries.filter((e) => e.deletedAt !== null)).toHaveLength(1);
  });

  it("is the same every time for the same day and seed", () => {
    expect(generateDevData({ today: TODAY })).toEqual(data);
    expect(generateDevData({ today: TODAY, seed: 1 })).not.toEqual(data);
  });

  it("handles a 29 February today", () => {
    expect(() => seedInto(generateDevData({ today: "2028-02-29" }))).not.toThrow();
  });
});

function seedInto(d: ReturnType<typeof generateDevData>) {
  const db = migratedDb();
  db.exec(seed(false, d));
  return db;
}

describe("dev seed", () => {
  let db: DatabaseSync;
  beforeEach(() => {
    db = migratedDb();
    addProdUser(db);
  });

  it("creates the dev user and seeds every table", () => {
    db.exec(seed(false));
    const user = db.prepare("SELECT email, is_dev FROM users WHERE id = 'usr_dev'").get();
    expect(user).toEqual({ email: "test@dinlipi.app", is_dev: 1 });
    expect(count(db, "settings", "usr_dev")).toBe(1);
    expect(count(db, "entries", "usr_dev")).toBe(data.entries.length);
  });

  it("keeps quotes, newlines and Markdown exactly", () => {
    db.exec(seed(false));
    for (const e of data.entries.slice(0, 20)) {
      const row = db.prepare("SELECT body FROM entries WHERE id = ?").get(e.id) as { body: string };
      expect(row.body).toBe(e.body);
    }
  });

  it("re-seeding replaces dev data and leaves prod rows untouched", () => {
    const before = snapshotProd(db);
    db.exec(seed(false));
    const other = generateDevData({ today: "2026-12-15", seed: 7 });
    db.exec(seed(true, other));
    expect(count(db, "entries", "usr_dev")).toBe(other.entries.length);
    expect(snapshotProd(db)).toEqual(before);
  });

  it("deletes refuse to touch a non-dev user even if handed their id", () => {
    const before = snapshotProd(db);
    const wrong = buildDevSeedSql({
      userId: "usr_prod",
      email: "me@example.com",
      userExists: true,
      data,
      now: NOW,
    });
    // The deletes are no-ops for a non-dev user; the inserts then collide with
    // prod's existing settings row, so the whole script fails loudly.
    expect(() => db.exec(`BEGIN; ${wrong} COMMIT;`)).toThrow();
    db.exec("ROLLBACK");
    expect(snapshotProd(db)).toEqual(before);
  });

  it("keeps the dev user's auth rows (devices) across a reset", () => {
    db.exec(seed(false));
    db.exec(`INSERT INTO devices (id, user_id, token_hash, name, platform, trusted_until, last_seen_at)
             VALUES ('dev_dev_1', 'usr_dev', 'h', 'Laptop', 'web', '2027-05-01', '2026-12-05')`);
    db.exec(seed(true));
    expect(count(db, "devices", "usr_dev")).toBe(1);
  });
});

describe("database rules", () => {
  let db: DatabaseSync;
  beforeEach(() => {
    db = migratedDb();
    addProdUser(db);
  });

  const entry = (over: Record<string, string | number | null>) => {
    const row = {
      id: "ent_test_00001",
      user_id: "usr_prod",
      body: "hello",
      local_date: "2026-12-05",
      written_at: "2026-12-05T10:00:00.000Z",
      ...over,
    };
    db.exec(
      `INSERT INTO entries (${Object.keys(row).join(", ")}) VALUES (${Object.values(row)
        .map(sqlValue)
        .join(", ")})`,
    );
  };

  it("accepts a valid entry, defaulting to a thought with no feeling", () => {
    entry({});
    expect(db.prepare("SELECT kind, mood FROM entries WHERE id = 'ent_test_00001'").get()).toEqual({
      kind: "thought",
      mood: null,
    });
  });

  it("refuses unknown kinds, feelings outside 0–4, bad dates and empty bodies", () => {
    expect(() => entry({ kind: "gratitude" })).toThrow(/CHECK/);
    expect(() => entry({ mood: 5 })).toThrow(/CHECK/);
    expect(() => entry({ mood: -1 })).toThrow(/CHECK/);
    expect(() => entry({ local_date: "05/12/2026" })).toThrow(/CHECK/);
    expect(() => entry({ body: "" })).toThrow(/CHECK/);
  });

  it("refuses an entry for a user that doesn't exist", () => {
    expect(() => entry({ user_id: "usr_nobody" })).toThrow(/FOREIGN KEY/);
  });

  it("refuses unknown look settings", () => {
    expect(() => db.exec("UPDATE settings SET palette = 'neon'")).toThrow(/CHECK/);
    expect(() => db.exec("UPDATE settings SET auto_lock_seconds = 45")).toThrow(/CHECK/);
  });

  it("emails are stored lowercased", () => {
    expect(() =>
      db.exec("INSERT INTO users (id, email) VALUES ('u3', 'Someone@Example.com')"),
    ).toThrow(/CHECK/);
  });

  it("deleting a user removes their entries", () => {
    db.exec("DELETE FROM users WHERE id = 'usr_prod'");
    expect(count(db, "entries", "usr_prod")).toBe(0);
  });

  it("calendar queries use the live-entries index", () => {
    const plan = db
      .prepare(
        "EXPLAIN QUERY PLAN SELECT local_date, count(*), min(mood), max(mood) FROM entries WHERE user_id = ? AND local_date BETWEEN ? AND ? AND deleted_at IS NULL GROUP BY local_date",
      )
      .all("usr_prod", "2026-12-01", "2026-12-31") as { detail: string }[];
    expect(plan.map((p) => p.detail).join(" ")).toContain("entries_user_date");
  });
});
