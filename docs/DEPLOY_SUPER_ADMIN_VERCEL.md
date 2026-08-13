# Deploy Super Admin on Vercel (**evanto-app**)

## Project settings (required)

| Setting | Value |
|--------|--------|
| **Root Directory** | `apps/super-admin` |
| **Framework** | Vite |
| **Build / Install / Output** | leave defaults from [`apps/super-admin/vercel.json`](../apps/super-admin/vercel.json) |

Env (Production + Preview):

```text
VITE_API_URL=https://api.evanto.co.in/api/v1
```

Do **not** set Root Directory to repo root. Each frontend has its own app `vercel.json`.

## After deploy

Add the Vercel URL to API `CORS_ORIGINS` and restart the API container.
