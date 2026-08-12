# Phase 2 — API Contracts

Base: `/api/v1`  
Auth: Bearer JWT  
Response envelope: `{ success: true, data }` or `{ success: true, data, meta }`

## Public

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/saas/plans` | No | Public active plans + active version summary |

## Owner (`VENUE_OWNER` \| `VENDOR` + `saas:read`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/owner/saas/organization` | Current user's organization (+ businesses) |
| GET | `/owner/saas/subscription` | Active/non-terminal subscription |
| GET | `/owner/saas/entitlements` | Effective feature map |
| GET | `/owner/saas/usage` | Current period usage counters |
| GET | `/owner/saas/plans` | Public plans (compare) |
| GET | `/owner/saas/invoices` | SaaS invoices for owner's organization |
| GET | `/owner/saas/invoices/:id` | Invoice detail (org-scoped) |

## Admin (`SUPER_ADMIN` + `saas:manage` unless noted)

### Features
| Method | Path |
|--------|------|
| GET/POST | `/admin/saas/features` |
| PATCH | `/admin/saas/features/:id` |

### Plans
| Method | Path |
|--------|------|
| GET/POST | `/admin/saas/plans` |
| GET/PATCH | `/admin/saas/plans/:id` |
| POST | `/admin/saas/plans/:id/versions` |
| GET | `/admin/saas/plan-versions/:id` |
| PUT | `/admin/saas/plan-versions/:id/features` |
| POST | `/admin/saas/plan-versions/:id/activate` |
| POST | `/admin/saas/plan-versions/:id/retire` |

### Organizations & subscriptions
| Method | Path |
|--------|------|
| GET | `/admin/saas/organizations` |
| GET | `/admin/saas/organizations/:id` |
| POST | `/admin/saas/organizations` |
| POST | `/admin/saas/organizations/:id/link-business` |
| GET | `/admin/saas/subscriptions` |
| GET | `/admin/saas/subscriptions/:id` |
| POST | `/admin/saas/subscriptions` |
| POST | `/admin/saas/subscriptions/:id/change-plan` |
| POST | `/admin/saas/subscriptions/:id/cancel` |
| POST | `/admin/saas/subscriptions/:id/reactivate` |
| GET | `/admin/saas/usage/:organizationId` |

### Billing (schema ops only)
| Method | Path |
|--------|------|
| GET/POST | `/admin/saas/billing/invoices` |
| GET | `/admin/saas/billing/invoices/:id` |
| GET/POST | `/admin/saas/billing/coupons` |
| PATCH | `/admin/saas/billing/coupons/:id` |

## Error codes (selected)

| Code | When |
|------|------|
| `NOT_FOUND` | Missing plan/org/subscription |
| `CONFLICT` | Duplicate plan code / feature key / second active sub |
| `BAD_REQUEST` | Mutating ACTIVE plan version entitlements in place |
| `FORBIDDEN` | Missing saas permission |

## Phase 9 additions

### Admin billing lifecycle
| Method | Path |
|--------|------|
| POST | `/admin/saas/billing/invoices/:id/open` |
| POST | `/admin/saas/billing/invoices/:id/void` |
| POST | `/admin/saas/billing/invoices/:id/record-payment` |
| POST | `/admin/saas/billing/invoices/:id/mark-paid` |

### Owner payments
| Method | Path |
|--------|------|
| POST | `/owner/saas/invoices/:id/pay` |
| POST | `/owner/saas/payments/confirm` |

### Webhooks
| Method | Path |
|--------|------|
| POST | `/webhooks/razorpay-saas` |

## Phase 10 additions

### Lifecycle jobs
| Method | Path |
|--------|------|
| GET | `/admin/saas/jobs/lifecycle` |
| POST | `/admin/saas/jobs/lifecycle/run` |

## Phase 11 additions

### Analytics
| Method | Path |
|--------|------|
| GET | `/admin/saas/analytics` |

