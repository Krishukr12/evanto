# Phase 4 — Super Admin SaaS UI

**Status:** Delivered — awaiting approval

## Routes (super-admin app)

| Path | Page |
|------|------|
| `/saas` | SaaS dashboard (MRR/ARR, trials, grace, distribution) |
| `/saas/plans` | Plans catalog |
| `/saas/plans/:id` | Plan builder (versions + entitlements) |
| `/saas/features` | Feature catalog CRUD |
| `/saas/subscriptions` | Subscriptions (filter: trial/grace/all) |
| `/saas/organizations` | SaaS customers (tenants) |
| `/saas/organizations/:id` | Tenant detail + usage + assign plan |
| `/saas/billing` | SaaS invoices + coupons |
| `/saas/revenue` | Revenue / MRR / ARR detail |
| `/saas/audit` | SaaS audit log |

Booking marketplace coupons remain at `/coupons` (unchanged).

## Data sources

All via `/api/v1/admin/saas/*` (Phase 2) plus Phase 4 additions:

- Overview includes computed `mrr` / `arr`
- `GET /admin/saas/audit-logs`

## Access

Super Admin only (`saas:manage`). Sales executives cannot open `/saas/*`.
