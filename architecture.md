# Dinlipi — Architecture

Dinlipi (দিনলিপি, "diary") is a quiet, private journal. One web app, one Android app, one Cloudflare backend.
It reuses the Kharcha architecture, trimmed for a journal.
This document covers architecture only. The look is locked in `packages/config/tailwind/tokens.css`
(mirrored for Android in `apps/mobile/src/lib/theme.ts`) and the drawings in `packages/config/icons/`.
The prototype they were locked from, which shows every behaviour, is in git history
(`git show 1f36564:prototype/index.html`). Build progress is tracked in `plan.md`.

---

## 1. Goals and constraints

| Goal | What it means for the architecture |
|---|---|
| Stay on Cloudflare **free tier** | Workers Free: 100,000 requests/day, **10 ms CPU per request**. Static asset requests are free. No paid add-ons, nothing that needs a card on file. |
| Writing takes zero steps | The app opens on a blank page with the cursor ready. Nothing to choose before writing. |
| Nothing is ever lost | Drafts save to the device on every keystroke, before any network call. A save is retried until it is confirmed. Deletes are soft and undoable. |
| No pressure | No streaks, goals, counts of days written, scores, reminders or notifications. Nothing in the data model exists to track habits. |
| Calm and accessible | Body text ≥ 4.5:1 contrast, 44 px touch targets, reduced motion respected, keyboard use throughout. |
| Single owner | No public sign-up. Users are created from the command line. |
| Android only | No iOS. Installed from an EAS build link, no Play Store. |
| Keep it simple | An entry is text, a time, and optionally a feeling and a kind. No titles, folders, tags or rich blocks. Settings cover only the look. |

---

## 2. Scope

### Built (target for v1)
- Blank-page writing with a gentle rotating prompt; "Put it down" (Ctrl+Enter) files the entry
- **Feeling**, asked *after* putting an entry down: Heavy, Low, Okay, Good, Bright (stored 0–4), optional, editable later
- **Dreams**: an entry kind, with dream mode (night tint), a morning nudge and moon marks in the calendar
- **Calendar** as the main way back: month view of faces, year view of dots, filters by feeling and dreams; mixed days show lowest and highest feeling, never an average
- On this day, random old page, plain-text search with highlights
- Read and edit in place, light Markdown (lists, links, bold, italic, quotes)
- Look settings: 4 palettes × light/dark, 5 writing fonts, 3 sizes, synced between devices
- Export: every entry as Markdown, one file per day, in a zip built on the device (a server-side zip of a big journal would pass the Worker's 10 ms CPU limit)
- Auth exactly as Kharcha: email → authenticator code (new devices) → PIN; fingerprint unlock on Android
- Two users in one database: real (`prod`) and dummy-data (`dev`)

### Later (not planned yet)
- Search by meaning (Workers AI embeddings + Vectorize), opt-in
- Unsent letters as a second kind
- Voice entries on Android
- Client-side encryption (decide before any AI feature: if the server can't read entries, AI can't either)

---

## 3. Tech stack

| Layer | Choice |
|---|---|
| Monorepo | pnpm workspaces + Turborepo, Node ≥ 24 |
| Language | TypeScript everywhere |
| API | Hono on Cloudflare Workers |
| Database | Cloudflare D1 + Drizzle ORM |
| Validation | Zod 4 schemas shared by API, web and mobile (`packages/shared`) |
| API client | Hono RPC client (`hc`): end-to-end types, no codegen |
| Data fetching | TanStack Query (web and mobile) |
| Web | React 19 + React Router v8 in **SPA mode** (no SSR), Vite |
| Web UI | Tailwind CSS v4 on the locked tokens, plain CSS animations, the native `popover` for the look panel; fonts self-hosted with Fontsource |
| Mobile | Expo SDK 58 (React Native) + Expo Router |
| Mobile UI | `StyleSheet` on the same tokens as web (`theme.ts`, kept equal to `tokens.css` by a test) + Reanimated |
| Mobile security | `expo-local-authentication` (fingerprint), `expo-secure-store` (tokens), `expo-screen-capture` (hide content in recents, block screenshots) |
| Auth | Custom (no auth library): TOTP + PIN + device trust |
| Mobile builds | EAS Build (APK) + EAS Update (over-the-air JS updates) |
| CI/CD | GitHub Actions (one workflow) |
| Testing | Vitest 5 (one workspace run); API tests on Node's built-in SQLite with the real migrations; Playwright + axe for web (run locally) |
| Repo tooling | ESLint, Prettier, Husky + commitlint (conventional commits), changelog script |

Dropped from Kharcha: `packages/charts` and d3, budgets and cycles, CSV, "Describe it" and the Workers AI binding.

---

## 4. Repository structure

```
dinlipi/
├─ apps/
│  ├─ api/            Hono Worker: API, auth, D1 access, daily maintenance cron;
│  │                  also serves the web build as static assets
│  ├─ web/            React Router v8 SPA (builds to static files)
│  └─ mobile/         Expo Android app
├─ packages/
│  ├─ shared/         Zod schemas, types, constants, date helpers (day keys, month and
│  │                  year grids, on this day), the Markdown renderer
│  ├─ api-client/     Typed Hono RPC client + TanStack Query hooks (web and mobile)
│  ├─ db/             Drizzle schema, migrations, migration check, dev seed
│  └─ config/         tsconfig, eslint, prettier, design tokens (tokens.css), icons (SVG)
├─ scripts/           CLI: secrets, create user, reset auth, seed dev, changelog
├─ .github/workflows/ ci-cd.yml
├─ plan.md            Build plan and progress
├─ turbo.json
└─ pnpm-workspace.yaml
```

---

## 5. Deployment topology

```
                    ┌──────────────────────────────────────────────┐
  Browser ─────────▶│  Worker: dinlipi.<account>.workers.dev       │──▶ D1: dinlipi
                    │   • /*      → static web build (free)        │
  Android app ─────▶│   • /api/*  → Hono API (counts as requests)  │
  (EAS APK)         │   • cron    → daily maintenance              │
                    └──────────────────────────────────────────────┘
```

- **One Worker serves both the web app and the API.** Static files use Workers Static Assets with SPA fallback; only `/api/*` runs Worker code (`run_worker_first = ["/api/*"]`).
- Same origin for web and API: no CORS, simple secure cookies. No custom domain needed.
- The Android app calls the same `/api/*` with bearer tokens.
- Binding: `DB` (D1). Secrets (Worker secrets, never in code or CI): `PIN_PEPPER`, `TOTP_ENC_KEY`, `TOKEN_HMAC_KEY`, created by `pnpm dinlipi:secrets`, which also writes `apps/api/.dev.vars`.
- Static asset headers in `apps/web/public/_headers`; a post-build step (`apps/web/scripts/csp.mjs`) adds a Content-Security-Policy that allows React Router's inline bootstrap scripts by hash. Fonts are self-hosted, so `font-src 'self'` holds.

---

## 6. Environments and users

- **One D1 database** with two users: the real user, and a dev user with about two years of generated entries and dreams. Clients show a **DEV** badge for the dev user.
- Every table carries `user_id`; every query is scoped to the signed-in user.
- **Local development** uses the same remote D1 (`remote = true`); test by signing in as the dev user. Migrations must stay backward-compatible. Automated tests use throwaway databases.
- Scripts (against the remote D1): `pnpm dinlipi:secrets`, `dinlipi:create-user --email … --env prod|dev`, `dinlipi:seed-dev [--reset]` (dev user only, refuses a real email), `dinlipi:reset-auth --email …`, `dinlipi:changelog`.

---

## 7. Data model (D1 / SQLite)

Timestamps are UTC ISO strings. `local_date` is the day the entry belongs to in the user's timezone (`YYYY-MM-DD`), fixed when it is written, so the calendar never shifts when travelling. Enumerations are `CHECK` constraints built from the shared constants.

### Journal

| Table | Key columns |
|---|---|
| `entries` | id (client-generated, so a retried save never duplicates), user_id, body (Markdown text), kind (`thought` / `dream`), mood (0–4 or null), local_date, written_at, created_at, updated_at, deleted_at |
| `settings` | user_id, timezone, palette (paper/stone/dusk/cocoa), mode (auto/light/dark), font (literata/fraunces/lora/shantell/figtree), text_size (s/m/l), auto_lock_seconds (0/30/60/300, default 60), updated_at |

### Identity and security (as Kharcha)

`users`, `devices`, `sessions`, `backup_codes`, `challenges`, `auth_attempts`: the same columns as Kharcha.

### Rules
- **Soft delete:** deleting sets `deleted_at` (powers Undo). Saving an emptied entry deletes it, with Undo. The daily maintenance run purges rows deleted more than 30 days ago.
- **Drafts never touch the server.** A draft lives on the device it was started on; only a finished entry syncs.
- **Feelings are never averaged.** A day's summary is its lowest and highest feeling.

### Indexes
- `entries (user_id, local_date) WHERE deleted_at IS NULL`
- `entries (user_id, kind, local_date)`
- `entries (deleted_at) WHERE deleted_at IS NOT NULL` (purge)
- Auth indexes as Kharcha

### Migrations
Drizzle generates SQL into `packages/db/migrations`; `pnpm db:check` verifies schema and migrations agree. CI applies them with `wrangler d1 migrations apply --remote` before deploying code.

---

## 8. Calendar and look-back

All computed in SQL, never row by row in JS:
- **Month:** per day: entry count, lowest and highest feeling, whether there is a dream
- **Year:** the same per day for a whole year, in one small response (365 rows at most)
- **On this day:** entries with the same month and day in earlier years
- **Random old page:** one random entry older than 30 days, within the current filter
- **Search:** `body LIKE '%…%'` over the user's live entries (the `entries_user_date` index narrows it to one user), newest first, paginated; snippets and highlights cut in JS. Not FTS5: D1 can't export a database that holds a virtual table, so FTS5 would break backups. A few thousand entries are a few MB of text, well inside one query

Date grids, day keys and "on this day" rules live in `packages/shared` so web, mobile and API agree.

---

## 9. Authentication

Ported from Kharcha unchanged; only names change. Summary:

- **Factors:** email; authenticator code (TOTP, RFC 6238, replay-protected) on new or untrusted devices; 6-digit PIN on every sign-in; fingerprint on Android as a local unlock.
- **Flows:** new device (email → code → PIN → trusted); trusted web device ("Welcome back" → PIN); trusted Android device (fingerprint on open and after the auto-lock time, "Use PIN" fallback checked server-side); forgot PIN (code → new PIN); lost authenticator (backup code → re-link); lost everything (`reset-auth` CLI).
- **Limits:** 5 wrong PINs → device loses trust; 5 wrong codes in 15 min → 15-minute cooldown; per-IP throttling; responses never reveal whether an email exists.
- **Secrets:** PIN as `HMAC-SHA256(PIN_PEPPER, user_id ‖ pin)`; TOTP secret AES-GCM encrypted; tokens stored only as HMACs; backup codes hashed, single-use. All CPU-cheap for the 10 ms limit.
- **Sessions:** web cookies `HttpOnly; Secure; SameSite=Strict; Path=/api`, 30 min idle / 12 h absolute; Android bearer token in `expo-secure-store`, 30 days behind the fingerprint/PIN lock. Device trust 180 days, refreshed on use. Mutating requests need the custom header `X-Dinlipi: 1`.

---

## 10. API (Hono, `/api`)

Every route except `/health` and the sign-in steps requires a session.

### Auth and security
Same paths as Kharcha: `/auth/start`, `/auth/totp`, `/auth/backup-code`, `/auth/pin`, `/auth/pin/reset`, `/auth/logout`, `/auth/me`, `/devices`, `/security/pin`, `/security/backup-codes`, `/security/totp/relink` (+ `/confirm`).

### Journal
| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Liveness + D1 check (deploy smoke test) |
| GET | `/entries?from=&to=&kind=&mood=` | Entries in a date range, filtered |
| GET | `/entries/:id` | One entry |
| POST | `/entries` | Create, with the client's id (idempotent) |
| PATCH | `/entries/:id` | Edit body, mood or kind |
| DELETE | `/entries/:id` | Soft delete |
| POST | `/entries/:id/restore` | Undo |
| GET | `/calendar/month?month=` | Per day: count, lowest and highest feeling, has a dream |
| GET | `/calendar/year?year=&kind=&mood=` | The same for a whole year |
| GET | `/calendar/years` | Years that have entries |
| GET | `/entries/on-this-day` | Same date in earlier years |
| GET | `/entries/random?olderThan=30d&kind=&mood=` | One random older entry |
| GET | `/search?q=` | Plain-text search with highlighted snippets, paginated |
| GET / PATCH | `/settings` | Look and timezone |
| GET | `/export` | Every live entry as JSON + the timezone; the device builds the zip |

- All inputs and outputs validated with shared Zod schemas; structured error format.

---

## 11. Web app

- React Router v8 **SPA mode** → static build served by the Worker.
- Routes: `/sign-in`; inside the shell: `/` (write), `/calendar`, `/search`, `/entry/:id`, `/security`. The look panel is a popover on every screen, not a route.
- The calendar keeps its state in the address (`?view=year&m=2026-12&d=2026-12-05&dream=1&mood=3`), so Back from an entry returns to the same view.
- **Write screen:** the draft is saved to `localStorage` on every keystroke (per account). "Put it down" moves it to a local outbox (`packages/api-client/src/pages.ts`, shared with Android) and only then clears the page. The outbox sends in order with the id made on the device, so a retry never writes twice; it retries when the connection returns, when the tab is shown again, and on a slow backoff. A feeling chosen while a page waits travels with it. A page the server refuses goes back onto the draft. Then the feeling card appears.
- The account's timezone follows the device (set quietly when the app opens), so "today", On this day and the export match the writer's day.
- TanStack Query with optimistic edits and Undo; every failed load offers a retry.
- No component or animation library: the prototype's CSS animations as they were, the native `popover` (Escape and click-outside for free) and inline panels on the Security page instead of dialogs. Reduced motion respected.
- Look changes apply at once and are saved to the account; the account's look wins when the app opens, so every device matches.
- Look applied with `data-pal`, `data-theme`, `data-font`, `data-size` on `<html>`, set by a boot script before first paint so there is no flash.
- **Bundle size budget** (`apps/web/scripts/bundle-size.mjs`, in CI): 250 kB gzip total, 100 kB per chunk.
- Installable: manifest, PNG icons rendered from `packages/config/icons/*.svg` by `pnpm --filter @dinlipi/web icons` (sharp), and a service worker (`public/sw.js`) that keeps the app shell and hashed assets; the API is never cached.
- Export: `GET /api/export`, then `exportZip` builds the zip in the browser.

---

## 12. Android app

- Expo + Expo Router; opens straight to the write screen; the keyboard never covers "Put it down".
- Bottom navigation (Write, Calendar, Settings) within thumb reach; swipe between months.
- The same draft and outbox as the web (`createPages` in `packages/api-client/src/pages.ts`), stored as one small file per key in the app's private storage (`apps/mobile/src/lib/pages.ts`). Sends again when the connection returns (NetInfo) and when the app comes back to the front. The phone remembers whose pages it holds, so after a cold start with no connection the write screen opens before `/auth/me` answers; signing out closes the pages (they stay for the next sign-in).
- Screens: Write (tab), Calendar (month of faces, filters, On this day, random old page), Settings (look, security, download), plus Entry (always editable, saves as you type) and Search over the tabs. No Year view on the phone.
- Look: palette, light or dark, writing font, text size in `lib/prefs.tsx`; saved to the account like the web and kept in the secure store so the app opens in the right look. Dream mode tints the screen while writing or reading a dream.
- Export: the same Markdown zip, built on the phone and handed to the share sheet.
- App lock, secure token storage and screenshot blocking as in Kharcha.
- `runtimeVersion: { policy: "fingerprint" }` so over-the-air updates only reach compatible builds.
- API URL via `EXPO_PUBLIC_API_URL`. Distribution: EAS Build APK from the EAS link.

---

## 13. CI/CD (GitHub Actions)

`ci-cd.yml`, one workflow:
1. **Lint, typecheck, test and build** (every PR and push to `main`): install → format check → lint → typecheck → unit tests → build → bundle size budget. *(Built in Phase 1.)*
2. **Deploy web app and API** (`main` only): record a D1 restore point → apply migrations → `wrangler deploy` → smoke test. *(Phase 6.)*
3. **Deploy Android app** (`main` only, after the API, when mobile-relevant files changed): new APK if the native fingerprint changed, otherwise `eas update`. *(Phase 7.)*

Maintenance (Worker Cron Trigger, daily 21:30 UTC): purge soft-deleted entries older than 30 days, expired sessions and challenges, old auth-attempt counters, in small batches.

Repo hygiene: conventional commits (commitlint via Husky), `CHANGELOG.md` from `pnpm dinlipi:changelog`, dependency updates by hand.

---

## 14. Free-tier budget

| Service | Free allowance | Dinlipi usage |
|---|---|---|
| Workers requests | 100,000 / day | A few dozen API calls a day |
| Workers CPU | 10 ms / request | HMAC/AES auth, indexed queries; search runs inside D1 |
| Static assets | Free, unlimited | The whole web app |
| D1 | Free read/write/storage allowances | Text only; years of entries are a few MB |
| EAS Build / Update | Monthly free quota | APK only when native code changes |

Rules that keep it free: no SSR, no polling, aggregation in SQL, no heavy crypto in Workers, no service that needs a card.

---

## 15. Backups and recovery

- **D1 Time Travel:** point-in-time restore (30 days); a restore point is recorded before every migration.
- **Manual encrypted export** of the database, as in Kharcha (`dinlipi:backup`, added in Phase 6).
- **Markdown export** in the app at any time, readable without Dinlipi.
- **Worker rollback** with Wrangler.

---

## 16. Testing strategy

| Level | Tooling | Focus |
|---|---|---|
| Unit | Vitest | Date helpers, calendar grids, Markdown renderer (including HTML escaping), Zod schemas, CLI helpers |
| API | Vitest + D1 shim over Node SQLite with the real migrations (and D1's limit of 100 bound values per query) | Auth and lockouts, user scoping (dev can never read real entries), calendar aggregation, search, idempotent create |
| Mobile | Vitest (theme equals tokens; the outbox is tested once in `api-client`), typecheck, `expo export`, expo-doctor, manual QA on device | Lock, secure storage, offline queue |
| Web E2E | Playwright (local: `pnpm --filter @dinlipi/web e2e`), the real Worker on a throwaway D1 with three years of sample pages (`apps/web/e2e/server.ts`) | Write → put down → feeling → calendar → edit → delete → undo; drafts across reloads; offline put-down; keyboard |
| Accessibility | axe in Playwright (local), light and dark | Every screen, the look panel, sign-in |
| Performance | The same e2e run with `E2E_DAYS=3000 E2E_COPIES=4` (≈4,000 pages) | Year view and search load in about a second |
