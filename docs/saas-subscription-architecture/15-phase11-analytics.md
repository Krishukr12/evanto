# Phase 11 — Analytics

**Status:** Delivered

## Goal

Super Admin SaaS analytics: period revenue series, lifecycle event trends, trial conversion / logo churn, on top of existing MRR/ARR snapshot.

## API

| Method | Path | Notes |
|--------|------|--------|
| GET | `/admin/saas/analytics` | `saas:manage` |

### Query

| Param | Default | Description |
|-------|---------|-------------|
| `days` | `30` | Last N days (7–180) when `from` omitted |
| `from` / `to` | — | ISO or `YYYY-MM-DD` |
| `bucket` | `day` | `day` \| `week` |

### Response highlights

- `snapshot` — current MRR/ARR + status counts
- `summary` / `funnel` — period KPIs (billed revenue, payments, trials, activations, cancellations, `trialToPaidRate`, `logoChurnRate`)
- `revenueSeries[]` — billed + collected by bucket
- `lifecycleSeries[]` — trial/activated/cancelled/expired/…
- `distribution[]` — live plan mix

## UI

| Path | Change |
|------|--------|
| `/saas/analytics` | New analytics page (range presets, charts, funnel) |
| `/saas/revenue` | 30-day billed revenue chart + link to analytics |
| `/saas` | Link strip to Analytics |

## Formulas

| Metric | Definition |
|--------|------------|
| MRR | Sum of monthly-equivalent price for non-legacy, non-trialing live subs |
| ARR | MRR × 12 |
| Trial → paid | `ACTIVATED` events ÷ `TRIAL_STARTED` in range (%) |
| Logo churn | `CANCELLED` events ÷ current paying base (%) — directional, not cohort |

## Non-goals / deferred

- Historical reconstructed MRR (no daily MRR snapshots table)
- LTV / cohort retention matrices
- Owner-facing `module.analytics` product feature
- CSV export / warehouse sync
