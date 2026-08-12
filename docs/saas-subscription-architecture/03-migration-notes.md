# Phase 1 — Migration Notes

## Apply (development)

```bash
# From repo root
pnpm db:generate
pnpm --filter @venue-manager/database exec prisma migrate deploy
# or during local iteration:
pnpm --filter @venue-manager/database exec prisma migrate dev

# Full demo seed (includes SaaS catalog + legacy mapping)
pnpm db:seed

# Existing database without wipe — catalog + legacy backfill only:
pnpm --filter @venue-manager/database db:seed-saas
```

Migrations:

1. `20260725140000_saas_subscription_foundation` — SaaS tables + `businesses.organizationId`
2. `20260725141000_saas_bigint_limits` — `plan_features.limitValue` and `usage_counters.limitSnapshot` → `BIGINT` (supports multi-GB `storage.bytes`)

## What the migration does

1. Creates SaaS enums and tables (organizations, plans, subscriptions, usage, billing_*, audit).
2. Adds nullable `businesses.organizationId` + index + FK.
3. Does **not** drop or alter booking/CRM columns.

## Legacy backfill (`seed-saas.ts`)

Idempotent:

1. Upserts feature catalog and default plans/versions/entitlements.
2. Ensures every business has an `organizationId`.
3. Ensures each organization has a non-terminal subscription on Legacy Unlimited (if none exists).

Safe to re-run.

## Rollback

1. **Application:** no runtime dependency yet → deploy previous app unchanged.
2. **Data:** optional SQL reverse:
   - `UPDATE businesses SET "organizationId" = NULL;`
   - `DROP` SaaS tables in reverse FK order
   - Drop SaaS enums
3. Prefer restoring from DB snapshot in production rather than hand-rolled DROP scripts.

Prisma does not auto-generate down migrations; keep a pre-migrate backup before production `migrate deploy`.

## Risks

| Risk | Mitigation |
|------|------------|
| Partial migrate | Use transactions; Prisma migrate wraps DDL where supported |
| Orphan businesses | Backfill script maps null-owner businesses to onboarder-owned orgs |
| Duplicate orgs on re-seed | Seed uses deterministic slugs `org-{ownerId}` / `org-biz-{businessId}` |
| Confusion with booking invoices | Tables prefixed `billing_*` |
