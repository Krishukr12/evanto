# Phase 3 — Customer Booking Engine & Dashboard Merge

Vertical slice: **browse → book → Event Command Center** inside `apps/customer-app`.

## Scope delivered

### Customer portal (`/app/*`)

| Route | Page |
|-------|------|
| `/app` | Overview (`GET /customer/dashboard`) |
| `/app/events` | My events (`GET /customer/events`) |
| `/app/events/:id` | Event Command Center (`GET /customer/events/:id`) |
| `/app/profile` | Account profile |

ECC tabs: overview, payments (mock Razorpay confirm), tasks (complete via API), booking details.

### Booking paths

1. **Venue OTP book** (existing) → confirmation links to `/app/events/:id`
2. **Business book** (`/businesses/:slug/book`) → `POST /bookings` → ECC (pending owner approval)

### Seed enrichment

- 8 **approved** businesses linked to seed venues (marketplace searchable)
- Existing 300 venue bookings still available for `customer1@example.com`

```bash
pnpm --filter @venue-manager/database db:seed
```

### API polish

- Customer dashboard bookings now include `venue` (not only `business`) so venue-only bookings show names correctly

## Manual test path

1. Customer app `:3000` → login `customer1@example.com` / `Password@123`
2. Lands on `/app/events` → open any event → Command Center
3. Or browse `/venues` → OTP book → **Open Event Command Center**
4. Or `/businesses` → Book → submit inquiry → ECC

Payments: on confirmed bookings with balance due, **Pay now** uses mock confirm when Razorpay keys are unset.

## Out of scope (later)

- Full guest management / studio / workspace UI (APIs exist)
- Live Razorpay checkout widget
- Owner approve UI polish (Phase 4 CRM)
