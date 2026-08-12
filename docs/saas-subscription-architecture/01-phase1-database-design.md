# Phase 1 — Foundation & Database Design

## 1. Tenant architecture

### Decision

**Tenant = `Organization`**

| Option | Verdict |
|--------|---------|
| Bill per `User` | Rejected — one owner can have many businesses; role is platform identity, not billing account |
| Bill per `Business` | Rejected as primary — multi-venue owners would need N subscriptions |
| **Bill per `Organization`** | **Selected** — groups one owner’s businesses under one subscription |

### Rules

1. Every SaaS subscription belongs to exactly one `Organization`.
2. Every `Business` may belong to at most one `Organization` (`organizationId`, nullable until backfill).
3. `Organization.ownerId` points to the primary billing user (`VENUE_OWNER` / `VENDOR` in practice).
4. `OrganizationMember` is scaffolded for future seat-based access (Phase 5+). **Not enforced yet.**
5. Existing booking commerce tables (`payments`, `invoices`, `coupons`) are **unchanged** and remain marketplace/booking-scoped.

### Legacy mapping

After catalog seed:

1. Group existing businesses by `ownerId` (when present).
2. Create one `Organization` per owner.
3. Attach that owner’s businesses via `organizationId`.
4. Create an `ACTIVE` subscription on the **Legacy Unlimited** plan version (`billingInterval = LIFETIME`).
5. Businesses with `ownerId = null` get a dedicated organization owned by `onboardedById` so no business is left unmapped.

Result: **all legacy businesses keep full functionality** — limits are not enforced until Phase 3+.

---

## 2. Subscription architecture

`Subscription` is the live commercial relationship between an `Organization` and a `PlanVersion`.

| Field group | Purpose |
|-------------|---------|
| Status | `TRIALING`, `ACTIVE`, `PAST_DUE`, `GRACE_PERIOD`, `CANCELLED`, `EXPIRED`, `SUSPENDED` |
| Trial | `trialStartsAt`, `trialEndsAt` |
| Period | `currentPeriodStart`, `currentPeriodEnd` |
| Grace | `graceEndsAt` (set when entering grace; readable after expiry) |
| Cancel | `cancelledAt`, `cancelAtPeriodEnd`, `cancelReason` |
| Gateway-ready | `externalCustomerId`, `externalSubscriptionId` (unused until Phase 9) |

**Invariant (application-level, Phase 2+):** at most one *non-terminal* subscription per organization (`TRIALING | ACTIVE | PAST_DUE | GRACE_PERIOD`). Enforced in services later; schema uses indexes to support the query.

---

## 3. Plans & plan versions

- `Plan` = product identity (`starter`, `professional`, `enterprise`, `legacy_unlimited`).
- `PlanVersion` = immutable commercial snapshot (price, trial/grace defaults, feature entitlements).
- Changing price/features → create a **new** `PlanVersion`; never mutate an ACTIVE version in place (Phase 2 policy).

Statuses: `DRAFT` → `ACTIVE` → `RETIRED`.

---

## 4. Features & entitlements

- `Feature` = global catalog (`venues.max`, `module.crm`, …).
- `PlanFeature` = entitlement on a plan version:
  - `enabled` for boolean modules
  - `limitValue` (**BIGINT**, `null` = unlimited) for numeric caps including `storage.bytes`
  - `overageAllowed` reserved for future overage billing

Entitlement **evaluation** is Phase 2/3. Phase 1 only stores the data.

---

## 5. Usage counters

`UsageCounter` stores metered usage per organization + feature + period window.

- `periodStart` / `periodEnd` define the bucket
- `used` is the counter
- `limitSnapshot` copies the plan limit at period open (auditability)
- Reset cadence is defined on `Feature.resetPeriod` (`NEVER | MONTHLY | QUARTERLY | YEARLY`)

No writers in Phase 1.

---

## 6. Billing tables (schema only)

Namespaced away from booking commerce:

| Table | Role |
|-------|------|
| `billing_invoices` | SaaS invoices |
| `billing_payments` | SaaS payment attempts |
| `billing_invoice_lines` | Line items |
| `billing_coupons` | SaaS discount codes (not booking `coupons`) |

No payment gateway calls in Phase 1.

---

## 7. Audit, history, events

| Table | Role |
|-------|------|
| `subscription_events` | Append-only status/lifecycle events |
| `subscription_history` | Plan change snapshots (upgrade/downgrade/renew) |
| `saas_audit_logs` | Admin/config mutations (plans, features, manual activates) |

Existing platform `audit_logs` remain for booking/business flows.

---

## 8. Grace period & trial

| Mechanism | Storage |
|-----------|---------|
| Trial length default | `PlanVersion.trialDays` (+ `Plan.trialDaysDefault` fallback) |
| Active trial window | `Subscription.trialStartsAt` / `trialEndsAt` + status `TRIALING` |
| Grace length default | `PlanVersion.graceDays` |
| Active grace window | status `GRACE_PERIOD` + `graceEndsAt` |

Cron transitions are Phase 10. Schema supports them now.

---

## 9. Compatibility guarantees

- Additive Prisma models and nullable `Business.organizationId` only
- No changes to booking/payment/CRM column semantics
- No API or UI changes in Phase 1
- Legacy Unlimited subscription → zero behavioural change until enforcement ships
