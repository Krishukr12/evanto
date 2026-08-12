# Phase 7 — Usage Metering

**Status:** Delivered — awaiting approval

## Goal

Complete quota metering for remaining catalog keys and provide a reusable service-level metering helper for flows that middleware cannot wrap cleanly (dynamic amounts, side effects inside booking services).

## Meter matrix

| Feature key | Type | Reset | Mechanism | When |
|-------------|------|-------|-----------|------|
| `leads.monthly` | QUOTA | MONTHLY | Middleware `meterOnSuccess` | `POST /owner/leads` 2xx |
| `bookings.monthly` | QUOTA | MONTHLY | Middleware `meterOnSuccess` | `POST /owner/bookings` 2xx |
| `reports.monthly` | QUOTA | MONTHLY | Middleware `meterOnSuccess` | `GET /owner/reports` 2xx |
| `invoices.monthly` | QUOTA | MONTHLY | `meteringService` assert→record | Booking invoice create (owner CONFIRMED create / APPROVE) |
| `storage.bytes` | QUOTA | NEVER | `meteringService` assert→record | Owner/vendor uploads (`POST /uploads`, `POST /owner/businesses/:id/images` with file) |
| `venues.max` | LIMIT | NEVER | Live count | Check on `POST /owner/businesses` |
| `staff.max` | LIMIT | NEVER | Live count | Check on `POST /owner/staff` |

Boolean modules remain Phase 3/6 gates (not counters).

## Period reset

Lazy via `computePeriodBounds` — a new calendar period creates a new `UsageCounter` row. Historical rows are retained. No cron required for rollover (subscription expiry remains Phase 10).

`storage.bytes` uses `resetPeriod = NEVER` (lifetime counter from Unix epoch).

## Service helper

`apps/api/src/services/saas/metering.service.ts`

- `consumeQuota` / `assertQuota` / `recordQuota`
- `meterBookingInvoice({ phase: 'assert' | 'record' })`
- `assertStorageUpload` / `recordStorageUpload`
- Honors `SAAS_ENFORCEMENT=false` kill switch

Pattern for transactional side effects: **assert before**, **record after** success (no decrement/refund on cancel/delete).

## UI

Owner `/subscription/usage` and Super Admin org usage already surface all entitlement keys via `usageService.getSummary` — new meters appear automatically once counters are written.

Create-flow soft blocks for leads/staff/bookings remain Phase 6. Invoice/storage failures surface as `LIMIT_EXCEEDED` with `meta` through existing form error formatting.

## Non-goals

- Overage billing / payment capture (Phase 9)
- Auto-expiry / grace cron (Phase 10)
- Decrement on invoice void or file delete
- Metering SaaS `BillingInvoice` admin drafts
