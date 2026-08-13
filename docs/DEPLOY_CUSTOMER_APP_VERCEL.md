# Deploy Customer App on Vercel

## Project settings

Create a **separate** Vercel project (e.g. `evanto-customer`).

| Setting | Value |
|--------|--------|
| **Root Directory** | `apps/customer-app` |
| **Framework** | Vite |
| **Install Command** | `cd ../.. && pnpm install --frozen-lockfile --prod=false` |
| **Build Command** | `cd ../.. && pnpm --filter @venue-manager/customer-app run build` |
| **Output Directory** | `dist` |

Env (Production + Preview):

```text
VITE_API_URL=https://api.evanto.co.in/api/v1
```

(no quotes)

## After deploy

Add the Vercel URL to API `CORS_ORIGINS` on EC2 and restart the API, e.g.:

```env
CORS_ORIGINS=https://evanto-app.vercel.app,https://evanto-manager.vercel.app,https://evanto-customer.vercel.app,http://localhost:3000,http://localhost:3001,http://localhost:3002
```
