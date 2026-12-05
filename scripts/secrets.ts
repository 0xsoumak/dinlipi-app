// pnpm dinlipi:secrets [--local] [--force]
//
// The Worker's three auth secrets (PIN_PEPPER, TOTP_ENC_KEY, TOKEN_HMAC_KEY —
// 32 random bytes each) live in apps/api/.dev.vars, and the deployed Worker
// gets the same values, so `pnpm dev`, the CLI and production all agree.
//
//   (no flag)  create apps/api/.dev.vars if it's missing, then set its values
//              on the deployed Worker. Safe to re-run.
//   --local    only create apps/api/.dev.vars; leave the Worker alone (before
//              the first deploy, so local dev and create-user can work).
//   --force    make new values. Every PIN, authenticator and sign-in made with
//              the old ones stops working (users need `pnpm dinlipi:reset-auth`).
//
// Deploy the Worker once first. Back up .dev.vars in your password manager.
import { newSecrets, SECRET_NAMES } from "@dinlipi/api/auth-core";
import { existsSync, writeFileSync } from "node:fs";
import { cliArgs } from "./lib/cli.ts";
import { DEV_VARS, formatDevVars, loadSecrets } from "./lib/secrets.ts";
import { wranglerSecretPut } from "./lib/wrangler.ts";

const args = cliArgs({
  force: { type: "boolean", default: false },
  local: { type: "boolean", default: false },
});

if (!existsSync(DEV_VARS) || args.force) {
  writeFileSync(DEV_VARS, formatDevVars(newSecrets()), { encoding: "utf8", mode: 0o600 });
  console.log(`✓ Wrote ${args.force ? "new values to " : ""}apps/api/.dev.vars (git-ignored).`);
}

const secrets = loadSecrets();
if (args.local) {
  console.log("Skipped the Worker (--local). Run `pnpm dinlipi:secrets` after the first deploy.");
  console.log("\nKeep a copy of apps/api/.dev.vars in your password manager.");
  process.exit(0);
}
for (const name of SECRET_NAMES) {
  wranglerSecretPut(name, secrets[name]);
  console.log(`✓ Set ${name} on the Worker.`);
}
console.log("\nKeep a copy of apps/api/.dev.vars in your password manager.");
if (args.force) console.log("Existing users need `pnpm dinlipi:reset-auth` to sign in again.");
