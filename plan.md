# Dinlipi — Build plan

A quiet, private place to put thoughts down. One web app, one Android app, one Cloudflare backend.
Dinlipi (দিনলিপি) means "diary", literally "writing of the day". Built on the Kharcha architecture (`architecture.md`), trimmed for a journal.
The look and behaviour were settled in a single-file prototype, removed after Phase 0; read it with `git show 1f36564:prototype/index.html`.

Progress: `[x]` done, `[ ]` to do, `[~]` in progress.

---

## Product rules

These came out of the prototype. Every phase keeps them.

- **Writing takes zero steps.** The app opens on a blank page with the cursor ready. No type, title or feeling to choose first.
- **Nothing is ever lost.** Drafts save on every keystroke, on the device, before any network call. Deletes can be undone.
- **No pressure.** No streaks, goals, "x of 31 days", outlined "skipped" days, scores, reminders or notifications.
- **A journal, not Notion.** No titles, folders, tags, headings, tables or checkboxes. An entry is text, a time, and optionally a feeling and a type.
- **Defaults over settings.** Settings cover only the look: palette, light/dark, font, text size.
- **Calm and accessible.** Body text at least 4.5:1 contrast, 44px touch targets, motion off when the device asks for reduced motion.

## Features (from the prototype)

| Feature | Behaviour |
|---|---|
| Write | Blank page, gentle rotating prompt, controls fade while typing, "Put it down" (Ctrl+Enter) files the entry and clears the page |
| Feeling | Asked *after* putting an entry down, on a small card that fades on its own. Five drawn faces: Heavy, Low, Okay, Good, Bright. Optional, editable later |
| Dreams | Moon toggle by the date (nudged before 11am). Dream mode tints the page at night colours. Dreams marked in the calendar, with a dreams-only filter |
| Calendar (primary look-back) | Month view of faces; Year view of coloured dots for a bird's-eye view across years; year jump. Mixed days show lowest and highest feeling, never an average |
| Filters | Tap a face in the legend to show only those days; dreams only; both combine |
| On this day | Entries from the same date in earlier years, under the current month |
| Random old page | Opens a random entry older than a month, within the current filter |
| Search | Plain-text search across everything, with highlights |
| Read and edit | Entry shows formatted; tap to edit in place; empty entries are removed with Undo |
| Markdown (light) | Lists (auto-continued on Enter), links, bare URLs, bold, italic, quotes |
| Look | 4 palettes (Paper, Stone, Dusk, Cocoa) × light/dark, 5 writing fonts (Literata, Fraunces, Lora, Shantell Sans, Figtree), 3 sizes. Interface text is Figtree; the date line uses the writing font |

---

## Phase 0 — Lock the design

- [x] Web prototype with all features above (in commit `1f36564`, then removed)
- [ ] Use it for a few days on laptop and phone; note friction
- [x] Choose the final default palette, font and text size: Paper · Literata · Medium (19px)
- [x] Choose the app's name: **Dinlipi** (দিনলিপি, "diary"): `@dinlipi/*`, `pnpm dinlipi:*`
- [x] Export the look → `packages/config/tailwind/tokens.css` (every palette, dream mode, fonts and sizes; contrast checked)
- [x] Draw the final faces, moon and app icon as standalone SVGs (`packages/config/icons/`)

**Done when:** tokens and icons are committed and the name is chosen.

## Phase 1 — Scaffold

- [x] Monorepo from the Kharcha template: pnpm workspaces + Turborepo, TypeScript, Node ≥ 24
- [x] `apps/api`, `apps/web`, `apps/mobile`, `packages/shared`, `packages/db`, `packages/api-client`, `packages/config`
- [x] Drop what a journal doesn't need: `packages/charts`, d3, budgets, cycles, CSV, "Describe it"
- [x] ESLint, Prettier, Husky + commitlint, changelog script
- [x] CI skeleton (format, lint, typecheck, test, build, bundle size)
- [x] Rewrite `architecture.md` for the journal (replace Kharcha's copy)
- [ ] First push to GitHub, and see CI pass there

**Done when:** `pnpm build` and CI pass on an empty app.

## Phase 2 — Data and shared foundations

- [x] Create the D1 database `dinlipi` and bind it as `DB` in `apps/api/wrangler.toml`
- [x] Zod schemas in `packages/shared`: entry, feeling (0–4 or null), kind (`thought` / `dream`), settings
- [x] Date helpers: local day key in the user's timezone, "on this day", month and year grids
- [x] Markdown renderer (the prototype's small one) with tests, including HTML escaping
- [x] Drizzle schema and first migration:

| Table | Key columns |
|---|---|
| `entries` | id, user_id, body, kind (thought/dream), mood (0–4, null), local_date (YYYY-MM-DD, for the calendar), written_at, created_at, updated_at, deleted_at |
| `settings` | user_id, timezone, palette, mode, font, text_size, auto_lock_seconds (0/30/60/300, default 60, as in Kharcha), updated_at |
| auth tables | `users`, `devices`, `sessions`, `backup_codes`, `challenges`, `auth_attempts`, as in Kharcha |

- [x] Indexes: `entries (user_id, local_date) WHERE deleted_at IS NULL`, `entries (user_id, kind, local_date)`, `entries (deleted_at)` for the purge
- [x] ~~Full-text search with FTS5~~ dropped. Search: plain `LIKE` over the user's live entries, highlights added in JS. Not FTS5: D1 can't export a database that holds a virtual table, which would break backups. Fast enough for one person's journal; revisit (or use Vectorize) if it ever isn't
- [x] Dev seed: about two years of realistic sample entries and dreams (the prototype's generator), dev user only

**Done when:** migrations apply to D1 and the dev user has seeded data.

## Phase 3 — Auth (same as Kharcha)

Ported from Kharcha as-is (`architecture.md` §9); only names change (the CSRF header `X-Kharcha` becomes the journal's own name).

**Factors and flows**
- [x] Email → authenticator code (TOTP, any RFC 6238 app such as Ente Auth) on new or untrusted devices → 6-digit PIN on every sign-in
- [x] Trusted device on web: "Welcome back" → PIN only
- [x] Trusted device on Android: fingerprint on app open and after the auto-lock time in the background, "Use PIN" as fallback (checked server-side)
- [x] Forgot PIN: authenticator code → new PIN
- [x] Lost authenticator: one backup code → sign in → re-link a new authenticator
- [x] Lost everything: `reset-auth` from the CLI

**Limits**
- [x] 5 wrong PINs → device loses trust; 5 wrong authenticator codes in 15 min → 15-minute cooldown; per-IP throttling on all auth endpoints
- [x] Responses never reveal whether an email exists

**Secrets and sessions**
- [x] PIN as `HMAC-SHA256(PIN_PEPPER, user_id ‖ pin)`; TOTP secret AES-GCM encrypted; device, session and challenge tokens stored only as HMACs; backup codes hashed, single-use
- [x] Web: `HttpOnly; Secure; SameSite=Strict` cookies on `/api`, 30 min idle / 12 h absolute, custom header on mutating requests
- [x] Android: bearer token in `expo-secure-store`, 30-day session behind the fingerprint/PIN lock
- [x] Device trust 180 days, refreshed on use; revoking a device ends its sessions immediately

**API** (same paths as Kharcha)
- [x] `/auth/start`, `/auth/totp`, `/auth/backup-code`, `/auth/pin`, `/auth/pin/reset`, `/auth/logout`, `/auth/me`
- [x] `/devices`, `/security/pin`, `/security/backup-codes`, `/security/totp/relink` (+ `/confirm`)

**CLI**
- [x] `secrets` (with `--local` until the first deploy), `create-user` (PIN, authenticator QR, confirm one code, 8 backup codes), `seed-dev`, `reset-auth`
- [x] Single owner: no public sign-up; real user and dev user (with the DEV badge) in one database

**Tests**
- [x] Kharcha's auth and lockout tests ported, plus user scoping for devices and settings (entry scoping is tested with the entry routes in Phase 4)

- [x] `/settings` (GET, PATCH) brought forward from Phase 4, since `/auth/me` returns the settings
- [x] Create the real user (`pnpm dinlipi:create-user`). The dev user isn't used: its sample data was removed from D1 on 2026-12-05; `seed-dev` stays for tests and later use

**Done when:** you can sign in as the real and dev users, on a new device and a trusted one, and every lockout behaves as in Kharcha.

## Phase 4 — API

| Method | Path | Purpose |
|---|---|---|
| GET | `/entries?from=&to=&kind=&mood=` | Entries in a date range, filtered |
| GET | `/entries/:id` | One entry |
| POST | `/entries` | Create (client sends its own id, so a retried save never duplicates) |
| PATCH | `/entries/:id` | Edit body, mood or kind |
| DELETE | `/entries/:id` | Soft delete |
| POST | `/entries/:id/restore` | Undo |
| GET | `/calendar/month?month=` | Per day: count, lowest and highest feeling, has a dream |
| GET | `/calendar/year?year=&kind=&mood=` | Same per day for a whole year, in one small response |
| GET | `/calendar/years` | Years that have entries |
| GET | `/entries/on-this-day` | Same date in earlier years |
| GET | `/entries/random?kind=&mood=` | One random entry at least 30 days old |
| GET | `/search?q=` | Plain-text search (`LIKE`), highlighted in JS, paginated |
| GET / PATCH | `/settings` | Look and timezone (built in Phase 3) |
| GET | `/export` | Every entry as JSON; the device builds the Markdown zip (one file per day) with `exportZip` from `@dinlipi/shared`, so the Worker stays under its 10 ms CPU limit |

- [x] All inputs and outputs validated with shared Zod schemas; every query scoped to the user
- [x] Calendar aggregation done in SQL, not in JS
- [x] Daily maintenance cron: purge entries soft-deleted more than 30 days ago, expired sessions

**Done when:** API tests pass on Node SQLite with the real migrations.

## Phase 5 — Web app

- [x] React Router SPA, Tailwind v4 on the locked tokens (Base UI and Motion turned out unneeded: native popover and the prototype's CSS animations)
- [x] Write screen: local draft (autosave on every keystroke), sync on "Put it down", retry quietly when offline, never clear the page until the save is confirmed or queued
- [x] Feeling card after saving; dream toggle and dream mode
- [x] Calendar: month and year views, filters by feeling and dreams, year jump, On this day, random old page
- [x] Search view
- [x] Read and edit with Markdown, Undo for delete and for emptied entries
- [x] Settings panel (look only), plus a separate Security page as in Kharcha: trusted devices (revoke), change PIN, backup codes, re-link authenticator, sign out
- [x] Installable: manifest, icons (SVG + PNG 192/512 + Apple touch icon), service worker for the app shell
- [x] Sign-in screens ported from Kharcha

**Done when:** everything the prototype does works against the real API.

## Phase 6 — Deploy

- [x] One Worker serving the web build and `/api/*`, on `workers.dev`
- [x] CI/CD: checks → D1 migrations → deploy → smoke test (Kharcha's `ci-cd.yml`)
- [x] Security headers and CSP as in Kharcha
- [x] `docs/deploy.md` runbook; D1 Time Travel and manual encrypted backups

**Done when:** you are writing real entries on the deployed site.

## Phase 7 — Android app

- [x] Expo + Expo Router on the same tokens (`theme.ts`, kept equal to `tokens.css` by a test)
- [x] Opens straight to the write screen; keyboard never covers "Put it down"
- [x] Bottom navigation (Write, Calendar, settings) within thumb reach
- [x] Local draft storage; queued saves when offline
- [x] Calendar with swipe between months
- [x] Sign-in, fingerprint lock with "Use PIN" fallback, auto-lock after time in the background, secure token storage, screenshots and recents blocked, Security settings (all from Kharcha)
- [x] EAS Build (APK) and EAS Update, chained after the web deploy

**Done when:** the APK is installed on your phone and is the app you reach for. *(Built and bundling; the first APK needs `eas init` and the project id in `app.config.ts`, see docs/deploy.md.)*

## Phase 8 — Hardening

- [x] Accessibility pass with axe on every screen (light and dark); keyboard use throughout
- [x] Bundle size budget, empty states, error and retry states (the web opens the last account's pages when offline)
- [x] Playwright tests: write → put down → feeling → calendar → edit → undo
- [x] Performance check with a few thousand entries (Year view, search): ≈4,000 pages, about a second. Found and fixed On this day going over D1's 100 bound values

---

## Later (not planned yet)

| Idea | Note |
|---|---|
| AI search by meaning | Workers AI embeddings + Vectorize; stays in your Cloudflare account. The base for dream threads and monthly look-backs if wanted |
| Unsent letters | Second journal type: "Dear…" header, envelope mark in the calendar |
| Voice dump | Speak instead of type; best on Android |
| Encryption | Decide before AI: if the server can't read entries, AI search can't either |
| Paper texture | Very faint, optional |

## Open decisions

| Decision | Recommendation |
|---|---|
| App name | Dinlipi (decided) |
| Final palette, font, size | Paper · Literata · Medium (decided; revisit after living with the prototype) |
| Android only, installed from an EAS link | Yes, as with Kharcha |
| Drafts sync across devices | No: a draft lives on the device it was started on; only finished entries sync |
| Look settings synced or per device | Synced, so phone and laptop feel the same |
