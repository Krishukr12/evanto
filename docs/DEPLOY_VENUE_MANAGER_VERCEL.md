# Deploy Venue Manager on Vercel

## Critical Vercel settings

Your log showed `turbo` building `@venue-manager/database` + `@venue-manager/super-admin`. That means the project is building from the **monorepo root** with turbo — not the Vite app alone.

In the **venue-manager** Vercel project → Settings:

| Setting | Must be |
|--------|---------|
| **Root Directory** | `apps/venue-manager` (Edit → set this → Save) |
| **Build Command** | **Override OFF** / empty (do not use `pnpm build` or `turbo`) |
| **Install Command** | **Override OFF** / empty |
| **Output Directory** | **Override OFF** / empty |
| **Framework** | Vite |

Env: `VITE_API_URL=https://api.evanto.co.in/api/v1`

Then Redeploy.

## What should run

Only:

1. `pnpm install` (from monorepo root via `vercel.json`)
2. `pnpm exec vite build` → `dist/`

Not API. Not Prisma. Not database `tsc`.

## After deploy

Add the URL to API `CORS_ORIGINS` and restart the API.
