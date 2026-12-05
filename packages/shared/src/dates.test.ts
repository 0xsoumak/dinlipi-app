import { describe, expect, it } from "vitest";
import {
  addDays,
  addMonths,
  diffDays,
  isValidLocalDate,
  isValidLocalMonth,
  monthGrid,
  monthRange,
  onThisDayDates,
  onThisDayKeys,
  toLocalDate,
  yearGrid,
  yearsBetween,
} from "./dates";

describe("toLocalDate", () => {
  it("gives the day in the writer's timezone, not UTC", () => {
    const lateNight = new Date("2026-12-04T20:00:00Z"); // 01:30 on the 5th in India
    expect(toLocalDate(lateNight, "Asia/Kolkata")).toBe("2026-12-05");
    expect(toLocalDate(lateNight, "America/New_York")).toBe("2026-12-04");
  });
});

describe("validation", () => {
  it("accepts only real dates and months", () => {
    expect(isValidLocalDate("2024-02-29")).toBe(true);
    expect(isValidLocalDate("2026-02-29")).toBe(false);
    expect(isValidLocalDate("2026-2-1")).toBe(false);
    expect(isValidLocalMonth("2026-12")).toBe(true);
    expect(isValidLocalMonth("2026-13")).toBe(false);
  });
});

describe("date maths", () => {
  it("moves across months, years and leap days", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2024-03-01", -1)).toBe("2024-02-29");
    expect(diffDays("2026-01-01", "2026-12-31")).toBe(364);
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
    expect(addMonths("2026-05", -17)).toBe("2024-12");
    expect(monthRange("2024-02")).toEqual({ from: "2024-02-01", to: "2024-02-29" });
  });
});

describe("calendar grids", () => {
  it("lays a month out Monday-first", () => {
    const dec = monthGrid("2026-12"); // 1 Dec 2026 is a Tuesday
    expect(dec.lead).toBe(1);
    expect(dec.days).toHaveLength(31);
    expect(dec.days[0]).toBe("2026-12-01");
    expect(monthGrid("2026-06").lead).toBe(0); // 1 June 2026 is a Monday
    expect(monthGrid("2026-03").lead).toBe(6); // 1 March 2026 is a Sunday
  });

  it("covers every day of a year", () => {
    const grids = yearGrid(2024);
    expect(grids).toHaveLength(12);
    expect(grids.reduce((n, g) => n + g.days.length, 0)).toBe(366);
  });
});

describe("on this day", () => {
  it("lists the same date in earlier years, newest first", () => {
    expect(onThisDayDates("2026-12-05", "2023-06-01")).toEqual([
      "2025-12-05",
      "2024-12-05",
      "2023-12-05",
    ]);
  });

  it("stops at the first entry's date", () => {
    expect(onThisDayDates("2026-03-10", "2025-04-01")).toEqual([]);
  });

  it("remembers 29 February on 28 February in common years", () => {
    expect(onThisDayDates("2026-02-28", "2023-01-01")).toEqual([
      "2025-02-28",
      "2024-02-28",
      "2024-02-29",
      "2023-02-28",
    ]);
    expect(onThisDayDates("2028-02-29", "2023-01-01")).toEqual(["2024-02-29"]);
  });

  it("matches the same days by month and day (one query, any number of years)", () => {
    for (let day = "2023-01-01"; day <= "2029-12-31"; day = addDays(day, 1)) {
      const keys = new Set(onThisDayKeys(day));
      const byKey = [];
      for (let y = Number(day.slice(0, 4)) - 1; y >= 2020; y--)
        for (const k of keys) {
          const date = `${y}-${k}`;
          if (isValidLocalDate(date)) byKey.push(date);
        }
      expect(byKey.sort(), day).toEqual(onThisDayDates(day, "2020-01-01").sort());
    }
  });

  it("counts whole years for the label", () => {
    expect(yearsBetween("2024-12-05", "2026-12-05")).toBe(2);
  });
});
