import { prisma } from '@venue-manager/database';
import { serializeSaas, NON_TERMINAL_SUBSCRIPTION_STATUSES } from '../../lib/saas';

function monthlyContribution(opts: {
  billingInterval: string;
  priceMonthly: { toString(): string } | number;
  priceYearly: { toString(): string } | number;
}): number {
  const monthly = Number(opts.priceMonthly);
  const yearly = Number(opts.priceYearly);
  if (opts.billingInterval === 'YEARLY') return yearly / 12;
  if (opts.billingInterval === 'MONTHLY') return monthly;
  return 0; // LIFETIME / legacy
}

/** Admin-facing aggregations for SaaS ops. */
export class SaasAdminService {
  async getOverview() {
    const [
      organizations,
      activeSubscriptions,
      trialing,
      grace,
      pastDue,
      cancelled,
      expired,
      plans,
      features,
      openInvoices,
      paidInvoiceAgg,
    ] = await Promise.all([
      prisma.organization.count({ where: { deletedAt: null } }),
      prisma.subscription.count({
        where: { status: { in: NON_TERMINAL_SUBSCRIPTION_STATUSES } },
      }),
      prisma.subscription.count({ where: { status: 'TRIALING' } }),
      prisma.subscription.count({ where: { status: 'GRACE_PERIOD' } }),
      prisma.subscription.count({ where: { status: 'PAST_DUE' } }),
      prisma.subscription.count({ where: { status: 'CANCELLED' } }),
      prisma.subscription.count({ where: { status: 'EXPIRED' } }),
      prisma.plan.count({ where: { deletedAt: null, isActive: true } }),
      prisma.feature.count({ where: { isActive: true } }),
      prisma.billingInvoice.count({
        where: { deletedAt: null, status: { in: ['DRAFT', 'OPEN'] } },
      }),
      prisma.billingInvoice.aggregate({
        where: { deletedAt: null, status: 'PAID' },
        _sum: { totalAmount: true },
      }),
    ]);

    const liveSubs = await prisma.subscription.findMany({
      where: { status: { in: NON_TERMINAL_SUBSCRIPTION_STATUSES } },
      select: {
        billingInterval: true,
        status: true,
        planVersion: {
          select: {
            priceMonthly: true,
            priceYearly: true,
            plan: { select: { code: true, name: true, isLegacy: true } },
          },
        },
      },
    });

    let mrr = 0;
    let payingSubscriptions = 0;
    for (const sub of liveSubs) {
      if (sub.planVersion.plan.isLegacy) continue;
      if (sub.status === 'TRIALING') continue;
      const contrib = monthlyContribution({
        billingInterval: sub.billingInterval,
        priceMonthly: sub.planVersion.priceMonthly,
        priceYearly: sub.planVersion.priceYearly,
      });
      if (contrib > 0) {
        mrr += contrib;
        payingSubscriptions += 1;
      }
    }
    const arr = mrr * 12;

    const byPlan = await prisma.subscription.groupBy({
      by: ['planVersionId'],
      where: { status: { in: NON_TERMINAL_SUBSCRIPTION_STATUSES } },
      _count: { _all: true },
    });

    const versionIds = byPlan.map((r) => r.planVersionId);
    const versions = versionIds.length
      ? await prisma.planVersion.findMany({
          where: { id: { in: versionIds } },
          include: { plan: { select: { code: true, name: true, isLegacy: true } } },
        })
      : [];
    const versionMap = new Map(versions.map((v) => [v.id, v]));

    const recentTrials = await prisma.subscription.findMany({
      where: { status: 'TRIALING' },
      take: 8,
      orderBy: { trialEndsAt: 'asc' },
      include: {
        organization: { select: { id: true, name: true, slug: true } },
        planVersion: { include: { plan: { select: { code: true, name: true } } } },
      },
    });

    const recentGrace = await prisma.subscription.findMany({
      where: { status: 'GRACE_PERIOD' },
      take: 8,
      orderBy: { graceEndsAt: 'asc' },
      include: {
        organization: { select: { id: true, name: true, slug: true } },
        planVersion: { include: { plan: { select: { code: true, name: true } } } },
      },
    });

    return serializeSaas({
      organizations,
      activeSubscriptions,
      trialing,
      grace,
      pastDue,
      cancelled,
      expired,
      plans,
      features,
      openInvoices,
      payingSubscriptions,
      mrr,
      arr,
      billedRevenue: Number(paidInvoiceAgg._sum.totalAmount ?? 0),
      distribution: byPlan.map((row) => ({
        planVersionId: row.planVersionId,
        planCode: versionMap.get(row.planVersionId)?.plan.code ?? null,
        planName: versionMap.get(row.planVersionId)?.plan.name ?? null,
        isLegacy: versionMap.get(row.planVersionId)?.plan.isLegacy ?? false,
        count: row._count._all,
      })),
      recentTrials,
      recentGrace,
    });
  }

  async listAuditLogs(opts: { page: number; limit: number; organizationId?: string; q?: string }) {
    const where = {
      ...(opts.organizationId ? { organizationId: opts.organizationId } : {}),
      ...(opts.q
        ? {
            OR: [
              { action: { contains: opts.q, mode: 'insensitive' as const } },
              { entity: { contains: opts.q, mode: 'insensitive' as const } },
              { entityId: { contains: opts.q } },
            ],
          }
        : {}),
    };

    const [total, data] = await Promise.all([
      prisma.saasAuditLog.count({ where }),
      prisma.saasAuditLog.findMany({
        where,
        include: {
          organization: { select: { id: true, name: true, slug: true } },
          actor: {
            select: { id: true, email: true, firstName: true, lastName: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (opts.page - 1) * opts.limit,
        take: opts.limit,
      }),
    ]);

    return serializeSaas({
      data,
      meta: {
        total,
        page: opts.page,
        limit: opts.limit,
        totalPages: Math.max(1, Math.ceil(total / opts.limit)),
        hasNext: opts.page * opts.limit < total,
        hasPrev: opts.page > 1,
      },
    });
  }
}

export const saasAdminService = new SaasAdminService();
