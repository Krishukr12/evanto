# Phase 1 — Authentication

End-to-end auth for the Vite monorepo: hardened Express JWT session, shared `@venue-manager/api-client`, and role-gated frontends.

## What shipped

### API (`apps/api`)

| Endpoint | Notes |
|---|---|
| `POST /auth/register` | Public; always creates `CUSTOMER` (client cannot pick role) |
| `POST /auth/login` | Rejects `INACTIVE` / `PENDING_VERIFICATION` / `SUSPENDED`; writes `LoginHistory` |
| `POST /auth/otp/request` · `POST /auth/otp/verify` | Phone normalized; wrong OTP increments attempts |
| `POST /auth/refresh` | Opaque DB refresh tokens + rotation (not JWT-verified) |
| `POST /auth/logout` | Optional access token; revokes by refresh token and/or user |
| `GET /auth/me` · `GET /auth/profile` | Authenticated profile |

CORS defaults: `http://localhost:3000`, `:3001`, `:3002`.

### Shared client (`packages/api-client`)

- LocalStorage token store (flat `{ user, accessToken, refreshToken }`, migrates legacy nested `tokens`)
- Bearer attach + **single-flight refresh** on `401`
- Helpers: `login`, `register`, `verifyOtp`, `getProfile`, `logout`, `requestData`

### Apps

| App | Port | Allowed roles | Storage key |
|---|---|---|---|
| `customer-app` | 3000 | `CUSTOMER` | `vm_auth` |
| `venue-manager` | 3001 | `VENUE_OWNER`, `VENDOR` | `vm_venue_manager_auth` |
| `super-admin` | 3002 | `SUPER_ADMIN`, `SALES_EXECUTIVE` | `vm_super_admin_auth` |

Each app hydrates via `GET /auth/me` on boot, clears invalid sessions, and calls `POST /auth/logout` on sign-out.

Super Admin continuous role gate:

- `SALES_EXECUTIVE` → `/sales/*` only
- `SUPER_ADMIN` → full admin + sales modules

Customer `/register` posts to `POST /auth/register`. Protected `/app/*` requires a live customer session.

## Demo accounts

Password for all: `Password@123`

| Email | App |
|---|---|
| `customer1@example.com` | Customer (3000) |
| `owner1@venuemanager.in` | Evanto (3001) |
| `admin@venuemanager.in` | Super Admin (3002) |
| `sales1@venuemanager.in` | Super Admin → Sales Portal (3002) |
| `owner1@venuemanager.in` | Evanto (3001) |

## Manual verification

```bash
# Login
curl -s http://localhost:4000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"customer1@example.com","password":"Password@123"}' | jq .

# Refresh (use refreshToken from login)
curl -s http://localhost:4000/api/v1/auth/refresh \
  -H 'Content-Type: application/json' \
  -d '{"refreshToken":"<token>"}' | jq .

# Profile
curl -s http://localhost:4000/api/v1/auth/me \
  -H "Authorization: Bearer <accessToken>" | jq .

# Logout
curl -s http://localhost:4000/api/v1/auth/logout \
  -H 'Content-Type: application/json' \
  -d '{"refreshToken":"<token>"}' | jq .
```

UI checks:

1. Customer login → `/app/events`, refresh page stays signed in, Sign out clears server refresh token
2. Evanto login with owner → dashboard; customer credentials rejected
3. Super Admin login with admin → `/`; sales path gate for `SALES_EXECUTIVE` if seeded

## Out of scope (later Phase 1)

- Full RBAC permission matrix UI
- Password reset / email verification flows
- HttpOnly cookie transport (currently Bearer + localStorage)
