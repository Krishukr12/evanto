import { BookingStatus, PaymentStatus, prisma } from '@venue-manager/database';
import { generatePaymentNumber } from '@venue-manager/utils';
import { AppError } from '../lib/errors';
import { auditService } from './audit.service';
import { notificationService } from './notification.service';

function generateRefundNumber() {
  return `RF-${generatePaymentNumber().replace(/^PAY-/, '')}`;
}

export class AdminFinanceService {
  async listPayments(opts: { status?: string; page?: number; limit?: number } = {}) {
    const page = opts.page || 1;
    const limit = Math.min(opts.limit || 30, 100);
    const skip = (page - 1) * limit;
    const where = {
      deletedAt: null,
      ...(opts.status ? { status: opts.status as PaymentStatus } : {}),
    };

    const [data, total] = await Promise.all([
      prisma.payment.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          user: { select: { firstName: true, lastName: true, email: true } },
          booking: {
            select: {
              bookingNumber: true,
              business: { select: { businessName: true } },
              venue: { select: { name: true } },
            },
          },
          refunds: { where: { deletedAt: null }, select: { id: true, amount: true, status: true } },
        },
      }),
      prisma.payment.count({ where }),
    ]);

    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async listRefunds(opts: { page?: number; limit?: number } = {}) {
    const page = opts.page || 1;
    const limit = Math.min(opts.limit || 30, 100);
    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      prisma.refund.findMany({
        where: { deletedAt: null },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          payment: { select: { paymentNumber: true, amount: true } },
          booking: {
            select: {
              bookingNumber: true,
              customer: { select: { firstName: true, lastName: true, email: true } },
              business: { select: { businessName: true } },
            },
          },
        },
      }),
      prisma.refund.count({ where: { deletedAt: null } }),
    ]);

    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async createRefund(
    adminId: string,
    paymentId: string,
    amount: number,
    reason?: string,
    meta?: { ip?: string; ua?: string },
  ) {
    const payment = await prisma.payment.findFirst({
      where: { id: paymentId, deletedAt: null },
      include: {
        booking: { include: { customer: true, business: true } },
        refunds: { where: { deletedAt: null, status: { not: PaymentStatus.FAILED } } },
      },
    });
    if (!payment) throw AppError.notFound('Payment not found');
    if (payment.status !== PaymentStatus.COMPLETED) {
      throw AppError.badRequest('Only completed payments can be refunded');
    }

    const alreadyRefunded = payment.refunds.reduce((sum, r) => sum + Number(r.amount), 0);
    const maxRefundable = Number(payment.amount) - alreadyRefunded;
    if (amount <= 0 || amount > maxRefundable + 0.01) {
      throw AppError.badRequest(`Refund amount must be between 1 and ${maxRefundable}`);
    }

    const refund = await prisma.$transaction(async (tx) => {
      const created = await tx.refund.create({
        data: {
          refundNumber: generateRefundNumber(),
          paymentId: payment.id,
          bookingId: payment.bookingId,
          amount,
          status: PaymentStatus.COMPLETED,
          reason,
          processedAt: new Date(),
          processedBy: adminId,
        },
      });

      const booking = payment.booking;
      const newPaid = Math.max(0, Number(booking.paidAmount) - amount);
      let nextStatus = booking.status;
      if (newPaid <= 0) nextStatus = BookingStatus.CONFIRMED;
      else if (newPaid < Number(booking.totalAmount)) nextStatus = BookingStatus.PARTIALLY_PAID;

      await tx.booking.update({
        where: { id: booking.id },
        data: {
          paidAmount: newPaid,
          status: nextStatus,
        },
      });

      return created;
    });

    await notificationService.notify({
      userId: payment.booking.customerId,
      type: 'PAYMENT_RECEIVED',
      title: 'Refund processed',
      message: `₹${amount} refunded for booking ${payment.booking.bookingNumber}`,
      data: { bookingId: payment.bookingId, refundId: refund.id },
      email: payment.booking.customer.email,
    });

    await auditService.log({
      userId: adminId,
      action: 'PAYMENT_REFUND',
      entity: 'Refund',
      entityId: refund.id,
      newData: { paymentId, amount, reason },
      ipAddress: meta?.ip,
      userAgent: meta?.ua,
    });

    return refund;
  }

  async getReports(days = 30) {
    const since = new Date();
    since.setDate(since.getDate() - days);
    since.setHours(0, 0, 0, 0);

    const [analytics, paymentAgg, refundAgg, bookingCount] = await Promise.all([
      prisma.platformAnalytics.findMany({
        where: { date: { gte: since } },
        orderBy: { date: 'asc' },
      }),
      prisma.payment.aggregate({
        where: { status: PaymentStatus.COMPLETED, paidAt: { gte: since }, deletedAt: null },
        _sum: { amount: true, commissionAmount: true },
        _count: { id: true },
      }),
      prisma.refund.aggregate({
        where: { status: PaymentStatus.COMPLETED, processedAt: { gte: since }, deletedAt: null },
        _sum: { amount: true },
        _count: { id: true },
      }),
      prisma.booking.count({
        where: { createdAt: { gte: since }, deletedAt: null },
      }),
    ]);

    return {
      rangeDays: days,
      summary: {
        gmv: Number(paymentAgg._sum.amount || 0),
        commission: Number(paymentAgg._sum.commissionAmount || 0),
        paymentCount: paymentAgg._count.id,
        refunds: Number(refundAgg._sum.amount || 0),
        refundCount: refundAgg._count.id,
        bookings: bookingCount,
      },
      series: analytics.map((row) => ({
        date: row.date,
        revenue: Number(row.totalRevenue),
        bookings: row.totalBookings,
        commission: Number(row.commissionEarned),
        refunds: Number(row.refundAmount),
        newCustomers: row.newCustomers,
      })),
    };
  }
}

export const adminFinanceService = new AdminFinanceService();
