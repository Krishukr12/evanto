import { prisma } from '@venue-manager/database';

function startOfDay(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function monthStart(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function addMonths(d: Date, n: number) {
  return new Date(d.getFullYear(), d.getMonth() + n, 1);
}

function monthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function monthLabel(d: Date) {
  return d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
}

const MONTHLY_TARGET = 20;

export class SalesDashboardService {
  async getOverview(salesId: string) {
    const today = startOfDay();
    const thisMonth = monthStart();
    const trendStart = addMonths(thisMonth, -5);

    const profile = await prisma.salesExecutiveProfile.findUnique({
      where: { userId: salesId },
    });

    const [onboarded, pending, approved, rejected, onboardedToday, monthOnboarded, draftCount] =
      await Promise.all([
        prisma.business.count({
          where: {
            onboardedById: salesId,
            deletedAt: null,
            status: { not: 'DRAFT' },
          },
        }),
        prisma.business.count({
          where: { onboardedById: salesId, status: 'PENDING_VERIFICATION', deletedAt: null },
        }),
        prisma.business.count({
          where: { onboardedById: salesId, status: 'APPROVED', deletedAt: null },
        }),
        prisma.business.count({
          where: { onboardedById: salesId, status: 'REJECTED', deletedAt: null },
        }),
        prisma.business.count({
          where: {
            onboardedById: salesId,
            createdAt: { gte: today },
            deletedAt: null,
            status: { not: 'DRAFT' },
          },
        }),
        prisma.business.count({
          where: {
            onboardedById: salesId,
            createdAt: { gte: thisMonth },
            deletedAt: null,
            status: { not: 'DRAFT' },
          },
        }),
        prisma.business.count({
          where: {
            onboardedById: salesId,
            deletedAt: null,
            status: { in: ['DRAFT', 'CHANGES_REQUESTED'] },
          },
        }),
      ]);

    const [
      recent,
      myBusinesses,
      activity,
      cityBreakdown,
      notifications,
      statusGroups,
      typeGroups,
      trendRows,
    ] = await Promise.all([
      prisma.business.findMany({
        where: { onboardedById: salesId, deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: 3,
        include: { images: { where: { isPrimary: true }, take: 1 } },
      }),
      prisma.business.findMany({
        where: { onboardedById: salesId, deletedAt: null },
        orderBy: { updatedAt: 'desc' },
        take: 12,
        select: {
          id: true,
          businessName: true,
          type: true,
          status: true,
          city: true,
          latitude: true,
          longitude: true,
          createdAt: true,
        },
      }),
      prisma.businessVerificationHistory.findMany({
        where: { business: { onboardedById: salesId } },
        orderBy: { createdAt: 'desc' },
        take: 3,
        include: {
          business: { select: { businessName: true } },
          actor: { select: { firstName: true, lastName: true } },
        },
      }),
      prisma.business.groupBy({
        by: ['city'],
        where: { onboardedById: salesId, deletedAt: null },
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 6,
      }),
      prisma.notification.findMany({
        where: { userId: salesId, deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: 6,
      }),
      prisma.business.groupBy({
        by: ['status'],
        where: { onboardedById: salesId, deletedAt: null },
        _count: { id: true },
      }),
      prisma.business.groupBy({
        by: ['type'],
        where: { onboardedById: salesId, deletedAt: null, status: { not: 'DRAFT' } },
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 8,
      }),
      prisma.business.findMany({
        where: {
          onboardedById: salesId,
          deletedAt: null,
          createdAt: { gte: trendStart },
          status: { not: 'DRAFT' },
        },
        select: { createdAt: true, status: true },
      }),
    ]);

    const approvalRate = onboarded > 0 ? Math.round((approved / onboarded) * 100) : 0;
    const performanceScore = Math.min(
      100,
      Math.round((monthOnboarded / MONTHLY_TARGET) * 50 + approvalRate * 0.5),
    );
    const monthlyProgress = Math.min(100, Math.round((monthOnboarded / MONTHLY_TARGET) * 100));

    const statusMap = new Map(statusGroups.map((g) => [g.status, g._count.id]));
    const drafts =
      (statusMap.get('DRAFT') || 0) + (statusMap.get('CHANGES_REQUESTED') || 0);
    const statusBreakdown = [
      { key: 'drafts', label: 'Drafts / changes', count: drafts },
      {
        key: 'pending',
        label: 'Pending verification',
        count: statusMap.get('PENDING_VERIFICATION') || 0,
      },
      { key: 'approved', label: 'Approved', count: statusMap.get('APPROVED') || 0 },
      { key: 'rejected', label: 'Rejected', count: statusMap.get('REJECTED') || 0 },
    ];

    const typeBreakdown = typeGroups.map((g) => ({
      type: g.type,
      count: g._count.id,
    }));

    const trendBuckets = new Map<string, { submitted: number; approved: number }>();
    for (let i = 0; i < 6; i++) {
      const m = addMonths(trendStart, i);
      trendBuckets.set(monthKey(m), { submitted: 0, approved: 0 });
    }
    for (const row of trendRows) {
      const key = monthKey(row.createdAt);
      const bucket = trendBuckets.get(key);
      if (!bucket) continue;
      bucket.submitted += 1;
      if (row.status === 'APPROVED') bucket.approved += 1;
    }
    const submissionsTrend = Array.from({ length: 6 }, (_, i) => {
      const m = addMonths(trendStart, i);
      const key = monthKey(m);
      const bucket = trendBuckets.get(key) || { submitted: 0, approved: 0 };
      return {
        month: key,
        label: monthLabel(m),
        submitted: bucket.submitted,
        approved: bucket.approved,
      };
    });

    return {
      profile,
      attention: {
        pendingVerifications: pending,
        todayOnboarded: onboardedToday,
        followUps: draftCount,
      },
      kpis: {
        onboarded,
        pending,
        approved,
        rejected,
        approvalRate,
        performanceScore,
        monthOnboarded,
        monthlyTarget: MONTHLY_TARGET,
        monthlyProgress,
      },
      charts: {
        submissionsTrend,
        statusBreakdown,
        typeBreakdown,
      },
      recent,
      myBusinesses,
      activity,
      cityBreakdown: cityBreakdown.map((c) => ({ city: c.city, count: c._count.id })),
      notifications,
      mapPoints: myBusinesses.filter((b) => b.latitude && b.longitude),
    };
  }
}

export const salesDashboardService = new SalesDashboardService();
