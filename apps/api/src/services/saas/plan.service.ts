import { prisma } from '@venue-manager/database';
import { AppError, handlePrismaError } from '../../lib/errors';
import { asJson, serializeSaas, toBigIntOrNull } from '../../lib/saas';

export class PlanService {
  async list(opts?: { publicOnly?: boolean; includeInactive?: boolean }) {
    const where = {
      deletedAt: null as null,
      ...(opts?.publicOnly
        ? { isPublic: true, isActive: true }
        : opts?.includeInactive
          ? {}
          : { isActive: true }),
    };

    const plans = await prisma.plan.findMany({
      where,
      include: {
        versions: {
          where: opts?.publicOnly ? { status: 'ACTIVE' as const } : undefined,
          orderBy: { version: 'desc' },
          include: {
            // Owner catalog needs entitlements for plan cards + compare matrix.
            features: {
              include: { feature: true },
              orderBy: { feature: { sortOrder: 'asc' } },
            },
            _count: { select: { features: true, subscriptions: true } },
          },
        },
      },
      orderBy: { sortOrder: 'asc' },
    });
    return serializeSaas(plans);
  }

  async getById(id: string) {
    const plan = await prisma.plan.findFirst({
      where: { id, deletedAt: null },
      include: {
        versions: {
          orderBy: { version: 'desc' },
          include: {
            features: { include: { feature: true }, orderBy: { feature: { sortOrder: 'asc' } } },
            _count: { select: { subscriptions: true } },
          },
        },
      },
    });
    if (!plan) throw AppError.notFound('Plan not found');
    return serializeSaas(plan);
  }

  async getByCode(code: string) {
    const plan = await prisma.plan.findFirst({
      where: { code, deletedAt: null },
      include: {
        versions: {
          where: { status: 'ACTIVE' },
          take: 1,
          include: { features: { include: { feature: true } } },
        },
      },
    });
    if (!plan) throw AppError.notFound('Plan not found');
    return serializeSaas(plan);
  }

  async create(
    data: {
      code: string;
      name: string;
      description?: string;
      isActive?: boolean;
      isPublic?: boolean;
      isLegacy?: boolean;
      sortOrder?: number;
      trialDaysDefault?: number;
      graceDaysDefault?: number;
      metadata?: Record<string, unknown>;
    },
    actorId?: string,
  ) {
    try {
      const plan = await prisma.$transaction(async (tx) => {
        const created = await tx.plan.create({
          data: {
            code: data.code,
            name: data.name,
            description: data.description,
            isActive: data.isActive ?? true,
            isPublic: data.isPublic ?? true,
            isLegacy: data.isLegacy ?? false,
            sortOrder: data.sortOrder ?? 0,
            trialDaysDefault: data.trialDaysDefault ?? 0,
            graceDaysDefault: data.graceDaysDefault ?? 0,
            metadata: asJson(data.metadata),
          },
        });

        await tx.planVersion.create({
          data: {
            planId: created.id,
            version: 1,
            status: 'DRAFT',
            priceMonthly: 0,
            priceYearly: 0,
            trialDays: data.trialDaysDefault ?? 0,
            graceDays: data.graceDaysDefault ?? 0,
            notes: 'Initial draft version',
          },
        });

        await tx.saasAuditLog.create({
          data: {
            actorId,
            action: 'PLAN_CREATED',
            entity: 'Plan',
            entityId: created.id,
            newData: asJson({ code: created.code, name: created.name }),
          },
        });

        return created;
      });

      return this.getById(plan.id);
    } catch (err) {
      throw handlePrismaError(err);
    }
  }

  async update(
    id: string,
    data: Partial<{
      name: string;
      description: string;
      isActive: boolean;
      isPublic: boolean;
      isLegacy: boolean;
      sortOrder: number;
      trialDaysDefault: number;
      graceDaysDefault: number;
      metadata: Record<string, unknown>;
    }>,
    actorId?: string,
  ) {
    await this.getById(id);
    try {
      const { metadata, ...rest } = data;
      await prisma.plan.update({
        where: { id },
        data: {
          ...rest,
          ...(metadata !== undefined ? { metadata: asJson(metadata) } : {}),
        },
      });
      await prisma.saasAuditLog.create({
        data: {
          actorId,
          action: 'PLAN_UPDATED',
          entity: 'Plan',
          entityId: id,
          newData: asJson(data as Record<string, unknown>),
        },
      });
      return this.getById(id);
    } catch (err) {
      throw handlePrismaError(err);
    }
  }

  async getPlanVersion(id: string) {
    const version = await prisma.planVersion.findUnique({
      where: { id },
      include: {
        plan: true,
        features: { include: { feature: true }, orderBy: { feature: { sortOrder: 'asc' } } },
        _count: { select: { subscriptions: true } },
      },
    });
    if (!version) throw AppError.notFound('Plan version not found');
    return serializeSaas(version);
  }

  async createVersion(
    planId: string,
    data: {
      priceMonthly?: number;
      priceYearly?: number;
      currency?: string;
      trialDays?: number;
      graceDays?: number;
      notes?: string;
      copyFromVersionId?: string;
      metadata?: Record<string, unknown>;
    },
    actorId?: string,
  ) {
    const plan = await prisma.plan.findFirst({ where: { id: planId, deletedAt: null } });
    if (!plan) throw AppError.notFound('Plan not found');

    const latest = await prisma.planVersion.findFirst({
      where: { planId },
      orderBy: { version: 'desc' },
    });
    const nextVersion = (latest?.version ?? 0) + 1;

    let copyFrom = data.copyFromVersionId
      ? await prisma.planVersion.findUnique({
          where: { id: data.copyFromVersionId },
          include: { features: true },
        })
      : latest
        ? await prisma.planVersion.findUnique({
            where: { id: latest.id },
            include: { features: true },
          })
        : null;

    if (data.copyFromVersionId && !copyFrom) {
      throw AppError.notFound('Source plan version not found');
    }
    if (copyFrom && copyFrom.planId !== planId) {
      throw AppError.badRequest('Cannot copy features from another plan');
    }

    try {
      const created = await prisma.$transaction(async (tx) => {
        const version = await tx.planVersion.create({
          data: {
            planId,
            version: nextVersion,
            status: 'DRAFT',
            priceMonthly: data.priceMonthly ?? Number(copyFrom?.priceMonthly ?? 0),
            priceYearly: data.priceYearly ?? Number(copyFrom?.priceYearly ?? 0),
            currency: data.currency ?? copyFrom?.currency ?? 'INR',
            trialDays: data.trialDays ?? copyFrom?.trialDays ?? plan.trialDaysDefault,
            graceDays: data.graceDays ?? copyFrom?.graceDays ?? plan.graceDaysDefault,
            notes: data.notes,
            metadata: asJson(data.metadata),
          },
        });

        if (copyFrom?.features.length) {
          await tx.planFeature.createMany({
            data: copyFrom.features.map((f) => ({
              planVersionId: version.id,
              featureId: f.featureId,
              enabled: f.enabled,
              limitValue: f.limitValue,
              overageAllowed: f.overageAllowed,
            })),
          });
        }

        await tx.saasAuditLog.create({
          data: {
            actorId,
            action: 'PLAN_VERSION_CREATED',
            entity: 'PlanVersion',
            entityId: version.id,
            newData: { planId, version: nextVersion },
          },
        });

        return version;
      });

      return this.getPlanVersion(created.id);
    } catch (err) {
      throw handlePrismaError(err);
    }
  }

  async setVersionFeatures(
    planVersionId: string,
    features: Array<{
      featureId?: string;
      featureKey?: string;
      enabled?: boolean;
      limitValue?: number | null;
      overageAllowed?: boolean;
    }>,
    actorId?: string,
  ) {
    const version = await prisma.planVersion.findUnique({ where: { id: planVersionId } });
    if (!version) throw AppError.notFound('Plan version not found');
    if (version.status !== 'DRAFT') {
      throw AppError.badRequest(
        'Only DRAFT plan versions can have entitlements edited. Create a new version instead.',
      );
    }

    const resolved: Array<{
      featureId: string;
      enabled: boolean;
      limitValue: bigint | null;
      overageAllowed: boolean;
    }> = [];

    for (const row of features) {
      let featureId = row.featureId;
      if (!featureId && row.featureKey) {
        const feature = await prisma.feature.findUnique({ where: { key: row.featureKey } });
        if (!feature) throw AppError.notFound(`Feature not found: ${row.featureKey}`);
        featureId = feature.id;
      }
      if (!featureId) throw AppError.badRequest('featureId or featureKey required');

      resolved.push({
        featureId,
        enabled: row.enabled ?? true,
        limitValue: toBigIntOrNull(row.limitValue ?? null),
        overageAllowed: row.overageAllowed ?? false,
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.planFeature.deleteMany({ where: { planVersionId } });
      await tx.planFeature.createMany({
        data: resolved.map((r) => ({
          planVersionId,
          featureId: r.featureId,
          enabled: r.enabled,
          limitValue: r.limitValue,
          overageAllowed: r.overageAllowed,
        })),
      });
      await tx.saasAuditLog.create({
        data: {
          actorId,
          action: 'PLAN_VERSION_FEATURES_SET',
          entity: 'PlanVersion',
          entityId: planVersionId,
          newData: { count: resolved.length },
        },
      });
    });

    return this.getPlanVersion(planVersionId);
  }

  async activateVersion(planVersionId: string, actorId?: string) {
    const version = await prisma.planVersion.findUnique({
      where: { id: planVersionId },
      include: { _count: { select: { features: true } } },
    });
    if (!version) throw AppError.notFound('Plan version not found');
    if (version.status === 'RETIRED') {
      throw AppError.badRequest('Cannot activate a retired plan version');
    }
    if (version._count.features === 0) {
      throw AppError.badRequest('Cannot activate a plan version with no entitlements');
    }

    await prisma.$transaction(async (tx) => {
      // Retire other ACTIVE versions of the same plan
      await tx.planVersion.updateMany({
        where: {
          planId: version.planId,
          status: 'ACTIVE',
          id: { not: planVersionId },
        },
        data: { status: 'RETIRED', effectiveTo: new Date() },
      });

      await tx.planVersion.update({
        where: { id: planVersionId },
        data: { status: 'ACTIVE', effectiveFrom: new Date(), effectiveTo: null },
      });

      await tx.saasAuditLog.create({
        data: {
          actorId,
          action: 'PLAN_VERSION_ACTIVATED',
          entity: 'PlanVersion',
          entityId: planVersionId,
        },
      });
    });

    return this.getPlanVersion(planVersionId);
  }

  async retireVersion(planVersionId: string, actorId?: string) {
    const version = await prisma.planVersion.findUnique({ where: { id: planVersionId } });
    if (!version) throw AppError.notFound('Plan version not found');

    const activeSubs = await prisma.subscription.count({
      where: {
        planVersionId,
        status: { in: ['TRIALING', 'ACTIVE', 'PAST_DUE', 'GRACE_PERIOD'] },
      },
    });
    if (activeSubs > 0) {
      throw AppError.conflict(
        `Cannot retire plan version with ${activeSubs} active subscription(s). Migrate them first.`,
      );
    }

    await prisma.planVersion.update({
      where: { id: planVersionId },
      data: { status: 'RETIRED', effectiveTo: new Date() },
    });

    await prisma.saasAuditLog.create({
      data: {
        actorId,
        action: 'PLAN_VERSION_RETIRED',
        entity: 'PlanVersion',
        entityId: planVersionId,
      },
    });

    return this.getPlanVersion(planVersionId);
  }
}

export const planService = new PlanService();
