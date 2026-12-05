import { describe, expect, it } from "vitest";
import { FEELINGS } from "./constants";
import { dayFeelingRange } from "./feelings";

describe("dayFeelingRange", () => {
  it("keeps the lowest and highest, never an average", () => {
    expect(dayFeelingRange([4, 0, 3])).toEqual([0, 4]);
    expect(dayFeelingRange([2])).toEqual([2, 2]);
  });

  it("ignores entries without a feeling", () => {
    expect(dayFeelingRange([null, 1, null])).toEqual([1, 1]);
    expect(dayFeelingRange([null])).toBeNull();
    expect(dayFeelingRange([])).toBeNull();
  });

  it("runs from heaviest to brightest", () => {
    expect(FEELINGS).toEqual(["Heavy", "Low", "Okay", "Good", "Bright"]);
  });
});
