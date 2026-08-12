# Phase 6 — Request Gating (Owner UI)

**Status:** Delivered — awaiting approval

## Goal

Mirror Phase 3 API enforcement in the Venue Manager UI: hard lock screens for disabled modules / inactive subscriptions, soft banners for trial/grace/past due, quota UX on create actions, and clearer SaaS API errors.

## Mapping (UI ↔ feature keys)

| UI route | Feature gate |
|----------|--------------|
| `/leads`, `/customers`, `/tasks` | `module.crm` |
| `/calendar` | `module.calendar` |
| `/invoices` | `module.invoices` |
| `/staff` | `module.staff` |
| `/inventory` | `module.inventory` |
| `/reports` | `module.reports` |

Quota soft-blocks (create disabled + warning):

| Action | Key |
|--------|-----|
| Create lead | `leads.monthly` |
| Create staff | `staff.max` |
| Create booking | `bookings.monthly` |

Ungated (matches API): dashboard, businesses, bookings list/update, payments, settings, `/subscription/*`.

## Soft vs hard

| Subscription status | Module pages | Creates |
|---------------------|--------------|---------|
| `TRIALING` / `ACTIVE` | Soft banner if trial; hard lock if feature off | Hard when remaining = 0 |
| `PAST_DUE` / `GRACE_PERIOD` | Soft warn banner; modules open if entitled | Same |
| `EXPIRED` / `CANCELLED` / `SUSPENDED` / missing | **Hard** `LockedModule` | Blocked |

## Components / hooks

| Piece | Path |
|-------|------|
| Entitlements context | `apps/venue-manager/src/lib/entitlement-context.tsx` |
| FeatureGate + status banner | `apps/venue-manager/src/components/feature-gate.tsx` |
| LockedModule | `apps/venue-manager/src/components/locked-module.tsx` |
| SaaS error formatter | `apps/venue-manager/src/lib/saas-errors.ts` |
| ApiError.meta | `packages/api-client` |
| Nav lock affordance | `packages/ui` `WorkspaceNavItem.locked` |

Data: `GET /owner/saas/entitlements` + `GET /owner/saas/usage`.

## Non-goals

- Self-serve plan change (still contact / Super Admin)
- WhatsApp / chatbot / attendance modules (not built)
- Payment gateway (Phase 9)
