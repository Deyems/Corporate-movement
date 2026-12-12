# Corporate Commute

Web-first pilot: Next.js web app + NestJS API on Vercel, Turso (SQLite) via Drizzle.

**Start here: [docs/DEVELOPER_GUIDE.md](docs/DEVELOPER_GUIDE.md).** How the system fits together and
how to run, test and deploy it. Kept up to date with every change.

| Doc | What |
| --- | --- |
| [docs/DEVELOPER_GUIDE.md](docs/DEVELOPER_GUIDE.md) | Architecture, request flow, local setup, environment variables, migrations, testing, CI, deployment, troubleshooting |
| [docs/SPEC.md](docs/SPEC.md) | Product specification: what to build (requirement IDs) |
| [docs/BUILD_PLAN.md](docs/BUILD_PLAN.md) | Phase-by-phase plan, with what is done |
| [docs/decisions/](docs/decisions/README.md) | Decision register D01–D13 |
| [docs/test-runs/](docs/test-runs/) | Verification logs per phase |

## Quick start

Requires Node 22.12+ (`nvm use` reads `.nvmrc`) and pnpm 10.

```bash
nvm use
pnpm install
cp .env.example .env        # then fill SESSION_SECRET and JOBS_SECRET
pnpm db:migrate             # creates ./local.db and applies migrations
pnpm dev                    # web on http://localhost:3000, API on http://localhost:4000
```

The landing page at http://localhost:3000 shows live API and database status.
If port 3000 is taken, run `WEB_PORT=3004 pnpm dev`.

| Command | Does |
| --- | --- |
| `pnpm dev` | Run everything with live reload |
| `pnpm check` | Lint + type-check + tests (run before pushing) |
| `pnpm test` | All tests; each uses a fresh temporary SQLite file |
| `pnpm build` | Production builds of every package |
| `pnpm db:generate` / `pnpm db:migrate` | New migration from schema changes / apply migrations |
