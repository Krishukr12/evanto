# Phase 3 — Authorization & Feature Enforcement

## Goal

Enforce subscriptions, feature modules, and usage/resource limits **on the API** for Venue Manager (owner) routes.  
Frontend gating is Phase 6 (`10-phase6-request-gating.md`). Legacy Unlimited tenants must keep full access.

## Policy

| Subscription status | Reads | Writes (POST/PATCH create-like) |
|---------------------|-------|----------------------------------|
| `TRIALING` / `ACTIVE` | Allowed* | Allowed* |
| `PAST_DUE` / `GRACE_PERIOD` | Allowed* | Allowed* (soft grace) |
| `CANCELLED` / `EXPIRED` / `SUSPENDED` / missing | Blocked for gated modules | Blocked |
| No organization | Blocked for gated modules | Blocked |

\*Subject to feature entitlements and limits.

Grace remains usable until Phase 10 cron moves tenants to `EXPIRED`.

## Feature gates (boolean modules)

| Routes | Feature key |
|--------|-------------|
| `/owner/leads`, `/owner/customers`, `/owner/tasks` | `module.crm` |
| `/owner/calendar` | `module.calendar` |
| `/owner/invoices` | `module.invoices` |
| `/owner/reports` | `module.reports` |
| `/owner/staff` | `module.staff` |
| `/owner/inventory` | `module.inventory` |

Ungated (Phase 3): dashboard, businesses list/detail/update, bookings list/update/action, payments, settings, `/owner/saas/*`.

## Limits / quotas

| Action | Feature | Metering |
|--------|---------|----------|
| `POST /owner/businesses` | `venues.max` | Live business count (LIMIT) |
| `POST /owner/staff` | `staff.max` | Live staff count (LIMIT) |
| `POST /owner/leads` | `leads.monthly` | UsageCounter + increment on 2xx |
| `POST /owner/bookings` | `bookings.monthly` | UsageCounter + increment on 2xx |
| `GET /owner/reports` | `reports.monthly` | UsageCounter + increment on 2xx |
| Booking invoice (CONFIRMED / APPROVE) | `invoices.monthly` | Service assert→record (Phase 7) |
| Owner/vendor file upload | `storage.bytes` | Service assert→record (Phase 7) |

## Error codes

| HTTP | `code` | Meaning |
|------|--------|---------|
| 403 | `SUBSCRIPTION_REQUIRED` | No org / no usable subscription |
| 403 | `SUBSCRIPTION_INACTIVE` | Cancelled / expired / suspended |
| 403 | `FEATURE_LOCKED` | Boolean module disabled on plan |
| 403 | `LIMIT_EXCEEDED` | Quota/limit hit |
| 403 | `UPGRADE_REQUIRED` | Alias family for client upgrade UX (same body shape) |

Response shape:

```json
{
  "success": false,
  "error": "Human message",
  "code": "LIMIT_EXCEEDED",
  "meta": {
    "featureKey": "leads.monthly",
    "used": "50",
    "limit": "50",
    "remaining": "0",
    "subscriptionStatus": "ACTIVE",
    "planCode": "starter"
  }
}
```

## Kill switch

`SAAS_ENFORCEMENT=false` disables middleware checks (emergency only). Default: enabled.

## Non-goals

- Owner UI lock screens (Phase 6 — delivered)
- WhatsApp / chatbot / attendance gates (modules not built)
- Payment gateway (Phase 9)
- Auto expiry cron (Phase 10)
