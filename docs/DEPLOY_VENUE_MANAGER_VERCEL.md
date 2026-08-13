# Deploy Venue Manager on Vercel

API baked into production builds:

```env
VITE_API_URL=https://api.evanto.co.in/api/v1
```

(from `apps/venue-manager/.env.production` locally; set the same in Vercel Env)

## Important (why super-admin “worked” and this looked broken)

Root [`vercel.json`](../vercel.json) always builds **super-admin** (`@venue-manager/super-admin` → `apps/super-admin/dist`).

If you create a second Vercel project from the same repo but leave **Root Directory** empty, Vercel will build super-admin again (you’ll see chunks like `ConciergeAnalyticsPage` / `LeadPortalAnalyticsPage`). That is not venue-manager.

Chunk size lines (`kB │ gzip`) and `Some chunks are larger than 500 kB` are **warnings**, not failures — Vite still finishes with `✓ built`.

## Create a separate Vercel project

1. Import the same GitHub repo again (new project), e.g. name **`evanto-venue`**.
2. Set **Root Directory** to: `apps/venue-manager`  
   (so [`apps/venue-manager/vercel.json`](../apps/venue-manager/vercel.json) is used)
3. Framework: Vite (auto)
4. Add env (Production + Preview):

   - `VITE_API_URL` = `https://api.evanto.co.in/api/v1` (no quotes)

5. Deploy.

App `vercel.json` already runs monorepo install + filtered build:

- install: `cd ../.. && pnpm install`
- build: `cd ../.. && pnpm --filter @venue-manager/venue-manager build`
- output: `dist`

## After deploy

1. Copy the Vercel URL (e.g. `https://evanto-venue.vercel.app`)
2. Append it to API `CORS_ORIGINS` on EC2 (no quotes), then restart the API container:

```env
CORS_ORIGINS=https://evanto-app.vercel.app,https://evanto-venue.vercel.app,http://localhost:3001,http://localhost:3002
```

## Local note

- `.env` → localhost (dev)
- `.env.production` → production API (used by `vite build`; gitignored — also set on Vercel)
