# Phase 7 — Catalog Ops, Support, Live Domain Events

## Status: delivered

### Catalog & ops (Super Admin)
- **Areas** — `Area` under `City`; `GET/POST/PATCH /admin/areas` + `/areas` UI
- **Packages** — platform catalog on `Package`; `GET/POST/PATCH /admin/packages` + `/packages` UI
- **Support** — disputes inbox on `Dispute`; `GET/POST/PATCH /admin/disputes` + `/support` UI
- **Jobs** — dedicated `/jobs` page; failed email list + retry (`POST /admin/jobs/email/:id/retry`)

### Realtime
- **Customer app** — `useNotificationSocket` in portal layout (live toast)
- **Domain rooms** — `booking:update` / `payment:update` emitted to `booking:{id}`, `payment:{id}`, and involved users from owner booking actions + payment confirm

## Manual test path

1. Super Admin → **Areas** — create neighborhood under a city; toggle popular
2. **Packages** — add catalog package; deactivate/activate
3. **Support** — open seeded dispute (or log one); Review / Resolve
4. **Jobs** — confirm Redis + queue counters; retry if any failed email
5. Customer `/app` — trigger a booking approval; toast appears without refresh

## Seed notes

- Areas for major cities + one open dispute on latest booking (`customer1@example.com`)
- Full reseed: `pnpm db:seed`

## Out of scope (later)
- FraudAlert / ChatMessage consoles
- Separate BullMQ worker process
- Client-side room joins for live ECC panels
