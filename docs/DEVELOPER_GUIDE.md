# Corporate Commute: Developer Guide

How the system fits together, and how to run, test and deploy it. This is a living document:
update it in the same pull request as any change to the architecture, commands, environment
variables, tests or deployment. The [change log](#10-change-log) at the bottom records each update.

| | |
|---|---|
| Product spec | [SPEC.md](SPEC.md). What we build; requirement IDs such as `BKG 02` |
| Build plan | [BUILD_PLAN.md](BUILD_PLAN.md). Phases, with what is done (ticked) |
| Decisions | [decisions/](decisions/README.md). D01–D13 |
| Test runs | [test-runs/](test-runs/). One log per phase verification |
| Last updated | 2026-12-12, end of Phase 1 (Foundations) |

**Contents:**
[1 Current state](#1-current-state) ·
[2 Architecture and request flow](#2-architecture-and-request-flow) ·
[3 Run it locally](#3-run-it-locally) ·
[4 Environment variables](#4-environment-variables) ·
[5 Database and migrations](#5-database-and-migrations) ·
[6 Testing](#6-testing) ·
[7 Quality gates and committing](#7-quality-gates-and-committing) ·
[8 Deployment](#8-deployment) ·
[9 Troubleshooting](#9-troubleshooting) ·
[10 Change log](#10-change-log)

---

## 1. Current state

| Phase | Status | What exists in the code |
|---|---|---|
| 0 Validate by hand | Owner's offline work | Nothing in code |
| 1 Foundations | Built, verified locally. Deployment not yet linked | Monorepo, DB package and first migrations, `GET /v1/health`, request IDs, JSON logs, error envelope, Sentry wiring, CI workflow, landing page with system status |
| 2 Trust | Not started | |
| 3–8 | Not started | |

API endpoints that exist today:

| Method and path | Purpose | Notes |
|---|---|---|
| `GET /v1/health` | DB reachability, git SHA, environment | 200 `ok`, or 503 `degraded` when the DB is down. Not cached. Not logged per request |
| `GET /v1/debug/error` | Throws on purpose, to test error reporting | Only when `ENABLE_DEBUG_ROUTES=true`. Never in production |

---

## 2. Architecture and request flow

### 2.1 Components

```mermaid
flowchart LR
  phone["Phone / laptop browser"] -->|HTTPS, one origin| web["apps/web<br/>Next.js on Vercel"]
  web -->|"rewrite /api/* → API_ORIGIN/*"| api["apps/api<br/>NestJS on Vercel<br/>(one function)"]
  api --> db[("Turso<br/>hosted SQLite")]
  paystack["Paystack"] -. "webhooks (Phase 3)" .-> api
  cron["External scheduler<br/>(Phase 4)"] -. "POST /v1/jobs/* + JOBS_SECRET" .-> api
  api -. errors .-> sentry["Sentry"]
  web -. errors .-> sentry
  api -. "outbox → SMS / email (Phase 3+)" .-> sms["Termii / Resend"]
```

Solid lines exist today. Dotted lines are planned and noted with their phase.

| Part | Path | Role |
|---|---|---|
| Web app | `apps/web` | Next.js 16 (App Router, Tailwind 4). Renders the passenger, driver and admin screens and calls the API. Never touches the database |
| API | `apps/api` | NestJS 12. Holds every business rule and is the only code that writes to the database. All routes under `/v1` |
| DB package | `packages/db` | Drizzle schema, SQL migrations, database client, test-database helper |
| Shared package | `packages/shared` | Zod contracts used by both apps, enums, ULID helper, money helpers, constants |

The whole repo is native ESM (`"type": "module"`), because NestJS 12 and Drizzle ship only as ESM.
Inside `apps/api` and the packages, relative imports end in `.js`, even from `.ts` files.

### 2.2 What happens on a request

Example: the landing page loads its system status.

1. **Browser → web app.** The browser only ever talks to the web app's domain. Session cookies
   (Phase 2) therefore stay first-party, and no CORS is needed.
2. **Web app → API.**
   - From the browser, code calls `/api/v1/...`. `next.config.ts` rewrites `/api/:path*` to
     `${API_ORIGIN}/:path*`.
   - From server components, `lib/api.ts` calls the API origin directly.
   - Both resolve the origin through `lib/api-origin.ts` (see [§8.4](#84-how-a-web-preview-finds-its-api-preview)).
3. **API receives it.** `pino-http` gives the request an ID. It reuses an incoming `X-Request-Id`
   if that value is safe (8–128 characters of `A-Z a-z 0-9 . _ : -`), otherwise it mints a ULID.
   The ID is returned in the `X-Request-Id` response header and attached to every log line.
4. **Controller → service → repository → DB.** Only repositories use the database, through
   `DatabaseService`. Controllers never run SQL (BUILD_PLAN §1).
5. **Response.** Success returns the JSON body. Any thrown error goes through
   `AllExceptionsFilter`, which always returns the same shape:

   ```json
   { "error": { "code": "NOT_FOUND", "message": "..." }, "requestId": "01J..." }
   ```

   Unexpected errors (5xx) hide their message from the client, are logged with the stack, and
   are sent to Sentry tagged `request_id`. Support can then find an incident from the ID a user
   quotes.
6. **Web validates.** `lib/api.ts` parses the response with the shared Zod schema. A non-2xx
   response becomes an `ApiError` carrying `status`, `code` and `requestId`.

### 2.3 How the API starts

`apps/api/src/main.ts` imports, in this order:

1. `env.ts` loads the repo-root `.env` if it exists. It never overrides real environment variables.
2. `instrument.ts` initialises Sentry, only when `SENTRY_DSN` is set.
3. `bootstrap.ts` → `createApp()` builds the Nest app: raw body kept (for webhook signatures),
   JSON logger, global prefix `v1`, `trust proxy` on, and the `x-powered-by` header off.

`config.ts` validates every environment variable with Zod at startup and fails fast with a clear
message. The integration tests call the same `createApp()`, so the tests and production share one setup.

### 2.4 Rules the code follows

These come from BUILD_PLAN §1 and the spec. New code must keep them.

| Rule | Where it is enforced |
|---|---|
| IDs are ULIDs (text), never auto-increment numbers in URLs | `newId()` in `packages/shared` |
| Money is integer kobo plus a currency. No floats anywhere | `packages/shared/src/money.ts`; tests prove float traps are avoided |
| Times are UTC epoch milliseconds, shown in `Africa/Lagos` | `DISPLAY_TIME_ZONE` constant |
| Every mutable table has `created_at`, `updated_at` and `version` | `mutableColumns` in `packages/db/src/schema/columns.ts` |
| Audit log is append-only | Database triggers in migration `0001` reject UPDATE and DELETE |
| Outbox rows are deduplicated | Unique `dedupe_key` |
| Idempotency keys are unique per user | Primary key `(key, user_id)` |
| No secrets or personal data in logs or Sentry | Logger redacts cookies, auth, signature headers, idempotency keys and client IPs. Sentry `dataCollection` sends no bodies, cookies, query strings or user info |
| Serverless-safe: no in-process timers or queues | Design rule. Jobs come in via `/v1/jobs/*` from an external scheduler |

---

## 3. Run it locally

### 3.1 Prerequisites

| Tool | Version | Check |
|---|---|---|
| Node.js | 22.12 or newer (repo pins 22 in `.nvmrc`) | `node -v` |
| pnpm | 10.x | `pnpm -v` |
| Git | any recent | |
| Turso CLI, Vercel CLI | only for deployment (§8) | |

> **Node version trap.** On this Mac, a shell that has not loaded nvm runs the system Node 20.9,
> which is too old. Run `nvm use` in each new terminal, or `. ~/.nvm/nvm.sh` in scripts.

### 3.2 First-time setup

```bash
nvm use                      # Node 22 from .nvmrc
pnpm install                 # installs everything and enables the pre-commit guard (§7.2)
cp .env.example .env         # then edit .env:
                             #   SESSION_SECRET = output of: openssl rand -base64 48
                             #   JOBS_SECRET    = output of: openssl rand -hex 24
pnpm db:migrate              # creates ./local.db and applies all migrations
```

### 3.3 Start everything

```bash
pnpm dev
```

Turborepo first builds `packages/shared` and `packages/db`, then runs these in parallel:

| Process | What it does | URL |
|---|---|---|
| `@cc/shared`, `@cc/db` | `tsc --watch`: rebuild on change | |
| `@cc/api` | `tsc --watch` plus `node --watch dist/main.js`: restarts on every rebuild | http://localhost:4000/v1/health |
| `@cc/web` | `next dev` (Turbopack) | http://localhost:3000 |

Check that it works:

- Open http://localhost:3000. The status card should say **All systems normal**.
- Open http://localhost:3000/api/v1/health. This is the same health response, through the rewrite.

The API restarts once or twice in its first seconds as the watcher writes `dist/`. A request in
that window can fail, so wait a moment.

**Ports.** The web app runs on **3000** by default, for both `dev` and `start`. To use another
port without editing code, set `WEB_PORT`:

```bash
WEB_PORT=3004 pnpm dev        # this run only
echo 'export WEB_PORT=3004' >> ~/.zshrc   # every run on this machine
```

`WEB_PORT` must be set in the shell, not in `.env`: Next.js picks its port before it reads `.env`.
The API port comes from `PORT` in `.env` (default 4000). If you change the API port, also change
`API_ORIGIN`.

### 3.4 Run one part on its own

```bash
pnpm --filter @cc/api dev         # API only
pnpm --filter @cc/web dev         # web only (needs the API running for the status card)
pnpm --filter @cc/api start       # compiled API without watch (after pnpm build)
pnpm build && pnpm --filter @cc/web start   # production build of the web app (port 3000 or $WEB_PORT)
```

### 3.5 Generated files you will see

- `dist/` in each package: compiled output. Ignored by git.
- `apps/web/.next/`: Next build cache. Ignored.
- `apps/web/AGENTS.md`: written by `next dev` (Next 16.5) as guidance for AI coding tools. It
  is harmless; commit it, or set `agentRules: false` in `next.config.ts` to stop it.
- `local.db`: your local database. Ignored. Delete it and run `pnpm db:migrate` to start fresh.

---

## 4. Environment variables

The single list lives in [`.env.example`](../.env.example). Locally, one `.env` at the repo root
serves every package. On Vercel, set them per project and per environment (§8.3).

| Variable | Used by | Required | Purpose |
|---|---|---|---|
| `TURSO_DATABASE_URL` | api, db | Yes | `file:../../local.db` locally; `libsql://….turso.io` hosted |
| `TURSO_AUTH_TOKEN` | api, db | Hosted only | Turso database token |
| `PORT` | api | No (4000) | API listen port (local only; Vercel ignores it) |
| `LOG_LEVEL` | api | No (`info`) | `trace` … `error`, or `silent` |
| `ENABLE_DEBUG_ROUTES` | api | No (`false`) | `true` exposes `GET /v1/debug/error`. Forced off when `VERCEL_ENV=production` |
| `SENTRY_DSN` | api | No | API error reporting. Unset means Sentry is off |
| `GIT_SHA` | api | No | SHA shown by `/v1/health` locally (Vercel provides `VERCEL_GIT_COMMIT_SHA`) |
| `HOLD_MINUTES`, `WAIT_MINUTES` | api | No (10, 5) | Seat hold (BKG 01) and no-show wait (CAN 01). Used from Phase 3/4 |
| `SESSION_SECRET` | api | From Phase 2 | Signs session cookies |
| `APP_ORIGIN` | api | From Phase 2 | Web app URL, for links in messages |
| `JOBS_SECRET` | api | From Phase 4 | Shared secret the scheduler sends to `/v1/jobs/*` |
| `PAYSTACK_SECRET_KEY`, `PAYSTACK_WEBHOOK_SECRET` | api | From Phase 3 | Test keys only until Phase 7 |
| `BLOB_READ_WRITE_TOKEN` | api | From Phase 2 | Vercel Blob, private store, for evidence files |
| `SMS_API_KEY`, `SMS_SENDER_ID`, `EMAIL_API_KEY` | api | From Phase 2/3 | Termii and Resend |
| `WEB_PORT` | web (shell only) | No (3000) | Local web port for `pnpm dev` / `start`. Set in the shell, not `.env` (§3.3) |
| `API_ORIGIN` | web | Yes (local, prod) | Where the API lives, e.g. `http://localhost:4000` |
| `API_PREVIEW_ORIGIN_TEMPLATE` | web | Preview only | e.g. `https://cc-api-git-{branch}-team.vercel.app` (§8.4) |
| `NEXT_PUBLIC_APP_NAME` | web | No | Display name |
| `NEXT_PUBLIC_SENTRY_DSN` | web | No | Web error reporting. Unset means Sentry is off |
| `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` | web build | No | Source-map upload to Sentry |

Adding a variable means updating `.env.example`, `apps/api/src/config.ts` (API) and this table.

---

## 5. Database and migrations

- **Schema:** `packages/db/src/schema/*.ts` (Drizzle, SQLite dialect, Turso driver).
- **Migrations:** `packages/db/migrations/`: SQL files plus `meta/` snapshots. They are committed.
- **Tables today:** `users`, `audit_events`, `outbox`, `idempotency_keys`.

### 5.1 Changing the schema

```bash
# 1. edit or add a file in packages/db/src/schema/ (export it from schema/index.ts)
pnpm db:generate                                  # writes migrations/00NN_<name>.sql
pnpm --filter @cc/db exec drizzle-kit generate --name add_trips   # same, with a readable name
# 2. read the generated SQL
pnpm db:migrate                                   # apply to local.db
pnpm test                                         # tests run every migration on a fresh file
```

For SQL that Drizzle cannot express (triggers, partial indexes such as
`bookings_one_active_per_trip`), create an empty migration and write the SQL by hand:

```bash
pnpm --filter @cc/db exec drizzle-kit generate --custom --name bookings_partial_index
```

Separate statements with `--> statement-breakpoint`.

### 5.2 Rules

- **Never edit a migration that has been applied anywhere**, including preview. Add a new one.
- Prefer additive changes (new tables or nullable columns). The preview database is shared by
  every open pull request.
- Use portable types (text IDs, integer money and times) so the later move to PostgreSQL (D10)
  stays small.

### 5.3 Inspecting data

```bash
pnpm db:studio                  # Drizzle Studio in the browser
sqlite3 local.db ".tables"      # or any SQLite viewer on local.db
```

---

## 6. Testing

### 6.1 Commands

| Command | Runs |
|---|---|
| `pnpm test` | Every package's tests (Vitest 5) |
| `pnpm check` | Lint, type-check and tests: the fast pre-push check |
| `pnpm --filter @cc/api test` | One package |
| `pnpm --filter @cc/api exec vitest run -t "request ID"` | Tests whose name matches |
| `pnpm --filter @cc/shared exec vitest` | Watch mode while you work |

### 6.2 What is covered today (45 tests)

| Package | File | Proves |
|---|---|---|
| `@cc/shared` (31) | `src/money.test.ts` | Naira text → kobo without floats (including float traps such as `1.15`), formatting, round-trips, safe-integer limits, basis-point rounding, fare split always sums to the fare |
| `@cc/db` (5) | `src/schema.test.ts` | Migrations apply to a fresh file; defaults; unique phone; outbox dedupe; idempotency key scope |
| `@cc/api` (9) | `test/health.test.ts` | Health against a real SQLite file; 503 when the DB is down; audit log append-only; request ID minted, echoed, unsafe value replaced; error envelope; debug route hidden unless enabled and never in production |

### 6.3 How the tests work

- **Each test file uses its own throwaway database.** `createTestDatabase()` (from `@cc/db/testing`)
  creates a SQLite file in the OS temp folder, runs every migration, and `destroy()` deletes it.
  Tests never touch `local.db` or any hosted database.
- **API tests boot the real app.** They call the same `createApp()` as production, with a test
  config and the test database, and make HTTP calls with `supertest`:

  ```ts
  const database = await createTestDatabase();
  const app = await createApp({ config: loadConfig({ TURSO_DATABASE_URL: "file:unused.db", LOG_LEVEL: "silent" }), database });
  await app.init();
  await request(app.getHttpServer()).get("/v1/health").expect(200);
  await app.close(); database.destroy();
  ```

- **Decorators in tests.** `apps/api/vitest.config.ts` compiles through SWC (`unplugin-swc`),
  because Nest's dependency injection needs decorator metadata, which Vitest's default compiler
  does not emit.

Planned test types, from BUILD_PLAN §6, as their phases arrive: concurrency tests (parallel
requests for the last-seat race, Phase 3), signed webhook fixtures (Phase 3), and Playwright
end-to-end tests on phone and desktop viewports.

### 6.4 Manual verification and test-run logs

Each phase ends with manual checks from BUILD_PLAN "Done when", on a preview deployment and a real
phone. Record every run in `docs/test-runs/YYYY-MM-DD-phase-N-<where>.md`: date, environment, URL,
automated results, manual results, issues found. Example:
[2026-12-12-phase-1-local.md](test-runs/2026-12-12-phase-1-local.md).

Local smoke test (about 1 minute):

```bash
pnpm dev
curl -i localhost:4000/v1/health                                 # 200 + X-Request-Id
curl -i -H "X-Request-Id: smoke-0001" localhost:3000/api/v1/health  # same ID echoed back
# with ENABLE_DEBUG_ROUTES=true in .env:
curl localhost:3000/api/v1/debug/error                           # 500 envelope with requestId
```

---

## 7. Quality gates and committing

### 7.1 Continuous integration

[`.github/workflows/ci.yml`](../.github/workflows/ci.yml) runs on every pull request and on pushes to `main`:

| Job | When | Does |
|---|---|---|
| `check` | Always | `pnpm install --frozen-lockfile`, then lint, type-check, test and build across all packages |
| `migrate-preview` | After `check` | `drizzle-kit migrate` against the `commute-preview` Turso database. Skipped with a warning if secrets are missing |
| `migrate-production` | Push to `main` only, after preview | Migrates `commute-prod`. Runs in the GitHub `production` environment, so it can require your approval |

### 7.2 Keeping secrets out of git

- **`.gitignore`** blocks, in every folder: `.env*` (except `.env.example`), database files and
  dumps, keys and certificates, credential JSON files, logs, CSV exports, `uploads/`, `private/`
  and `secrets/`. Put anything private in a `private/` folder.
- **Pre-commit guard** ([`.githooks/pre-commit`](../.githooks/pre-commit)) blocks a commit when a
  staged file looks sensitive, even if forced with `git add -f`, or when an added line looks
  like a secret: Paystack live keys, private keys, AWS keys, JWT-style tokens, Sentry DSNs, or
  `SECRET=/TOKEN=/PASSWORD=` with a real-looking value. `pnpm install` enables it through the
  root `prepare` script (`git config core.hooksPath .githooks`). Bypass a false alarm with
  `git commit --no-verify`, only when you are sure.
- Real secrets live only in `.env` locally, and in Vercel or GitHub settings for deployments.

### 7.3 Definition of done for a change (BUILD_PLAN §7)

- [ ] Requirement IDs (e.g. `VER 01`) in the PR description.
- [ ] `pnpm check` and `pnpm build` pass. CI is green.
- [ ] New tables come with a new migration; no edits to old migrations.
- [ ] Admin actions write audit events; user-facing changes write outbox rows.
- [ ] No secrets or personal data in logs.
- [ ] Preview deployment checked on a phone.
- [ ] **This guide updated** if commands, environment variables, architecture, tests or deployment changed.

---

## 8. Deployment

### 8.1 Environments

| Environment | Web | API | Database | Paystack | Triggered by |
|---|---|---|---|---|---|
| Local | `localhost:3000` | `localhost:4000` | `local.db` file | test | `pnpm dev` |
| Preview | Vercel preview of `cc-web` | Vercel preview of `cc-api` | Turso `commute-preview` | test | Every push to a pull request branch |
| Production | `cc-web` production domain | `cc-api` production domain | Turso `commute-prod` | test until Phase 7, then live | Merge to `main` |

Vercel Hobby (free) is for building and testing only. Move to **Pro before the first real
payment** (D12). Hobby cron runs once a day, so minute-level jobs use an external scheduler (Phase 4).

### 8.2 One-time setup (needs the owner's accounts; enable MFA on each)

**GitHub**

1. Create a private repository and push `main`.
2. Settings → Environments → create `production` and add yourself as a required reviewer.

**Turso**

```bash
brew install tursodatabase/tap/turso
turso auth login
turso db create commute-preview
turso db create commute-prod
turso db show commute-preview --url && turso db tokens create commute-preview
turso db show commute-prod --url    && turso db tokens create commute-prod
```

Add GitHub Actions secrets:

| Secret | Value | Where |
|---|---|---|
| `TURSO_PREVIEW_DATABASE_URL`, `TURSO_PREVIEW_AUTH_TOKEN` | commute-preview | Repository secrets |
| `TURSO_PROD_DATABASE_URL`, `TURSO_PROD_AUTH_TOKEN` | commute-prod | `production` environment secrets |

**Vercel: two projects from the same repo** (import the GitHub repo twice)

| Project | Root Directory | Framework preset | Build config |
|---|---|---|---|
| `cc-api` | `apps/api` | NestJS | [`apps/api/vercel.json`](../apps/api/vercel.json): installs at the repo root, `turbo run build --filter=@cc/api` |
| `cc-web` | `apps/web` | Next.js | [`apps/web/vercel.json`](../apps/web/vercel.json): same pattern for `@cc/web` |

In both projects, set Settings → General → Node.js version to **22.x**.

**Sentry:** create two projects (Node/NestJS and Next.js) and copy their DSNs into the variables below.

### 8.3 Vercel environment variables

`cc-api`:

| Variable | Production | Preview |
|---|---|---|
| `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | commute-prod | commute-preview |
| `SESSION_SECRET`, `JOBS_SECRET` | own random values | own random values (different from prod) |
| `SENTRY_DSN` | API DSN | API DSN |
| `ENABLE_DEBUG_ROUTES` | (unset) | `true` |
| `LOG_LEVEL` | `info` | `debug` |

`cc-web`:

| Variable | Production | Preview |
|---|---|---|
| `API_ORIGIN` | `https://<cc-api production domain>` | (unset) |
| `API_PREVIEW_ORIGIN_TEMPLATE` | (unset) | `https://cc-api-git-{branch}-<team-slug>.vercel.app` |
| `NEXT_PUBLIC_APP_NAME` | `Corporate Commute` | same |
| `NEXT_PUBLIC_SENTRY_DSN` | web DSN | web DSN |
| `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` | optional, for source maps | same |

**Deployment protection:** Vercel puts a login in front of previews by default. The web
server calls the API preview directly, so turn Vercel Authentication **off for `cc-api` previews
only**. The API has its own authentication from Phase 2. Keep it on for `cc-web`.

### 8.4 How a web preview finds its API preview

Each branch gets its own API preview URL. `apps/web/lib/api-origin.ts` builds it when
`VERCEL_ENV=preview`: it slugs the branch name (lowercase; other characters become `-`) into
`API_PREVIEW_ORIGIN_TEMPLATE`. Otherwise it uses `API_ORIGIN`. Open any `cc-api` preview once to
confirm your team's exact URL pattern. Keep branch names short, because Vercel hashes long ones
and the template cannot match those.

### 8.5 The deploy flow

1. Push a branch and open a pull request. Vercel builds `cc-web` and `cc-api` previews. CI runs
   `check`, then migrates `commute-preview`.
2. Verify on the preview (§8.6), on a phone for passenger and driver screens.
3. Merge to `main`. Vercel deploys both projects to production. CI's `migrate-production` waits for
   approval in the `production` environment, then migrates `commute-prod`.

Migrations and code deploy separately. Write migrations so the **old code still works with the
new schema** (additive first, remove later), because either can land first.

### 8.6 Verify a deployment

- `<web>/api/v1/health` returns `status: "ok"` and the deployed commit SHA.
- Landing page status card says **All systems normal**.
- Preview only: `<web preview>/api/v1/debug/error` returns a 500 with a `requestId`. Find the
  Sentry event and check its `request_id` tag matches. This is Phase 1's "Done when".
- Record the run in `docs/test-runs/`.

### 8.7 Rolling back

- **Code:** in Vercel, open the project's Deployments, pick the last good one and use Instant
  Rollback (or Promote). Do it for `cc-api` and/or `cc-web` as needed.
- **Database:** migrations only move forward. Fix a bad migration with a new one. Restoring a
  Turso database from backup is rehearsed in Phase 6.

### 8.8 Before real money (Phase 7)

Vercel Pro; Paystack business verification and live keys in production only; external scheduler
calling `/v1/jobs/*` every minute with `JOBS_SECRET`; and the compliance items in spec §15.

---

## 9. Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `Unsupported engine` or Vitest/Sentry errors on install or test | Wrong Node version. Run `nvm use` (needs 22.12+) |
| `EADDRINUSE :3000` or `:4000` | Something else holds the port. `lsof -i :3000` to see what; run `WEB_PORT=3004 pnpm dev`, or change `PORT`/`API_ORIGIN` for the API (§3.3) |
| Status card shows "API unreachable" | API not running, or `API_ORIGIN` wrong. Check `curl localhost:4000/v1/health` |
| API fails at start: `Invalid API environment: TURSO_DATABASE_URL …` | `.env` missing at the repo root. `cp .env.example .env` |
| `no such table` | Local DB not migrated. `pnpm db:migrate` (or delete `local.db` and migrate again) |
| `Cannot find module '@cc/db'` / `@cc/shared` in an app | Packages not built yet. `pnpm build` (or use `pnpm dev`, which builds them first) |
| Nest error "can't resolve dependencies" only in tests | A test is not running through SWC. Keep `vitest.config.ts`'s `unplugin-swc` plugin |
| Web preview gets 401 or HTML from the API | Vercel deployment protection is on for `cc-api` previews (§8.3) |
| Web preview calls the wrong API | `API_PREVIEW_ORIGIN_TEMPLATE` pattern or team slug wrong; or branch name too long (§8.4) |
| Nothing appears in Sentry | DSN unset in that Vercel environment, or the error was a 4xx (only 5xx are reported) |
| Commit blocked by "looks sensitive / looks like a secret" | Working as intended. Move the value to `.env`, then `git restore --staged <file>` (§7.2) |

---

## 10. Change log

Add a row whenever this guide changes, newest first.

| Date | Phase | Change |
|---|---|---|
| 2026-12-12 | 1 | Web port defaults to 3000 for `dev` and `start`; override with `WEB_PORT` (e.g. 3004). §3.3, §4, §6.4, §8.1, §9 updated. |
| 2026-12-12 | 1 | Web `start` script back on port 3000 (`dev` stays on 3004); §3.3–3.4 updated. |
| 2026-12-12 | 1 | First version: architecture and request flow, local run, environment variables, migrations, testing, CI, secret guard, deployment runbook (replaces `docs/deploy.md`), troubleshooting. Web dev port set to 3004. |
