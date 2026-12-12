# Corporate Commute — Build Plan (web-first pilot)

Phase-by-phase guide for building and testing the pilot in VS Code. Read it together with `docs/SPEC.md` (Product Specification v0.2). Requirement IDs such as `BKG 02` refer to that spec.

> Rule for every phase: finish it, deploy it to a Vercel preview, run its test checklist, then start the next one. A phase is done only when every box under "Done when" is ticked.

---

## 0. Stack at a glance

| Part | Choice |
|---|---|
| Repo | pnpm workspaces + Turborepo (one Git repo) |
| Web app | `apps/web` — Next.js (App Router, TypeScript, Tailwind) — passenger, driver and admin areas |
| API | `apps/api` — NestJS (TypeScript) — all business rules, only writer to the DB |
| Database | Turso (hosted SQLite); local file or `turso dev` for development |
| ORM | Drizzle ORM + Drizzle Kit (`dialect: "turso"`) in `packages/db` |
| Shared | `packages/shared` — Zod schemas, enums, constants, money helpers |
| Payments | Paystack (test keys until Phase 7) |
| Files | Vercel Blob, **private** store, signed URLs |
| SMS / OTP | Termii (or similar Nigerian provider) |
| Email | Resend (or similar) |
| Errors | Sentry |
| Hosting | Vercel: two projects (`web`, `api`) from the same repo |
| Scheduler | External cron (Upstash QStash or cron-job.org) calling `/v1/jobs/*` every minute; Vercel Pro cron later |

### Vercel facts to design around

- Hobby (free) plan is **non-commercial only** → build/test on Hobby, switch to **Pro before the first real payment**.
- Hobby cron runs **at most once a day** → use an external scheduler for minute-level jobs.
- A NestJS app runs as **one Vercel Function**: no background timers, no in-memory queues, no `@nestjs/schedule` jobs.
- Runtime logs are short-lived on Hobby → send errors to Sentry; keep the audit trail in the DB.

---

## 1. Repository layout

```
corporate-commute/
├─ apps/
│  ├─ web/                  # Next.js
│  │  ├─ app/
│  │  │  ├─ (public)/       # landing, sign-in, terms, privacy
│  │  │  ├─ (passenger)/    # trips, booking, boarding code, refunds
│  │  │  ├─ (driver)/       # vehicle, publish trip, manifest, arrival timer
│  │  │  └─ admin/          # dashboard modules (Section 10 of the spec)
│  │  ├─ lib/api.ts         # typed fetch wrapper → /api/v1/*
│  │  └─ next.config.ts     # rewrite /api/* → API deployment
│  └─ api/                  # NestJS
│     └─ src/
│        ├─ main.ts         # Vercel entry (zero-config detection)
│        ├─ app.module.ts
│        ├─ common/         # guards, interceptors, idempotency, errors
│        └─ modules/
│           ├─ auth/  users/  verification/  vehicles/
│           ├─ routes/  trips/  bookings/  payments/
│           ├─ refunds/  payouts/  ledger/  incidents/
│           ├─ notifications/  outbox/  audit/  admin/  jobs/
├─ packages/
│  ├─ db/                   # Drizzle schema, migrations, client, repositories' base
│  │  ├─ src/schema/*.ts
│  │  ├─ migrations/
│  │  └─ drizzle.config.ts
│  └─ shared/               # zod schemas, enums, money utils, constants
├─ docs/
│  ├─ SPEC.md               # spec v0.2
│  ├─ BUILD_PLAN.md         # this file
│  └─ decisions/            # one file per decision D01–D13 when resolved
├─ .env.example
├─ turbo.json
└─ pnpm-workspace.yaml
```

### Conventions (apply from day one)

- **IDs:** text ULIDs (`01J…`), never auto-increment integers exposed in URLs.
- **Money:** integer kobo + `currency` column. Helpers in `packages/shared/money.ts`. No floats anywhere.
- **Time:** store UTC epoch milliseconds (integer). Display in `Africa/Lagos`.
- **Enums:** text columns validated by Zod in `packages/shared`.
- **DB access:** only through repository classes in `apps/api`. No SQL in controllers or in `apps/web`. This keeps the later move to PostgreSQL small.
- **Every state change** goes through a service method that: checks the allowed transition, bumps `version`, writes an `audit_events` row (admin actions) and an `outbox` row (notifications) in the same transaction.
- **API is versioned:** all routes under `/v1`.

---

## 2. Local setup

```bash
# prerequisites: Node LTS, pnpm, Turso CLI, Vercel CLI, Git
pnpm dlx create-turbo@latest corporate-commute   # or set up workspaces by hand
cd corporate-commute

# web
pnpm dlx create-next-app@latest apps/web --ts --tailwind --app --eslint
# api
pnpm dlx @nestjs/cli new apps/api --package-manager pnpm --skip-git

# db + shared packages
mkdir -p packages/db/src/schema packages/shared/src
pnpm --filter db add drizzle-orm @libsql/client
pnpm --filter db add -D drizzle-kit
pnpm --filter shared add zod
```

`packages/db/drizzle.config.ts`:

```ts
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "turso",
  schema: "./src/schema",
  out: "./migrations",
  dbCredentials: {
    url: process.env.TURSO_DATABASE_URL!,        // file:../../local.db for local dev
    authToken: process.env.TURSO_AUTH_TOKEN,
  },
});
```

`apps/web/next.config.ts` — keep the browser on one origin:

```ts
const nextConfig = {
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${process.env.API_ORIGIN}/:path*` }];
  },
};
export default nextConfig;
```

`apps/api/src/main.ts` — raw body is needed for webhook signatures:

```ts
const app = await NestFactory.create(AppModule, { rawBody: true });
app.setGlobalPrefix("v1");
await app.listen(process.env.PORT ?? 4000);
```

### Environment variables (`.env.example`)

```
# shared
TURSO_DATABASE_URL=file:../../local.db
TURSO_AUTH_TOKEN=
# web
API_ORIGIN=http://localhost:4000
NEXT_PUBLIC_APP_NAME=Corporate Commute
# api
SESSION_SECRET=                 # 32+ random bytes
APP_ORIGIN=http://localhost:3000
PAYSTACK_SECRET_KEY=sk_test_...
PAYSTACK_WEBHOOK_SECRET=        # if using Paystack's signing secret
BLOB_READ_WRITE_TOKEN=          # Vercel Blob (private store)
SMS_API_KEY=
SMS_SENDER_ID=
EMAIL_API_KEY=
JOBS_SECRET=                    # shared secret for /v1/jobs/* calls from the scheduler
SENTRY_DSN=
HOLD_MINUTES=10
WAIT_MINUTES=5
```

### Databases per environment

| Environment | Database | Paystack keys |
|---|---|---|
| Local | `file:local.db` (or `turso dev`) | test |
| Preview (pull requests) | Turso `commute-preview` | test |
| Production | Turso `commute-prod` | test until Phase 7, then live |

---

## 3. Core schema (first cut)

Write these in `packages/db/src/schema/`. Columns listed are the minimum; add `created_at`, `updated_at` (epoch ms) and `version` (integer, default 0) to every mutable table.

| Table | Key columns | Constraints |
|---|---|---|
| `users` | id, phone (unique), legal_name, photo_blob_key, status, terms_version, privacy_version, accepted_at | phone unique |
| `user_roles` | user_id, role (`passenger`/`driver`/`admin_ops`/`admin_verify`/`admin_finance`/`auditor`/`owner`) | unique(user_id, role) |
| `otp_codes` | id, phone, code_hash, expires_at, attempts, consumed_at | index(phone) |
| `sessions` | id, user_id, expires_at, mfa_passed_at | |
| `employment_reviews` | id, user_id, employer, job_title, work_area, linkedin_url, work_email, work_email_verified_at, evidence_type, decision, reviewer_id, reviewed_at, recheck_at | |
| `evidence_files` | id, owner_user_id, kind, blob_key, delete_after | |
| `vehicles` | id, owner_user_id, aggregator_id (nullable), make, model, colour, plate (unique), capacity, status, insurance_expires_at | plate unique |
| `vehicle_drivers` | vehicle_id, driver_id, authorised_from, authorised_to | |
| `routes` | id, name, direction, status | |
| `stops` | id, route_id, seq, name, lat, lng | unique(route_id, seq) |
| `commutes` | id, user_id, outbound_route_id, return_route_id, effective_from, effective_to | one active per user |
| `fare_table` | id, route_id, from_stop_id, to_stop_id, amount_kobo, currency, effective_from | |
| `trips` | id, route_id, driver_id, vehicle_id, departs_at, booking_cutoff_at, capacity, seats_sold, seats_held, fare_kobo, policy_version, status, route_snapshot_json | check seats_sold + seats_held ≤ capacity |
| `trip_stop_times` | trip_id, stop_id, scheduled_at, arrived_at | |
| `bookings` | id, trip_id, passenger_id, pickup_stop_id, dropoff_stop_id, amount_kobo, currency, status, hold_expires_at, boarding_code_hash, policy_version | **unique(trip_id, passenger_id) where status in active set** |
| `assignments` | id, booking_id, trip_id, leg, status, accepted_at | one active per booking |
| `payments` | id, booking_id, provider, provider_ref (unique), idempotency_key (unique), amount_kobo, currency, status, verified_at | |
| `provider_events` | id, provider, event_id/ref (unique), type, raw_json, received_at, processed_at | dedupe |
| `refunds` | id, payment_id, amount_kobo, status, provider_ref, requested_by, approved_by, reason | sum ≤ captured |
| `payouts` | id, driver_id, amount_kobo, status, provider_ref, recipient_code, approved_by | |
| `ledger_entries` | id, journal_id, account, amount_kobo (signed), currency, booking_id, created_at | each journal sums to 0; append-only |
| `incidents` | id, trip_id, category, status, owner_id, resolution | |
| `audit_events` | id, actor_id, actor_role, action, target_type, target_id, reason, before_json, after_json, approver_id, correlation_id, at | append-only |
| `outbox` | id, kind, payload_json, dedupe_key (unique), attempts, next_attempt_at, sent_at, last_error | |
| `idempotency_keys` | key, user_id, request_hash, response_json, created_at | unique(key, user_id) |

Partial unique index for active bookings (SQLite supports partial indexes):

```sql
CREATE UNIQUE INDEX bookings_one_active_per_trip
  ON bookings(trip_id, passenger_id)
  WHERE status IN ('held','confirmed','boarded');
```

---

## 4. Key code patterns

### Seat hold (BKG 02, BKG 03)

```ts
// bookings.service.ts — keep the transaction short; no external calls inside it
const now = Date.now();
return db.transaction(async (tx) => {
  // 1. release this trip's expired holds lazily
  const expired = await tx.update(bookings)
    .set({ status: "hold_expired" })
    .where(and(eq(bookings.tripId, tripId), eq(bookings.status, "held"), lt(bookings.holdExpiresAt, now)))
    .returning({ id: bookings.id });
  if (expired.length) {
    await tx.update(trips)
      .set({ seatsHeld: sql`${trips.seatsHeld} - ${expired.length}` })
      .where(eq(trips.id, tripId));
  }
  // 2. take one seat only if one is free
  const taken = await tx.update(trips)
    .set({ seatsHeld: sql`${trips.seatsHeld} + 1`, version: sql`${trips.version} + 1` })
    .where(and(
      eq(trips.id, tripId),
      eq(trips.status, "published"),
      gt(trips.bookingCutoffAt, now),
      sql`${trips.seatsSold} + ${trips.seatsHeld} < ${trips.capacity}`,
    ))
    .returning({ id: trips.id });
  if (taken.length === 0) throw new ConflictException("NO_SEATS");
  // 3. create the hold (unique index blocks a second active booking)
  const [booking] = await tx.insert(bookings).values({
    id: ulid(), tripId, passengerId, status: "held",
    holdExpiresAt: now + HOLD_MINUTES * 60_000, amountKobo: fare, currency: "NGN", /* … */
  }).returning();
  return booking;
}, { behavior: "immediate" });
```

### Paystack webhook (PAY 04, PAY 05)

```ts
@Post("webhooks/paystack")
async paystack(@Req() req: RawBodyRequest<Request>, @Headers() h: Record<string, string>) {
  if (!this.paystack.verifySignature(req.rawBody!, h)) throw new UnauthorizedException();
  const event = JSON.parse(req.rawBody!.toString("utf8"));
  const stored = await this.events.storeOnce("paystack", event);   // unique ref → returns null if duplicate
  if (stored) await this.payments.process(stored);                  // verify with Paystack API, then confirm
  return { ok: true };                                              // always 200 fast once stored
}
```

- Check Paystack's current docs for the signature header. The newer `Paystack-Signature` header uses a webhook signing secret; the legacy `x-paystack-signature` is an HMAC-SHA512 of the raw body using the secret key. Verify on the **raw** body, before `JSON.parse`.
- `payments.process()` calls Paystack's verify-transaction endpoint, compares reference, amount and currency, then in one transaction: marks the payment verified, moves the seat from `seats_held` to `seats_sold`, confirms the booking, writes ledger entries and an outbox row. If the hold already expired and no seat is free, it queues a full refund instead.

### Idempotency (PAY 03)

A NestJS interceptor on `POST /bookings`, `POST /bookings/:id/pay`, refund and payout endpoints: requires an `Idempotency-Key` header, hashes the request body, returns the stored response for a repeat key with the same hash, and returns `409` if the same key arrives with a different body.

### Outbox worker (TEC 02)

`POST /v1/jobs/outbox` (protected by `JOBS_SECRET`): selects up to N rows where `sent_at IS NULL AND next_attempt_at <= now`, sends each (SMS, email, push), marks sent or schedules a retry with backoff. Called every minute by the external scheduler. Other jobs: `/jobs/expire-holds` (tidy-up only), `/jobs/refund-status`, `/jobs/reconcile` (daily).

### Money journal (PAY 06)

Every money event writes one `journal_id` with entries that sum to zero, e.g. on verified payment of ₦3,000 with ₦300 commission:

| account | amount_kobo |
|---|---|
| paystack_clearing | +300000 |
| passenger_payments | −300000 |
| driver_payable:{driverId} | −270000 (on completion) |
| platform_revenue | −30000 (on completion) |

Refunds and payouts add new balanced journals; nothing is updated or deleted.

---

## 5. Phases

Each phase lists **Build**, **Test** (automated, run in CI) and **Done when** (manual checks on a Vercel preview, on a real phone).

### Phase 0 — Validate by hand (no code)

**Build**
- [ ] Google/Tally form for drivers and passengers (route, times, employer, work email).
- [ ] One WhatsApp group per corridor; daily departure post template.
- [ ] Paystack payment links per fare; spreadsheet: bookings, payments, no-shows, refunds.
- [ ] Short privacy note on the form explaining what is collected and why.

**Done when**
- [ ] 2–4 weeks run; repeat-booking rate and driver retention recorded.
- [ ] Price, corridor and cutoff time confirmed → update D01, D04, D05 in `docs/decisions/`.

### Phase 1 — Foundations

**Build**
- [x] Monorepo with `apps/web`, `apps/api`, `packages/db`, `packages/shared`.
- [x] Drizzle client in `packages/db`; first migration (`users`, `audit_events`, `outbox`, `idempotency_keys`).
- [x] `GET /v1/health` returns DB status and git SHA.
- [ ] Two Vercel projects (`web`, `api`) linked to the repo; env vars per environment; `/api/*` rewrite working. *(configs in repo and rewrite verified locally; linking needs the owner's account: see `docs/DEVELOPER_GUIDE.md` §8)*
- [x] GitHub Actions: lint, type-check, unit tests, `drizzle-kit migrate` against the preview DB.
- [x] Sentry in both apps; request-ID middleware; structured JSON logs.

**Test**
- [x] Health endpoint integration test against a local SQLite file.
- [x] Money helpers: kobo ↔ naira formatting, no floats.

**Done when**
- [ ] Every pull request gets a working web + API preview.
- [ ] A forced error appears in Sentry with a request ID.

### Phase 2 — Trust (VER 01–05, ADM 01–02)

**Build**
- [ ] Phone OTP sign-in: hashed codes, 5-minute expiry, max attempts, rate limit per phone and IP; HttpOnly session cookie.
- [ ] Terms and privacy pages with versions; acceptance stored on the user.
- [ ] Profile + role selection; employment form; work-email code; LinkedIn URL field.
- [ ] Evidence upload to Vercel Blob **private** store via signed upload URL; files never public.
- [ ] Vehicle registration with documents and expiry dates.
- [ ] Admin: sign-in with password + TOTP MFA; verification queue; approve / reject / needs-info with reason; signed, short-lived links to view evidence (access logged).
- [ ] Role guard on every admin route; audit event on every admin action.

**Test**
- [ ] Unapproved driver → `POST /trips` returns 403 (direct API call, not just hidden button).
- [ ] OTP brute force blocked after N attempts.
- [ ] Evidence URL expires; access writes an audit row.
- [ ] Suspension of a user lists their future bookings for operations.

**Done when**
- [ ] A driver and a passenger onboard on a phone; an admin approves both on a laptop; audit log shows every step.

### Phase 3 — Book a seat (RTE 01–02, BKG 01–03, PAY 01–05)

**Build**
- [ ] Admin: routes, ordered stops, fare table.
- [ ] Users: set active commute (outbound + return).
- [ ] Driver: publish trip (route, vehicle, departure, stop times, cutoff, seats); conflict check for overlapping trips.
- [ ] Passenger: search by commute and date; trip detail with driver photo, plate, fare, policy.
- [ ] Seat hold (pattern above) with countdown; Paystack initialise → redirect/inline checkout.
- [ ] Webhook + verify; booking confirmation; receipt page; SMS confirmation via outbox.
- [ ] Late-success path: seat if free, otherwise automatic full refund.

**Test**
- [ ] **Last-seat race:** 20 parallel hold requests on a 1-seat trip → exactly 1 succeeds.
- [ ] Same passenger double-tap → one active booking.
- [ ] Duplicate webhook delivered 3 times → one confirmation, one set of ledger entries.
- [ ] Webhook with wrong amount or currency → rejected, alert raised.
- [ ] Payment after hold expiry with trip full → refund queued, booking not confirmed.
- [ ] Hold expiry releases the seat exactly once.

**Done when**
- [ ] Two phones compete for the last seat on a preview deployment; only one gets it; the other sees a clear message.
- [ ] Paystack test payment end to end, receipt shown, SMS received.

### Phase 4 — Run the journey (TRP 01–03, CAN 01, UX 01–02)

**Build**
- [ ] Driver manifest; "I've arrived" per stop with optional browser geolocation.
- [ ] Waiting timer: starts at max(scheduled pickup, recorded arrival); per-passenger outcome.
- [ ] Boarding: QR + 4-digit code on passenger screen; driver scans or types; per-booking boarding log.
- [ ] Start trip, drop-off per booking, complete trip (only when every booking is resolved).
- [ ] Outbox worker + external scheduler every minute; SMS for arrival and completion.
- [ ] Screens reload state on focus; "last updated" time shown; installable web app manifest.

**Test**
- [ ] Timer cannot start before scheduled pickup when driver is early.
- [ ] Code of a cancelled/unpaid/transferred booking is rejected.
- [ ] Duplicate start/complete calls return the same result.
- [ ] Offline arrival cannot backdate a no-show.

**Done when**
- [ ] A full trip with two passengers runs end to end on real phones on a preview deployment.

### Phase 5 — Handle exceptions (CAN 02, RTE 03, REC 01–04)

**Build**
- [ ] Passenger cancel before/after cutoff; no-show marking after timer; abuse cap counter.
- [ ] Refund requests → Paystack refund API; status from webhooks + `/jobs/refund-status`; failed refunds stay in an ops queue.
- [ ] Driver workplace change: new commute with effective date; affected bookings listed for ops.
- [ ] Incident report; trip interrupted; payouts frozen; ops case.
- [ ] Transfer offer → passenger accept/decline → new assignment leg + new boarding code; no new charge.

**Test**
- [ ] Refunds never exceed the captured amount (including parallel requests).
- [ ] Two admins reassign the same passenger at once → one active replacement.
- [ ] Declining a transfer never frees another passenger's seat.
- [ ] Workplace change never alters a paid booking's destination.

**Done when**
- [ ] Every scenario in spec Section 7 and Section 8 has been run on a preview deployment and recorded.

### Phase 6 — Close the money loop (PAY 06–07)

**Build**
- [ ] Driver entitlement on completion; settlement hold; payout batch for admin review.
- [ ] Bank account verification with Paystack account lookup; transfer recipient stored.
- [ ] Dual approval for payouts, high-value refunds and manual adjustments.
- [ ] Daily reconciliation job: Paystack transactions, refunds and transfers vs ledger; exceptions queue with owner.
- [ ] Finance dashboard and CSV exports (permission-checked, logged).
- [ ] Backup and restore rehearsal into a scratch Turso database.

**Test**
- [ ] Ledger: every journal sums to zero; property test over random event sequences.
- [ ] Refund racing a payout keeps the journal correct and records any recoverable amount.
- [ ] Support role cannot trigger a payout via direct API call.

**Done when**
- [ ] A full test week reconciles to zero differences.
- [ ] Restore rehearsal documented.

### Phase 7 — Controlled pilot

**Before inviting anyone**
- [ ] Vercel **Pro**; Paystack business verified, **live** keys in production only.
- [ ] Privacy notice and terms final; DPIA done; NDPC registration checked; breach plan written (spec Section 15).
- [ ] Legal view on Lagos e-hailing licensing (D11) and driver insurance.
- [ ] MFA on Vercel, Turso, Paystack, GitHub, SMS provider.
- [ ] Pilot targets written down (D09).

**Run**
- [ ] Invite a limited group on one corridor; staffed support during trip hours.
- [ ] Weekly review of the pilot measures (spec Section 14); log changes against requirement IDs.

### Phase 8 — Mobile and scale (only after the pilot meets its targets)

- [ ] React Native (Expo) app using `/v1` and `packages/shared` schemas.
- [ ] Native push notifications; keep SMS for critical alerts.
- [ ] Move to PostgreSQL if needed: rewrite `packages/db/src/schema` with `pg-core`, regenerate migrations, copy data, run the full test suite.

---

## 6. Testing setup

- **Unit and integration:** Vitest (or Jest from the Nest template) with a fresh SQLite file per test run; run all migrations first.
- **Concurrency tests:** fire parallel HTTP requests at the local API (`Promise.all`) — required for the last-seat race and refund races.
- **Webhook tests:** fixture payloads signed with the test secret; replay duplicates and out-of-order events.
- **End-to-end:** Playwright with a phone viewport for passenger and driver flows; desktop viewport for admin.
- **Paystack:** test keys and test cards only until Phase 7.
- Keep a `docs/test-runs/` log: date, phase, preview URL, results, issues.

---

## 7. Definition of done (every pull request)

- [ ] Requirement IDs referenced in the PR description.
- [ ] Types pass, lint passes, tests pass in CI.
- [ ] New tables have a migration; no edits to old migrations.
- [ ] Admin actions write audit events; user-facing changes write outbox rows.
- [ ] No secrets, tokens or personal data in logs.
- [ ] Preview deployment checked on a phone.
