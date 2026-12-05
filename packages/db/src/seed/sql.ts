// Turns dev data into one SQL script for `wrangler d1 execute --file`.
//
// Safety: every DELETE is scoped twice, to the dev user's id AND to
// `is_dev = 1`, so even a wrong id can never touch a real user's rows. The
// script that runs this also refuses an email that belongs to a non-dev user.
import type { DevData } from "./dev-data";

type SqlValue = string | number | boolean | null;

export function sqlValue(v: SqlValue): string {
  if (v === null) return "NULL";
  if (typeof v === "boolean") return v ? "1" : "0";
  if (typeof v === "number") {
    if (!Number.isSafeInteger(v)) throw new Error(`Not a safe integer: ${v}`);
    return String(v);
  }
  return `'${v.replace(/'/g, "''")}'`;
}

/** Multi-row INSERTs, chunked to stay well under D1's 100 KB statement limit. */
function insert(table: string, columns: string[], rows: SqlValue[][], chunk = 50): string[] {
  const out: string[] = [];
  for (let i = 0; i < rows.length; i += chunk) {
    const values = rows
      .slice(i, i + chunk)
      .map((r) => `(${r.map(sqlValue).join(", ")})`)
      .join(",\n  ");
    out.push(`INSERT INTO ${table} (${columns.join(", ")}) VALUES\n  ${values};`);
  }
  return out;
}

/** Tables holding the dev user's journal, children first. Auth rows are never touched. */
const DATA_TABLES = ["entries", "settings"] as const;

export interface DevSeedSqlInput {
  userId: string;
  email: string;
  /** False when the dev user doesn't exist yet and should be created (without PIN/TOTP). */
  userExists: boolean;
  data: DevData;
  /** Timestamp for updated_at of the settings row. */
  now: string;
}

/** Wipes the dev user's journal (never auth rows) and inserts `data`. */
export function buildDevSeedSql({ userId, email, userExists, data, now }: DevSeedSqlInput): string {
  const id = sqlValue(userId);
  const devOnly = `user_id = ${id} AND user_id IN (SELECT id FROM users WHERE is_dev = 1)`;
  const stmts: string[] = [];

  if (!userExists) {
    stmts.push(
      `INSERT INTO users (id, email, is_dev, created_at) VALUES (${id}, ${sqlValue(email.toLowerCase())}, 1, ${sqlValue(now)});`,
    );
  }
  for (const table of DATA_TABLES) stmts.push(`DELETE FROM ${table} WHERE ${devOnly};`);

  const s = data.settings;
  stmts.push(
    ...insert(
      "settings",
      [
        "user_id",
        "timezone",
        "palette",
        "mode",
        "font",
        "text_size",
        "auto_lock_seconds",
        "updated_at",
      ],
      [[userId, s.timezone, s.palette, s.mode, s.font, s.textSize, s.autoLockSeconds, now]],
    ),
    ...insert(
      "entries",
      [
        "id",
        "user_id",
        "body",
        "kind",
        "mood",
        "local_date",
        "written_at",
        "created_at",
        "updated_at",
        "deleted_at",
      ],
      data.entries.map((e) => [
        e.id,
        userId,
        e.body,
        e.kind,
        e.mood,
        e.localDate,
        e.writtenAt,
        e.createdAt,
        e.updatedAt,
        e.deletedAt,
      ]),
    ),
  );

  return `-- Dinlipi dev seed for ${email}. Generated; do not edit.\n${stmts.join("\n\n")}\n`;
}
