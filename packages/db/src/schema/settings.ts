import {
  AUTO_LOCK_OPTIONS,
  COLOR_MODES,
  DEFAULT_AUTO_LOCK_SECONDS,
  DEFAULT_LOOK,
  DEFAULT_TIMEZONE,
  PAGE_FONTS,
  PALETTES,
  TEXT_SIZES,
} from "@dinlipi/shared";
import { sql } from "drizzle-orm";
import { check, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { users } from "./identity";
import { inList, nowIso } from "./util";

/** One row per user. Only the look, the timezone and the Android auto-lock. */
export const settings = sqliteTable(
  "settings",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    timezone: text("timezone").notNull().default(DEFAULT_TIMEZONE),
    palette: text("palette", { enum: PALETTES }).notNull().default(DEFAULT_LOOK.palette),
    mode: text("mode", { enum: COLOR_MODES }).notNull().default(DEFAULT_LOOK.mode),
    font: text("font", { enum: PAGE_FONTS }).notNull().default(DEFAULT_LOOK.font),
    textSize: text("text_size", { enum: TEXT_SIZES }).notNull().default(DEFAULT_LOOK.textSize),
    autoLockSeconds: integer("auto_lock_seconds").notNull().default(DEFAULT_AUTO_LOCK_SECONDS),
    updatedAt: text("updated_at").notNull().default(nowIso),
  },
  (t) => [
    check("settings_palette", inList(t.palette, PALETTES)),
    check("settings_mode", inList(t.mode, COLOR_MODES)),
    check("settings_font", inList(t.font, PAGE_FONTS)),
    check("settings_text_size", inList(t.textSize, TEXT_SIZES)),
    check(
      "settings_auto_lock",
      sql`${t.autoLockSeconds} IN (${sql.raw(AUTO_LOCK_OPTIONS.join(", "))})`,
    ),
  ],
);
