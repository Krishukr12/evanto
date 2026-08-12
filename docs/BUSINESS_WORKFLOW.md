# Business Engine — Operational Workflow

This document describes the end-to-end pipeline implemented in the platform.

## Prerequisites

```bash
docker compose up -d
pnpm install
cd packages/database && npx prisma db push --accept-data-loss
pnpm db:seed   # optional legacy demo data
pnpm dev:backend
```

Start portals:

| App | Port | Command |
|-----|------|---------|
| Customer | 3000 | `pnpm dev:customer` |
| Owner | 3001 | `pnpm dev:owner` |
| Admin | 3002 | `pnpm dev:admin` |
| Sales | 3003 | `pnpm dev:sales` |
| API | 4000 | `pnpm dev:backend` |

## Workflow 1: Onboarding → Verification → Owner Access

### Step 1 — Super Admin creates Sales Executive

1. Open http://localhost:3002/login
2. Login: `admin@venuemanager.in` / `Password@123`
3. Go to **Sales Executives** → create exec with email, phone, password, assigned city

**API:** `POST /api/v1/admin/sales-executives`

### Step 2 — Sales Executive logs in

1. Open http://localhost:3003/login
2. Login with credentials from Step 1

### Step 3 — Sales onboards a business

1. **Onboard Business** form: type, name, owner contact, address, pricing, etc.
2. Submit → status `PENDING_VERIFICATION`

**API:** `POST /api/v1/sales/businesses`

**Automated:** Admin notification (`BUSINESS_SUBMITTED`), audit log, verification history entry

### Step 4–5 — Admin verification queue

1. Admin → **Verification Queue** (auto-lists pending businesses)
2. Open business → review details

**API:** `GET /api/v1/admin/verification-queue`

### Step 6 — Admin action

Actions: **Approve**, **Reject**, **Request Changes**, **Suspend**, **Restore**

**API:** `POST /api/v1/admin/businesses/:id/verify`

**On Approve (automated):**
- Creates owner `User` (VENUE_OWNER or VENDOR) with generated password
- Links `Business.ownerId`
- Creates linked `Venue` record for VENUE type businesses
- Sends email + in-app notifications to owner and sales exec
- Writes verification history + audit log

### Step 7–8 — Owner portal

1. Owner receives credentials via email (or notification)
2. Login at http://localhost:3001/login
3. Dashboard shows real stats from `/owner/dashboard`

### Step 9–10 — Owner manages business

- View businesses, bookings
- Add additional business → same verification pipeline
- Update pricing, availability, packages, gallery (approved businesses only)

**APIs:** `/owner/businesses`, `/owner/bookings`, etc.

### Step 11 — Customer visibility

- Only `APPROVED` businesses returned from `/businesses/search` and `/businesses/:slug`
- Pending/rejected/suspended never exposed (API enforced)

## Workflow 2: Customer Booking → Payment

1. Customer browses http://localhost:3000/businesses
2. Opens business detail → **Book now**
3. Signs in if needed → submits booking
4. Status: `PENDING_OWNER_APPROVAL`
5. Owner notified → approves in Owner Portal
6. Customer notified → status `CONFIRMED`, invoice created
7. Customer pays via `/payments/orders` (+ Razorpay or dev confirm)
8. Booking → `PARTIALLY_PAID` / `FULLY_PAID`

**APIs:**
- `POST /api/v1/bookings`
- `POST /api/v1/owner/bookings/:id/action`
- `POST /api/v1/payments/orders`
- `POST /api/v1/payments/:id/confirm`

## RBAC Summary

| Role | Key permissions |
|------|-----------------|
| SUPER_ADMIN | All + verify businesses, manage sales |
| SALES_EXECUTIVE | Create/read/update onboarded businesses |
| VENUE_OWNER / VENDOR | Manage own businesses & bookings |
| CUSTOMER | Read approved businesses, create bookings, pay |

## Database Models (Business Engine)

- `Business`, `BusinessImage`, `BusinessDocument`, `BusinessPackage`, `BusinessAvailability`
- `BusinessVerificationHistory`
- `SalesExecutiveProfile`
- `LoginHistory`
- Extended `Booking` with `businessId`, `PENDING_OWNER_APPROVAL`

## Notifications

Centralized via `NotificationService` — in-app + email on every transition.

## Audit Logs

`AuditService` records: business submit/verify, booking create/action, payment complete, sales exec create.

Query: `GET /api/v1/admin/audit-logs`
