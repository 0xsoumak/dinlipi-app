import { describe, expect, it } from "vitest";
import { findMatches, searchSnippet } from "./search";

describe("findMatches", () => {
  it("finds every match, ignoring case", () => {
    expect(findMatches("Rain, rain, RAIN", "rain")).toEqual([
      [0, 4],
      [6, 10],
      [12, 16],
    ]);
    expect(findMatches("nothing", "rain")).toEqual([]);
    expect(findMatches("anything", "  ")).toEqual([]);
  });
});

describe("searchSnippet", () => {
  it("returns short bodies whole, without marks", () => {
    expect(searchSnippet("**Rain** all day", "rain")).toEqual({
      snippet: "Rain all day",
      highlights: [[0, 4]],
    });
  });

  it("centres a late match and marks what was cut", () => {
    const body = `${"word ".repeat(80)}the blue book ${"tail ".repeat(80)}`;
    const { snippet, highlights } = searchSnippet(body, "blue book", 60);
    expect(snippet.startsWith("…")).toBe(true);
    expect(snippet.endsWith("…")).toBe(true);
    expect(snippet.length).toBeLessThanOrEqual(62);
    expect(highlights).toHaveLength(1);
    const [a, b] = highlights[0]!;
    expect(snippet.slice(a, b)).toBe("blue book");
  });

  it("never cuts a word in half", () => {
    const { snippet } = searchSnippet(`${"abcdefgh ".repeat(40)}needle`, "needle", 50);
    for (const w of snippet.replace(/…/g, "").trim().split(" ")) {
      expect(["abcdefgh", "needle"]).toContain(w);
    }
  });
});
