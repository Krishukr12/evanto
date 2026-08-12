import { type Prisma, prisma } from '@venue-manager/database';

export class UsageRepository {
  async findCounter(organizationId: string, featureId: string, periodStart: Date) {
    return prisma.usageCounter.findUnique({
      where: {
        organizationId_featureId_periodStart: {
          organizationId,
          featureId,
          periodStart,
        },
      },
      include: { feature: true },
    });
  }

  async listForOrganization(organizationId: string) {
    return prisma.usageCounter.findMany({
      where: { organizationId },
      include: { feature: true },
      orderBy: [{ feature: { sortOrder: 'asc' } }, { periodStart: 'desc' }],
    });
  }

  async upsertCounter(
    data: {
      organizationId: string;
      featureId: string;
      periodStart: Date;
      periodEnd: Date | null;
      used: bigint;
      limitSnapshot: bigint | null;
    },
    tx: Prisma.TransactionClient = prisma,
  ) {
    return tx.usageCounter.upsert({
      where: {
        organizationId_featureId_periodStart: {
          organizationId: data.organizationId,
          featureId: data.featureId,
          periodStart: data.periodStart,
        },
      },
      create: {
        organizationId: data.organizationId,
        featureId: data.featureId,
        periodStart: data.periodStart,
        periodEnd: data.periodEnd,
        used: data.used,
        limitSnapshot: data.limitSnapshot,
      },
      update: {
        periodEnd: data.periodEnd,
        used: data.used,
        limitSnapshot: data.limitSnapshot,
      },
      include: { feature: true },
    });
  }

  async increment(
    organizationId: string,
    featureId: string,
    periodStart: Date,
    amount: bigint,
    periodEnd: Date | null,
    limitSnapshot: bigint | null,
    tx: Prisma.TransactionClient = prisma,
  ) {
    const existing = await tx.usageCounter.findUnique({
      where: {
        organizationId_featureId_periodStart: {
          organizationId,
          featureId,
          periodStart,
        },
      },
    });

    if (!existing) {
      return tx.usageCounter.create({
        data: {
          organizationId,
          featureId,
          periodStart,
          periodEnd,
          used: amount,
          limitSnapshot,
        },
        include: { feature: true },
      });
    }

    return tx.usageCounter.update({
      where: { id: existing.id },
      data: {
        used: { increment: amount },
        periodEnd: periodEnd ?? existing.periodEnd,
        limitSnapshot: limitSnapshot ?? existing.limitSnapshot,
      },
      include: { feature: true },
    });
  }
}

export const usageRepository = new UsageRepository();
