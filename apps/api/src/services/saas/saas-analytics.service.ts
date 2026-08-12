import { type SubscriptionEventType, prisma } from '@venue-manager/database';
import {
  type AnalyticsBucket,
  bucketKey,
  enumerateBuckets,
  resolveAnalyticsRange,
} from '../../lib/saas-analytics';
import { NON_TERMINAL_SUBSCRIPTION_STATUSES, serializeSaas } from '../../lib/saas';

function monthlyContribution(opts: {
  billingInterval: string;
  priceMonthly: { toString(): string } | number;
  priceYearly: { toString(): string } | number;
}): number {
  const monthly = Number(opts.priceMonthly);
  const yearly = Number(opts.priceYearly);
  if (opts.billingInterval === 'YEARLY') return yearly / 12;
  if (opts.billingInterval === 'MONTHLY') return monthly;
  return 0;
}

/**
 * Phase 11 — SaaS analytics (MRR snapshot + period revenue / lifecycle series).
 */
export class SaasAnalyticsService {
  async getAnalytics(opts: {
    from?: string;
    to?: string;
    days?: number;
    bucket?: AnalyticsBucket;
  }) {
    const bucket = opts.bucket ?? 'day';
    const { from, to, spanDays } = resolveAnalyticsRange(opts);

    const [
      liveSubs,
      paidInvoices,
      completedPayments,
      openInvoices,
      events,
      periodPaidAgg,
      periodPaymentsAgg,
    ] = await Promise.all([
      prisma.subscription.findMany({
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
      }),
      prisma.billingInvoice.findMany({
        where: {
          deletedAt: null,
          status: 'PAID',
          paidAt: { gte: from, lte: to },
        },
        select: { paidAt: true, totalAmount: true },
      }),
      prisma.billingPayment.findMany({
        where: {
          status: 'COMPLETED',
          paidAt: { gte: from, lte: to },
        },
        select: { paidAt: true, amount: true },
      }),
      prisma.billingInvoice.count({
        where: { deletedAt: null, status: { in: ['DRAFT', 'OPEN'] } },
      }),
      prisma.subscriptionEvent.findMany({
        where: {
          createdAt: { gte: from, lte: to },
          type: {
            in: [
              'TRIAL_STARTED',
              'ACTIVATED',
              'RENEWED',
              'CANCELLED',
              'EXPIRED',
              'REACTIVATED',
              'GRACE_STARTED',
              'PAST_DUE',
            ],
          },
        },
        select: { type: true, createdAt: true },
      }),
      prisma.billingInvoice.aggregate({
        where: {
          deletedAt: null,
          status: 'PAID',
          paidAt: { gte: from, lte: to },
        },
        _sum: { totalAmount: true },
        _count: { _all: true },
      }),
      prisma.billingPayment.aggregate({
        where: {
          status: 'COMPLETED',
          paidAt: { gte: from, lte: to },
        },
        _sum: { amount: true },
        _count: { _all: true },
      }),
    ]);

    let mrr = 0;
    let payingSubscriptions = 0;
    let trialing = 0;
    let grace = 0;
    let pastDue = 0;
    for (const sub of liveSubs) {
      if (sub.status === 'TRIALING') trialing += 1;
      if (sub.status === 'GRACE_PERIOD') grace += 1;
      if (sub.status === 'PAST_DUE') pastDue += 1;
      if (sub.planVersion.plan.isLegacy || sub.status === 'TRIALING') continue;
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

    const countByType = (type: SubscriptionEventType) =>
      events.filter((e) => e.type === type).length;

    const trialsStarted = countByType('TRIAL_STARTED');
    const activated = countByType('ACTIVATED');
    const renewed = countByType('RENEWED');
    const cancelled = countByType('CANCELLED');
    const expired = countByType('EXPIRED');
    const reactivated = countByType('REACTIVATED');
    const graceStarted = countByType('GRACE_STARTED');
    const pastDueEvents = countByType('PAST_DUE');

    const trialToPaidRate =
      trialsStarted > 0 ? Math.round((activated / trialsStarted) * 1000) / 10 : null;
    const logoChurnRate =
      payingSubscriptions > 0
        ? Math.round((cancelled / payingSubscriptions) * 1000) / 10
        : null;

    const keys = enumerateBuckets(from, to, bucket);
    const revenueMap = new Map(
      keys.map((k) => [k, { billedRevenue: 0, paymentsCollected: 0, invoiceCount: 0 }]),
    );
    const lifecycleMap = new Map(
      keys.map((k) => [
        k,
        {
          trialsStarted: 0,
          activated: 0,
          renewed: 0,
          cancelled: 0,
          expired: 0,
          reactivated: 0,
        },
      ]),
    );

    for (const inv of paidInvoices) {
      if (!inv.paidAt) continue;
      const key = bucketKey(inv.paidAt, bucket);
      const row = revenueMap.get(key);
      if (!row) continue;
      row.billedRevenue += Number(inv.totalAmount);
      row.invoiceCount += 1;
    }
    for (const pay of completedPayments) {
      if (!pay.paidAt) continue;
      const key = bucketKey(pay.paidAt, bucket);
      const row = revenueMap.get(key);
      if (!row) continue;
      row.paymentsCollected += Number(pay.amount);
    }

    for (const ev of events) {
      const key = bucketKey(ev.createdAt, bucket);
      const row = lifecycleMap.get(key);
      if (!row) continue;
      if (ev.type === 'TRIAL_STARTED') row.trialsStarted += 1;
      else if (ev.type === 'ACTIVATED') row.activated += 1;
      else if (ev.type === 'RENEWED') row.renewed += 1;
      else if (ev.type === 'CANCELLED') row.cancelled += 1;
      else if (ev.type === 'EXPIRED') row.expired += 1;
      else if (ev.type === 'REACTIVATED') row.reactivated += 1;
    }

    const byPlan = await prisma.subscription.groupBy({
      by: ['planVersionId'],
      where: { status: { in: NON_TERMINAL_SUBSCRIPTION_STATUSES } },
      _count: { _all: true },
    });
    const versions = byPlan.length
      ? await prisma.planVersion.findMany({
          where: { id: { in: byPlan.map((r) => r.planVersionId) } },
          include: { plan: { select: { code: true, name: true, isLegacy: true } } },
        })
      : [];
    const versionMap = new Map(versions.map((v) => [v.id, v]));

    return serializeSaas({
      range: {
        from: from.toISOString(),
        to: to.toISOString(),
        days: spanDays,
        bucket,
      },
      snapshot: {
        mrr,
        arr: mrr * 12,
        payingSubscriptions,
        trialing,
        grace,
        pastDue,
        openInvoices,
        activeSubscriptions: liveSubs.length,
      },
      summary: {
        billedRevenue: Number(periodPaidAgg._sum.totalAmount ?? 0),
        paidInvoiceCount: periodPaidAgg._count._all,
        paymentsCollected: Number(periodPaymentsAgg._sum.amount ?? 0),
        paymentCount: periodPaymentsAgg._count._all,
        trialsStarted,
        activated,
        renewed,
        cancelled,
        expired,
        reactivated,
        graceStarted,
        pastDueEvents,
        trialToPaidRate,
        logoChurnRate,
      },
      funnel: {
        trialsStarted,
        activated,
        cancelled,
        expired,
        reactivated,
        trialToPaidRate,
        logoChurnRate,
      },
      revenueSeries: keys.map((date) => ({
        date,
        ...revenueMap.get(date)!,
      })),
      lifecycleSeries: keys.map((date) => ({
        date,
        ...lifecycleMap.get(date)!,
      })),
      distribution: byPlan.map((row) => ({
        planVersionId: row.planVersionId,
        planCode: versionMap.get(row.planVersionId)?.plan.code ?? null,
        planName: versionMap.get(row.planVersionId)?.plan.name ?? null,
        isLegacy: versionMap.get(row.planVersionId)?.plan.isLegacy ?? false,
        count: row._count._all,
      })),
    });
  }
}

export const saasAnalyticsService = new SaasAnalyticsService();
