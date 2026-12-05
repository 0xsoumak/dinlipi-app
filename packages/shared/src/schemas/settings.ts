import { z } from "zod";
import { AUTO_LOCK_OPTIONS, COLOR_MODES, PAGE_FONTS, PALETTES, TEXT_SIZES } from "../constants";
import { nonEmpty } from "./common";

export const autoLockSecondsSchema = z
  .int()
  .refine((s) => (AUTO_LOCK_OPTIONS as readonly number[]).includes(s), {
    error: "Pick one of the auto-lock options.",
  });

/** IANA timezone name the runtime knows, e.g. `Asia/Kolkata`. */
export const timezoneSchema = z.string().refine(
  (tz) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  },
  { error: "Unknown timezone." },
);

/** One row per user, synced so phone and laptop look the same. */
export const settingsSchema = z.object({
  timezone: timezoneSchema,
  palette: z.enum(PALETTES),
  mode: z.enum(COLOR_MODES),
  font: z.enum(PAGE_FONTS),
  textSize: z.enum(TEXT_SIZES),
  /** Android app re-locks after this long in the background. */
  autoLockSeconds: autoLockSecondsSchema,
});
export type Settings = z.infer<typeof settingsSchema>;

/** PATCH /settings. */
export const settingsPatchSchema = settingsSchema.partial().refine(nonEmpty, {
  error: "Nothing to change.",
});
export type SettingsPatch = z.input<typeof settingsPatchSchema>;
