# Phase 9 — Billing & Payments

**Status:** Delivered

## Goal

Operational SaaS invoice lifecycle and payments (manual + Razorpay), separate from marketplace booking payments. Stripe-ready architecture via gateway fields on `BillingPayment` / `Subscription.external*`.

## Invoice lifecycle

`DRAFT` → `OPEN` → `PAID`  
`DRAFT` / `OPEN` → `VOID`

| Action | Who | Effect |
|--------|-----|--------|
| Create draft | Admin | Optional coupon apply + auto-link live subscription |
| Open | Admin | Payable by owner |
| Record payment | Admin | Offline/manual → PAID |
| Mark paid | Admin | Force PAID |
| Void | Admin | Cancel unpaid invoice |
| Pay now | Owner | Razorpay order (or mock if keys missing) → confirm |
| Webhook | Razorpay | `payment.captured` / `order.paid` → complete PENDING payment |

## On payment

- `BillingInvoice.status = PAID`, `paidAt` set
- `BillingPayment` COMPLETED
- If linked subscription is `PAST_DUE` / `GRACE_PERIOD` → `ACTIVE` (+ `ACTIVATED` event)
- If already `ACTIVE` → `RENEWED` event

## APIs

### Admin (`saas:manage`)

| Method | Path |
|--------|------|
| POST | `/admin/saas/billing/invoices/:id/open` |
| POST | `/admin/saas/billing/invoices/:id/void` |
| POST | `/admin/saas/billing/invoices/:id/record-payment` |
| POST | `/admin/saas/billing/invoices/:id/mark-paid` |

### Owner (`saas:read`)

| Method | Path |
|--------|------|
| POST | `/owner/saas/invoices/:id/pay` |
| POST | `/owner/saas/payments/confirm` |

### Webhook (public + HMAC)

| Method | Path |
|--------|------|
| POST | `/webhooks/razorpay-saas` |

## UI

- Super Admin `/saas/billing` — Open / Record payment / Mark paid / Void
- Owner `/subscription/invoices` — Pay now (Razorpay checkout or mock confirm)

## Config

`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, optional `RAZORPAY_WEBHOOK_SECRET`.  
Without keys: mock mode (owner Pay now auto-confirms).

## Non-goals / deferred

- Renewal / grace / auto-renew cron (Phase 10)
- Stripe live charges (fields ready)
- PDF generation
- Overage usage invoices
- Booking payment service changes (shared helper only: `lib/razorpay.ts`)
