// The look on this phone: palette, light or dark, writing font and size. Kept
// on the account like the web (the account's look wins at launch, changes are
// saved back) and in the secure store so the app opens in the right look.
// Dream mode tints the page at night while writing or reading a dream.
import {
  COLOR_MODES,
  DEFAULT_LOOK,
  PAGE_FONTS as FONT_IDS,
  PALETTES as PALETTE_IDS,
  TEXT_SIZES as SIZE_IDS,
  type ColorMode,
  type PageFont,
  type Palette,
  type TextSize,
} from "@dinlipi/shared";
import * as SecureStore from "expo-secure-store";
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useColorScheme } from "react-native";
import { colorsFor, PAGE_FONTS, TEXT_SIZES, type Colors } from "./theme";

export interface Look {
  palette: Palette;
  mode: ColorMode;
  font: PageFont;
  textSize: TextSize;
}

const KEY = "dl_look";

function clean(raw: Partial<Look> | null): Look {
  const pick = <T extends string>(list: readonly T[], v: unknown, d: T): T =>
    list.includes(v as T) ? (v as T) : d;
  return {
    palette: pick(PALETTE_IDS, raw?.palette, DEFAULT_LOOK.palette),
    mode: pick(COLOR_MODES, raw?.mode, DEFAULT_LOOK.mode),
    font: pick(FONT_IDS, raw?.font, DEFAULT_LOOK.font),
    textSize: pick(SIZE_IDS, raw?.textSize, DEFAULT_LOOK.textSize),
  };
}

/** Read once at launch, before the first screen, so there's no flash of the default look. */
export async function loadPrefs(): Promise<Look> {
  try {
    return clean(JSON.parse((await SecureStore.getItemAsync(KEY)) ?? "null") as Partial<Look>);
  } catch {
    return clean(null);
  }
}

interface PrefsValue {
  look: Look;
  dark: boolean;
  colors: Colors;
  /** The writing font family and size (dp). */
  page: { family: string; size: number };
  setLook: (patch: Partial<Look>, opts?: { save?: boolean }) => void;
  setDream: (on: boolean) => void;
  /** The signed-in layout saves look changes to the account through this. */
  onChange: (fn: ((patch: Partial<Look>) => void) | null) => void;
}

const PrefsContext = createContext<PrefsValue | null>(null);

export function PrefsProvider({ initial, children }: { initial: Look; children: ReactNode }) {
  const [look, setState] = useState(initial);
  const [dream, setDream] = useState(false);
  const scheme = useColorScheme();
  const listener = useRef<((p: Partial<Look>) => void) | null>(null);
  const dark = look.mode === "auto" ? scheme === "dark" : look.mode === "dark";

  useEffect(() => {
    void SecureStore.setItemAsync(KEY, JSON.stringify(look)).catch(() => {});
  }, [look]);

  const setLook = useCallback((patch: Partial<Look>, { save = true } = {}) => {
    setState((l) => clean({ ...l, ...patch }));
    if (save) listener.current?.(patch);
  }, []);
  const onChange = useCallback((fn: ((p: Partial<Look>) => void) | null) => {
    listener.current = fn;
  }, []);

  const value = useMemo(() => {
    const font = PAGE_FONTS[look.font];
    return {
      look,
      dark,
      colors: colorsFor(look.palette, dark, dream),
      page: { family: font.family, size: Math.round(TEXT_SIZES[look.textSize].px * font.scale) },
      setLook,
      setDream,
      onChange,
    };
  }, [look, dark, dream, setLook, onChange]);
  return <PrefsContext value={value}>{children}</PrefsContext>;
}

export function usePrefs(): PrefsValue {
  const v = use(PrefsContext);
  if (!v) throw new Error("usePrefs needs <PrefsProvider>");
  return v;
}

export const useColors = () => usePrefs().colors;

/** Dream mode while `on` and the screen is showing. */
export function useDreamMode(on: boolean, focused = true) {
  const { setDream } = usePrefs();
  useEffect(() => {
    setDream(on && focused);
    return () => setDream(false);
  }, [on, focused, setDream]);
}
