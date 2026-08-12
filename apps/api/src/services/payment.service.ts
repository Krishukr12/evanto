import Razorpay from 'razorpay';
import crypto from 'crypto';
import { BookingStatus, PaymentStatus, PaymentType } from '@venue-manager/database';
import { prisma } from '@venue-manager/database';
import { generatePaymentNumber } from '@venue-manager/utils';
import { SocketEvent } from '@venue-manager/types';
import { config } from '../config';
import { AppError } from '../lib/errors';
import { emitToRoom, emitToUser } from '../lib/socket';
import { auditService } from './audit.service';
import { notificationService } from './notification.service';
import {
  NotificationEvent,
  notifyPaymentWhatsApp,
} from '../modules/notifications';

function getRazorpay() {
  if (!config.razorpay.keyId || !config.razorpay.keySecret) {
    return null;
  }
  return new Razorpay({
    key_id: config.razorpay.keyId,
    key_secret: config.razorpay.keySecret,
  });
}

export class PaymentService {
  async createOrder(userId: string, bookingId: string) {
    const booking = await prisma.booking.findFirst({
      where: { id: bookingId, customerId: userId, deletedAt: null },
      include: { business: { include: { owner: true } }, customer: true },
    });
    if (!booking) throw AppError.notFound('Booking not found');
    if (!['CONFIRMED', 'PARTIALLY_PAID'].includes(booking.status)) {
      throw AppError.badRequest('Booking must be confirmed before payment');
    }

    const paid = Number(booking.paidAmount);
    const total = Number(booking.totalAmount);
    const remaining = total - paid;
    if (remaining <= 0) throw AppError.badRequest('Booking is fully paid');

    const advanceAmount = Math.round((total * booking.advancePercent) / 100);
    const amountDue = paid === 0 ? advanceAmount : remaining;
    const amountPaise = Math.round(amountDue * 100);

    const razorpay = getRazorpay();
    let razorpayOrderId: string | undefined;

    if (razorpay) {
      const order = await razorpay.orders.create({
        amount: amountPaise,
        currency: 'INR',
        receipt: booking.bookingNumber,
        notes: { bookingId: booking.id },
      });
      razorpayOrderId = order.id;
    }

    const payment = await prisma.payment.create({
      data: {
        paymentNumber: generatePaymentNumber(),
        bookingId: booking.id,
        userId,
        amount: amountDue,
        status: PaymentStatus.PENDING,
        type: paid === 0 ? PaymentType.ADVANCE : PaymentType.PARTIAL,
        razorpayOrderId,
        commissionAmount: (amountDue * config.platform.commissionPercent) / 100,
        vendorPayout: amountDue - (amountDue * config.platform.commissionPercent) / 100,
      },
    });

    return {
      payment,
      razorpayOrderId,
      amount: amountDue,
      currency: 'INR',
      keyId: config.razorpay.keyId || null,
      mockMode: !razorpay,
    };
  }

  async confirmPayment(
    userId: string,
    paymentId: string,
    razorpayPaymentId?: string,
    razorpaySignature?: string,
  ) {
    const payment = await prisma.payment.findFirst({
      where: { id: paymentId, userId },
      include: {
        booking: { include: { business: { include: { owner: true } }, customer: true } },
      },
    });
    if (!payment) throw AppError.notFound('Payment not found');
    if (payment.status === PaymentStatus.COMPLETED) return payment;

    const razorpay = getRazorpay();
    if (razorpay && payment.razorpayOrderId && razorpayPaymentId && razorpaySignature) {
      const body = `${payment.razorpayOrderId}|${razorpayPaymentId}`;
      const expected = crypto
        .createHmac('sha256', config.razorpay.keySecret)
        .update(body)
        .digest('hex');
      if (expected !== razorpaySignature) {
        throw AppError.badRequest('Invalid payment signature');
      }
    } else if (razorpay && !razorpayPaymentId) {
      throw AppError.badRequest('Razorpay payment details required');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const p = await tx.payment.update({
        where: { id: paymentId },
        data: {
          status: PaymentStatus.COMPLETED,
          razorpayPaymentId,
          razorpaySignature,
          paidAt: new Date(),
        },
      });

      const booking = payment.booking;
      const newPaid = Number(booking.paidAmount) + Number(payment.amount);
      const total = Number(booking.totalAmount);
      const newStatus =
        newPaid >= total ? BookingStatus.FULLY_PAID : BookingStatus.PARTIALLY_PAID;

      await tx.booking.update({
        where: { id: booking.id },
        data: { paidAmount: newPaid, status: newStatus },
      });

      await tx.bookingStatusHistory.create({
        data: {
          bookingId: booking.id,
          fromStatus: booking.status,
          toStatus: newStatus,
          changedBy: userId,
          reason: 'Payment received',
        },
      });

      if (booking.business?.ownerId) {
        await tx.invoice.updateMany({
          where: { bookingId: booking.id, status: 'SENT' },
          data: { status: 'PAID', paidAt: new Date() },
        });
      }

      return p;
    });

    if (payment.booking.business?.ownerId) {
      await notificationService.notify({
        userId: payment.booking.business.ownerId,
        type: 'PAYMENT_RECEIVED',
        title: 'Payment received',
        message: `₹${payment.amount} received for booking ${payment.booking.bookingNumber}`,
        data: { bookingId: payment.bookingId, paymentId },
        email: payment.booking.business.owner?.email,
      });
      void notifyPaymentWhatsApp({
        event: NotificationEvent.OWNER_PAYMENT_RECEIVED,
        phone: payment.booking.business.owner?.phone || payment.booking.business.ownerPhone,
        name: payment.booking.business.ownerName,
        userId: payment.booking.business.ownerId,
        bookingId: payment.bookingId,
        bookingNumber: payment.booking.bookingNumber,
        amount: Number(payment.amount),
        customerName: payment.booking.customer
          ? `${payment.booking.customer.firstName} ${payment.booking.customer.lastName}`.trim()
          : undefined,
        audience: 'owner',
      });
    }

    await notificationService.notify({
      userId,
      type: 'PAYMENT_RECEIVED',
      title: 'Payment successful',
      message: `Your payment of ₹${payment.amount} was processed.`,
      data: { bookingId: payment.bookingId, paymentId },
      email: payment.booking.customer.email,
    });
    void notifyPaymentWhatsApp({
      event: NotificationEvent.PAYMENT_RECEIVED,
      phone: payment.booking.customer.phone,
      name: `${payment.booking.customer.firstName} ${payment.booking.customer.lastName}`.trim(),
      userId,
      bookingId: payment.bookingId,
      bookingNumber: payment.booking.bookingNumber,
      amount: Number(payment.amount),
      audience: 'customer',
    });

    const paymentPayload = {
      paymentId,
      bookingId: payment.bookingId,
      bookingNumber: payment.booking.bookingNumber,
      amount: payment.amount,
      status: updated.status,
    };
    emitToRoom(`payment:${paymentId}`, SocketEvent.PAYMENT_UPDATE, paymentPayload);
    emitToRoom(`booking:${payment.bookingId}`, SocketEvent.PAYMENT_UPDATE, paymentPayload);
    emitToUser(userId, SocketEvent.PAYMENT_UPDATE, paymentPayload);
    if (payment.booking.business?.ownerId) {
      emitToUser(payment.booking.business.ownerId, SocketEvent.PAYMENT_UPDATE, paymentPayload);
    }

    await auditService.log({
      userId,
      action: 'PAYMENT_COMPLETED',
      entity: 'Payment',
      entityId: paymentId,
    });

    return updated;
  }

  async listForBooking(userId: string, bookingId: string) {
    const booking = await prisma.booking.findFirst({ where: { id: bookingId } });
    if (!booking) throw AppError.notFound('Booking not found');
    if (booking.customerId !== userId) throw AppError.forbidden('Access denied');
    return prisma.payment.findMany({
      where: { bookingId },
      orderBy: { createdAt: 'desc' },
    });
  }
}

export const paymentService = new PaymentService();
