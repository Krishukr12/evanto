import { prisma } from '@venue-manager/database';

function startOfDay(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function monthStart() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function dayKey(d: Date) {
  return d.toISOString().slice(0, 10);
}

export class OwnerDashboardService {
  async getOverview(ownerId: string, businessId?: string) {
    const today = startOfDay();
    const weekEnd = new Date(today);
    weekEnd.setDate(weekEnd.getDate() + 7);
    const chartDays = 14;
    const chartStart = new Date(today);
    chartStart.setDate(chartStart.getDate() - (chartDays - 1));

    const businesses = await prisma.business.findMany({
      where: {
        ownerId,
        deletedAt: null,
        ...(businessId ? { id: businessId } : {}),
      },
      include: { images: { where: { isPrimary: true }, take: 1 } },
      orderBy: { createdAt: 'desc' },
    });

    const businessIds = businesses.map((b) => b.id);
    const bookingWhere = {
      deletedAt: null,
      business: { ownerId, ...(businessId ? { id: businessId } : {}) },
    };
    const paymentBookingWhere = {
      business: { ownerId, ...(businessId ? { id: businessId } : {}) },
    };

    const bookings = await prisma.booking.findMany({
      where: bookingWhere,
      include: {
        business: { select: { businessName: true, slug: true } },
        customer: { select: { firstName: true, lastName: true, email: true } },
      },
      orderBy: { eventDate: 'asc' },
    });

    const pendingRequests = bookings.filter((b) => b.status === 'PENDING_OWNER_APPROVAL');
    const todayBookings = bookings.filter((b) => {
      const d = new Date(b.eventDate);
      return d >= today && d < new Date(today.getTime() + 86400000);
    });
    const upcomingEvents = bookings.filter((b) => {
      const d = new Date(b.eventDate);
      return d >= today && d <= weekEnd && !['CANCELLED', 'REFUNDED'].includes(b.status);
    });

    const [revenueAgg, monthRevenueAgg, reviews, notifications, availability, periodPayments] =
      await Promise.all([
        prisma.payment.aggregate({
          where: { status: 'COMPLETED', booking: paymentBookingWhere },
          _sum: { amount: true },
        }),
        prisma.payment.aggregate({
          where: {
            status: 'COMPLETED',
            paidAt: { gte: monthStart() },
            booking: paymentBookingWhere,
          },
          _sum: { amount: true },
        }),
        prisma.businessReview.findMany({
          where: { businessId: { in: businessIds }, isPublished: true },
          orderBy: { createdAt: 'desc' },
          take: 5,
          include: {
            user: { select: { firstName: true, lastName: true } },
            business: { select: { businessName: true } },
          },
        }),
        prisma.notification.findMany({
          where: { userId: ownerId, deletedAt: null },
          orderBy: { createdAt: 'desc' },
          take: 8,
        }),
        prisma.businessAvailability.findMany({
          where: {
            businessId: { in: businessIds },
            date: { gte: today, lte: weekEnd },
          },
          orderBy: { date: 'asc' },
        }),
        prisma.payment.findMany({
          where: {
            status: 'COMPLETED',
            paidAt: { gte: chartStart },
            booking: paymentBookingWhere,
          },
          select: { paidAt: true, amount: true },
        }),
      ]);

    const confirmedCount = bookings.filter((b) =>
      ['CONFIRMED', 'PARTIALLY_PAID', 'FULLY_PAID', 'COMPLETED'].includes(b.status),
    ).length;
    const occupancyRate =
      availability.length > 0
        ? Math.round(
            (availability.filter((a) => !a.isAvailable).length / availability.length) * 100,
          )
        : 0;

    const revenueBuckets = new Map<string, number>();
    const bookingBuckets = new Map<string, number>();
    for (let i = chartDays - 1; i >= 0; i--) {
      const dayStart = new Date(today);
      dayStart.setDate(dayStart.getDate() - i);
      const key = dayKey(dayStart);
      revenueBuckets.set(key, 0);
      bookingBuckets.set(key, 0);
    }
    for (const p of periodPayments) {
      if (!p.paidAt) continue;
      const key = dayKey(startOfDay(p.paidAt));
      if (revenueBuckets.has(key)) {
        revenueBuckets.set(key, (revenueBuckets.get(key) || 0) + Number(p.amount || 0));
      }
    }
    for (const b of bookings) {
      const key = dayKey(startOfDay(b.createdAt));
      if (bookingBuckets.has(key)) {
        bookingBuckets.set(key, (bookingBuckets.get(key) || 0) + 1);
      }
    }

    const revenueChart = [...revenueBuckets.entries()].map(([date, value]) => ({ date, value }));
    const bookingsChart = [...bookingBuckets.entries()].map(([date, value]) => ({ date, value }));

    const statusMap = new Map<string, number>();
    for (const b of bookings) {
      statusMap.set(b.status, (statusMap.get(b.status) || 0) + 1);
    }
    const statusBreakdown = [
      {
        key: 'pending',
        label: 'Pending approval',
        count: statusMap.get('PENDING_OWNER_APPROVAL') || 0,
      },
      {
        key: 'confirmed',
        label: 'Confirmed / paid',
        count:
          (statusMap.get('CONFIRMED') || 0) +
          (statusMap.get('PARTIALLY_PAID') || 0) +
          (statusMap.get('FULLY_PAID') || 0),
      },
      { key: 'completed', label: 'Completed', count: statusMap.get('COMPLETED') || 0 },
      {
        key: 'cancelled',
        label: 'Cancelled / refunded',
        count: (statusMap.get('CANCELLED') || 0) + (statusMap.get('REFUNDED') || 0),
      },
    ];

    const allBusinessCount = businessId
      ? await prisma.business.count({ where: { ownerId, deletedAt: null } })
      : businesses.length;

    return {
      attention: {
        pendingRequests: pendingRequests.length,
        todayBookings: todayBookings.length,
        unreadNotifications: notifications.filter((n) => !n.isRead).length,
      },
      kpis: {
        revenue: Number(revenueAgg._sum.amount || 0),
        monthRevenue: Number(monthRevenueAgg._sum.amount || 0),
        totalBookings: bookings.length,
        confirmedBookings: confirmedCount,
        occupancyRate,
        businessCount: allBusinessCount,
        approvedCount: businesses.filter((b) => b.status === 'APPROVED').length,
      },
      todayBookings,
      pendingRequests: pendingRequests.slice(0, 6),
      upcomingEvents: upcomingEvents.slice(0, 6),
      businesses,
      recentBookings: bookings.slice(-3).reverse(),
      reviews,
      notifications,
      availability,
      revenueChart,
      charts: {
        revenue: revenueChart,
        bookings: bookingsChart,
        statusBreakdown,
      },
    };
  }
}

export const ownerDashboardService = new OwnerDashboardService();
