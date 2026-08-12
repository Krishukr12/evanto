# Phase 1 — Notification Framework

Central in-app notifications with optional email. Soft-delete aware APIs, client helpers, and thin inbox UI in Evanto + Super Admin.

## Architecture

```
Business event (booking / payment / verify / …)
  → NotificationService.notify()
    → Prisma Notification row (always)
    → Socket emit `notification` to user:{id} (server ready; clients later)
    → emailService.sendBookingUpdate() when `email` passed (SMTP or console stub)
```

## API (`/api/v1/notifications`)

Auth: Bearer + `notification:read`

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/` | List last 50 (`?unread=true` optional) |
| `GET` | `/unread-count` | `{ count }` |
| `POST` | `/:id/read` | Mark one read |
| `POST` | `/read-all` | Mark all read |
| `DELETE` | `/:id` | Soft-delete (`deletedAt`) |

All queries filter `deletedAt: null`.

## Types

`packages/types` `NotificationType` aligned with Prisma (includes guest/workspace types).

## Client (`@venue-manager/api-client`)

- `listNotifications(unreadOnly?)`
- `getUnreadNotificationCount()`
- `markNotificationRead(id)`
- `markAllNotificationsRead()`
- `deleteNotification(id)`

## UI

- Workspace shell bell shows **unread badge** (hidden at 0); links to `/notifications`
- Evanto + Super Admin: real **Notifications** page (list, click to mark read, mark all)
- Sales executives can open `/notifications` (path gate + sales nav)

## Email

- In-app always
- Email only when caller passes `email:` and SMTP is configured; otherwise `[Email stub]` log

## Explicitly not built

- Preference center UI
- SMS / push
- BullMQ retry queues
- Frontend Socket.io consumer (server emit already live)
- Customer-app notification inbox (API ready; UI later)

## Verify

```bash
TOKEN=$(curl -s http://localhost:4000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@venuemanager.in","password":"Password@123"}' | jq -r .data.accessToken)

curl -s http://localhost:4000/api/v1/notifications/unread-count \
  -H "Authorization: Bearer $TOKEN" | jq .

curl -s http://localhost:4000/api/v1/notifications \
  -H "Authorization: Bearer $TOKEN" | jq '.data | length'
```

## Next

**Phase 1 complete** for foundation modules.  
**Phase 2 — Sales Portal / Venue Approval** is next.
