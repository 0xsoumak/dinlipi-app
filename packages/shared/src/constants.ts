// Fixed vocabularies and limits shared by the API, web and Android. Schemas,
// types and the database CHECK constraints are built from these arrays.

/** The five feelings, heaviest first. The stored value (0–4) is the index. */
export const FEELINGS = ["Heavy", "Low", "Okay", "Good", "Bright"] as const;
export type Feeling = 0 | 1 | 2 | 3 | 4;
export const FEELING_VALUES = [0, 1, 2, 3, 4] as const satisfies readonly Feeling[];

/**
 * thought — anything written on the blank page (the default)
 * dream   — marked with the moon; tinted at night, filterable in the calendar
 * A kind is a label, never a folder: everything is one stream.
 */
export const ENTRY_KINDS = ["thought", "dream"] as const;
export type EntryKind = (typeof ENTRY_KINDS)[number];

/* ---------- the look (settings) ---------- */

export const PALETTES = ["paper", "stone", "dusk", "cocoa"] as const;
export type Palette = (typeof PALETTES)[number];

/** auto follows the device. */
export const COLOR_MODES = ["auto", "light", "dark"] as const;
export type ColorMode = (typeof COLOR_MODES)[number];

export const PAGE_FONTS = ["literata", "fraunces", "lora", "shantell", "figtree"] as const;
export type PageFont = (typeof PAGE_FONTS)[number];

export const TEXT_SIZES = ["s", "m", "l"] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

export const DEFAULT_LOOK = {
  palette: "paper",
  mode: "auto",
  font: "literata",
  textSize: "m",
} as const satisfies { palette: Palette; mode: ColorMode; font: PageFont; textSize: TextSize };

/* ---------- auth and devices (as Kharcha) ---------- */

export const DEVICE_PLATFORMS = ["web", "android"] as const;
export type DevicePlatform = (typeof DEVICE_PLATFORMS)[number];

/**
 * Why an auth request failed, so clients can pick the right screen:
 * invalid   — wrong code or PIN (try again)
 * cooldown  — too many attempts; wait until `retryAt`
 * untrusted — this device needs an authenticator code first
 * expired   — the challenge or session ran out; start again
 * mismatch  — a new authenticator's code didn't match while re-linking
 */
export const AUTH_ERROR_REASONS = [
  "invalid",
  "cooldown",
  "untrusted",
  "expired",
  "mismatch",
] as const;

/** Android auto-lock choices, in seconds (0 = immediately). */
export const AUTO_LOCK_OPTIONS = [0, 30, 60, 300] as const;
export type AutoLockSeconds = (typeof AUTO_LOCK_OPTIONS)[number];
export const DEFAULT_AUTO_LOCK_SECONDS: AutoLockSeconds = 60;

export const DEFAULT_TIMEZONE = "Asia/Kolkata";

export const LIMITS = {
  /** Characters in one entry: about 30 pages, far beyond a long night's writing. */
  body: 100_000,
  search: 100,
  email: 254,
  pinLength: 6,
  totpDigits: 6,
  backupCodeCount: 8,
  /** Backup codes are 8 characters, shown as XXXX-XXXX. */
  backupCodeLength: 8,
  pageSizeDefault: 40,
  pageSizeMax: 100,
} as const;

/** "Random old page" only picks entries at least this old. */
export const RANDOM_MIN_AGE_DAYS = 30;
/** Soft-deleted entries are purged after this many days. */
export const PURGE_AFTER_DAYS = 30;
