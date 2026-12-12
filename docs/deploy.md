# Deployment runbook

One-time setup for GitHub, Turso, Vercel and Sentry. Everything here needs the owner's accounts;
none of it is automated from this repo. Enable MFA on every account as you create it (spec §15).

## 1. GitHub

1. Create a private repository and push this folder (default branch `main`).
2. Settings → Environments → create `production`; add yourself as a required reviewer so
   production migrations wait for approval.

## 2. Turso

```bash
brew install tursodatabase/tap/turso
turso auth signup            # or: turso auth login
turso db create commute-preview
turso db create commute-prod
turso db show commute-preview --url      # libsql://...
turso db tokens create commute-preview
turso db show commute-prod --url
turso db tokens create commute-prod
```

Add these GitHub repository secrets (Settings → Secrets and variables → Actions):

| Secret | Value |
|---|---|
| `TURSO_PREVIEW_DATABASE_URL` / `TURSO_PREVIEW_AUTH_TOKEN` | commute-preview URL and token |
| `TURSO_PROD_DATABASE_URL` / `TURSO_PROD_AUTH_TOKEN` | commute-prod URL and token (on the `production` environment) |

CI applies migrations to `commute-preview` on every pull request, and to `commute-prod` after a
merge to `main` (with approval). Note: the preview database is shared by all open pull requests.
Keep migrations additive so one PR's migration never breaks another PR's preview.

## 3. Vercel: two projects from the same repo

Install the CLI with `npm i -g vercel`, or use the dashboard. Import the GitHub repo **twice**:

| Project | Root Directory | Framework | Notes |
|---|---|---|---|
| `cc-api` | `apps/api` | NestJS | `apps/api/vercel.json` sets install/build from the repo root |
| `cc-web` | `apps/web` | Next.js | `apps/web/vercel.json` likewise |

In both projects: Settings → General → Node.js version **22.x**.

### Environment variables

`cc-api`:

| Variable | Production | Preview |
|---|---|---|
| `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | commute-prod | commute-preview |
| `SESSION_SECRET`, `JOBS_SECRET` | own random values | own random values |
| `SENTRY_DSN` | API Sentry project DSN | same |
| `ENABLE_DEBUG_ROUTES` | (unset) | `true` |
| `LOG_LEVEL` | `info` | `debug` |

`cc-web`:

| Variable | Production | Preview |
|---|---|---|
| `API_ORIGIN` | `https://<cc-api production domain>` | (unset) |
| `API_PREVIEW_ORIGIN_TEMPLATE` | (unset) | `https://cc-api-git-{branch}-<team-slug>.vercel.app` |
| `NEXT_PUBLIC_APP_NAME` | `Corporate Commute` | same |
| `NEXT_PUBLIC_SENTRY_DSN` | web Sentry project DSN | same |
| `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` | for source-map upload (optional) | same |

The web preview finds its own API preview through `API_PREVIEW_ORIGIN_TEMPLATE`: open any `cc-api`
preview to confirm the exact `-git-<branch>-<team>` pattern for your team, and keep branch names short.

### Deployment protection

Vercel protects preview URLs with a login by default. The web app's server calls the API
preview directly, so turn **off** Vercel Authentication for **`cc-api` previews only**
(Settings → Deployment Protection). The API has its own authentication from Phase 2. Keep it on for `cc-web`.

## 4. Sentry

Create two projects (Node/NestJS for the API, Next.js for the web), copy their DSNs into the
variables above. The SDKs are configured to send **no** request bodies, cookies, query strings or user info.

## 5. Phase 1 "Done when" checks

1. Open a pull request. Both `cc-web` and `cc-api` previews build. CI is green, and the migrate-preview job ran.
2. Open the web preview: the status card says **All systems normal** and shows the commit SHA.
3. Open `<web preview>/api/v1/debug/error`. You get a 500 JSON with a `requestId`.
   In Sentry, find the event and check its `request_id` tag matches.
4. Record the run in `docs/test-runs/`.

## Later: before real money (Phase 7)

Vercel Pro (Hobby is non-commercial only), Paystack live keys in production only, and an external
scheduler calling `/v1/jobs/*` every minute with `JOBS_SECRET`. See spec §12 and §15.
