# Phase 2 — Backend Core

## Goal

Expose production-ready SaaS **services + REST APIs** on top of the Phase 1 schema.  
No UI. No route-level entitlement enforcement on CRM modules (Phase 3). No payment gateway charges (Phase 9).

## Architecture

```
routes (admin/saas, owner/saas, public plans)
  → services/saas/*
  → repositories (subscription, usage)
  → Prisma
```

| Layer | Responsibility |
|-------|----------------|
| `TenantService` | Organizations, member bootstrap, business linking |
| `FeatureService` | Feature catalog CRUD |
| `PlanService` | Plans + immutable plan versions + entitlement rows |
| `EntitlementService` | Resolve effective entitlements / limits for an org |
| `SubscriptionService` | Assign, change plan, cancel, reactivate, trial |
| `UsageService` | Read/increment counters (writers ready; CRM not hooked yet) |
| `BillingService` | Draft SaaS invoices + coupons (no gateway) |
| `SaasAdminService` | Admin aggregation / list helpers |

## API surface

See [06-phase2-api-contracts.md](./06-phase2-api-contracts.md).

## Permissions

| Permission | Roles |
|------------|-------|
| `saas:manage` | SUPER_ADMIN |
| `saas:read` | SUPER_ADMIN, VENUE_OWNER, VENDOR |

## BigInt JSON

`limitValue` / `used` / `limitSnapshot` are serialized as **strings** in API responses to keep JSON safe.

## Non-goals

- Entitlement middleware on `/owner/leads` etc. (Phase 3)
- Owner subscription UI (Phase 5)
- Razorpay/Stripe subscription charging (Phase 9)
- Cron trial/expiry jobs (Phase 10)
