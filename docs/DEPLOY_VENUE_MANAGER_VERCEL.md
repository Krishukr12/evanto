# Deploy Venue Manager on Vercel

## Vercel project settings (required)

Create a **separate** project (e.g. `evanto-venue`). Do **not** reuse the super-admin project.

| Setting | Value |
|--------|--------|
| **Root Directory** | `apps/venue-manager` |
| **Framework Preset** | Vite |
| **Install Command** | leave empty (uses `vercel.json`) |
| **Build Command** | leave empty (uses `vercel.json`) |
| **Output Directory** | leave empty (uses `vercel.json` → `dist`) |

Clear any dashboard overrides for install/build/output. Overrides that use `--filter` from the app folder cause:

`No projects matched the filters` → no `dist` → deploy fails.

Env (Production + Preview):

```text
VITE_API_URL=https://api.evanto.co.in/api/v1
```

(no quotes)

## Why super-admin worked differently

Super-admin uses **repo root** + root [`vercel.json`](../vercel.json) (`outputDirectory: apps/super-admin/dist`).

Venue-manager uses **Root Directory** `apps/venue-manager` + [`apps/venue-manager/vercel.json`](../apps/venue-manager/vercel.json):

- install from monorepo root: `cd ../.. && pnpm install`
- build in the app folder: `pnpm run build` (writes `dist` here)
- output: `dist`

Chunk size lines / “larger than 500 kB” are warnings only.

## After deploy

Add the Vercel URL to API `CORS_ORIGINS` on EC2 and restart the API container.
