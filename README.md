# Corporate Commute

Web-first pilot: Next.js web app + NestJS API on Vercel, Turso (SQLite) via Drizzle.
Read [docs/SPEC.md](docs/SPEC.md) (what to build) and [docs/BUILD_PLAN.md](docs/BUILD_PLAN.md) (how, phase by phase).

| Path | What |
|---|---|
| `apps/web` | Next.js (App Router, Tailwind): passenger, driver and admin areas |
| `apps/api` | NestJS: all business rules; the only writer to the database. Routes under `/v1` |
| `packages/db` | Drizzle schema, migrations, client, test-database helper |
| `packages/shared` | Zod schemas and contracts, enums, IDs, money helpers (integer kobo) |
| `docs/` | Spec, build plan, deployment runbook, decisions, test-run logs |

## Local development

Requires Node 22.12+ (`nvm use` reads `.nvmrc`) and pnpm 10.

```bash
nvm use
pnpm install
cp .env.example .env        # then fill SESSION_SECRET, JOBS_SECRET
pnpm db:migrate             # creates ./local.db and applies migrations
pnpm dev                    # web on :3000, API on :4000
```

- Web: http://localhost:3000. The landing page shows live API and DB status.
- API: http://localhost:4000/v1/health, or through the web app at http://localhost:3000/api/v1/health.

If port 3000 is busy, run the web app on another port with `pnpm --filter @cc/web exec next dev --port 3100`.

## Everyday commands

| Command | Does |
|---|---|
| `pnpm check` | lint + type-check + tests across the repo (what CI runs, plus build) |
| `pnpm test` | all tests (Vitest; each test run uses a fresh temp SQLite file) |
| `pnpm build` | production builds of every package |
| `pnpm db:generate` | new migration from schema changes in `packages/db/src/schema` |
| `pnpm db:migrate` | apply migrations to `TURSO_DATABASE_URL` |
| `pnpm db:studio` | browse the database |

## Conventions

IDs are ULIDs; money is integer kobo plus currency; times are UTC epoch ms, shown in Africa/Lagos.
Database access goes only through the API's repositories. Every state change bumps `version` and
writes audit and outbox rows in the same transaction. Never edit an applied migration: add a new one.
See BUILD_PLAN §1 for the full list.

Deploying: [docs/deploy.md](docs/deploy.md).
