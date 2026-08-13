# Deploy Venue Manager on Vercel (**evanto-manager**)

## Project settings (required)

| Setting | Value |
|--------|--------|
| **Root Directory** | `apps/venue-manager` |
| **Framework** | Vite |
| **Build / Install / Output** | from [`apps/venue-manager/vercel.json`](../apps/venue-manager/vercel.json) — Install `cd ../.. && pnpm install`, Build `pnpm exec vite build`, Output `dist` |

Env:

```text
VITE_API_URL=https://api.evanto.co.in/api/v1
```

If Build Command still shows `super-admin`, cancel and re-import after the root `vercel.json` removal is on `master` (that file was poisoning new projects).

## After deploy

Add the URL to API `CORS_ORIGINS` and restart the API.
