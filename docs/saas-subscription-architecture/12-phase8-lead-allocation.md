# Phase 8 — Lead Allocation Engine

**Status:** Delivered — awaiting approval

## Goal

Allocate **unassigned platform enquiries** to subscribed venues using configurable rules (city, budget band, plan priority, round-robin). Owner walk-in CRM is unchanged. Customer “book this venue” stays a direct booking (not allocation).

## Concepts

| Concept | Purpose |
|---------|---------|
| `PlatformEnquiry` | Intake for unmatched demand |
| `LeadAllocationRule` | Strategies + weights (DB-configured, not hardcoded) |
| `LeadAllocationEvent` | Audit trail of ranking / assign outcomes |
| `Organization.lastLeadAllocatedAt` | Round-robin cursor |
| Allocated `Lead` | Created with `source = MARKETPLACE`, metered on `leads.monthly` |

## Strategies (ordered)

Configured on the active rule (`strategies` JSON array):

| Key | Behavior |
|-----|----------|
| `CITY` | Case-insensitive city match |
| `BUDGET_BAND` | Venue `basePrice` within ±`budgetTolerancePercent` of enquiry budget |
| `PLAN_PRIORITY` | Score from `planPriority` map (e.g. enterprise > professional > starter) |
| `ROUND_ROBIN` | Among equal scores, least-recently allocated org wins |
| `MANUAL_OVERRIDE` | Admin assign API |
| `DISTANCE` / `AI_SCORE` | Reserved stubs (not implemented) |

Flags: `requireCrmModule`, `requireLeadQuota`, `excludeLegacyUnlimited`.

## APIs (`SUPER_ADMIN` + `saas:manage`)

| Method | Path |
|--------|------|
| GET | `/admin/saas/allocation/rules` |
| PATCH | `/admin/saas/allocation/rules/:key` |
| GET | `/admin/saas/allocation/enquiries` |
| POST | `/admin/saas/allocation/enquiries` (`autoAllocate` default true) |
| POST | `/admin/saas/allocation/enquiries/:id/allocate` |
| POST | `/admin/saas/allocation/enquiries/:id/assign` |
| GET | `/admin/saas/allocation/enquiries/:id/preview` |

## Super Admin UI

`/saas/allocation` — enquiry queue + rule editor.

## Non-goals

- Replacing directed marketplace bookings
- Geo/distance matching, AI scoring
- Fan-out to multiple venues per enquiry
- Customer self-serve “find me venues” UI (can call the same enquiry API later)
- Billing (Phase 9) / expiry cron (Phase 10)
