import { BookingStatus, BusinessStatus, UserRole } from '@venue-manager/database';
import { prisma } from '@venue-manager/database';
import { generateBookingNumber, generateInvoiceNumber, calculateGST } from '@venue-manager/utils';
import { SocketEvent } from '@venue-manager/types';
import bcrypt from 'bcryptjs';
import { config } from '../config';
import { AppError } from '../lib/errors';
import { logger } from '../lib/logger';
import { emitToRoom, emitToUser } from '../lib/socket';
import { auditService } from './audit.service';
import { notificationService } from './notification.service';
import { meteringService } from './saas/metering.service';
import type {
  CreateBookingInput,
  OwnerCreateBookingInput,
  OwnerUpdateBookingInput,
} from '@venue-manager/validation';

const SALT_ROUNDS = 12;

function walkInEmail(phone: string, email?: string) {
  if (email?.trim()) return email.trim().toLowerCase();
  const digits = phone.replace(/\D/g, '').slice(-10) || String(Date.now());
  return `walkin.${digits}@venuemanager.local`;
}

export class BookingService {
  async create(customerId: string, data: CreateBookingInput) {
    const business = await prisma.business.findFirst({
      where: { id: data.businessId, status: BusinessStatus.APPROVED, deletedAt: null },
      include: { owner: true, packages: { where: { isActive: true } } },
    });
    if (!business) throw AppError.notFound('Business not available for booking');
    if (!business.ownerId) throw AppError.badRequest('Business has no owner');

    const eventDate = new Date(data.eventDate);
    const availability = await prisma.businessAvailability.findUnique({
      where: { businessId_date: { businessId: business.id, date: eventDate } },
    });
    if (availability && !availability.isAvailable) {
      throw AppError.badRequest('Selected date is not available');
    }

    let subtotal = Number(business.basePrice || 0);
    if (data.packageIds?.length) {
      const pkgs = business.packages.filter((p) => data.packageIds!.includes(p.id));
      subtotal = pkgs.reduce((sum, p) => sum + Number(p.price), subtotal);
    }

    const gst = calculateGST(subtotal, config.platform.gstPercent);
    const totalAmount = gst.total;

    const venue = await prisma.venue.findFirst({ where: { businessId: business.id } });

    const booking = await prisma.$transaction(async (tx) => {
      const created = await tx.booking.create({
        data: {
          bookingNumber: generateBookingNumber(),
          customerId,
          businessId: business.id,
          venueId: venue?.id,
          eventType: data.eventType,
          eventDate,
          eventStartTime: data.eventStartTime,
          eventEndTime: data.eventEndTime,
          guestCount: data.guestCount,
          status: BookingStatus.PENDING_OWNER_APPROVAL,
          subtotal,
          taxAmount: gst.cgst + gst.sgst + gst.igst,
          totalAmount,
          specialRequests: data.specialRequests,
        },
        include: {
          business: { select: { businessName: true, slug: true } },
          customer: { select: { firstName: true, lastName: true, email: true } },
        },
      });

      await tx.bookingStatusHistory.create({
        data: {
          bookingId: created.id,
          fromStatus: null,
          toStatus: BookingStatus.PENDING_OWNER_APPROVAL,
          changedBy: customerId,
          reason: 'Booking submitted by customer',
        },
      });

      await tx.bookingTimeline.create({
        data: {
          bookingId: created.id,
          title: 'Booking submitted',
          description: 'Awaiting owner approval',
          createdBy: customerId,
        },
      });

      await tx.business.update({
        where: { id: business.id },
        data: { bookingCount: { increment: 1 } },
      });

      return created;
    });

    await notificationService.notifyBusinessOperators(business.id, {
      type: 'BOOKING_CREATED',
      title: 'New booking request',
      message: `${booking.customer.firstName} requested ${business.businessName} on ${data.eventDate}`,
      data: { bookingId: booking.id, bookingNumber: booking.bookingNumber, businessId: business.id },
      excludeUserId: customerId,
    });

    await auditService.log({
      userId: customerId,
      action: 'BOOKING_CREATED',
      entity: 'Booking',
      entityId: booking.id,
    });

    // Mirror into Lead Executive pool so concierge can coordinate customer ↔ venue.
    // Dynamic import avoids circular init issues with concierge-lead.service.
    try {
      const { conciergeLeadService } = await import('./concierge-lead.service');
      const lead = await conciergeLeadService.createFromCustomerBooking({
        bookingId: booking.id,
        bookingNumber: booking.bookingNumber,
        customerId,
        businessId: business.id,
        businessName: business.businessName,
        businessCity: business.city,
        venueId: venue?.id,
        eventType: data.eventType,
        eventDate,
        guestCount: data.guestCount,
        specialRequests: data.specialRequests,
        totalAmount: Number(booking.totalAmount),
      });
      logger.info(
        `Concierge lead ${lead.leadNumber} created for booking ${booking.bookingNumber}`,
      );
    } catch (err) {
      logger.error(
        `Concierge lead not created for booking ${booking.bookingNumber}: ${
          err instanceof Error ? err.stack || err.message : 'unknown'
        }`,
      );
    }

    return booking;
  }

  /** Venue staff creates a walk-in / phone booking and manages the customer record. */
  async createByOwner(ownerId: string, data: OwnerCreateBookingInput) {
    const business = await prisma.business.findFirst({
      where: {
        id: data.businessId,
        ownerId,
        status: BusinessStatus.APPROVED,
        deletedAt: null,
      },
      include: { packages: { where: { isActive: true } } },
    });
    if (!business) throw AppError.notFound('Business not found');

    const eventDate = new Date(data.eventDate);
    const availability = await prisma.businessAvailability.findUnique({
      where: { businessId_date: { businessId: business.id, date: eventDate } },
    });
    if (availability && !availability.isAvailable) {
      throw AppError.badRequest('Selected date is not available');
    }

    const email = walkInEmail(data.customerPhone, data.customerEmail);
    const phone = data.customerPhone.trim();

    let customer = await prisma.user.findFirst({
      where: {
        deletedAt: null,
        OR: [{ phone }, { email }],
      },
    });

    if (!customer) {
      const passwordHash = await bcrypt.hash(`WalkIn@${phone.slice(-4)}`, SALT_ROUNDS);
      customer = await prisma.user.create({
        data: {
          email,
          phone,
          passwordHash,
          firstName: data.customerFirstName.trim(),
          lastName: (data.customerLastName || 'Guest').trim(),
          role: UserRole.CUSTOMER,
          status: 'ACTIVE',
          phoneVerified: true,
        },
      });
    } else if (customer.role !== UserRole.CUSTOMER && customer.role !== UserRole.VENUE_OWNER) {
      throw AppError.badRequest('Phone/email belongs to a non-customer account');
    }

    let subtotal = data.quotedAmount ?? Number(business.basePrice || 0);
    if (!data.quotedAmount && data.packageIds?.length) {
      const pkgs = business.packages.filter((p) => data.packageIds!.includes(p.id));
      subtotal = pkgs.reduce((sum, p) => sum + Number(p.price), subtotal);
    }

    const gst = calculateGST(subtotal, config.platform.gstPercent);
    const totalAmount = gst.total;
    const status = (data.status as BookingStatus) || BookingStatus.CONFIRMED;
    const venue = await prisma.venue.findFirst({ where: { businessId: business.id } });
    const willCreateInvoice = status === BookingStatus.CONFIRMED;

    if (willCreateInvoice) {
      await meteringService.meterBookingInvoice({
        businessId: business.id,
        actorId: ownerId,
        phase: 'assert',
      });
    }

    const booking = await prisma.$transaction(async (tx) => {
      const created = await tx.booking.create({
        data: {
          bookingNumber: generateBookingNumber(),
          customerId: customer!.id,
          businessId: business.id,
          venueId: venue?.id,
          eventType: data.eventType,
          eventDate,
          eventStartTime: data.eventStartTime,
          eventEndTime: data.eventEndTime,
          guestCount: data.guestCount,
          status,
          subtotal,
          taxAmount: gst.cgst + gst.sgst + gst.igst,
          totalAmount,
          specialRequests: data.specialRequests,
          internalNotes: data.internalNotes || 'Created by venue staff (walk-in / phone)',
        },
        include: {
          business: { select: { businessName: true, slug: true } },
          customer: { select: { firstName: true, lastName: true, email: true, phone: true } },
        },
      });

      await tx.bookingStatusHistory.create({
        data: {
          bookingId: created.id,
          fromStatus: null,
          toStatus: status,
          changedBy: ownerId,
          reason: 'Created by venue staff',
        },
      });

      await tx.bookingTimeline.create({
        data: {
          bookingId: created.id,
          title: 'Booking created by venue',
          description: `Walk-in / phone booking · ${status}`,
          createdBy: ownerId,
        },
      });

      if (status === BookingStatus.CONFIRMED) {
        const halfTax = Number(created.taxAmount) / 2;
        await tx.invoice.create({
          data: {
            invoiceNumber: generateInvoiceNumber(),
            bookingId: created.id,
            subtotal: created.subtotal,
            cgstAmount: halfTax,
            sgstAmount: halfTax,
            totalAmount: created.totalAmount,
            status: 'SENT',
            dueDate: new Date(Date.now() + 7 * 86400000),
            billingName: `${customer!.firstName} ${customer!.lastName}`,
          },
        });
      }

      await tx.business.update({
        where: { id: business.id },
        data: { bookingCount: { increment: 1 } },
      });

      return created;
    });

    if (willCreateInvoice) {
      await meteringService.meterBookingInvoice({
        businessId: business.id,
        actorId: ownerId,
        phase: 'record',
      });
    }

    await notificationService.notify({
      userId: customer.id,
      type: 'BOOKING_APPROVED',
      title: 'Booking confirmed',
      message: `Your booking at ${business.businessName} on ${data.eventDate} is confirmed.`,
      data: { bookingId: booking.id, bookingNumber: booking.bookingNumber },
      email: customer.email,
    });

    await auditService.log({
      userId: ownerId,
      action: 'BOOKING_CREATED_BY_OWNER',
      entity: 'Booking',
      entityId: booking.id,
    });

    emitToRoom(`booking:${booking.id}`, SocketEvent.BOOKING_UPDATE, {
      bookingId: booking.id,
      status: booking.status,
      source: 'owner',
    });

    return booking;
  }

  async updateByOwner(ownerId: string, bookingId: string, data: OwnerUpdateBookingInput) {
    const booking = await prisma.booking.findFirst({
      where: { id: bookingId, deletedAt: null, business: { ownerId } },
      include: {
        business: { select: { ownerId: true, businessName: true } },
        customer: { select: { id: true, email: true, firstName: true } },
      },
    });
    if (!booking) throw AppError.notFound('Booking not found');

    const fromStatus = booking.status;
    const toStatus = (data.status as BookingStatus | undefined) || fromStatus;

    const updated = await prisma.$transaction(async (tx) => {
      const patch: Record<string, unknown> = {
        guestCount: data.guestCount,
        eventStartTime: data.eventStartTime,
        eventEndTime: data.eventEndTime,
        specialRequests: data.specialRequests,
        internalNotes: data.internalNotes,
      };
      if (data.eventDate) patch.eventDate = new Date(data.eventDate);
      if (data.totalAmount != null) {
        patch.totalAmount = data.totalAmount;
        patch.subtotal = data.totalAmount;
      }
      if (data.status) {
        patch.status = toStatus;
        if (toStatus === BookingStatus.CANCELLED) {
          patch.cancelledAt = new Date();
          patch.cancelReason = data.cancelReason || 'Cancelled by venue';
        }
        if (toStatus === BookingStatus.COMPLETED) {
          patch.completedAt = new Date();
        }
      }

      const b = await tx.booking.update({
        where: { id: bookingId },
        data: patch,
        include: {
          business: { select: { businessName: true, slug: true } },
          customer: { select: { firstName: true, lastName: true, email: true, phone: true } },
        },
      });

      if (data.status && data.status !== fromStatus) {
        await tx.bookingStatusHistory.create({
          data: {
            bookingId,
            fromStatus,
            toStatus,
            changedBy: ownerId,
            reason: data.cancelReason || `Status updated by venue to ${toStatus}`,
          },
        });
        await tx.bookingTimeline.create({
          data: {
            bookingId,
            title: 'Status updated',
            description: `${fromStatus} → ${toStatus}`,
            createdBy: ownerId,
          },
        });
      }

      return b;
    });

    if (data.status && data.status !== fromStatus) {
      await notificationService.notify({
        userId: booking.customer.id,
        type:
          toStatus === BookingStatus.CANCELLED
            ? 'BOOKING_CANCELLED'
            : toStatus === BookingStatus.CONFIRMED
              ? 'BOOKING_APPROVED'
              : 'BOOKING_CREATED',
        title: 'Booking updated',
        message: `Your booking ${booking.bookingNumber} is now ${toStatus.replace(/_/g, ' ').toLowerCase()}.`,
        data: { bookingId, bookingNumber: booking.bookingNumber },
        email: booking.customer.email,
      });

      emitToRoom(`booking:${bookingId}`, SocketEvent.BOOKING_UPDATE, {
        bookingId,
        status: toStatus,
      });
      emitToUser(booking.customer.id, SocketEvent.BOOKING_UPDATE, {
        bookingId,
        status: toStatus,
      });
    }

    await auditService.log({
      userId: ownerId,
      action: 'BOOKING_UPDATED_BY_OWNER',
      entity: 'Booking',
      entityId: bookingId,
      newData: data,
    });

    return updated;
  }

  async ownerAction(
    ownerId: string,
    bookingId: string,
    action: 'APPROVE' | 'REJECT' | 'COUNTER_OFFER' | 'REQUEST_INFO',
    payload: { reason?: string; counterAmount?: number; message?: string },
  ) {
    const booking = await prisma.booking.findFirst({
      where: { id: bookingId, deletedAt: null },
      include: {
        business: true,
        customer: { select: { id: true, email: true, firstName: true } },
      },
    });
    if (!booking || !booking.business || booking.business.ownerId !== ownerId) {
      throw AppError.notFound('Booking not found');
    }
    if (booking.status !== BookingStatus.PENDING_OWNER_APPROVAL) {
      throw AppError.badRequest('Booking is not awaiting owner approval');
    }

    const fromStatus = booking.status;
    let toStatus: BookingStatus;
    let notificationType: 'BOOKING_APPROVED' | 'BOOKING_REJECTED' | 'BOOKING_COUNTER_OFFER' | 'BOOKING_INFO_REQUEST';
    let title: string;
    let message: string;

    switch (action) {
      case 'APPROVE':
        toStatus = BookingStatus.CONFIRMED;
        notificationType = 'BOOKING_APPROVED';
        title = 'Booking approved';
        message = `Your booking for ${booking.business.businessName} has been approved. Proceed to payment.`;
        break;
      case 'REJECT':
        toStatus = BookingStatus.CANCELLED;
        notificationType = 'BOOKING_REJECTED';
        title = 'Booking rejected';
        message = payload.reason || 'Your booking request was declined.';
        break;
      case 'COUNTER_OFFER':
        toStatus = BookingStatus.PENDING_OWNER_APPROVAL;
        notificationType = 'BOOKING_COUNTER_OFFER';
        title = 'Counter offer received';
        message = payload.message || `Owner proposed ₹${payload.counterAmount}`;
        break;
      case 'REQUEST_INFO':
        toStatus = BookingStatus.PENDING_OWNER_APPROVAL;
        notificationType = 'BOOKING_INFO_REQUEST';
        title = 'More information requested';
        message = payload.message || 'The owner needs additional details.';
        break;
      default:
        throw AppError.badRequest('Invalid action');
    }

    if (action === 'APPROVE') {
      await meteringService.meterBookingInvoice({
        businessId: booking.businessId,
        actorId: ownerId,
        phase: 'assert',
      });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const data: {
        status: BookingStatus;
        totalAmount?: number;
        cancelReason?: string;
        cancelledAt?: Date;
      } = { status: toStatus };

      if (action === 'COUNTER_OFFER' && payload.counterAmount) {
        data.totalAmount = payload.counterAmount;
      }
      if (action === 'REJECT') {
        data.cancelReason = payload.reason;
        data.cancelledAt = new Date();
      }

      const b = await tx.booking.update({
        where: { id: bookingId },
        data,
        include: { business: true, customer: true },
      });

      await tx.bookingStatusHistory.create({
        data: {
          bookingId,
          fromStatus,
          toStatus,
          changedBy: ownerId,
          reason: payload.reason || payload.message || action,
        },
      });

      await tx.bookingTimeline.create({
        data: {
          bookingId,
          title: action.replace('_', ' '),
          description: payload.message || payload.reason,
          createdBy: ownerId,
        },
      });

      if (action === 'APPROVE') {
        const halfTax = Number(booking.taxAmount) / 2;
        await tx.invoice.create({
          data: {
            invoiceNumber: generateInvoiceNumber(),
            bookingId,
            subtotal: booking.subtotal,
            cgstAmount: halfTax,
            sgstAmount: halfTax,
            totalAmount: booking.totalAmount,
            status: 'SENT',
            dueDate: new Date(Date.now() + 7 * 86400000),
          },
        });
      }

      return b;
    });

    if (action === 'APPROVE') {
      await meteringService.meterBookingInvoice({
        businessId: booking.businessId,
        actorId: ownerId,
        phase: 'record',
      });
    }

    await notificationService.notify({
      userId: booking.customerId,
      type: notificationType,
      title,
      message,
      data: { bookingId, bookingNumber: booking.bookingNumber },
      email: booking.customer.email,
    });

    const bookingPayload = {
      bookingId,
      bookingNumber: booking.bookingNumber,
      status: updated.status,
      action,
    };
    emitToRoom(`booking:${bookingId}`, SocketEvent.BOOKING_UPDATE, bookingPayload);
    emitToUser(booking.customerId, SocketEvent.BOOKING_UPDATE, bookingPayload);
    if (booking.business?.ownerId) {
      emitToUser(booking.business.ownerId, SocketEvent.BOOKING_UPDATE, bookingPayload);
    }

    await auditService.log({
      userId: ownerId,
      action: `BOOKING_${action}`,
      entity: 'Booking',
      entityId: bookingId,
    });

    return updated;
  }

  async listForCustomer(customerId: string) {
    return prisma.booking.findMany({
      where: { customerId, deletedAt: null },
      include: {
        business: { select: { businessName: true, slug: true, type: true } },
        payments: { orderBy: { createdAt: 'desc' }, take: 3 },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async listForOwner(ownerId: string, businessId?: string) {
    return prisma.booking.findMany({
      where: {
        deletedAt: null,
        business: { ownerId, ...(businessId ? { id: businessId } : {}) },
      },
      include: {
        business: { select: { businessName: true, slug: true } },
        customer: { select: { firstName: true, lastName: true, email: true, phone: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getById(userId: string, role: string, bookingId: string) {
    const booking = await prisma.booking.findFirst({
      where: { id: bookingId, deletedAt: null },
      include: {
        business: true,
        customer: { select: { id: true, firstName: true, lastName: true, email: true } },
        statusHistory: { orderBy: { createdAt: 'desc' } },
        timeline: { orderBy: { eventAt: 'desc' } },
        payments: true,
        invoices: true,
      },
    });
    if (!booking) throw AppError.notFound('Booking not found');

    const isCustomer = booking.customerId === userId;
    const isOwner = booking.business?.ownerId === userId;
    if (!isCustomer && !isOwner && role !== 'SUPER_ADMIN') {
      throw AppError.forbidden('Access denied');
    }
    return booking;
  }
}

export const bookingService = new BookingService();
