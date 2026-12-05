// The look: palette, light or dark, writing font and size. Kept on the
// account (settings) so every device matches, and in localStorage so the page
// opens in the right look before anything loads.
import {
  DEFAULT_LOOK,
  PAGE_FONTS,
  PALETTES,
  COLOR_MODES,
  TEXT_SIZES,
  type ColorMode,
  type PageFont,
  type Palette,
  type TextSize,
} from "@dinlipi/shared";
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { readJson, writeJson } from "./storage";

export interface Look {
  palette: Palette;
  mode: ColorMode;
  font: PageFont;
  textSize: TextSize;
}

const KEY = "dinlipi:look";

/** The page colour of each palette, light and dark (tokens.css), for the browser bar. */
export const PALETTE_INFO: Record<Palette, { name: string; light: string[]; dark: string[] }> = {
  paper: {
    name: "Paper",
    light: ["#f7f4ee", "#38342e", "#6c876b"],
    dark: ["#1f1d1a", "#e4ded4", "#a0b69d"],
  },
  stone: {
    name: "Stone",
    light: ["#eef0ec", "#2f3532", "#5b7c84"],
    dark: ["#1b1e1c", "#dde3de", "#93b3b9"],
  },
  dusk: {
    name: "Dusk",
    light: ["#f3f0f2", "#3a3440", "#86709a"],
    dark: ["#1e1b20", "#e4dee7", "#b6a1c2"],
  },
  cocoa: {
    name: "Cocoa",
    light: ["#faf6f2", "#3b2e26", "#8b5a3c"],
    dark: ["#1f1915", "#ebe0d6", "#c99572"],
  },
};
const DREAM_BG = ["#e8e7f0", "#15162a"] as const;

export const FONT_INFO: Record<PageFont, { name: string; note: string; family: string }> = {
  literata: {
    name: "Literata",
    note: "Bookish, steady",
    family: '"Literata Variable", Georgia, serif',
  },
  fraunces: {
    name: "Fraunces",
    note: "Soft, a little playful",
    family: '"Fraunces Variable", Georgia, serif',
  },
  lora: {
    name: "Lora",
    note: "Gentle calligraphic curves",
    family: '"Lora Variable", Georgia, serif',
  },
  shantell: {
    name: "Shantell Sans",
    note: "Like your own handwriting",
    family: '"Shantell Sans Variable", system-ui, sans-serif',
  },
  figtree: {
    name: "Figtree",
    note: "Clean, friendly, modern",
    family: '"Figtree Variable", system-ui, sans-serif',
  },
};
export const SIZE_NAMES: Record<TextSize, string> = { s: "Small", m: "Medium", l: "Large" };
export const MODE_NAMES: Record<ColorMode, string> = { auto: "Auto", light: "Light", dark: "Dark" };

function clean(raw: Partial<Look> | null): Look {
  const pick = <T extends string>(list: readonly T[], v: unknown, d: T): T =>
    list.includes(v as T) ? (v as T) : d;
  return {
    palette: pick(PALETTES, raw?.palette, DEFAULT_LOOK.palette),
    mode: pick(COLOR_MODES, raw?.mode, DEFAULT_LOOK.mode),
    font: pick(PAGE_FONTS, raw?.font, DEFAULT_LOOK.font),
    textSize: pick(TEXT_SIZES, raw?.textSize, DEFAULT_LOOK.textSize),
  };
}

/**
 * Runs inline in <head> before first paint, so the saved look applies
 * without a flash. Keep in step with `applyLook`.
 */
export const LOOK_BOOT_SCRIPT = `try{var l=JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})||"{}"),r=document.documentElement;r.dataset.pal=l.palette||"paper";if(l.mode==="light"||l.mode==="dark")r.dataset.theme=l.mode;if(l.font)r.dataset.font=l.font;if(l.textSize)r.dataset.size=l.textSize}catch(e){}`;

const darkQuery = () =>
  typeof window === "undefined" ? null : window.matchMedia("(prefers-color-scheme: dark)");

/** Whether the page is dark right now (the mode, or the device when Auto). */
export function useIsDark(mode: ColorMode): boolean {
  const deviceDark = useSyncExternalStore(
    (cb) => {
      const q = darkQuery();
      q?.addEventListener("change", cb);
      return () => q?.removeEventListener("change", cb);
    },
    () => darkQuery()?.matches ?? false,
    () => false,
  );
  return mode === "auto" ? deviceDark : mode === "dark";
}

function applyLook(look: Look, dark: boolean, dream: boolean) {
  const r = document.documentElement;
  r.dataset.pal = look.palette;
  if (look.mode === "auto") delete r.dataset.theme;
  else r.dataset.theme = look.mode;
  r.dataset.font = look.font;
  r.dataset.size = look.textSize;
  if (dream) r.dataset.dream = "";
  else delete r.dataset.dream;
  const bg = dream
    ? DREAM_BG[dark ? 1 : 0]
    : PALETTE_INFO[look.palette][dark ? "dark" : "light"][0]!;
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    meta.content = bg;
    meta.removeAttribute("media");
  }
}

interface LookContextValue {
  look: Look;
  dark: boolean;
  /** Change the look on this device; `onChange` (the shell) saves it to the account. */
  setLook: (patch: Partial<Look>, opts?: { save?: boolean }) => void;
  /** Dream mode: the page at night, while writing or reading a dream. */
  setDream: (on: boolean) => void;
  onChange: (fn: ((patch: Partial<Look>) => void) | null) => void;
}

const LookContext = createContext<LookContextValue | null>(null);

export function LookProvider({ children }: { children: ReactNode }) {
  const [look, setState] = useState<Look>(() => clean(readJson<Partial<Look>>(KEY)));
  const [dream, setDream] = useState(false);
  const listener = useRef<((p: Partial<Look>) => void) | null>(null);
  const dark = useIsDark(look.mode);

  useEffect(() => applyLook(look, dark, dream), [look, dark, dream]);
  useEffect(() => void writeJson(KEY, look), [look]);

  const setLook = useCallback((patch: Partial<Look>, { save = true }: { save?: boolean } = {}) => {
    setState((l) => clean({ ...l, ...patch }));
    if (save) listener.current?.(patch);
  }, []);
  const onChange = useCallback((fn: ((p: Partial<Look>) => void) | null) => {
    listener.current = fn;
  }, []);

  const value = useMemo(
    () => ({ look, dark, setLook, setDream, onChange }),
    [look, dark, setLook, onChange],
  );
  return <LookContext value={value}>{children}</LookContext>;
}

export function useLook(): LookContextValue {
  const ctx = use(LookContext);
  if (!ctx) throw new Error("useLook must be used inside <LookProvider>");
  return ctx;
}

/** Dream mode while `on`; back to the palette when the screen closes. */
export function useDreamMode(on: boolean) {
  const { setDream } = useLook();
  useEffect(() => {
    setDream(on);
    return () => setDream(false);
  }, [on, setDream]);
}
