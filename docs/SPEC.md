# Corporate Commute Product Specification

An editable plan for a web-first commute pilot, an operations dashboard and a later mobile app

| Field | Value |
|---|---|
| Owner | Adesola Adeyemi |
| Version | 0.2 (web-first pilot) |
| Date | 12 December 2026 |
| Previous version | 0.1, 27 October 2026 |
| Classification | Confidential product planning |

## What changed in version 0.2

- **Web first, mobile later.** The pilot is a mobile-friendly, installable web app. The React Native app moves to the phase after the pilot proves demand.
- **Pilot stack chosen for free or low-cost hosting.** Next.js for the web app, NestJS for the API, Turso (SQLite) for the database and Drizzle ORM, all deployed on Vercel. PostgreSQL and the final backend language are deferred to decision D10.
- **Vercel limits designed in.** No long-running workers, once-a-day cron on the free plan, and short log retention are handled explicitly (Section 12).
- **A cheap validation step before code.** Phase 0 runs the service by hand for a few weeks so demand and pricing are tested before building.
- **Seat-hold, payment and background-job rules rewritten** for SQLite and serverless functions (Sections 6, 9 and 12).
- **Compliance added as its own section** (Section 15): Nigeria Data Protection Act duties and Lagos transport licensing are now launch blockers, not footnotes.
- **New open decisions** D10 to D13 for the backend language, legal operating model, hosting plan and notification channel.
- Requirement IDs from version 0.1 are unchanged. New requirements have new IDs.

## 1 Product direction

Connect corporate workers who need a reliable commute with verified drivers offering seats on the same route. Start with scheduled, one-way journeys on a small number of approved routes. A passenger should be able to find a trip, pay for one seat, meet a verified driver and reach the agreed destination. Operations must be able to handle exceptions and account for every payment.

The first release uses manual verification and admin-assisted recovery to test the service before investing in automatic dispatch, fleet management or recurring subscriptions. The product name Corporate Commute is a working label.

### Why web first

- **One codebase to change quickly.** Pricing, wording and flows will change weekly during the pilot. A web app ships changes instantly, with no app-store review.
- **Nothing to install.** Invited users open a link. Those who use it daily can add it to their home screen.
- **The API is reused later.** The NestJS API and shared validation rules are written so the React Native app can call the same endpoints.

What the web cannot do as well as a native app, and how the pilot copes:

| Limitation | Pilot approach |
|---|---|
| Push notifications on iPhone only work when the site is added to the home screen | Critical messages (booking, driver arrival, cancellation, refund) go by SMS or WhatsApp. Web push is a bonus. |
| No background location | Location is only captured when the driver taps "I've arrived" (already the v0.1 scope). |
| The browser may close mid-trip | Every trip screen reloads its state from the server on open (UX 02). |

### The first release succeeds when

A small invited group completes paid commutes with accurate seat availability, verified participants, clear pickup rules and support that can resolve failed trips. Downloads and registrations alone do not show that the core service works.

## 2 Users and founder requirements

### Founder requirements

- Connect corporate workers driving a route with corporate workers travelling as passengers.
- Drivers and passengers each choose one route at a time.
- Use LinkedIn and supporting details to establish corporate worker status during onboarding.
- Support driver workplace changes, passenger no-shows and reassignment after a vehicle failure.
- Provide aggregator, driver, passenger and admin user types, plus monitoring, transaction visibility and audits.
- **Stack (updated in v0.2):** Next.js web app and NestJS API on Vercel with Turso and Drizzle for the pilot. React Native for the later mobile app. PostgreSQL and the long-term backend language are decided after the pilot (D10).

### Role definitions

| Role | Responsibility | First release treatment |
|---|---|---|
| Passenger | Books and takes a seat on a scheduled trip. | Self-service web flow on a phone. |
| Driver | Operates an approved vehicle and carries the booked passengers. | Verified corporate worker driving their own or an authorised vehicle. |
| Aggregator | Owns or controls vehicles and authorises drivers to use them. | Kept in the data model as a nullable vehicle owner; no screens in the pilot. |
| Admin | Verifies users, manages operations and reviews money movements. | Restricted web dashboard with auditable permissions. |

Terminology: use **driver** for the person driving and **passenger** for the customer booking a seat. Avoid "rider" in the interface because it can mean either.

### Eligibility

An aggregator-employed driver may be a professional chauffeur rather than a corporate worker, which conflicts with a strict corporate-workers-only rule.

> Proposed pilot: corporate owner-drivers only. Keep the aggregator concept in the data model, and decide a separate verification policy before accepting professional drivers. Aggregators never bypass driver or vehicle approval.

An account may eventually hold several roles, but the person selects the mode they are using. The system prevents anyone from driving and travelling as a booked passenger on overlapping trips.

## 3 First release boundary

### Phase 0: validate before building (new)

Run the service by hand for two to four weeks with 5 to 10 drivers and 20 to 40 passengers on one corridor:

- A simple sign-up form and a WhatsApp group per corridor.
- Drivers post departures; an operator confirms seats by hand.
- Passengers pay through a Paystack payment link.
- A spreadsheet logs bookings, no-shows, cancellations and refunds.

Exit condition: at least half of the passengers book again in week two or later, and drivers still want to offer seats at the tested price. If not, change the corridor, price or audience before writing the full system.

### Proposed pilot

An invitation-only web service on one or two commute corridors, with fixed pickup and drop-off points and a limited operating window. Lagos and NGN are the planning defaults; the city, corridors and currency still need confirmation (D01). Trips are individually booked and dated. A return journey is a separate trip in the opposite direction.

| Required for the first release | Deferred until the pilot proves demand |
|---|---|
| Phone verification, profiles and manual employment checks | Automated employment scoring and automatic LinkedIn verification |
| Driver and vehicle approval; one active commute (D03) | Aggregator fleet portal and several active commutes |
| Dated departures with fixed stops, seats and upfront fare | Door-to-door routing, dynamic pooling and surge pricing |
| One-seat booking, online payment and booking receipt | Cash, in-app wallet, subscriptions and employer invoicing |
| Arrival, boarding confirmation, start and completion | Automatic trip generation and live fleet tracking |
| Cancellation, refund queue and support-assisted transfer | Automatic rescue guarantees and intelligent redispatch |
| Admin verification, operations, payments and audit log | Promotions, referrals and complex analytics |
| Installable mobile web app with SMS or WhatsApp alerts | React Native apps in the app stores |

### Operating constraints

- One passenger account books one seat per trip. Driver capacity excludes the driver and never exceeds approved passenger capacity.
- No unapproved vehicle or driver substitution. Any change on a booked departure needs operations review and passenger notification.
- Only a finite list of dated departures is published. No booking without an available approved driver, vehicle and route.
- The full price, pickup point, departure time and refund policy are shown before payment.
- Staffed support runs during pilot trip hours. New departures pause if support or essential safety processes are unavailable.

### Scope discipline

Build one complete paid commute before adding marketplace growth features. Manual work is fine for verification, recovery and payout review, but it happens through controlled records with a reason and an audit trail. Direct database edits are not an operating workflow.

## 4 Onboarding and verification

### Required account information

**VER 01** Verify a phone number by one-time code and capture legal name, profile photo, role and acceptance of the current terms and privacy notice. Store the accepted terms and privacy versions and the acceptance time. Rate-limit code requests per phone number and per IP address, and provide a clear account recovery path.

**VER 02** Collect employer name, job title, work area and LinkedIn profile URL. Use work email confirmation as the main employment check: send a code to the work address. Where no work email exists, accept an admin-reviewed employment document with unnecessary details redacted. Never ask for a LinkedIn password or scrape private profiles. A profile URL alone is not proof of employment.

**VER 03** Verify passengers as well as drivers. Allow another evidence route for eligible people without LinkedIn. Admin records the evidence type, outcome, reviewer, review date and recheck date.

**VER 05 (new)** Collect only what verification needs. Once an employment document has been reviewed, keep the decision record and delete the file after the retention period in D07. Show users which data is collected and why, in plain language, at the point of collection.

### Driver and vehicle checks

**VER 04** Before a driver can publish trips, require identity review, driving licence review, vehicle details, registration or owner authorisation, insurance evidence suitable for carrying paying passengers, and an operational vehicle check. Confirm the exact documents for the launch market (see Section 15). Employment approval does not replace driving or vehicle checks.

Capture make, model, colour, number plate, approved passenger capacity and driver assignment. Track document expiry dates.

### Verification states

| State | What the user can do |
|---|---|
| Draft or pending | Complete the profile and see onboarding progress. No paid booking or trip publishing. |
| Needs information | See the specific request and resubmit only that evidence. |
| Approved | Use the features of the approved role while documents are current. |
| Rejected or suspended | See the reason and how to contact support. No new bookings or departures. |
| Expired | Reverify. Operations resolves existing bookings before affected departures. |

Acceptance: an unapproved driver cannot publish a trip through the web app or a direct API request. A suspension alerts operations about all future bookings. Evidence files are stored privately, opened only by authorised reviewers through links that expire within minutes, and every access is logged.

## 5 Routes and workplace changes

### Definitions

A **route** is an approved directional corridor with ordered pickup and drop-off points. A **trip** is one departure on a route, at a date and time, with a particular driver and vehicle. A **commute** is the pair of routes a user follows: to work in the morning and home in the evening.

**RTE 01 (revised)** Each driver and passenger has one active commute at a time: one outbound route and its matching return route. This keeps the founder's "one route at a time" rule while letting people travel both ways without switching settings twice a day (D03). Changing it affects future discovery and publishing, never confirmed bookings.

**RTE 02** Admin creates or approves routes and stops. Drivers publish a dated trip with route, vehicle, departure time, scheduled pickup time at each stop, booking cutoff, seats and fare. The fare per seat comes from an admin-approved fare table. Passengers choose a pickup and a later drop-off on the same route.

### Matching rules

- Match route, direction, date and departure window; the pickup must come before the drop-off.
- Only show departures with approved participants and vehicles, a bookable status and free seats.
- Use exact approved stops at first. Show "no departures" clearly and let the user change date or commute; never promise an unseen driver.
- For the pilot, a sold seat is taken for the whole trip, even if the passenger gets off early.

### When a driver changes workplace

**RTE 03** Create a new commute with an effective date. Unbooked future trips may be cancelled or republished. Booked trips keep a snapshot of their original route, fare, stops, driver and vehicle; the driver either honours them or asks operations to cancel.

Operations lists the affected passengers, offers an equivalent trip with their consent, or starts a refund, and keeps both the old and new assignments. If no approved route serves the new workplace, the driver cannot publish there until one is approved.

Acceptance: changing workplace never alters the destination of a paid booking. Overlapping driver, vehicle or passenger commitments are rejected using planned journey time plus a configurable turnaround buffer.

## 6 Booking and trip operation

### Booking a seat

**BKG 01** A verified passenger picks a dated trip, reviews the driver, vehicle, pickup instructions, fare and policy, then requests one seat. The API checks eligibility and creates a short seat hold. Proposed hold: **10 minutes**, configurable, shown as a countdown. (v0.1 proposed five; ten leaves time for bank transfer and USSD payments, which are common in Nigeria.)

**BKG 02 (revised for SQLite)** Take the seat with a single conditional update, so two people can never take the last seat:

- `UPDATE trips SET seats_held = seats_held + 1 WHERE id = ? AND status = 'published' AND seats_sold + seats_held < capacity` and check that exactly one row changed.
- A unique index stops the same passenger holding or booking the same trip twice.
- Run the hold insert and the seat update in one transaction batch. Never keep a database transaction open while calling Paystack or any other service.
- Confirm the booking only after the payment is verified on the server. Expired or cancelled holds release their seat exactly once.

**BKG 03 (new)** Holds expire without needing a background job: every query that counts seats treats a hold past its expiry time as released, and the next write tidies it up. A scheduled sweep only cleans up; correctness never depends on it.

If payment succeeds after a hold has expired, never displace another passenger. Take a still-free seat if the trip is bookable; otherwise refund in full and show that the ride was not confirmed. A payment receipt alone is not a boarding ticket.

### At pickup and during the trip

**TRP 01** The driver taps "I've arrived" at the approved stop. Record the server time and the browser's location if the driver allows it. Notify passengers due at that stop and show the waiting timer. An arrival recorded while offline cannot create a backdated no-show; support resolves it from the evidence.

**TRP 02** Confirm boarding per passenger with a booking-specific code, shown as a QR code and a short 4-digit code on the passenger's screen. The driver scans it or types the digits. A code cannot board someone cancelled, unpaid or already transferred. Log boarding and drop-off per booking.

**TRP 03** Close bookings at the stated cutoff. At each stop, apply the wait rule only to passengers due there. Complete the trip only when every booking is completed, cancelled, a no-show or in an incident workflow.

| Record | Normal lifecycle |
|---|---|
| Trip | Draft → published → boarding → in progress → completed |
| Booking | Held → confirmed → boarded → completed |
| Exception paths | Hold expired, cancelled, no-show, interrupted or recovery pending; transfers keep linked assignment history |

Acceptance: simultaneous attempts at the last seat confirm at most one booking. Repeated taps, retries and duplicate start or completion requests return the existing result. One passenger's no-show changes only that booking.

## 7 Cancellations and passenger no-shows

### Proposed pilot policy

The founder's idea is to return the online payment when a passenger does not travel. For a small invited pilot, keep full refunds for cancellations and validated no-shows, with two protections added in v0.2:

- **Abuse cap:** after two no-shows in 30 days, further no-shows are not refunded automatically and go to support review.
- **Driver goodwill:** during the pilot, the platform may pay the driver a small fixed amount for each validated no-show, recorded as a platform expense (D05).

A refund is a recorded process, not a promise of instant bank credit.

| Event | Proposed outcome | Operational action |
|---|---|---|
| Passenger cancels before the booking cutoff | Full refund; seat released if the trip is still bookable. | Record cancellation time and reason. |
| Passenger cancels after the cutoff | Full refund during the pilot; review before public launch. | Record and count towards the abuse cap. |
| Passenger absent after a valid wait | Mark as no-show; full refund within the abuse cap. | Driver may leave after the timer ends. |
| Driver cancels or does not arrive | Alternative trip with consent, or full refund. | Alert operations and review driver conduct. |
| Vehicle fails during the journey | Recovery workflow; compensation reviewed. | Freeze affected settlement (Section 8). |
| Passenger boards then gets off early | No automatic refund. | Completed service or incident review. |
| Payment succeeds without a seat | Full refund; no confirmed booking. | Notify passenger and reconcile payment. |

### The waiting rule

**CAN 01** The five-minute wait starts at the later of the booked pickup time and the driver's recorded arrival at that passenger's stop. An early driver cannot use up the passenger's waiting time; a late driver still gives the full wait. When the timer ends, the driver may mark absent passengers as no-shows. Store arrival, notification attempts, timer start and end, and the driver's action. A failed notification alone is not evidence of absence. Disputed cases go to support; drivers never decide financial penalties.

**CAN 02** Show the refund status (requested, processing, succeeded or failed) with the amount and reference. A failed refund stays visible to operations until resolved. Any future cancellation fee needs a new policy version that passengers accept before booking; existing bookings keep their original policy.

## 8 Vehicle failure and reassignment

**REC 01** A driver or passenger reports a breakdown or interrupted journey. The driver stops somewhere safe where possible. The app shows the agreed incident contacts and makes clear it is not an emergency service: genuine emergencies need the local emergency services. Record location, affected bookings, incident type and contact attempts.

**REC 02** Mark the trip interrupted, freeze affected payouts and open an operations case. Operations looks for approved drivers on the same route with free seats and a workable pickup time. A driver already in service cannot be given a conflicting trip.

**REC 03** Offer each passenger the replacement driver, vehicle, pickup point and expected delay. The passenger must accept. Reserve the replacement seat before closing the original assignment, and never create two active assignments for one booking.

**REC 04** Keep the original booking and payment reference, and add a new assignment and trip leg with a new boarding code. Never charge the passenger again because of a reassignment.

If no recovery is possible, offer the passenger the choice to keep waiting or cancel. Proposed pilot fallback: full refund of the affected booking, subject to review of the incident evidence. Rescue costs above the original fare are paid by the platform up to a limit set before launch (D06).

Acceptance: two admins reassigning the same passenger produce one active replacement. Declining a transfer never releases another passenger's seat.

## 9 Payments, refunds and driver settlement

### Commercial model to confirm

**PAY 01** Proposed model: one fixed fare per seat, with any platform commission shown in advance. Use **Paystack** as the single provider for the pilot: card, bank transfer and USSD for passengers, Refunds for passengers and Transfers for driver payouts. One currency (NGN). No stored balances or wallet.

### Money movement requirements

**PAY 02** Store amounts as whole numbers in kobo, with the currency. NGN 3,000 is stored as 300000. Never use floating-point numbers for fares, refunds or settlements.

**PAY 03** Use idempotency keys for payment creation, refund requests and payouts, and enforce unique provider references. A key reused with a different amount or booking must fail.

**PAY 04** Verify every Paystack webhook signature against the raw request body before trusting it, then confirm the transaction by calling Paystack's verify endpoint. Check reference, amount and currency. A success screen in the browser never confirms a payment.

**PAY 05** Store every incoming event first, deduplicate it by provider event and reference, then process it. Duplicate or late events never confirm a seat or credit earnings twice. A stale failure event cannot reverse a verified success.

**PAY 06** Keep payment, booking, refund and payout states separate. Record charges, fees, driver entitlements, refunds and payouts in an append-only, balanced money journal. Correct mistakes with linked reversal entries, never by deleting rows.

### Refunds and payouts

Refund to the original payment method where Paystack supports it. Total successful and pending refunds never exceed the captured amount. Driver earnings become payable only after a verified completion and the settlement hold (D08). Payouts go to a bank account verified with Paystack's account lookup. High-value refunds, payout account changes and manual adjustments need a second approver.

**PAY 07** Reconcile Paystack charges, refunds and payouts against the journal at least daily and after incidents. Alert on payments without bookings, long-pending refunds, unmatched references and settlement mismatches. Every discrepancy has an owner and a resolution record.

## 10 Admin dashboard and audit

| Module | What operations can see and do |
|---|---|
| Overview | Upcoming trips, seats booked, active incidents, cancellations, payment exceptions and pending verification. |
| People and vehicles | Review evidence, approve or suspend, track expiry and see affected future trips. |
| Routes and departures | Approve stops, set fares and schedules, view passenger lists, prevent conflicts and cancel with a reason. |
| Bookings and recovery | Search by reference, see event history, manage no-shows and offer transfers. |
| Finance | Charges, refunds, fees, driver entitlements, payouts and reconciliation exceptions; permitted exports. |
| Support and audit | Incident cases, recorded decisions, and who did what, when, with before and after values. |

**ADM 01** Every admin has an individual account with a password and an authenticator-app code (MFA). Permissions are enforced in the API, not just hidden in the interface. Roles: operations, verification reviewer, finance, auditor (read-only) and owner (manages permissions). One person may hold several roles during the pilot, but live payouts still need a second approver.

**ADM 02** Record the actor and role, action, target record, server time, reason, correlation ID, values before and after, and approver where required. Link every manual refund, suspension, route change, transfer and financial adjustment to a case. Log access to evidence files and every export. Audit records are append-only for the application; never log passwords, tokens, card data or whole identity documents.

Acceptance: support cannot trigger a payout through a direct API call. A completed refund can be traced from booking to Paystack reference to requester and approver.

## 11 Web experience and trust

### Minimum screens

| Mode | Screens and key actions |
|---|---|
| Shared | Sign in, onboarding, verification status, role selection, profile, active commute, support. |
| Passenger | Available trips, trip detail, fare and policy, payment, receipt, pickup instructions, boarding code, journey and refund status. |
| Driver | Vehicle approval, publish departure, upcoming trips, passenger list, arrival timer, boarding check, start, finish, report a problem. |
| Recovery | Incident details, support contact, replacement offer, accept or decline, new pickup instructions. |
| Admin | The dashboard modules in Section 10, usable on a laptop. |

Design every passenger and driver screen for a phone first. Make the app installable (web app manifest and icons) so daily users can open it from their home screen.

### Notifications and weak connectivity

**UX 01** Notify users of verification decisions, bookings, driver arrival, cancellations, changes affecting their bookings, recovery offers, completion and refund status. Critical messages go by SMS or WhatsApp (D13); web push and email are extra channels. Keep an in-app message history, and record delivery failures.

**UX 02** Save every notification on the server and retry failed sends. Reload booking and payment status whenever a screen opens or regains focus. Show pending actions honestly on a weak connection. Never allow unverified offline payment, duplicate boarding or backdated trip changes. Show the last update time on trip screens.

### Safety and privacy

**TRU 01** Show the approved driver photo, number plate, stop and booking reference. Provide an incident report button and a way to share a trip summary with a trusted contact. Never show a user's home address, employment evidence or identity documents to other users.

**TRU 02** Collect location only for a stated purpose with clear consent: the driver's arrival and incident reports. No continuous tracking in the pilot. The dashboard never implies live vehicle location when it only has the last recorded event.

**TRU 03** Set retention periods for evidence, location, trip and financial records, and the process for account deletion and data breaches, before launch (Section 15). Store evidence privately, encrypt in transit and at rest, and log access.

**TRU 04** Before carrying real passengers, get a launch-market review of transport licensing, insurance for carrying paying passengers, terms, privacy practices and payment arrangements. This specification lists readiness tasks; it does not establish legal compliance or insurance cover.

## 12 Technical architecture (rewritten for the web pilot)

### Chosen pilot stack

| Component | Choice | Notes |
|---|---|---|
| Web app (passenger, driver, admin) | Next.js (App Router, TypeScript), Tailwind CSS | One app with three areas. Installable on phones. Deployed on Vercel. |
| API | NestJS (TypeScript) | One modular API, deployed on Vercel as a single function. Later reused by the mobile app. |
| Database | Turso (hosted SQLite) | Separate databases for development, preview and production. |
| ORM | Drizzle ORM and Drizzle Kit | Typed queries and SQL migrations. Supports Turso and PostgreSQL. |
| Shared code | A shared package of Zod schemas, types and constants | The same validation runs in the web app and the API. |
| Payments | Paystack | Checkout, verify, refunds, transfers and webhooks. |
| Files | Vercel Blob, private store | Evidence files, opened through short-lived signed links. |
| SMS and OTP | A Nigerian SMS provider such as Termii | Phone codes and critical alerts. |
| Email | A transactional email service such as Resend | Work-email codes and receipts. |
| Errors and logs | Sentry (free tier) or similar | Vercel's free plan keeps runtime logs only briefly. |

### How the pieces fit

- One Git repository with two Vercel projects: `apps/web` (Next.js) and `apps/api` (NestJS).
- **The browser only talks to the web app's domain.** Next.js forwards `/api/*` to the NestJS deployment with a rewrite. Session cookies then stay first-party (`HttpOnly`, `Secure`, `SameSite=Lax`) and there is no cross-origin setup.
- NestJS holds all business rules and is the only code that writes to the database. Next.js renders screens and calls the API.
- Paystack webhooks go directly to the API's own URL.

### Rules for running on Vercel

**TEC 05 (new)** Design for serverless:

- **No long-running work inside a request.** Each request finishes its database work, then returns. Slow external calls (SMS, email) go through the outbox (TEC 02).
- **No in-process schedulers.** Timers in NestJS do not run between requests on Vercel. Holds expire lazily (BKG 03).
- **Scheduled jobs.** Vercel's free plan only allows cron jobs once a day. For the outbox, refund checks and reconciliation, use an external scheduler that calls a protected API endpoint every minute (for example Upstash QStash or cron-job.org), or upgrade to Vercel Pro for per-minute cron (D12).
- **Commercial use.** Vercel's free Hobby plan is for non-commercial, personal use only. Build and test on Hobby; move to Pro before taking real payments (D12).
- **Logs.** Send errors to Sentry and keep the audit trail in the database, because the free plan keeps runtime logs only briefly.

### Concurrency on Turso (SQLite)

**TEC 01 (revised)** Turso processes write transactions one at a time, which makes seat and money updates safe, as long as transactions stay short:

- Use single conditional updates for capacity changes (BKG 02).
- Group related writes into one batch transaction. Interactive transactions lock the database for writing and time out after a few seconds, so keep them to a handful of statements and never call an external service inside one.
- Model legal state changes explicitly and reject stale updates with a `version` column.
- Index route and departure searches and reference lookups.

**TEC 02** Write outbox rows in the same transaction as booking or payment changes. A worker endpoint, triggered by the scheduler, sends notifications and provider commands with stable deduplication keys and retries failures.

### Keeping the database switchable

Drizzle lets the database change later with limited work, provided the code follows these rules:

- All database access goes through repository classes in the API. No SQL in controllers or the web app.
- Use portable column types: text IDs (ULID or UUID), integer money in kobo, integer UTC timestamps in milliseconds, text enums checked by the application.
- Avoid SQLite-only features in queries.

Moving to PostgreSQL means rewriting the schema file with Drizzle's PostgreSQL table builders, generating new migrations and copying the data. Query code mostly stays the same. Do this when write volume or reporting needs outgrow Turso (D10).

### Security and operations

**TEC 03** Authenticate every protected endpoint and authorise every record access. Rate-limit sign-in, code requests and booking attempts. Keep secrets in Vercel environment variables, never in Git. The browser never stores identity evidence or payment secrets; card details stay with Paystack.

**TEC 04** Separate development, preview and production, each with its own database and Paystack test or live keys. Use versioned migrations, a health endpoint, structured logs with request IDs, error alerts, regular database backups and a tested restore. Alert on stalled holds, failed jobs, money mismatches and unanswered incidents. Version the API (`/v1`) so the mobile app can follow.

### After the pilot

- **Mobile app:** React Native (Expo) calling the same `/v1` API and reusing the shared Zod schemas.
- **Database:** move to PostgreSQL when needed (see above).
- **Backend:** keep NestJS, or move to Spring Boot if the team or scale requires it (D10). The module boundaries below map one-to-one to Spring modules.

## 13 Domain records and API boundaries

### Core records

| Record | Meaning and key relationships |
|---|---|
| User and role | Identity, verified phone, roles, account state, accepted policy versions. |
| Employment review | Employer, work email status, LinkedIn URL, evidence metadata, decision and reviewer. |
| Vehicle and authorisation | Owner (driver or aggregator), capacity, approval, documents, authorised driver history. |
| Route, stop and commute | Directional corridor, ordered stops, approved status; a commute links an outbound and a return route. |
| Trip | Dated route snapshot, driver, vehicle, timing, capacity, seats sold and held, fare, policy version, status, version. |
| Booking and seat hold | Passenger, trip, stops, amount, hold expiry and lifecycle; one seat for the pilot. |
| Assignment and trip leg | Original and replacement trips, consent, reserved seat, boarding and completion. |
| Payment and money journal | Paystack references, idempotency keys, currency, charges, entitlements, balanced entries. |
| Refund and payout | Separate lifecycles, amount, approval, provider reference, related journal entries. |
| Incident and audit event | Affected records, evidence, case owner, resolution, append-only action history. |
| Notification and outbox | Recipient, event, channel, retry state, deduplication key. |

### API modules (NestJS)

| Module | Example endpoints (all under /v1) |
|---|---|
| Auth | POST /auth/otp/request, POST /auth/otp/verify, POST /auth/logout |
| Users and verification | GET /me, PATCH /me, POST /me/employment, POST /me/work-email/verify, POST /evidence/upload-url |
| Vehicles | POST /vehicles, GET /vehicles/mine |
| Routes and commutes | GET /routes, PUT /me/commute |
| Trips | POST /trips, GET /trips/search, GET /trips/:id, POST /trips/:id/arrive, /start, /complete, /interrupt |
| Bookings | POST /bookings (hold), POST /bookings/:id/pay, GET /bookings/:id, POST /bookings/:id/cancel, POST /bookings/:id/board |
| Payments | POST /webhooks/paystack, POST /jobs/reconcile (scheduler only) |
| Admin | /admin/verifications, /admin/trips, /admin/bookings, /admin/refunds, /admin/payouts, /admin/incidents, /admin/audit |
| Jobs | POST /jobs/outbox, POST /jobs/expire-holds (scheduler only, shared secret) |

### Record integrity

Never overwrite the historical driver, fare, route or policy of a confirmed booking. Keep profile data separate from transaction snapshots, with separate retention rules. Store all times as UTC instants and display them in Africa/Lagos time. Every transfer, refund and payout has a stable reference for support.

## 14 Delivery plan and launch acceptance

### Build in complete, usable increments

| Phase | Deliverable | Exit condition |
|---|---|---|
| 0 Validate by hand | Forms, WhatsApp, payment links, spreadsheet. | Repeat bookings and driver interest at the tested price. |
| 1 Foundations | Monorepo, both apps on Vercel, Turso, Drizzle, CI, health check, error tracking. | A preview deployment per pull request; migrations run in CI. |
| 2 Trust | Phone sign-in, profiles, work email, evidence upload, admin review, vehicle approval, admin MFA, audit log. | An unapproved driver cannot publish through the UI or API. |
| 3 Book a seat | Routes, commutes, publish trips, search, seat hold, Paystack payment, webhook, receipt. | The last-seat race and duplicate webhooks never overbook or double-charge. |
| 4 Run the journey | Arrival, waiting timer, boarding code, start, completion, SMS alerts, outbox. | A full trip runs end to end on two phones. |
| 5 Handle exceptions | Cancellations, no-shows, refunds, incidents, consented transfers. | Every exception scenario in this section passes. |
| 6 Close the money loop | Driver entitlements, settlement hold, approved payouts, daily reconciliation, restore rehearsal. | Money journal balances against Paystack for a full test week. |
| 7 Controlled pilot | Invite a limited group on Vercel Pro with live keys. | Pilot measures reviewed against targets set beforehand. |
| 8 Mobile and scale | React Native app; PostgreSQL if needed. | Only after the pilot meets its targets. |

### Release scenarios that must pass

- An unverified or suspended driver cannot publish; an expired vehicle approval flags affected booked trips.
- Two people competing for the last seat never cause overbooking. Double taps and late payment success never create duplicate charges or tickets.
- Duplicate and out-of-order payment events never change balances twice; a refund racing a payout keeps the journal correct.
- The five-minute no-show timer never starts before the booked pickup time or the recorded arrival.
- Workplace changes keep booked journeys; breakdown transfers need consent and never charge twice.
- Unauthorised admin actions fail; every approved financial adjustment is traceable. A backup can be restored into a test database.

### Pilot measures

Completed paid bookings as a share of confirmed bookings, pickup punctuality, no-shows, driver cancellations, recovery success, refund turnaround, repeat booking, seat occupancy, and contribution after payment, support and rescue costs. Split by route and departure time. Set numeric targets before the pilot (D09).

## 15 Compliance and launch readiness (new)

This section lists what to check; it is not legal advice. Have a licensed Data Protection Compliance Organisation and a transport lawyer confirm each item before launch.

### Data protection (Nigeria Data Protection Act 2023 and GAID 2025)

- **Registration.** An organisation processing personal data of more than 200 people within six months is treated as a data controller of major importance and must register with the Nigeria Data Protection Commission. A growing pilot will likely cross this line.
- **Impact assessment.** Identity documents, employment evidence and location data are high-risk processing. Complete a Data Privacy Impact Assessment before launch.
- **Privacy notice and consent.** Publish a plain-language privacy notice and record which version each user accepted (VER 01).
- **Data stored outside Nigeria.** Vercel, Turso and Paystack may store or process data abroad. State this in the privacy notice and record the legal basis for the transfer.
- **Breaches.** Notify the Commission within 72 hours of becoming aware of a breach likely to put people at risk, and tell affected users promptly. Write the response plan before launch.
- **Retention and deletion.** Set retention periods for each record type (D07) and build account deletion that keeps only what finance and law require.
- **Processor agreements.** Sign data processing terms with each provider; Vercel's terms of this kind apply to paid plans.

### Transport

- **Licensing.** Lagos State licenses e-hailing operators through its Ministry of Transportation, with licence fees and vehicle inspection requirements. Confirm whether a paid seat-sharing service between corporate workers falls under these rules before charging fares (D11).
- **Insurance.** Confirm that drivers' insurance covers carrying paying passengers, or arrange cover. Many private policies exclude it.
- **Terms.** Terms of service for passengers and drivers, covering fares, refunds, conduct, liability and incidents.

### Hosting and accounts

- Move Vercel to Pro before live payments (D12).
- Use Paystack live keys only in production, after business verification.
- Enable MFA on Vercel, Turso, Paystack, GitHub and the SMS provider accounts.

## 16 Decisions and future iterations

### Decision register

All entries are open. The owner records the chosen option, rationale and effective version before the related feature ships.

| ID | Decision needed | Proposed starting position |
|---|---|---|
| D01 | City, routes and operating hours | Small invited pilot; Lagos is a candidate. |
| D02 | Corporate eligibility and aggregator drivers | Corporate owner-drivers first; aggregator tools later. |
| D03 | Meaning of "one route at a time" | One active commute: an outbound route and its return route. |
| D04 | Pricing, commission and payment provider | Fixed fare per seat; Paystack; no wallet. |
| D05 | No-show and cancellation economics | Full refunds with an abuse cap; platform-funded driver goodwill during the pilot. |
| D06 | Recovery cost and partial journey refunds | Admin recovery; full refund fallback; rescue spending cap. |
| D07 | Support, verification and retention rules | Staffed trip hours; manual review; retention set per record type. |
| D08 | Settlement hold and financial approvers | Payable after completion plus a hold; dual approval. |
| D09 | Pilot targets | Numeric targets set before Phase 7. |
| D10 (new) | Long-term backend and database | Keep NestJS; move to PostgreSQL when Turso limits are reached; Spring Boot only if a clear need appears. |
| D11 (new) | Legal operating model | Get a legal view on e-hailing licensing for paid seat-sharing before charging fares. |
| D12 (new) | Hosting plan | Vercel Hobby for build and test; Vercel Pro from the first real payment. |
| D13 (new) | Critical notification channel | SMS first; add WhatsApp Business if costs and approval allow. |

### Future ideas backlog

Aggregator self-service and professional driver rules; recurring weekday bookings; employer partnerships and invoicing; subscriptions; live trip sharing; masked calling; route demand collection; automated recovery; ratings and complaints; part-trip seat reuse; React Native apps. Promote an idea only when it fixes a measured pilot problem.

### Template for adding an idea

| Field | Entry |
|---|---|
| Idea ID and date | [add] |
| Owner and status | [add] |
| User problem, evidence and priority | [add] |
| Change and impact on safety, money and support | [add] |
| Acceptance criteria, decision and target release | [add] |

### Change history

| Version | Date | Summary |
|---|---|---|
| 0.1 | 27 October 2026 | Initial specification and proposed pilot boundary. |
| 0.2 | 12 December 2026 | Web-first pilot on Vercel; Next.js, NestJS, Turso and Drizzle; Phase 0 validation; SQLite seat-hold and serverless job rules; Paystack; compliance section; decisions D10 to D13. |
| Next review | [date] | Resolve D01 to D13 and record changes with requirement IDs. |
