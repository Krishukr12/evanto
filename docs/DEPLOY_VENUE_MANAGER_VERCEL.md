# Deploy Venue Manager on Vercel

Frontend only. Does **not** build API, Prisma, or `@venue-manager/database`.

## Vercel project settings (required)

Separate project (e.g. `evanto-venue`). Do not reuse super-admin.

| Setting | Value |
|--------|--------|
| **Root Directory** | `apps/venue-manager` |
| **Framework** | Vite |
| **Install / Build / Output** | leave empty — use [`vercel.json`](../apps/venue-manager/vercel.json) |

Clear any dashboard override like `pnpm build` or `turbo run build` — those build the whole monorepo (including database) and will fail.

Env:

```text
VITE_API_URL=https://api.evanto.co.in/api/v1
```

## What the build does

1. `pnpm install --filter @venue-manager/venue-manager...` — this app + its frontend deps only  
2. `vite build` → `dist/`

## After deploy

Add the Vercel URL to API `CORS_ORIGINS` and restart the API container.
