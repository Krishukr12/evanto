/**
 * Phase 1 — SaaS catalog seed + legacy organization/subscription backfill.
 *
 * Idempotent. Safe to run against an existing database without wiping data:
 *   pnpm --filter @venue-manager/database db:seed-saas
 *
 * Also invoked from prisma/seed.ts after demo businesses are created.
 */

import {
  BillingInterval,
  FeatureResetPeriod,
  FeatureType,
  PlanVersionStatus,
  PrismaClient,
  SubscriptionChangeType,
  SubscriptionEventType,
  SubscriptionStatus,
} from '@prisma/client';

const prisma = new PrismaClient();

type FeatureSeed = {
  key: string;
  name: string;
  description: string;
  type: FeatureType;
  unit?: string;
  resetPeriod: FeatureResetPeriod;
  category: string;
  sortOrder: number;
};

const FEATURES: FeatureSeed[] = [
  {
    key: 'venues.max',
    name: 'Venues / Businesses',
    description: 'Maximum businesses (venues) under the organization',
    type: FeatureType.LIMIT,
    unit: 'count',
    resetPeriod: FeatureResetPeriod.NEVER,
    category: 'limits',
    sortOrder: 10,
  },
  {
    key: 'staff.max',
    name: 'Staff seats',
    description: 'Maximum BusinessStaff records across the organization',
    type: FeatureType.LIMIT,
    unit: 'count',
    resetPeriod: FeatureResetPeriod.NEVER,
    category: 'limits',
    sortOrder: 20,
  },
  {
    key: 'leads.monthly',
    name: 'Monthly leads',
    description: 'Leads that can be created per calendar month',
    type: FeatureType.QUOTA,
    unit: 'count',
    resetPeriod: FeatureResetPeriod.MONTHLY,
    category: 'limits',
    sortOrder: 30,
  },
  {
    key: 'invoices.monthly',
    name: 'Monthly invoices',
    description: 'Invoice generations per month',
    type: FeatureType.QUOTA,
    unit: 'count',
    resetPeriod: FeatureResetPeriod.MONTHLY,
    category: 'limits',
    sortOrder: 40,
  },
  {
    key: 'bookings.monthly',
    name: 'Monthly bookings',
    description: 'Bookings that can be created per month',
    type: FeatureType.QUOTA,
    unit: 'count',
    resetPeriod: FeatureResetPeriod.MONTHLY,
    category: 'limits',
    sortOrder: 50,
  },
  {
    key: 'storage.bytes',
    name: 'Storage',
    description: 'Total upload storage budget in bytes',
    type: FeatureType.QUOTA,
    unit: 'bytes',
    resetPeriod: FeatureResetPeriod.NEVER,
    category: 'limits',
    sortOrder: 60,
  },
  {
    key: 'reports.monthly',
    name: 'Monthly reports',
    description: 'Report generations per month',
    type: FeatureType.QUOTA,
    unit: 'count',
    resetPeriod: FeatureResetPeriod.MONTHLY,
    category: 'limits',
    sortOrder: 70,
  },
  {
    key: 'module.crm',
    name: 'CRM',
    description: 'Lead & customer CRM module',
    type: FeatureType.BOOLEAN,
    resetPeriod: FeatureResetPeriod.NEVER,
    category: 'modules',
    sortOrder: 100,
  },
  {
    key: 'module.calendar',
    name: 'Calendar',
    description: 'Availability & booking calendar',
    type: FeatureType.BOOLEAN,
    resetPeriod: FeatureResetPeriod.NEVER,
    category: 'modules',
    sortOrder: 110,
  },
  {
    key: 'module.invoices',
    name: 'Invoices',
    description: 'Invoice management module',
    type: FeatureType.BOOLEAN,
    resetPeriod: FeatureResetPeriod.NEVER,
    category: 'modules',
    sortOrder: 120,
  },
  {
    key: 'module.reports',
    name: 'Reports',
    description: 'Operational reports module',
    type: FeatureType.BOOLEAN,
    resetPeriod: FeatureResetPeriod.NEVER,
    category: 'modules',
    sortOrder: 130,
  },
  {
    key: 'module.analytics',
    name: 'Analytics',
    description: 'Analytics dashboards',
    type: FeatureType.BOOLEAN,
    resetPeriod: FeatureResetPeriod.NEVER,
    category: 'modules',
    sortOrder: 140,
  },
  {
    key: 'module.staff',
    name: 'Staff management',
    description: 'Staff roster module',
    type: FeatureType.BOOLEAN,
    resetPeriod: FeatureResetPeriod.NEVER,
    category: 'modules',
    sortOrder: 150,
  },
  {
    key: 'module.inventory',
    name: 'Inventory',
    description: 'Inventory management module',
    type: FeatureType.BOOLEAN,
    resetPeriod: FeatureResetPeriod.NEVER,
    category: 'modules',
    sortOrder: 160,
  },
  {
    key: 'module.reviews',
    name: 'Reviews',
    description: 'Reviews management module',
    type: FeatureType.BOOLEAN,
    resetPeriod: FeatureResetPeriod.NEVER,
    category: 'modules',
    sortOrder: 170,
  },
  {
    key: 'module.whatsapp',
    name: 'WhatsApp',
    description: 'WhatsApp integrations',
    type: FeatureType.BOOLEAN,
    resetPeriod: FeatureResetPeriod.NEVER,
    category: 'modules',
    sortOrder: 180,
  },
  {
    key: 'module.chatbot',
    name: 'Chatbot',
    description: 'AI chatbot features',
    type: FeatureType.BOOLEAN,
    resetPeriod: FeatureResetPeriod.NEVER,
    category: 'modules',
    sortOrder: 190,
  },
  {
    key: 'module.attendance',
    name: 'Attendance',
    description: 'Attendance tracking (future)',
    type: FeatureType.BOOLEAN,
    resetPeriod: FeatureResetPeriod.NEVER,
    category: 'modules',
    sortOrder: 200,
  },
];

type Entitlement = { key: string; enabled: boolean; limitValue: bigint | number | null };

const ALL_UNLIMITED: Entitlement[] = FEATURES.map((f) => ({
  key: f.key,
  enabled: true,
  limitValue: f.type === FeatureType.BOOLEAN ? null : null,
}));

const STARTER_ENTITLEMENTS: Entitlement[] = [
  { key: 'venues.max', enabled: true, limitValue: 1 },
  { key: 'staff.max', enabled: true, limitValue: 5 },
  { key: 'leads.monthly', enabled: true, limitValue: 50 },
  { key: 'invoices.monthly', enabled: true, limitValue: 30 },
  { key: 'bookings.monthly', enabled: true, limitValue: 40 },
  { key: 'storage.bytes', enabled: true, limitValue: 524288000 }, // 500 MB
  { key: 'reports.monthly', enabled: true, limitValue: 20 },
  { key: 'module.crm', enabled: true, limitValue: null },
  { key: 'module.calendar', enabled: true, limitValue: null },
  { key: 'module.invoices', enabled: true, limitValue: null },
  { key: 'module.reports', enabled: true, limitValue: null },
  { key: 'module.analytics', enabled: false, limitValue: null },
  { key: 'module.staff', enabled: true, limitValue: null },
  { key: 'module.inventory', enabled: false, limitValue: null },
  { key: 'module.reviews', enabled: true, limitValue: null },
  { key: 'module.whatsapp', enabled: false, limitValue: null },
  { key: 'module.chatbot', enabled: false, limitValue: null },
  { key: 'module.attendance', enabled: false, limitValue: null },
];

const PROFESSIONAL_ENTITLEMENTS: Entitlement[] = [
  { key: 'venues.max', enabled: true, limitValue: 5 },
  { key: 'staff.max', enabled: true, limitValue: 25 },
  { key: 'leads.monthly', enabled: true, limitValue: 500 },
  { key: 'invoices.monthly', enabled: true, limitValue: 300 },
  { key: 'bookings.monthly', enabled: true, limitValue: 400 },
  { key: 'storage.bytes', enabled: true, limitValue: 5368709120 }, // 5 GB
  { key: 'reports.monthly', enabled: true, limitValue: 200 },
  { key: 'module.crm', enabled: true, limitValue: null },
  { key: 'module.calendar', enabled: true, limitValue: null },
  { key: 'module.invoices', enabled: true, limitValue: null },
  { key: 'module.reports', enabled: true, limitValue: null },
  { key: 'module.analytics', enabled: true, limitValue: null },
  { key: 'module.staff', enabled: true, limitValue: null },
  { key: 'module.inventory', enabled: true, limitValue: null },
  { key: 'module.reviews', enabled: true, limitValue: null },
  { key: 'module.whatsapp', enabled: true, limitValue: null },
  { key: 'module.chatbot', enabled: false, limitValue: null },
  { key: 'module.attendance', enabled: false, limitValue: null },
];

const ENTERPRISE_ENTITLEMENTS: Entitlement[] = ALL_UNLIMITED.map((e) => ({
  ...e,
  enabled: true,
  limitValue: null,
}));

export async function seedSaasCatalog(client: PrismaClient = prisma) {
  // Allow calling with shared client from seed.ts
  const db = client;
  const featureIds = new Map<string, string>();

  for (const feature of FEATURES) {
    const row = await db.feature.upsert({
      where: { key: feature.key },
      create: {
        key: feature.key,
        name: feature.name,
        description: feature.description,
        type: feature.type,
        unit: feature.unit,
        resetPeriod: feature.resetPeriod,
        category: feature.category,
        sortOrder: feature.sortOrder,
        isActive: true,
      },
      update: {
        name: feature.name,
        description: feature.description,
        type: feature.type,
        unit: feature.unit,
        resetPeriod: feature.resetPeriod,
        category: feature.category,
        sortOrder: feature.sortOrder,
        isActive: true,
      },
    });
    featureIds.set(row.key, row.id);
  }

  const legacy = await upsertPlanVersionWithClient(db, {
    code: 'legacy_unlimited',
    name: 'Legacy Unlimited',
    description:
      'Grandfathered unlimited plan for existing businesses. Not sold publicly. Assigned automatically during Phase 1 migration.',
    isPublic: false,
    isLegacy: true,
    sortOrder: 0,
    trialDaysDefault: 0,
    graceDaysDefault: 14,
    priceMonthly: 0,
    priceYearly: 0,
    trialDays: 0,
    graceDays: 14,
    entitlements: ALL_UNLIMITED,
    featureIds,
  });

  await upsertPlanVersionWithClient(db, {
    code: 'starter',
    name: 'Starter',
    description:
      'Best for a single venue getting started. Includes CRM, calendar, invoices, staff seats, and monthly lead/booking limits suited to smaller operations.',
    isPublic: true,
    isLegacy: false,
    sortOrder: 10,
    trialDaysDefault: 14,
    graceDaysDefault: 7,
    priceMonthly: 1999,
    priceYearly: 19990,
    trialDays: 14,
    graceDays: 7,
    entitlements: STARTER_ENTITLEMENTS,
    featureIds,
  });

  await upsertPlanVersionWithClient(db, {
    code: 'professional',
    name: 'Professional',
    description:
      'Built for growing multi-venue teams. Higher limits plus analytics, inventory, and WhatsApp — everything Starter has, scaled up.',
    isPublic: true,
    isLegacy: false,
    sortOrder: 20,
    trialDaysDefault: 14,
    graceDaysDefault: 7,
    priceMonthly: 4999,
    priceYearly: 49990,
    trialDays: 14,
    graceDays: 7,
    entitlements: PROFESSIONAL_ENTITLEMENTS,
    featureIds,
  });

  await upsertPlanVersionWithClient(db, {
    code: 'enterprise',
    name: 'Enterprise',
    description:
      'Unlimited scale for large operators. Every module unlocked — including chatbot and attendance — with no hard caps on venues, staff, leads, or storage.',
    isPublic: true,
    isLegacy: false,
    sortOrder: 30,
    trialDaysDefault: 30,
    graceDaysDefault: 14,
    priceMonthly: 9999,
    priceYearly: 99990,
    trialDays: 30,
    graceDays: 14,
    entitlements: ENTERPRISE_ENTITLEMENTS,
    featureIds,
  });

  return { legacyPlanVersionId: legacy.version.id };
}

async function upsertPlanVersionWithClient(
  db: PrismaClient,
  opts: {
    code: string;
    name: string;
    description: string;
    isPublic: boolean;
    isLegacy: boolean;
    sortOrder: number;
    trialDaysDefault: number;
    graceDaysDefault: number;
    priceMonthly: number;
    priceYearly: number;
    trialDays: number;
    graceDays: number;
    entitlements: Entitlement[];
    featureIds: Map<string, string>;
  },
) {
  const plan = await db.plan.upsert({
    where: { code: opts.code },
    create: {
      code: opts.code,
      name: opts.name,
      description: opts.description,
      isActive: true,
      isPublic: opts.isPublic,
      isLegacy: opts.isLegacy,
      sortOrder: opts.sortOrder,
      trialDaysDefault: opts.trialDaysDefault,
      graceDaysDefault: opts.graceDaysDefault,
    },
    update: {
      name: opts.name,
      description: opts.description,
      isActive: true,
      isPublic: opts.isPublic,
      isLegacy: opts.isLegacy,
      sortOrder: opts.sortOrder,
      trialDaysDefault: opts.trialDaysDefault,
      graceDaysDefault: opts.graceDaysDefault,
    },
  });

  let version = await db.planVersion.findUnique({
    where: { planId_version: { planId: plan.id, version: 1 } },
  });

  if (!version) {
    version = await db.planVersion.create({
      data: {
        planId: plan.id,
        version: 1,
        status: PlanVersionStatus.ACTIVE,
        priceMonthly: opts.priceMonthly,
        priceYearly: opts.priceYearly,
        currency: 'INR',
        trialDays: opts.trialDays,
        graceDays: opts.graceDays,
        notes: 'Initial seeded version',
      },
    });
  } else {
    // Keep prices/trial defaults in sync for seed environments only.
    // Production plan changes should create new versions (Phase 2+ policy).
    version = await db.planVersion.update({
      where: { id: version.id },
      data: {
        status: PlanVersionStatus.ACTIVE,
        priceMonthly: opts.priceMonthly,
        priceYearly: opts.priceYearly,
        trialDays: opts.trialDays,
        graceDays: opts.graceDays,
      },
    });
  }

  for (const ent of opts.entitlements) {
    const featureId = opts.featureIds.get(ent.key);
    if (!featureId) continue;
    await db.planFeature.upsert({
      where: {
        planVersionId_featureId: {
          planVersionId: version.id,
          featureId,
        },
      },
      create: {
        planVersionId: version.id,
        featureId,
        enabled: ent.enabled,
        limitValue: ent.limitValue,
      },
      update: {
        enabled: ent.enabled,
        limitValue: ent.limitValue,
      },
    });
  }

  return { plan, version };
}

const NON_TERMINAL: SubscriptionStatus[] = [
  SubscriptionStatus.TRIALING,
  SubscriptionStatus.ACTIVE,
  SubscriptionStatus.PAST_DUE,
  SubscriptionStatus.GRACE_PERIOD,
];

/**
 * Maps every business to an organization and ensures a Legacy Unlimited subscription.
 */
export async function ensureLegacySubscriptions(
  legacyPlanVersionId: string,
  client: PrismaClient = prisma,
) {
  const db = client;
  const businesses = await db.business.findMany({
    where: { deletedAt: null },
    select: {
      id: true,
      businessName: true,
      ownerId: true,
      onboardedById: true,
      organizationId: true,
      ownerEmail: true,
    },
    orderBy: { createdAt: 'asc' },
  });

  // Group by owner when present
  const byOwner = new Map<string, typeof businesses>();
  const orphanBusinesses: typeof businesses = [];

  for (const biz of businesses) {
    if (biz.ownerId) {
      const list = byOwner.get(biz.ownerId) ?? [];
      list.push(biz);
      byOwner.set(biz.ownerId, list);
    } else {
      orphanBusinesses.push(biz);
    }
  }

  let orgsCreated = 0;
  let subscriptionsCreated = 0;
  let businessesLinked = 0;

  for (const [ownerId, ownerBusinesses] of byOwner) {
    const slug = `org-${ownerId}`;
    const owner = await db.user.findUnique({
      where: { id: ownerId },
      select: { firstName: true, lastName: true, email: true },
    });
    const name =
      ownerBusinesses.length === 1
        ? ownerBusinesses[0]!.businessName
        : `${owner?.firstName ?? 'Owner'} ${owner?.lastName ?? ''}`.trim() || 'Organization';

    let org = await db.organization.findUnique({ where: { slug } });
    if (!org) {
      org = await db.organization.create({
        data: {
          name,
          slug,
          ownerId,
          billingEmail: owner?.email ?? ownerBusinesses[0]?.ownerEmail,
          metadata: { source: 'legacy_backfill', ownerId },
          members: {
            create: {
              userId: ownerId,
              role: 'OWNER',
              status: 'ACTIVE',
            },
          },
        },
      });
      orgsCreated++;
    }

    for (const biz of ownerBusinesses) {
      if (biz.organizationId !== org.id) {
        await db.business.update({
          where: { id: biz.id },
          data: { organizationId: org.id },
        });
        businessesLinked++;
      }
    }

    const existing = await db.subscription.findFirst({
      where: {
        organizationId: org.id,
        status: { in: NON_TERMINAL },
      },
    });

    if (!existing) {
      const now = new Date();
      const sub = await db.subscription.create({
        data: {
          organizationId: org.id,
          planVersionId: legacyPlanVersionId,
          status: SubscriptionStatus.ACTIVE,
          billingInterval: BillingInterval.LIFETIME,
          currentPeriodStart: now,
          currentPeriodEnd: null,
          autoRenew: false,
          metadata: { source: 'legacy_unlimited_assignment' },
          events: {
            create: {
              type: SubscriptionEventType.CREATED,
              toStatus: SubscriptionStatus.ACTIVE,
              reason: 'Phase 1 legacy unlimited assignment',
              metadata: { source: 'legacy_backfill' },
            },
          },
          history: {
            create: {
              toPlanVersionId: legacyPlanVersionId,
              changeType: SubscriptionChangeType.ASSIGNED,
              reason: 'Legacy unlimited plan for existing tenant',
              metadata: { source: 'legacy_backfill' },
            },
          },
        },
      });
      void sub;
      subscriptionsCreated++;
    }
  }

  // Orphan businesses (no owner yet) → one org each under onboarder
  for (const biz of orphanBusinesses) {
    const slug = `org-biz-${biz.id}`;
    let org = await db.organization.findUnique({ where: { slug } });
    if (!org) {
      org = await db.organization.create({
        data: {
          name: biz.businessName,
          slug,
          ownerId: biz.onboardedById,
          billingEmail: biz.ownerEmail,
          metadata: { source: 'legacy_backfill_orphan', businessId: biz.id },
          members: {
            create: {
              userId: biz.onboardedById,
              role: 'OWNER',
              status: 'ACTIVE',
            },
          },
        },
      });
      orgsCreated++;
    }

    if (biz.organizationId !== org.id) {
      await db.business.update({
        where: { id: biz.id },
        data: { organizationId: org.id },
      });
      businessesLinked++;
    }

    const existing = await db.subscription.findFirst({
      where: {
        organizationId: org.id,
        status: { in: NON_TERMINAL },
      },
    });

    if (!existing) {
      const now = new Date();
      await db.subscription.create({
        data: {
          organizationId: org.id,
          planVersionId: legacyPlanVersionId,
          status: SubscriptionStatus.ACTIVE,
          billingInterval: BillingInterval.LIFETIME,
          currentPeriodStart: now,
          currentPeriodEnd: null,
          autoRenew: false,
          metadata: { source: 'legacy_unlimited_assignment', businessId: biz.id },
          events: {
            create: {
              type: SubscriptionEventType.CREATED,
              toStatus: SubscriptionStatus.ACTIVE,
              reason: 'Phase 1 legacy unlimited assignment (pending-owner business)',
            },
          },
          history: {
            create: {
              toPlanVersionId: legacyPlanVersionId,
              changeType: SubscriptionChangeType.ASSIGNED,
              reason: 'Legacy unlimited plan for orphan business',
            },
          },
        },
      });
      subscriptionsCreated++;
    }
  }

  return { orgsCreated, subscriptionsCreated, businessesLinked, businessCount: businesses.length };
}

async function seedLeadAllocationRule(client: PrismaClient) {
  await client.leadAllocationRule.upsert({
    where: { key: 'default' },
    create: {
      key: 'default',
      name: 'Default allocation',
      isActive: true,
      strategies: ['CITY', 'BUDGET_BAND', 'PLAN_PRIORITY', 'ROUND_ROBIN'],
      planPriority: {
        enterprise: 100,
        professional: 80,
        starter: 50,
        legacy_unlimited: 10,
      },
      budgetTolerancePercent: 25,
      requireCrmModule: true,
      requireLeadQuota: true,
      excludeLegacyUnlimited: true,
    },
    update: {
      isActive: true,
    },
  });
}

export async function seedSaas(client: PrismaClient = prisma) {
  console.log('📦 Seeding SaaS catalog (features, plans, entitlements)...');
  const { legacyPlanVersionId } = await seedSaasCatalog(client);
  console.log('🔗 Mapping legacy businesses → organizations + Legacy Unlimited...');
  const stats = await ensureLegacySubscriptions(legacyPlanVersionId, client);
  console.log('🎯 Seeding lead allocation default rule...');
  await seedLeadAllocationRule(client);
  console.log(
    `✅ SaaS seed complete — orgs+${stats.orgsCreated}, subs+${stats.subscriptionsCreated}, linked ${stats.businessesLinked}/${stats.businessCount} businesses`,
  );
  return stats;
}

const isDirectRun = process.argv[1]?.includes('seed-saas');

if (isDirectRun) {
  seedSaas(prisma)
    .catch((e) => {
      console.error('❌ SaaS seed failed:', e);
      process.exit(1);
    })
    .finally(() => prisma.$disconnect());
}
