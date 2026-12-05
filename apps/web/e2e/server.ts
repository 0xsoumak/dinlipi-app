// Playwright's web server: the real Worker (API + the built web app as
// static assets) on a throwaway local D1, so e2e runs never touch the real
// database (which `pnpm dev` uses) or apps/api/.dev.vars.
//
//   1. apps/web/.e2e/  — fresh each run: wrangler.json, .dev.vars, D1 state
//   2. migrations, then the writer in e2e/fixtures.ts with years of sample pages
//   3. wrangler dev on PORT
//
// Needs `pnpm --filter @dinlipi/web build` first (Playwright's webServer does it).
import { encryptTotpSecret, hashPin, newSecrets, SECRET_NAMES } from "@dinlipi/api/auth-core";
import { buildDevSeedSql, generateDevData, sqlValue } from "@dinlipi/db/seed";
import { newId, todayLocal } from "@dinlipi/shared";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PORT, WRITER } from "./fixtures";

const WEB_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const API_DIR = resolve(WEB_DIR, "../api");
const DB_DIR = resolve(WEB_DIR, "../../packages/db");
const DIR = join(WEB_DIR, ".e2e");
const STATE = join(DIR, "state");
const ASSETS = join(WEB_DIR, "build/client");
/** Days of sample pages: three years by default. */
const DAYS = Number(process.env.E2E_DAYS ?? 1100);
/** Each sample page this many times (a few hours apart), for a performance run. */
const COPIES = Number(process.env.E2E_COPIES ?? 1);

const WRANGLER = join(
  dirname(createRequire(join(API_DIR, "package.json")).resolve("wrangler/package.json")),
  "bin/wrangler.js",
);

if (!existsSync(join(ASSETS, "index.html"))) {
  console.error("No web build. Run `pnpm --filter @dinlipi/web build` first.");
  process.exit(1);
}

rmSync(DIR, { recursive: true, force: true });
mkdirSync(DIR, { recursive: true });

const rel = (p: string) => relative(DIR, p).replaceAll("\\", "/");
writeFileSync(
  join(DIR, "wrangler.json"),
  JSON.stringify(
    {
      name: "dinlipi-e2e",
      main: rel(join(API_DIR, "src/index.ts")),
      compatibility_date: "2026-11-01",
      compatibility_flags: ["nodejs_compat"],
      assets: {
        directory: rel(ASSETS),
        not_found_handling: "single-page-application",
        run_worker_first: ["/api/*"],
      },
      d1_databases: [
        {
          binding: "DB",
          database_name: "dinlipi",
          database_id: "00000000-0000-0000-0000-00000000e2e0",
          migrations_dir: rel(join(DB_DIR, "migrations")),
        },
      ],
    },
    null,
    2,
  ),
);
const secrets = newSecrets();
writeFileSync(join(DIR, ".dev.vars"), SECRET_NAMES.map((k) => `${k}=${secrets[k]}`).join("\n"));

function wrangler(args: string[]) {
  const r = spawnSync(
    process.execPath,
    [WRANGLER, ...args, "--config", "wrangler.json", "--persist-to", STATE],
    { cwd: DIR, encoding: "utf8", env: { ...process.env, CI: "1" } },
  );
  if (r.status !== 0) {
    process.stderr.write(r.stdout + r.stderr);
    process.exit(1);
  }
}

const now = new Date().toISOString();
const id = newId("usr");
const data = generateDevData({ today: todayLocal(), days: DAYS });
const sample = [...data.entries];
for (let n = 1; n < COPIES; n++) {
  for (const e of sample) {
    const at = new Date(Date.parse(e.writtenAt) - n * 3_600_000).toISOString();
    data.entries.push({ ...e, id: `${e.id}_${n}`, writtenAt: at, createdAt: at, updatedAt: at });
  }
}
const sql = [
  buildDevSeedSql({ userId: id, email: WRITER.email, userExists: false, data, now }),
  `UPDATE users SET pin_hash = ${sqlValue(await hashPin(secrets.PIN_PEPPER, id, WRITER.pin))}, ` +
    `totp_secret_enc = ${sqlValue(await encryptTotpSecret(secrets.TOTP_ENC_KEY, id, WRITER.totpSecret))} ` +
    `WHERE id = ${sqlValue(id)};`,
].join("\n");
writeFileSync(join(DIR, "seed.sql"), sql);
console.warn(`e2e: ${data.entries.length} sample pages over ${DAYS} days`);

wrangler(["d1", "migrations", "apply", "dinlipi", "--local"]);
wrangler(["d1", "execute", "dinlipi", "--local", "--yes", "--file", "seed.sql"]);

const dev = spawn(
  process.execPath,
  [
    WRANGLER,
    "dev",
    "--config",
    "wrangler.json",
    "--persist-to",
    STATE,
    "--port",
    String(PORT),
    "--ip",
    "127.0.0.1",
  ],
  { cwd: DIR, stdio: "inherit", env: { ...process.env, CI: "1" } },
);
const stop = () => dev.kill();
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
process.on("exit", stop);
dev.on("exit", (code) => process.exit(code ?? 0));
