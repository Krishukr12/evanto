import { BusinessStatus } from '@venue-manager/database';
import { prisma } from '@venue-manager/database';

export class CustomerDashboardService {
  async getOverview(customerId: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [bookings, payments, notifications, wishlist, recommended, recentlyViewed] =
      await Promise.all([
        prisma.booking.findMany({
          where: { customerId, deletedAt: null },
          include: {
            business: {
              select: {
                businessName: true,
                slug: true,
                type: true,
                city: true,
                images: { take: 1 },
              },
            },
            venue: {
              select: {
                name: true,
                slug: true,
                city: { select: { name: true } },
                images: { where: { isPrimary: true }, take: 1 },
              },
            },
          },
          orderBy: { eventDate: 'asc' },
        }),
        prisma.payment.findMany({
          where: { userId: customerId, status: 'COMPLETED' },
          orderBy: { paidAt: 'desc' },
          take: 8,
          include: {
            booking: {
              select: {
                bookingNumber: true,
                business: { select: { businessName: true } },
              },
            },
          },
        }),
        prisma.notification.findMany({
          where: { userId: customerId, deletedAt: null },
          orderBy: { createdAt: 'desc' },
          take: 8,
        }),
        prisma.wishlist.findMany({
          where: { userId: customerId },
          orderBy: { createdAt: 'desc' },
          take: 8,
          include: {
            venue: {
              select: {
                name: true,
                slug: true,
                basePrice: true,
                city: { select: { name: true } },
                images: { where: { isPrimary: true }, take: 1 },
              },
            },
          },
        }),
        prisma.business.findMany({
          where: { status: BusinessStatus.APPROVED, deletedAt: null, isFeatured: true },
          orderBy: { rating: 'desc' },
          take: 6,
          include: { images: { where: { isPrimary: true }, take: 1 } },
        }),
        prisma.business.findMany({
          where: { status: BusinessStatus.APPROVED, deletedAt: null, viewCount: { gt: 0 } },
          orderBy: { viewCount: 'desc' },
          take: 6,
          include: { images: { where: { isPrimary: true }, take: 1 } },
        }),
      ]);

    const upcomingEvents = bookings.filter(
      (b) => new Date(b.eventDate) >= today && !['CANCELLED', 'REFUNDED'].includes(b.status),
    );

    return {
      attention: {
        upcomingCount: upcomingEvents.length,
        pendingPayment: bookings.filter((b) => b.status === 'CONFIRMED').length,
        unreadNotifications: notifications.filter((n) => !n.isRead).length,
      },
      upcomingEvents: upcomingEvents.slice(0, 5),
      savedBusinesses: wishlist,
      recentBookings: [...bookings].reverse().slice(0, 5),
      bookingTimeline: bookings.slice(0, 8).map((b) => ({
        id: b.id,
        bookingNumber: b.bookingNumber,
        status: b.status,
        eventDate: b.eventDate,
        businessName: b.business?.businessName || b.venue?.name,
        slug: b.business?.slug || b.venue?.slug,
        updatedAt: b.updatedAt,
      })),
      paymentHistory: payments,
      notifications,
      recommended,
      recentlyViewed,
    };
  }
}

export const customerDashboardService = new CustomerDashboardService();
