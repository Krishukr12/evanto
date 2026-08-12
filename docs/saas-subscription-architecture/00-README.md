# Evanto SaaS Subscription Architecture

Technical documentation for the enterprise SaaS Subscription & Feature Management System.

## Status

| Phase | Name | Status |
|-------|------|--------|
| 1 | Foundation & Database Design | Delivered |
| 2 | Backend Core | Delivered |
| 3 | Authorization & Feature Enforcement | Delivered |
| 4 | Super Admin | Delivered |
| 5 | Owner Dashboard | Delivered |
| 6 | Request Gating | Delivered |
| 7 | Usage Metering | Delivered |
| 8 | Lead Allocation Engine | Delivered |
| 9 | Billing & Payments | Delivered |
| 10 | Notifications & Cron | Delivered |
| 11 | Analytics | Delivered |
| 12 | Testing & Hardening | **Delivered — awaiting approval** |

## Documents

| File | Purpose |
|------|---------|
| [01-phase1-database-design.md](./01-phase1-database-design.md) | Tenant, plan, subscription, usage, billing decisions |
| [02-er-diagram.md](./02-er-diagram.md) | Entity relationship diagram |
| [03-migration-notes.md](./03-migration-notes.md) | How to apply / rollback Phase 1 |
| [04-feature-catalog.md](./04-feature-catalog.md) | Seeded feature keys and default plans |
| [05-phase2-backend-core.md](./05-phase2-backend-core.md) | Services / repository architecture |
| [06-phase2-api-contracts.md](./06-phase2-api-contracts.md) | REST API contract reference |
| [07-phase3-enforcement.md](./07-phase3-enforcement.md) | Middleware policy & error codes |
| [08-phase4-super-admin-ui.md](./08-phase4-super-admin-ui.md) | Super Admin SaaS console routes & access |
| [09-phase5-owner-dashboard-ui.md](./09-phase5-owner-dashboard-ui.md) | Owner subscription / usage / plans UI |
| [10-phase6-request-gating.md](./10-phase6-request-gating.md) | Owner UI feature gates & quota UX |
| [11-phase7-usage-metering.md](./11-phase7-usage-metering.md) | Usage metering matrix & helpers |
| [12-phase8-lead-allocation.md](./12-phase8-lead-allocation.md) | Platform enquiry allocation engine |
| [13-phase9-billing-payments.md](./13-phase9-billing-payments.md) | SaaS invoice lifecycle & Razorpay |
| [14-phase10-notifications-cron.md](./14-phase10-notifications-cron.md) | Lifecycle cron & SaaS notifications |
| [15-phase11-analytics.md](./15-phase11-analytics.md) | SaaS analytics (MRR trends, churn, funnel) |
| [16-phase12-testing-hardening.md](./16-phase12-testing-hardening.md) | Test matrix & hardening fixes |

## Non-goals (Phase 1)

- No UI
- No REST APIs
- No entitlement middleware
- No Razorpay/Stripe subscription charging
- No usage increment logic in existing CRM routes

Phase 1 is **schema + seed + documentation only**. Existing Booking, CRM, Marketplace, Owner, Customer, Sales, and Super Admin behaviour is unchanged.
