# Phase 1 — ER Diagram

```
User
 └── owns ──► Organization (tenant / billing account)
                ├── OrganizationMember[] (future seats)
                ├── Business[]  (organizationId)
                ├── Subscription[] ──► PlanVersion ──► Plan
                │         │                 └── PlanFeature[] ──► Feature
                │         ├── SubscriptionEvent[]
                │         └── SubscriptionHistory[]
                ├── UsageCounter[] ──► Feature
                ├── BillingInvoice[] ──► BillingInvoiceLine[]
                │         └── BillingPayment[]
                └── SaasAuditLog[]

BillingCoupon (standalone SaaS coupons; optional link later)
```

## Text relationships

```
Organization 1──* Business
Organization 1──* Subscription
Organization 1──* UsageCounter
Organization 1──* BillingInvoice
Organization 1──* OrganizationMember
Organization *──1 User (owner)

Plan 1──* PlanVersion
PlanVersion 1──* PlanFeature
PlanVersion 1──* Subscription
Feature 1──* PlanFeature
Feature 1──* UsageCounter

Subscription 1──* SubscriptionEvent
Subscription 1──* SubscriptionHistory
Subscription 1──* BillingInvoice (optional)

BillingInvoice 1──* BillingInvoiceLine
BillingInvoice 1──* BillingPayment
```

## Status enums (summary)

- Organization: `ACTIVE | SUSPENDED | CLOSED`
- PlanVersion: `DRAFT | ACTIVE | RETIRED`
- Subscription: `TRIALING | ACTIVE | PAST_DUE | GRACE_PERIOD | CANCELLED | EXPIRED | SUSPENDED`
- FeatureType: `BOOLEAN | LIMIT | QUOTA`
- FeatureResetPeriod: `NEVER | MONTHLY | QUARTERLY | YEARLY`
- BillingInterval: `MONTHLY | YEARLY | LIFETIME`
