// pnpm dinlipi:seed-dev [--reset] [--email test@dinlipi.app]
//
// Fills the dev user with about two years of sample entries and dreams.
// Touches ONLY the dev user: refuses an email that belongs to a real user,
// and every delete is also scoped to is_dev = 1 in SQL. Never exposed via the API.
//
//   (no flag)  seed if the dev user has no entries yet
//   --reset    wipe the dev user's entries and settings and seed again (auth rows kept)
import { newId } from "@dinlipi/db";
import { DEV_EMAIL, buildDevSeedSql, generateDevData } from "@dinlipi/db/seed";
import { DEFAULT_TIMEZONE, todayLocal } from "@dinlipi/shared";
import { cliArgs, fail } from "./lib/cli.ts";
import { d1ExecFile, d1Query, requireMigrated } from "./lib/wrangler.ts";

const args = cliArgs({
  reset: { type: "boolean", default: false },
  email: { type: "string", default: DEV_EMAIL },
});
const email = args.email.trim().toLowerCase();

requireMigrated();

const [user] = d1Query<{ id: string; is_dev: number }>(
  `SELECT id, is_dev FROM users WHERE email = '${email.replace(/'/g, "''")}'`,
);
if (user && user.is_dev !== 1) {
  fail(`${email} is a real (non-dev) user. seed-dev only ever touches the dev user.`);
}

if (user && !args.reset) {
  const [{ n } = { n: 0 }] = d1Query<{ n: number }>(
    `SELECT count(*) AS n FROM entries WHERE user_id = '${user.id}'`,
  );
  if (n > 0) fail(`The dev user already has ${n} entries. Pass --reset to wipe and re-seed.`);
}

const userId = user?.id ?? newId("usr");
const data = generateDevData({ today: todayLocal(DEFAULT_TIMEZONE) });
const sql = buildDevSeedSql({
  userId,
  email,
  userExists: Boolean(user),
  data,
  now: new Date().toISOString(),
});

d1ExecFile(sql);

const dreams = data.entries.filter((e) => e.kind === "dream").length;
console.log(
  `✓ Seeded ${email}: ${data.entries.length} entries (${dreams} dreams).` +
    (user
      ? ""
      : "\n  New dev user created without a PIN/authenticator; set them with dinlipi:create-user (Phase 3)."),
);
