# Phase 5 — Super Admin Finance & Reports

Platform ops slice: **live dashboard → payments ledger → refunds → reports → catalog/settings**.

## Scope delivered

### Finance

| Route | API | Notes |
|-------|-----|--------|
| `/` | `GET /admin/dashboard` | Live GMV, customers, pending approvals, charts |
| `/payments` | `GET /admin/payments` | Ledger + inline refund |
| `/refunds` | `GET /admin/refunds` | Refund history |
| `/reports` | `GET /admin/reports` | GMV/commission/refunds + analytics series |
| `/taxes` | `GET/PUT /admin/settings` | GST / commission / advance % |

Refund: `POST /admin/payments/:id/refund` (mock complete; adjusts booking `paidAmount`).

### Ops / catalog

| Route | API |
|-------|-----|
| `/customers` | `GET /admin/customers` |
| `/venues` | `GET /admin/venues` |
| `/cities` | `GET/POST/PATCH /admin/cities` |
| `/amenities` | `GET/POST/PATCH /admin/amenities` |
| `/coupons` | `GET/POST/PATCH /admin/coupons` |
| `/settings` | `GET /admin/settings`, `PUT /admin/settings/:key` |

Still placeholders: Areas (no entity), Packages (admin catalog), Support, Audit Logs (Phase 6).

## Manual test path

1. Super Admin `:3002` → `admin@venuemanager.in` / `Password@123`
2. Home shows live KPIs
3. **Payments** → filter Completed → issue a small refund
4. **Refunds** / **Reports** reflect the change
5. **Cities / Amenities / Coupons / Settings** CRUD as needed

## Out of scope

- Areas entity / packages admin catalog
- Support disputes UI
- Live Razorpay refund API
- Audit log browser (Phase 6)
