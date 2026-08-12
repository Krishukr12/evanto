# Phase 6 — Jobs, Sockets & Production Hardening

## Scope delivered

### BullMQ + Redis
- Redis client (`apps/api/src/lib/redis.ts`) via `REDIS_URL` (default `redis://localhost:6380` matching Docker Compose)
- Email queue + worker (`apps/api/src/jobs/queues.ts`) with retries / exponential backoff
- `NotificationService.notify` enqueues email jobs (inline fallback if Redis/queue down)
- Socket emit stays synchronous for live in-app alerts

### Live sockets (frontend)
- `useNotificationSocket` in Super Admin + Evanto
- Workspace shell bumps unread badge + toast on `notification` events

### Audit logs UI
- `/audit-logs` — paginated `GET /admin/audit-logs`
- Job health strip via `GET /admin/jobs` (Redis + email queue counts)

### Production hardening
- Fail-fast on weak/missing JWT secrets when `NODE_ENV=production`
- Graceful shutdown (`SIGTERM`/`SIGINT`) closes workers + Redis + HTTP
- `/api/v1/health` includes `database`, `redis`, and job queue stats

## Ops checklist

```bash
docker compose up -d postgres redis   # Redis published on 6380
# .env
REDIS_URL=redis://localhost:6380
JWT_SECRET=<long-random>
JWT_REFRESH_SECRET=<long-random>
```

Health:

```bash
curl -s http://localhost:4000/api/v1/health | jq
```

## Manual test path

1. Ensure Redis is up (`docker compose ps`)
2. Restart API — logs should show Redis connected + BullMQ workers
3. Trigger a notification with email (e.g. approve booking / refund)
4. Super Admin / Evanto: toast + badge update without refresh
5. Super Admin → **Audit Logs** — events + job counters

## Out of scope / later
- Full domain SocketEvent fan-out (booking/payment rooms)
- Dedicated job dashboard UI beyond audit strip
- Separate worker process (currently co-located with API)
