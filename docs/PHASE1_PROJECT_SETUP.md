# Phase 1 — Project Setup (Architecture Migration)

**Status:** Phase 1 foundation complete (Auth, DB, RBAC, Upload, Notifications). Next: Phase 2 Sales Portal / Venue Approval.

**Date:** 2026-07-24

## Goal

Migrate from a multi-app Next.js MVP layout to a commercial 3-application Vite architecture without throwing away working product code.

## What changed

### Apps (new)

| App | Port | Package | Role |
|-----|------|---------|------|
| `apps/customer-app` | 3000 | `@venue-manager/customer-app` | Public website + customer dashboard shell |
| `apps/venue-manager` | 3001 | `@venue-manager/venue-manager` | Venue CRM shell |
| `apps/super-admin` | 3002 | `@venue-manager/super-admin` | Platform admin + Sales Portal routes |
| `apps/api` | 4000 | `@venue-manager/api` | Single Express API (renamed from `backend`) |

### Packages (renamed / retained)

| Package | Notes |
|---------|--------|
| `packages/api-client` | Renamed from `packages/api` |
| `packages/validation` | Renamed from `packages/shared` |
| `packages/database` | Unchanged (Prisma) |
| `packages/ui` | Unchanged |
| `packages/types` | Unchanged |
| `packages/utils` | Unchanged |
| `packages/config` | Added `typescript/react-vite.json` |

### Preserved (not redesigned)

- Customer marketplace design system, theme CSS, Fraunces + IBM Plex typography, home/venues layouts from `customer-web`
- Express routes/services/middleware
- Prisma schema
- Docker Compose (Postgres + Redis)
- BullMQ / Redis / Socket.io dependencies on the API
- Auth + RBAC backend modules
- Shared UI dashboard kit (`AppShell`, `MetricCard`, etc.)

### Archived (not deleted)

All previous Next.js apps live under `archive/next-apps/` for reference:

- `customer-web` → source of truth for customer UX (already migrated into Vite)
- `customer-dashboard` → merge into `customer-app` `/app/*` in Phase 3
- `owner-portal` → patterns reused in `venue-manager`
- `admin-portal` + `sales-portal` → patterns reused in `super-admin` (`/sales/*`)

## Customer design migration notes

- Next.js App Router pages → React Router route components under `src/pages/`
- `next/link` → `react-router-dom` `Link` (`to` prop)
- `next/image` → `SafeImage` using `<img>` with the same fallback chain
- `next/font` → `@fontsource/fraunces` + `@fontsource/ibm-plex-sans`
- `NEXT_PUBLIC_*` → `VITE_*`
- Server `fetch` + `revalidate` → client fetch / TanStack Query-ready helpers in `lib/api.ts`
- Cross-app dashboard handoff URL now points in-app to `/app` (dashboard modules arrive in Phase 3)

## Intentionally out of scope for this step

- Database schema redesign
- New business modules (booking engine, CRM workflows, sales venue creation)
- Full customer-dashboard feature merge
- Production hardening (Phase 6)

Foundation module routes in venue-manager / super-admin are labeled placeholders that describe the upcoming phase — they are navigation shells wired to auth + AppShell, not fake marketing pages.

## How to verify

```bash
pnpm install
docker compose up -d
pnpm db:generate   # if needed
pnpm dev
```

Then open:

1. http://localhost:3000 — customer marketplace (design preserved)
2. http://localhost:3001 — venue CRM login (`owner1@venuemanager.in`)
3. http://localhost:3002 — super admin login (`admin@venuemanager.in`)
4. http://localhost:4000/api/docs — API swagger

## Next review checkpoint

Confirm:

1. Monorepo layout matches the target 3-app + packages structure
2. Customer UI looks/feel matches the previous customer-web
3. API still boots against existing Prisma + Docker services
4. Ready to proceed to **Phase 1 — Database Design** (schema alignment for commercial booking statuses, soft deletes, indexes) without changing this app topology
