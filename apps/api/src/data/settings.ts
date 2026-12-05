// The user's settings row, with defaults for anything missing, and "today"
// in their timezone.
import { settings, type Db } from "@dinlipi/db";
import {
  DEFAULT_AUTO_LOCK_SECONDS,
  DEFAULT_LOOK,
  DEFAULT_TIMEZONE,
  toLocalDate,
  type AutoLockSeconds,
  type LocalDate,
  type Settings,
} from "@dinlipi/shared";
import { eq } from "drizzle-orm";

export const DEFAULT_SETTINGS: Settings = {
  timezone: DEFAULT_TIMEZONE,
  ...DEFAULT_LOOK,
  autoLockSeconds: DEFAULT_AUTO_LOCK_SECONDS,
};

export async function loadSettings(db: Db, userId: string): Promise<Settings> {
  const s = await db.select().from(settings).where(eq(settings.userId, userId)).get();
  if (!s) return { ...DEFAULT_SETTINGS };
  return {
    timezone: s.timezone,
    palette: s.palette,
    mode: s.mode,
    font: s.font,
    textSize: s.textSize,
    // The CHECK constraint keeps it to one of the options.
    autoLockSeconds: s.autoLockSeconds as AutoLockSeconds,
  };
}

export const localToday = (now: number, s: Pick<Settings, "timezone">): LocalDate =>
  toLocalDate(new Date(now), s.timezone);
