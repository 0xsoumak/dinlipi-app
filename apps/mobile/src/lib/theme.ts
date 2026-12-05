// Design tokens for Android: the same colours as packages/config/tailwind/tokens.css
// (theme.test.ts fails if they drift). No React Native imports here, so the
// test can load it in Node.
import type { Feeling, PageFont, Palette, TextSize } from "@dinlipi/shared";

type Pair = readonly [light: string, dark: string];
interface Ground {
  bg: Pair;
  surface: Pair;
  ink: Pair;
  muted: Pair;
  line: Pair;
  accent: Pair;
}

export const PALETTES: Record<Palette, Ground> = {
  paper: {
    bg: ["#f7f4ee", "#1f1d1a"],
    surface: ["#efebe3", "#292622"],
    ink: ["#38342e", "#e4ded4"],
    muted: ["#6e675e", "#968e83"],
    line: ["#e3ddd2", "#36322c"],
    accent: ["#6c876b", "#a0b69d"],
  },
  stone: {
    bg: ["#eef0ec", "#1b1e1c"],
    surface: ["#e4e7e2", "#242826"],
    ink: ["#2f3532", "#dde3de"],
    muted: ["#5f6762", "#8b948e"],
    line: ["#d8ddd7", "#303532"],
    accent: ["#5b7c84", "#93b3b9"],
  },
  dusk: {
    bg: ["#f3f0f2", "#1e1b20"],
    surface: ["#eae5e9", "#28242b"],
    ink: ["#3a3440", "#e4dee7"],
    muted: ["#6a636f", "#958c9a"],
    line: ["#e0d9df", "#342f38"],
    accent: ["#86709a", "#b6a1c2"],
  },
  cocoa: {
    bg: ["#faf6f2", "#1f1915"],
    surface: ["#f1e9e1", "#2a221d"],
    ink: ["#3b2e26", "#ebe0d6"],
    muted: ["#75655a", "#9a8a7d"],
    line: ["#e8dcd1", "#382d26"],
    accent: ["#8b5a3c", "#c99572"],
  },
};

/** Dream mode: the same page at night. Overrides any palette. */
export const DREAM: Ground = {
  bg: ["#e8e7f0", "#15162a"],
  surface: ["#dedde9", "#1e1f37"],
  ink: ["#2e2e46", "#dcdcf0"],
  muted: ["#5c5c76", "#9b9bba"],
  line: ["#d2d1e0", "#2b2c48"],
  accent: ["#66659f", "#a9a8e0"],
};

/** Feelings, 0 Heavy … 4 Bright: the same in every palette. */
export const FEELING_COLORS: readonly Pair[] = [
  ["#a3a9cc", "#8189b3"],
  ["#a9cbd8", "#7fa6b5"],
  ["#ddd3b8", "#b5ac91"],
  ["#b5d6ad", "#8fb48a"],
  ["#f2c98f", "#d8ad6f"],
];
export const FACE_INK = "rgba(40,34,30,0.78)";

export interface Colors {
  bg: string;
  surface: string;
  /** A step above surface (pressed states, chips). */
  raised: string;
  /** Decorative dividers only. */
  line: string;
  /** Control boundaries. */
  edge: string;
  ink: string;
  muted: string;
  /** Marks, icons, focus and borders only; never small text. */
  accent: string;
  /** The accent mixed into the page: main buttons, chosen chips. */
  accentSoft: string;
  /** Icons drawn on the accent. */
  onAccent: string;
  /** Calm warnings and errors: ink, with an icon (Dinlipi has no alarm colours). */
  near: string;
  over: string;
  moods: readonly string[];
}

/** a over b at `t` (0…1), both #rrggbb. */
export function mix(a: string, b: string, t: number): string {
  const n = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  const out = [0, 1, 2].map((i) => Math.round(n(a, i) * t + n(b, i) * (1 - t)));
  return `#${out.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

export function colorsFor(palette: Palette, dark: boolean, dream = false): Colors {
  const g = dream ? DREAM : PALETTES[palette];
  const i = dark ? 1 : 0;
  const pick = (p: Pair) => p[i];
  return {
    bg: pick(g.bg),
    surface: pick(g.surface),
    raised: mix(pick(g.ink), pick(g.surface), 0.07),
    line: pick(g.line),
    edge: pick(g.muted),
    ink: pick(g.ink),
    muted: pick(g.muted),
    accent: pick(g.accent),
    accentSoft: mix(pick(g.accent), pick(g.bg), 0.2),
    onAccent: pick(g.bg),
    near: pick(g.ink),
    over: pick(g.ink),
    moods: FEELING_COLORS.map(pick),
  };
}

export const moodColor = (c: Colors, m: Feeling) => c.moods[m]!;

/** Figtree for the few controls: one font per weight (Android can't pick a weight). */
export const FONTS = {
  regular: "Figtree_400Regular",
  medium: "Figtree_500Medium",
  semibold: "Figtree_600SemiBold",
  bold: "Figtree_700Bold",
  extrabold: "Figtree_700Bold",
  mono: "monospace",
  monoBold: "monospace",
} as const;
export type FontWeight = Exclude<keyof typeof FONTS, "mono" | "monoBold">;

/** The writing font (and the date line, headings). */
export const PAGE_FONTS: Record<
  PageFont,
  { family: string; name: string; note: string; scale: number }
> = {
  literata: { family: "Literata_400Regular", name: "Literata", note: "Bookish, steady", scale: 1 },
  fraunces: {
    family: "Fraunces_400Regular",
    name: "Fraunces",
    note: "Soft, a little playful",
    scale: 1,
  },
  lora: { family: "Lora_400Regular", name: "Lora", note: "Gentle calligraphic curves", scale: 1 },
  shantell: {
    family: "ShantellSans_400Regular",
    name: "Shantell Sans",
    note: "Like your own handwriting",
    scale: 0.95,
  },
  figtree: {
    family: "Figtree_400Regular",
    name: "Figtree",
    note: "Clean, friendly, modern",
    scale: 1,
  },
};

/** Writing sizes: Small 17, Medium 19, Large 21 (tokens.css). */
export const TEXT_SIZES: Record<TextSize, { name: string; px: number }> = {
  s: { name: "Small", px: 17 },
  m: { name: "Medium", px: 19 },
  l: { name: "Large", px: 21 },
};

/** Translucent version of a #rrggbb colour. */
export function alpha(hex: string, a: number): string {
  const n = Math.round(Math.max(0, Math.min(1, a)) * 255);
  return `${hex}${n.toString(16).padStart(2, "0")}`;
}
