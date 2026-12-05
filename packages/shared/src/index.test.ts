import { describe, expect, it } from "vitest";
import { FEELINGS } from "./index";

describe("FEELINGS", () => {
  it("runs from heaviest to brightest, one per stored value 0–4", () => {
    expect(FEELINGS).toEqual(["Heavy", "Low", "Okay", "Good", "Bright"]);
  });
});
