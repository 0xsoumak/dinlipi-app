-- Three writing fonts: Lora (the default), Shantell Sans and Figtree. Pages set
-- in Literata or Fraunces move to Lora before the narrower CHECK goes on.
UPDATE `settings` SET `font` = 'lora' WHERE `font` NOT IN ('lora', 'shantell', 'figtree');--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_settings` (
	`user_id` text PRIMARY KEY NOT NULL,
	`timezone` text DEFAULT 'Asia/Kolkata' NOT NULL,
	`palette` text DEFAULT 'paper' NOT NULL,
	`mode` text DEFAULT 'auto' NOT NULL,
	`font` text DEFAULT 'lora' NOT NULL,
	`text_size` text DEFAULT 'm' NOT NULL,
	`auto_lock_seconds` integer DEFAULT 60 NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "settings_palette" CHECK("__new_settings"."palette" IN ('paper', 'stone', 'dusk', 'cocoa')),
	CONSTRAINT "settings_mode" CHECK("__new_settings"."mode" IN ('auto', 'light', 'dark')),
	CONSTRAINT "settings_font" CHECK("__new_settings"."font" IN ('lora', 'shantell', 'figtree')),
	CONSTRAINT "settings_text_size" CHECK("__new_settings"."text_size" IN ('s', 'm', 'l')),
	CONSTRAINT "settings_auto_lock" CHECK("__new_settings"."auto_lock_seconds" IN (0, 30, 60, 300))
);
--> statement-breakpoint
INSERT INTO `__new_settings`("user_id", "timezone", "palette", "mode", "font", "text_size", "auto_lock_seconds", "updated_at") SELECT "user_id", "timezone", "palette", "mode", "font", "text_size", "auto_lock_seconds", "updated_at" FROM `settings`;--> statement-breakpoint
DROP TABLE `settings`;--> statement-breakpoint
ALTER TABLE `__new_settings` RENAME TO `settings`;--> statement-breakpoint
PRAGMA foreign_keys=ON;