# Phase 12 — Testing & Hardening

**Status:** Delivered — awaiting approval

## Goal

Regression coverage for SaaS money/access paths and small hardening fixes found while testing. No new product features.

## Test matrix

| Area | File | Coverage |
|------|------|----------|
| Helpers | `lib/saas.test.ts` | usable status, limits, period bounds |
| Lifecycle helpers | `lib/saas-lifecycle.test.ts` | reminders, period boundary, interval end |
| Lifecycle policy | `lib/saas-lifecycle-policy.test.ts` | cancel / grace / past due / expire decisions |
| Billing helpers | `lib/saas-billing.test.ts` | coupons, renewal period, event type |
| Analytics range | `lib/saas-analytics.test.ts` | bucket, range validation, 180-day cap |
| Error contracts | `lib/saas-errors.contract.test.ts` | AppError codes + analytics query zod |
| Razorpay HMAC | `lib/razorpay.test.ts` | payment + webhook signatures |
| Entitlement MW | `middleware/entitlement.middleware.test.ts` | kill switch, inactive, feature, quota |
| Metering | `services/saas/metering.service.test.ts` | enforcement off, LIMIT_EXCEEDED |
| Mark paid | `services/saas/billing.mark-paid.test.ts` | void reject, idempotent, activate + period |
| Lead ranking | `services/saas/lead-allocation-ranking.test.ts` | ranking pure fns |
| Resource limits | `services/saas/resource-usage.test.ts` | live LIMIT keys |

Run: `pnpm --filter @venue-manager/api test`

## Hardening fixes shipped

1. **Analytics range off-by-one** — `days=30` now yields exactly 30 calendar days (`resolveAnalyticsRange` uses UTC day math).
2. **Shared helpers** — analytics bucketing, coupon/renewal math, lifecycle period-end policy extracted to `lib/*` (no duplicated test mirrors).
3. **Lifecycle expiry** — grace/past-due expiry uses the same policy helpers as unit tests.

## Kill switch matrix

| Switch | Effect | Tested |
|--------|--------|--------|
| `SAAS_ENFORCEMENT=false` | Middleware + metering skip | Yes (middleware + metering) |
| `SAAS_LIFECYCLE_CRON=false` | Cron not scheduled | Config only (manual) |

## Error contract (stable)

`FEATURE_LOCKED` · `LIMIT_EXCEEDED` · `SUBSCRIPTION_REQUIRED` · `SUBSCRIPTION_INACTIVE` · `UPGRADE_REQUIRED`  
Owner UI `formatSaasApiError` depends on `code` + `meta.featureKey|used|limit`.

## Non-goals / still deferred

- Full HTTP/supertest e2e harness
- Razorpay live webhook e2e
- Historical MRR snapshots / LTV cohorts
- Stripe auto-charge, PDF invoices, SMS dunning
- Owner-facing analytics module
