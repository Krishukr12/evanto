# Phase 10 — Notifications & Cron

**Status:** Delivered

## Goal

Automate subscription lifecycle transitions (trial end, renewal invoices, grace, expiry) and notify organization owners in-app + email.

## Cron

| Item | Value |
|------|--------|
| Scheduler | `node-cron` (UTC), no Redis required |
| Default expression | `0 * * * *` (hourly) |
| Kill switch | `SAAS_LIFECYCLE_CRON=false` |
| Entry | `apps/api/src/jobs/saas-cron.ts` → `saasLifecycleService.runOnce()` |

### Manual trigger (Super Admin)

| Method | Path |
|--------|------|
| GET | `/admin/saas/jobs/lifecycle` |
| POST | `/admin/saas/jobs/lifecycle/run` |

## State machine

```
TRIALING / ACTIVE
  ├─ cancelAtPeriodEnd → CANCELLED
  ├─ !autoRenew → EXPIRED
  └─ autoRenew → OPEN renewal invoice
        ├─ graceDays > 0 → GRACE_PERIOD (graceEndsAt = now + graceDays)
        └─ else → PAST_DUE

GRACE_PERIOD + graceEndsAt ≤ now → EXPIRED
PAST_DUE + periodEnd + pastDueExpireDays ≤ now → EXPIRED
```

Payment of an OPEN invoice (Phase 9) → `ACTIVE`, period extended, `SUBSCRIPTION_RENEWED` notification.

## Reminders (deduped via `subscription.metadata.lifecycleReminders`)

| Window | Env | Notification |
|--------|-----|----------------|
| Trial ending | `SAAS_TRIAL_REMINDER_DAYS` (default 3) | `SUBSCRIPTION_TRIAL_ENDING` |
| Grace ending | `SAAS_GRACE_REMINDER_DAYS` (default 2) | grace reminder |

## Notification types added

`SUBSCRIPTION_TRIAL_ENDING`, `SUBSCRIPTION_TRIAL_ENDED`, `SUBSCRIPTION_RENEWAL_DUE`, `SUBSCRIPTION_PAST_DUE`, `SUBSCRIPTION_GRACE_STARTED`, `SUBSCRIPTION_EXPIRED`, `SUBSCRIPTION_CANCELLED`, `SUBSCRIPTION_RENEWED`

Channels: in-app (`Notification` + socket) + optional email (`billingEmail` / owner email) via existing BullMQ/inline email path.

## Config

| Env | Default |
|-----|---------|
| `SAAS_LIFECYCLE_CRON` | `true` |
| `SAAS_LIFECYCLE_CRON_EXPR` | `0 * * * *` |
| `SAAS_TRIAL_REMINDER_DAYS` | `3` |
| `SAAS_GRACE_REMINDER_DAYS` | `2` |
| `SAAS_PAST_DUE_EXPIRE_DAYS` | `7` |

## Non-goals / deferred

- Super Admin UI button for cron (API-only trigger)
- Stripe auto-charge / stored payment method renewals
- SMS / WhatsApp dunning
- Phase 11 analytics dashboards
