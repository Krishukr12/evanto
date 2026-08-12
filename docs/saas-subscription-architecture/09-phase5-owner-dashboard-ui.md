# Phase 5 — Owner Dashboard Subscription UI

**Status:** Delivered — awaiting approval

## Routes (venue-manager app)

| Path | Page |
|------|------|
| `/subscription` | Current plan, period, status banners, upgrade CTA |
| `/subscription/usage` | Usage meters / limits |
| `/subscription/plans` | Public plan compare + contact-to-upgrade |
| `/subscription/features` | Entitlement checklist |
| `/subscription/invoices` | SaaS billing invoices (not booking invoices) |

Nav: **Account → Subscription** (Settings remains business settings).

## Data sources

| UI | API |
|----|-----|
| Overview | `GET /owner/saas/organization`, `/subscription`, `/usage` |
| Usage | `GET /owner/saas/usage` |
| Plans | `GET /owner/saas/plans` |
| Features | `GET /owner/saas/entitlements` |
| Invoices | `GET /owner/saas/invoices` (+ `:id` for detail if needed) |

## Self-serve limits

- No owner change-plan / cancel APIs in this phase.
- Upgrade CTA → `mailto:support@venuemanager.in`.
- Soft status banners only; hard module lock screens remain Phase 6.
- Booking Finance → Invoices/Payments unchanged.

## Access

`VENUE_OWNER` / `VENDOR` with `saas:read`.
