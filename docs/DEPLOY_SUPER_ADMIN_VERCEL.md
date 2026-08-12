# Deploy Super Admin (temporary on Vercel as **evanto-app**)

API baked into builds:

```env
VITE_API_URL=https://api.evanto.co.in/api/v1
```

(from `apps/super-admin/.env.production`)

## One-time: upgrade CLI if needed

```bash
npm i -g vercel@latest
```

## Link / create project named `evanto-app`

From **repo root**:

```bash
cd /Users/krishankumarsafi/Developer/evanto

# Create or link project named exactly evanto-app
vercel link --yes --project evanto-app

# Set production build env (no quotes)
vercel env add VITE_API_URL production
# when prompted, paste: https://api.evanto.co.in/api/v1
```

Or non-interactive deploy (creates/links as you go):

```bash
cd /Users/krishankumarsafi/Developer/evanto

vercel --prod --yes \
  --env VITE_API_URL=https://api.evanto.co.in/api/v1 \
  --build-env VITE_API_URL=https://api.evanto.co.in/api/v1
```

If Vercel asks for a project name, use: **`evanto-app`** (not super-admin).

Root [`vercel.json`](../vercel.json) already builds super-admin → `apps/super-admin/dist`.

## After deploy

1. Copy the Vercel URL (e.g. `https://evanto-app.vercel.app`)
2. Add it to API `CORS_ORIGINS` on EC2 (no quotes), e.g.:

```env
CORS_ORIGINS=https://evanto-app.vercel.app,http://localhost:3002
```

3. Restart API container so CORS picks it up
4. Open the Vercel URL and log in against `https://api.evanto.co.in/api/v1`

## Local note

- `.env` → localhost (dev)
- `.env.production` → production API (used by `vite build` / Vercel)
