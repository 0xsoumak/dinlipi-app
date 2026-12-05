// The Android colours must match the web's tokens.css exactly.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { DREAM, FEELING_COLORS, PALETTES } from "./theme";

const css = readFileSync(
  fileURLToPath(new URL("../../../../packages/config/tailwind/tokens.css", import.meta.url).href),
  "utf8",
);

/** `--d-name: light-dark(#a, #b)` pairs inside the block that starts with `selector {`. */
function block(selector: string): Record<string, [string, string]> {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`No ${selector} block in tokens.css`);
  const body = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries(
    [...body.matchAll(/--d-([a-z0-9-]+):\s*light-dark\((#[0-9a-f]{6}),\s*(#[0-9a-f]{6})\)/gi)].map(
      (m) => [m[1]!, [m[2]!.toLowerCase(), m[3]!.toLowerCase()]],
    ),
  );
}

const ground = (b: Record<string, [string, string]>) => {
  const { m0: _0, m1: _1, m2: _2, m3: _3, m4: _4, ...rest } = b;
  return rest;
};

describe("theme tokens", () => {
  it("Paper and the feelings match :root", () => {
    const root = block(":root");
    expect(ground(root)).toEqual(PALETTES.paper);
    expect([0, 1, 2, 3, 4].map((i) => root[`m${i}`])).toEqual(FEELING_COLORS);
  });

  it.each(["stone", "dusk", "cocoa"] as const)("%s matches", (p) => {
    expect(block(`:root[data-pal="${p}"]`)).toEqual(PALETTES[p]);
  });

  it("dream mode matches", () => {
    expect(block(":root[data-dream]")).toEqual(DREAM);
  });
});
