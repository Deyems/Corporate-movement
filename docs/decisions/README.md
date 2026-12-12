# Decision register

One file per decision when it is resolved, named `Dxx-short-name.md`, using the template below.
Until then, the proposed starting position from spec §16 applies.

| ID | Decision | Status | Proposed starting position |
|---|---|---|---|
| D01 | City, routes and operating hours | Open (Phase 0 output) | Small invited pilot; Lagos candidate |
| D02 | Corporate eligibility and aggregator drivers | Open | Corporate owner-drivers first |
| D03 | Meaning of "one route at a time" | Open | One active commute: outbound + return |
| D04 | Pricing, commission and payment provider | Open (Phase 0 output) | Fixed fare per seat; Paystack; no wallet |
| D05 | No-show and cancellation economics | Open (Phase 0 output) | Full refunds with abuse cap; driver goodwill |
| D06 | Recovery cost and partial journey refunds | Open | Admin recovery; full-refund fallback; rescue cap |
| D07 | Support, verification and retention rules | Open (needed in Phase 2) | Staffed trip hours; manual review; retention per record type |
| D08 | Settlement hold and financial approvers | Open (needed in Phase 6) | Payable after completion + hold; dual approval |
| D09 | Pilot targets | Open (needed before Phase 7) | Numeric targets set before Phase 7 |
| D10 | Long-term backend and database | Open | Keep NestJS; PostgreSQL when Turso limits reached |
| D11 | Legal operating model | Open (launch blocker) | Legal view on e-hailing licensing before charging fares |
| D12 | Hosting plan | Open | Vercel Hobby to build/test; Pro from first real payment |
| D13 | Critical notification channel | Open (needed in Phase 3) | SMS first; WhatsApp Business later |

## Template

```markdown
# Dxx: <title>

- Status: Accepted | Superseded by Dyy
- Date: YYYY-MM-DD
- Owner: <name>
- Effective from spec version: 0.x

## Context
What question needed answering and what evidence we had.

## Decision
The option chosen.

## Consequences
What changes in the product, the code (requirement IDs), money, safety and support.
```
