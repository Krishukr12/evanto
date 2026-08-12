# Phase 1 — Feature Catalog & Default Plans

## Feature keys (seeded)

| Key | Type | Reset | Meaning |
|-----|------|-------|---------|
| `venues.max` | LIMIT | NEVER | Max businesses/venues under org |
| `staff.max` | LIMIT | NEVER | Max `BusinessStaff` rows |
| `leads.monthly` | QUOTA | MONTHLY | Leads created per month |
| `invoices.monthly` | QUOTA | MONTHLY | Booking invoice generations (CONFIRMED create / APPROVE) |
| `bookings.monthly` | QUOTA | MONTHLY | Bookings created per month |
| `storage.bytes` | QUOTA | NEVER | Upload storage budget |
| `reports.monthly` | QUOTA | MONTHLY | Report generations |
| `module.crm` | BOOLEAN | NEVER | CRM module |
| `module.calendar` | BOOLEAN | NEVER | Calendar module |
| `module.invoices` | BOOLEAN | NEVER | Invoice module |
| `module.reports` | BOOLEAN | NEVER | Reports module |
| `module.analytics` | BOOLEAN | NEVER | Analytics module |
| `module.staff` | BOOLEAN | NEVER | Staff management |
| `module.inventory` | BOOLEAN | NEVER | Inventory |
| `module.reviews` | BOOLEAN | NEVER | Reviews management |
| `module.whatsapp` | BOOLEAN | NEVER | WhatsApp integrations |
| `module.chatbot` | BOOLEAN | NEVER | Chatbot |
| `module.attendance` | BOOLEAN | NEVER | Attendance (future) |

`limitValue = null` means **unlimited**.

`PlanFeature.limitValue` and `UsageCounter.limitSnapshot` are **BIGINT** so byte-scale quotas (e.g. `storage.bytes`) fit safely.

## Default plans

| Code | Public | Legacy | Notes |
|------|--------|--------|-------|
| `legacy_unlimited` | No | Yes | Auto-assigned to existing tenants; all features unlimited; `LIFETIME` |
| `starter` | Yes | No | Small limits; core modules |
| `professional` | Yes | No | Higher limits; most modules |
| `enterprise` | Yes | No | Near-unlimited; all modules |

Exact numeric caps are defined in `packages/database/prisma/seed-saas.ts` and may be adjusted in Super Admin (Phase 4) via new plan versions — not by mutating seed history in production.
