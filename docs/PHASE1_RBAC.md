# Phase 1 — RBAC Polish

Platform role & permission hardening after Authentication + Database Design.

## What shipped

### Shared helpers (`packages/utils/src/rbac.ts`)

- `can` / `canAny` / `canAll` / `permissionsFor`
- `hasRole`, `isCustomer`, `isVenueStaff`, `isPlatformStaff`, `isSuperAdmin`, `isSalesExecutive`
- Super Admin path gate: `roleAllowsSuperAdminPath`, `homePathForRole`

Consumed by customer-app, venue-manager, and super-admin auth layers.

### API route hardening

| Area | Change |
|------|--------|
| Payments | `PAYMENT_CREATE` on order/confirm; `PAYMENT_READ` on list |
| Owner | `BUSINESS_UPDATE` on packages / availability / images; dashboard + list permissioned |
| Sales | `requireRole(SALES_EXECUTIVE, SUPER_ADMIN)`; `BUSINESS_READ` / `BUSINESS_CREATE` on routes; SA can list all businesses |
| Admin | Dashboard requires `ANALYTICS_READ` |

`authorize()` keeps **OR** semantics (any listed permission passes). Live permissions are rebound from DB role on each authenticated request.

### Role matrix tweak

`SALES_EXECUTIVE` now includes `ANALYTICS_READ` (sales dashboard).

### Super Admin UX

- `navForRole` / `workspaceTitleForRole` — sales see sales nav only; admin sees full platform nav
- Continuous path gate: sales locked to `/sales/*`
- Dashboard requires `isSuperAdmin`

### Demo sales account

Seed + local upsert:

| Email | Password | Role |
|-------|----------|------|
| `sales1@venuemanager.in` | `Password@123` | `SALES_EXECUTIVE` |

## Explicitly not built

- Permission matrix / role editor UI
- Wiring every unused permission (`LEAD_*`, `USER_MANAGE`, `SYSTEM_CONFIG`, …)
- Owner vs vendor feature-flag UI
- Event-workspace collaborator RBAC changes

## Verify

```bash
# Sales login + dashboard
curl -s http://localhost:4000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"sales1@venuemanager.in","password":"Password@123"}'

# Vendor cannot create payment orders (403)
# Admin can hit GET /sales/businesses (200)
# Owner cannot hit GET /admin/dashboard (403)
```

## Next

Phase 1 remaining: **notification framework**  
Then **Phase 2 — Sales Portal / Venue Approval**.
