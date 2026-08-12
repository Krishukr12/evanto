# Phase 4 — Venue CRM

Vertical slice: **owner login → dashboard → approve bookings → customer ECC updates**.

## Scope delivered

### Frontend (`apps/venue-manager` :3001)

| Route | Page |
|-------|------|
| `/` | Live owner dashboard (`GET /owner/dashboard`) |
| `/bookings` | Booking queue + Approve / Decline (`GET/POST /owner/bookings*`) |
| `/businesses` | Owner businesses list |
| `/businesses/:id` | Profile edit, packages, availability, gallery upload |
| `/notifications` | Existing inbox |

Still placeholders: leads, customers, calendar, invoices, payments, tasks, staff, inventory, reports, settings.

### Backend polish

- `GET /owner/businesses/:id` — owner-scoped business detail (packages, availability, images)

### Seed

- Venue bookings for linked businesses now carry `businessId`
- **4 pending** `PENDING_OWNER_APPROVAL` bookings for `owner1` CRM demo

```bash
pnpm --filter @venue-manager/database db:seed
```

## Manual test path

1. Evanto `:3001` → `owner1@venuemanager.in` / `Password@123`
2. Dashboard shows pending count + businesses
3. **Bookings** → Approve a pending request
4. Customer app → that booking shows `CONFIRMED` in Event Command Center (and can pay)

Alternate path: customer books via `/businesses/:slug/book` → owner queue → approve.

## Out of scope (later)

- Leads / walk-in CRM
- Staff, inventory, full calendar UI
- Invoice/payment finance screens (Phase 5 overlaps Super Admin)
