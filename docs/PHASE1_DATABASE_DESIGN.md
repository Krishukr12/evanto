# Phase 1 — Database Design

Commercial schema alignment for booking lifecycle, soft deletes, and query indexes. Applied migration: `20260724120000_phase1_database_design`.

## Decisions

### Booking status (lifecycle only)

Kept the live commercial path from `docs/BUSINESS_WORKFLOW.md` and the API. Did **not** fold CRM quotation or payment “advance” into booking status.

| Concern | Owner |
|---------|--------|
| Booking lifecycle | `BookingStatus` |
| Sales quotation pipeline | `LeadStatus` (`QUOTATION_SENT`, etc.) |
| Advance / partial / full money | `PaymentType` + `Booking.paidAmount` |

**`BookingStatus` (cleaned):**

```
INQUIRY
PENDING_OWNER_APPROVAL   ← default (was INQUIRY)
CONFIRMED
PARTIALLY_PAID
FULLY_PAID
IN_PROGRESS
COMPLETED
CANCELLED
REFUNDED
```

**Removed:** `PENDING` (ambiguous vs `PENDING_OWNER_APPROVAL`). Existing rows remapped to `PENDING_OWNER_APPROVAL`.

Happy path remains:

`PENDING_OWNER_APPROVAL → CONFIRMED → PARTIALLY_PAID | FULLY_PAID → … → COMPLETED`

### Soft deletes added

`Payment`, `Invoice`, `Refund`, `Coupon`, `BusinessPackage`, `BusinessImage`, `BusinessDocument`, `Task`, `Notification`

Helpers: `notDeleted`, `softDeleteData()` from `@venue-manager/database`.

Already had `deletedAt`: User, Venue, Vendor, Package, Booking, Review, Lead, Business, EventGuest.

### Composite indexes

Owner/customer dashboards and payment/lead queues:

- Bookings: `(businessId, status, deletedAt)`, `(businessId, eventDate, deletedAt)`, `(customerId, status, deletedAt)`, `(venueId, eventDate, deletedAt)`, `(status, eventDate)`
- Payments: `(bookingId, status)`, `(status, paidAt)`, `(userId, status)`
- Leads: `(assigneeId, status, deletedAt)`, `(venueId, status, deletedAt)`, `(status, followUpAt)`
- Businesses: `(status, deletedAt, city)`, `(ownerId, status, deletedAt)`, `(type, status, deletedAt)`
- Availability: `(businessId, date, isAvailable)`

## Synced packages

- `packages/database/prisma/schema.prisma` + migration
- `packages/types` — `BookingStatus` enum
- `packages/validation` — `bookingStatusSchema`
- `packages/ui` — status badge styles for paid/inquiry/refunded
- `packages/database/prisma/seed.ts` — no longer seeds `PENDING`

## Apply / verify

```bash
# Already applied locally via migrate resolve after db execute.
# Fresh environments:
cd packages/database
npx prisma migrate deploy
npx prisma generate
```

```bash
# Drift check (should be empty)
npx prisma migrate diff \
  --from-url "$DATABASE_URL" \
  --to-schema-datamodel prisma/schema.prisma \
  --script
```

## Out of scope (later)

- Full soft-delete filter sweep across every list endpoint
- `ON_HOLD` / hold TTL for calendar blocks
- File upload / notification framework tables beyond existing `Notification`
- Phase 2 Sales Portal / Venue Approval product features

## Next Phase 1 candidates

RBAC polish · File upload · Notification framework — then **Phase 2 Sales Portal / Venue Approval**.
