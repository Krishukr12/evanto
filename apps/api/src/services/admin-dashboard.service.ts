import { BusinessStatus, UserRole } from '@venue-manager/database';
import { prisma } from '@venue-manager/database';

function startOfDay(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

function monthStart(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function prevMonthStart(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth() - 1, 1);
}

export class AdminDashboardService {
  async getOverview(adminUserId: string) {
    const today = startOfDay();
    const thisMonth = monthStart();
    const lastMonth = prevMonthStart();
    const lastMonthEnd = new Date(thisMonth.getTime() - 1);

    const [
      totalBusinesses,
      pendingApprovals,
      approvedBusinesses,
      totalUsers,
      customers,
      owners,
      salesExecs,
      todayBookings,
      monthBookings,
      lastMonthBookings,
      revenueAgg,
      commissionAgg,
      lastMonthRevenueAgg,
      recentUsers,
      recentBookings,
      recentApprovals,
      recentPayments,
      verificationQueue,
      auditLogs,
      notifications,
      topCities,
      topCategories,
      topSalesExecs,
      chartBookings,
      chartRevenue,
      chartUsers,
      chartBusinesses,
    ] = await Promise.all([
      prisma.business.count({ where: { deletedAt: null } }),
      prisma.business.count({
        where: {
          deletedAt: null,
          status: { in: [BusinessStatus.PENDING_VERIFICATION, BusinessStatus.CHANGES_REQUESTED] },
        },
      }),
      prisma.business.count({ where: { deletedAt: null, status: BusinessStatus.APPROVED } }),
      prisma.user.count({ where: { deletedAt: null } }),
      prisma.user.count({ where: { deletedAt: null, role: UserRole.CUSTOMER } }),
      prisma.user.count({
        where: { deletedAt: null, role: { in: [UserRole.VENUE_OWNER, UserRole.VENDOR] } },
      }),
      prisma.user.count({ where: { deletedAt: null, role: UserRole.SALES_EXECUTIVE } }),
      prisma.booking.count({ where: { deletedAt: null, createdAt: { gte: today } } }),
      prisma.booking.count({ where: { deletedAt: null, createdAt: { gte: thisMonth } } }),
      prisma.booking.count({
        where: { deletedAt: null, createdAt: { gte: lastMonth, lte: lastMonthEnd } },
      }),
      prisma.payment.aggregate({
        where: { status: 'COMPLETED', paidAt: { gte: thisMonth } },
        _sum: { amount: true, commissionAmount: true },
      }),
      prisma.payment.aggregate({
        where: { status: 'COMPLETED' },
        _sum: { commissionAmount: true },
      }),
      prisma.payment.aggregate({
        where: { status: 'COMPLETED', paidAt: { gte: lastMonth, lte: lastMonthEnd } },
        _sum: { amount: true },
      }),
      prisma.user.findMany({
        where: { deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: { id: true, firstName: true, lastName: true, email: true, role: true, createdAt: true },
      }),
      prisma.booking.findMany({
        where: { deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: 8,
        include: {
          business: { select: { businessName: true } },
          customer: { select: { firstName: true, lastName: true } },
        },
      }),
      prisma.business.findMany({
        where: { deletedAt: null, approvedAt: { not: null } },
        orderBy: { approvedAt: 'desc' },
        take: 8,
        select: { id: true, businessName: true, type: true, approvedAt: true, city: true },
      }),
      prisma.payment.findMany({
        where: { status: 'COMPLETED' },
        orderBy: { paidAt: 'desc' },
        take: 3,
        include: {
          booking: { select: { bookingNumber: true, business: { select: { businessName: true } } } },
          user: { select: { firstName: true, lastName: true } },
        },
      }),
      prisma.business.findMany({
        where: {
          deletedAt: null,
          status: { in: [BusinessStatus.PENDING_VERIFICATION, BusinessStatus.CHANGES_REQUESTED] },
        },
        orderBy: { createdAt: 'desc' },
        take: 3,
        include: {
          onboardedBy: { select: { firstName: true, lastName: true } },
          images: { where: { isPrimary: true }, take: 1 },
        },
      }),
      prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 12,
        include: { user: { select: { firstName: true, lastName: true, email: true, role: true } } },
      }),
      prisma.notification.findMany({
        where: { userId: adminUserId, deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: 8,
      }),
      prisma.business.groupBy({
        by: ['city'],
        where: { deletedAt: null, status: BusinessStatus.APPROVED },
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 6,
      }),
      prisma.business.groupBy({
        by: ['type'],
        where: { deletedAt: null, status: BusinessStatus.APPROVED },
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
      }),
      prisma.business.groupBy({
        by: ['onboardedById'],
        where: { deletedAt: null },
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 5,
      }),
      this.dailySeries('bookings', 30),
      this.dailySeries('revenue', 30),
      this.dailySeries('users', 30),
      this.dailySeries('businesses', 30),
    ]);

    const revenue = Number(revenueAgg._sum.amount || 0);
    const lastRevenue = Number(lastMonthRevenueAgg._sum.amount || 0);
    const revenueGrowth = lastRevenue > 0 ? ((revenue - lastRevenue) / lastRevenue) * 100 : 0;
    const bookingGrowth =
      lastMonthBookings > 0
        ? ((monthBookings - lastMonthBookings) / lastMonthBookings) * 100
        : 0;

    const salesExecIds = topSalesExecs.map((s) => s.onboardedById);
    const salesUsers = await prisma.user.findMany({
      where: { id: { in: salesExecIds } },
      select: { id: true, firstName: true, lastName: true, email: true },
    });
    const salesMap = Object.fromEntries(salesUsers.map((u) => [u.id, u]));

    return {
      greeting: { date: new Date().toISOString(), platformHealth: 'operational' as const },
      kpis: {
        totalBusinesses,
        pendingApprovals,
        approvedBusinesses,
        todayBookings,
        revenue,
        platformCommission: Number(commissionAgg._sum.commissionAmount || 0),
        revenueGrowth: Math.round(revenueGrowth * 10) / 10,
        bookingGrowth: Math.round(bookingGrowth * 10) / 10,
        totalUsers,
        customers,
        owners,
        salesExecs,
        monthBookings,
      },
      liveActivity: {
        recentUsers,
        recentBookings,
        recentApprovals,
        recentPayments,
      },
      verificationQueue,
      charts: {
        revenue: chartRevenue,
        bookings: chartBookings,
        userGrowth: chartUsers,
        businessGrowth: chartBusinesses,
      },
      rankings: {
        topCities: topCities.map((c) => ({ name: c.city, count: c._count.id })),
        topCategories: topCategories.map((c) => ({ name: c.type, count: c._count.id })),
        topSalesExecutives: topSalesExecs.map((s) => ({
          user: salesMap[s.onboardedById],
          count: s._count.id,
        })),
      },
      auditLogs,
      notifications,
      unreadNotifications: notifications.filter((n) => !n.isRead).length,
    };
  }

  private async dailySeries(
    metric: 'bookings' | 'revenue' | 'users' | 'businesses',
    days: number,
  ) {
    const since = daysAgo(days);
    const points: { date: string; value: number }[] = [];

    for (let i = days - 1; i >= 0; i--) {
      const dayStart = startOfDay(daysAgo(i));
      const dayEnd = new Date(dayStart);
      dayEnd.setDate(dayEnd.getDate() + 1);

      let value = 0;
      if (metric === 'bookings') {
        value = await prisma.booking.count({
          where: { deletedAt: null, createdAt: { gte: dayStart, lt: dayEnd } },
        });
      } else if (metric === 'users') {
        value = await prisma.user.count({
          where: { deletedAt: null, createdAt: { gte: dayStart, lt: dayEnd } },
        });
      } else if (metric === 'businesses') {
        value = await prisma.business.count({
          where: { deletedAt: null, createdAt: { gte: dayStart, lt: dayEnd } },
        });
      } else {
        const agg = await prisma.payment.aggregate({
          where: { status: 'COMPLETED', paidAt: { gte: dayStart, lt: dayEnd } },
          _sum: { amount: true },
        });
        value = Number(agg._sum.amount || 0);
      }

      points.push({
        date: dayStart.toISOString().slice(0, 10),
        value,
      });
    }

    return points;
  }
}

export const adminDashboardService = new AdminDashboardService();
