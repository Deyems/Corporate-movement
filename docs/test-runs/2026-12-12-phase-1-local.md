# Test run: Phase 1 (local)

- Date: 2026-12-12
- Phase: 1 (Foundations)
- Environment: local (macOS, Node 22.17.0), SQLite file database
- Preview URL: none yet. Vercel projects not linked (see docs/DEVELOPER_GUIDE.md §8)

## Automated

| Package | Result |
|---|---|
| `@cc/shared` | 31 tests passed: money parsing/formatting, no-float guarantees, basis points, fare split |
| `@cc/db` | 5 tests passed: migrations on a fresh file, defaults, unique phone, outbox dedupe, idempotency key scope |
| `@cc/api` | 9 tests passed: health against a local SQLite file, 503 when DB is down, append-only audit trigger, request ID mint/echo/reject-unsafe, error envelope, debug route gating |
| lint / type-check / build | all four packages pass |

## Manual (local smoke test)

| Check | Result |
|---|---|
| `GET :4000/v1/health` | 200 `{status:"ok", db:"ok", sha}` with `X-Request-Id` |
| `GET :3100/api/v1/health` through the Next.js rewrite | 200; incoming `X-Request-Id: phone-test-0001` echoed back |
| `GET /api/v1/debug/error` (debug routes on) | 500 `{error:{code:"INTERNAL"}, requestId}`; internal message hidden; JSON error log line carries the same request ID and stack |
| Landing page | Renders "All systems normal" with API/DB status |

## Not yet done (need accounts)

- Vercel preview per pull request (web + API).
- CI run on GitHub, including `drizzle-kit migrate` against `commute-preview`.
- Forced error visible in Sentry with `request_id` tag.

## Issues found and fixed

- Sentry v11 replaced `sendDefaultPii` with `dataCollection`, and the new default collects bodies,
  cookies and headers. Set every category off explicitly (request bodies carry phone numbers and OTPs).
- Request logs included `x-forwarded-for` (client IP = personal data). Now redacted.
