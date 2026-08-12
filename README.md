# Evanto

Enterprise Venue Booking & Event Operations Platform — Turborepo monorepo for discovering, booking, and managing event venues.

## Architecture

```
venue-manager/
├── apps/
│   ├── customer-app/     # Vite + React Router — Public marketplace + customer dashboard
│   ├── venue-manager/    # Vite + React Router — Venue CRM
│   ├── super-admin/      # Vite + React Router — Platform admin + Sales Portal
│   └── api/              # Express + TypeScript API
├── packages/
│   ├── database/         # Prisma schema, migrations, seed
│   ├── ui/               # Shared ShadCN / dashboard components
│   ├── types/            # Shared TypeScript types
│   ├── api-client/       # Shared HTTP client
│   ├── validation/       # Zod validators & shared domain schemas
│   ├── utils/            # Utilities
│   └── config/           # ESLint, TSConfig, Tailwind, theme CSS
└── archive/next-apps/    # Preserved Next.js apps (reference only)
```

## Tech Stack

| Layer | Technologies |
|-------|-------------|
| Frontend | React 19, Vite, React Router, TypeScript, TailwindCSS, shadcn/ui, TanStack Query, Zustand, RHF, Zod, Framer Motion |
| Backend | Node.js, Express, TypeScript, Prisma, PostgreSQL, Redis, BullMQ, Socket.io |
| Auth | JWT, Refresh Tokens, OTP Login, RBAC |
| Tooling | Turborepo, pnpm workspaces |

## Quick Start

### Prerequisites

- Node.js 20+
- pnpm 9+
- Docker (PostgreSQL & Redis)

### Setup

```bash
cp .env.example .env
pnpm install
docker compose up -d
pnpm db:generate
pnpm db:push
pnpm db:seed
```

### Development

```bash
pnpm dev              # API + 3 Vite apps via Turbo
pnpm dev:api          # API → http://localhost:4000
pnpm dev:customer     # Customer app → http://localhost:3000
pnpm dev:venue        # Evanto CRM → http://localhost:3001
pnpm dev:admin        # Super Admin → http://localhost:3002
```

### API Documentation

Swagger UI: http://localhost:4000/api/docs

## Demo Accounts

| Role | Email | Password |
|------|-------|----------|
| Super Admin | admin@evanto.co.in | Password@123 |
| Venue Owner | owner1@evanto.co.in | Password@123 |
| Customer | customer1@example.com | Password@123 |

## Phase progress

See [docs/PHASE1_PROJECT_SETUP.md](docs/PHASE1_PROJECT_SETUP.md) for the architecture migration notes.
See [docs/PHASE1_AUTHENTICATION.md](docs/PHASE1_AUTHENTICATION.md) for auth/session details.
See [docs/PHASE1_DATABASE_DESIGN.md](docs/PHASE1_DATABASE_DESIGN.md) for schema / booking status alignment.
See [docs/PHASE1_RBAC.md](docs/PHASE1_RBAC.md) for roles & permission gates.
See [docs/PHASE1_FILE_UPLOAD.md](docs/PHASE1_FILE_UPLOAD.md) for media upload API.
See [docs/PHASE1_NOTIFICATION_FRAMEWORK.md](docs/PHASE1_NOTIFICATION_FRAMEWORK.md) for in-app + email notifications.

- [x] Phase 1 — Project Setup (3-app Vite foundation)
- [x] Phase 1 — Authentication (JWT + refresh + shared client)
- [x] Phase 1 — Database Design (statuses, soft-delete, indexes)
- [x] Phase 1 — RBAC polish (route authorize + shared helpers)
- [x] Phase 1 — File upload (Cloudinary + local fallback)
- [x] Phase 1 — Notification framework (API + badge + inbox)
- [x] Phase 2 — Sales Portal & Venue Approval (`docs/PHASE2_SALES_VENUE_APPROVAL.md`)
- [x] Phase 3 — Customer booking engine & dashboard merge (`docs/PHASE3_CUSTOMER_BOOKING.md`)
- [x] Phase 4 — Venue CRM (`docs/PHASE4_VENUE_CRM.md`)
- [x] Phase 5 — Super Admin finance & reports (`docs/PHASE5_SUPER_ADMIN_FINANCE.md`)
- [x] Phase 6 — Jobs, sockets, production hardening (`docs/PHASE6_JOBS_SOCKETS.md`)
- [x] Phase 7 — Catalog ops, support, live domain events (`docs/PHASE7_CATALOG_SUPPORT_LIVE.md`)
- [x] Phase 8 — Evanto CRM modules (`docs/PHASE8_VENUE_CRM_MODULES.md`)

## License

Proprietary — Evanto Pvt. Ltd.
