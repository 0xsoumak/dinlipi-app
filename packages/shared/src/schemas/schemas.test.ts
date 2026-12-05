import { describe, expect, it } from "vitest";
import { DEFAULT_LOOK, LIMITS } from "../constants";
import { newId } from "../id";
import {
  calendarYearQuerySchema,
  entryCreateSchema,
  entryListQuerySchema,
  entryPatchSchema,
  idSchema,
  settingsPatchSchema,
  settingsSchema,
} from "./index";

const valid = {
  id: newId("ent"),
  body: "Rain all afternoon.",
  localDate: "2026-12-05",
  writtenAt: "2026-12-05T10:00:00.000Z",
};

describe("ids", () => {
  it("accepts generated and dev ids, refuses anything else", () => {
    expect(idSchema.safeParse(newId("ent")).success).toBe(true);
    expect(idSchema.safeParse("ent_dev_00042").success).toBe(true);
    expect(idSchema.safeParse("x").success).toBe(false);
    expect(idSchema.safeParse("ent_'; DROP TABLE").success).toBe(false);
  });

  it("sorts newer ids after older ones", () => {
    expect(newId("ent", 1000) < newId("ent", 2000)).toBe(true);
  });
});

describe("entryCreateSchema", () => {
  it("defaults to a thought with no feeling", () => {
    expect(entryCreateSchema.parse(valid)).toMatchObject({ kind: "thought", mood: null });
  });

  it("keeps the body exactly as typed", () => {
    const body = "  - indented\n\n";
    expect(entryCreateSchema.parse({ ...valid, body }).body).toBe(body);
  });

  it("refuses an empty or whitespace-only body", () => {
    expect(entryCreateSchema.safeParse({ ...valid, body: " \n " }).success).toBe(false);
  });

  it("refuses a body over the limit", () => {
    const body = "a".repeat(LIMITS.body + 1);
    expect(entryCreateSchema.safeParse({ ...valid, body }).success).toBe(false);
  });

  it("accepts feelings 0–4 and null only", () => {
    for (const mood of [0, 4, null]) {
      expect(entryCreateSchema.safeParse({ ...valid, mood }).success).toBe(true);
    }
    for (const mood of [-1, 5, 2.5, "3"]) {
      expect(entryCreateSchema.safeParse({ ...valid, mood }).success).toBe(false);
    }
  });

  it("allows the day to differ from UTC by one, not more", () => {
    // 23:30 UTC on the 4th is already the 5th in India.
    const ist = { ...valid, writtenAt: "2026-12-04T23:30:00.000Z" };
    expect(entryCreateSchema.safeParse(ist).success).toBe(true);
    const far = { ...valid, localDate: "2026-12-08" };
    expect(entryCreateSchema.safeParse(far).success).toBe(false);
  });
});

describe("entryPatchSchema", () => {
  it("needs at least one change and lets a feeling be cleared", () => {
    expect(entryPatchSchema.safeParse({}).success).toBe(false);
    expect(entryPatchSchema.parse({ mood: null })).toEqual({ mood: null });
    expect(entryPatchSchema.parse({ kind: "dream" })).toEqual({ kind: "dream" });
  });
});

describe("queries", () => {
  it("reads filters from query strings", () => {
    expect(entryListQuerySchema.parse({ from: "2026-12-01", to: "2026-12-31", mood: "3" })).toEqual(
      { from: "2026-12-01", to: "2026-12-31", mood: 3 },
    );
    expect(entryListQuerySchema.safeParse({ from: "2026-12-01", to: "x" }).success).toBe(false);
    expect(calendarYearQuerySchema.parse({ year: "2025", kind: "dream" })).toEqual({
      year: 2025,
      kind: "dream",
    });
  });
});

describe("settings", () => {
  it("accepts the defaults", () => {
    expect(
      settingsSchema.parse({ timezone: "Asia/Kolkata", autoLockSeconds: 60, ...DEFAULT_LOOK }),
    ).toBeTruthy();
  });

  it("refuses unknown values", () => {
    expect(settingsPatchSchema.safeParse({ palette: "neon" }).success).toBe(false);
    expect(settingsPatchSchema.safeParse({ timezone: "Mars/Base" }).success).toBe(false);
    expect(settingsPatchSchema.safeParse({ autoLockSeconds: 45 }).success).toBe(false);
    expect(settingsPatchSchema.safeParse({}).success).toBe(false);
  });
});
