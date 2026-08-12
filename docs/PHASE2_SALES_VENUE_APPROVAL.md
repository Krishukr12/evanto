# Phase 2 — Sales Portal & Venue Approval

Vertical slice: **sales creates business → Super Admin verifies → owner account + venue on approve**.

## Scope delivered

### Backend (existing + polish)

| Endpoint | Role | Purpose |
|----------|------|---------|
| `GET /sales/dashboard` | Sales / Admin | Real KPIs for onboarding |
| `GET /sales/businesses?status=` | Sales / Admin | List (optional status filter) |
| `POST /sales/businesses` | Sales / Admin | Create → `PENDING_VERIFICATION` |
| `GET /sales/businesses/:id` | Sales (own) / Admin | Detail + history |
| `GET /admin/verification-queue` | Super Admin | Pending + changes requested |
| `GET /admin/businesses/:id` | Super Admin | Review detail |
| `POST /admin/businesses/:id/verify` | Super Admin | `APPROVE` / `REJECT` / `REQUEST_CHANGES` / … |

Approve creates the venue owner user (temp password emailed) and linked `Venue` record.

### Frontend (`apps/super-admin`)

| Route | Page |
|-------|------|
| `/sales` | Sales dashboard (live metrics) |
| `/sales/venues/new` | Create venue (upload + submit) |
| `/sales/drafts` | `CHANGES_REQUESTED` list |
| `/sales/submitted` | `PENDING_VERIFICATION` list |
| `/sales/businesses/:id` | Sales business detail |
| `/venue-approval` | Admin verification queue |
| `/venue-approval/:id` | Approve / reject / request changes |

Sales executives land on `/sales` after login. Super admins use **Venue Approval** and can also open **Sales Portal**.

### Status mapping (no DRAFT enum)

| UI label | `BusinessStatus` |
|----------|------------------|
| Create / Submitted | `PENDING_VERIFICATION` |
| My Drafts | `CHANGES_REQUESTED` |
| Approved | `APPROVED` |
| Rejected | `REJECTED` |

## Demo seed

Reseed to load 5 sample businesses for `sales1@venuemanager.in` (4 pending, 1 changes requested):

```bash
pnpm --filter @venue-manager/database db:seed
```

## Manual test path

1. Login Super Admin app (`:3002`) as `sales1@venuemanager.in` / `Password@123`
2. Open Sales Dashboard → Create Venue → submit with photos
3. Logout → login as `admin@venuemanager.in`
4. Venue Approval → Review → Approve
5. Owner can sign in to Evanto with credentials from approval email (or check API logs if email is mocked)

## Out of scope (later)

- Sales `PATCH` to edit / resubmit after `CHANGES_REQUESTED`
- Linking legacy seed `Venue` rows into `Business` dual-write
- Super Admin home KPI cards wired to live counts (still Phase 5 placeholders for GMV/customers)
