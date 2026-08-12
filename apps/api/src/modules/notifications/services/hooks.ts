import { UserRole, prisma } from '@venue-manager/database';
import { config } from '../../../config';
import { logger } from '../../../lib/logger';
import { outboundNotificationService } from '../services/NotificationService';
import { NotificationEvent } from '../types/notification.types';
import {
  businessPublicUrl,
  customerBookingUrl,
  leadPortalUrl,
  ownerBookingUrl,
  ownerLeadUrl,
} from '../services/links';

type ConciergeLeadLike = {
  id: string;
  leadNumber: string;
  customerName: string;
  phone?: string | null;
  preferredCity?: string | null;
  budget?: unknown;
  budgetMax?: unknown;
  guestCount?: number | null;
  eventType?: string | null;
  preferredDate?: Date | string | null;
  currentAssigneeId?: string | null;
  phoneVerified?: boolean | null;
  venueName?: string | null;
};

function budgetOf(lead: ConciergeLeadLike) {
  if (lead.budget != null) return Number(lead.budget);
  if (lead.budgetMax != null) return Number(lead.budgetMax);
  return null;
}

function eventDateLabel(value: Date | string | null | undefined) {
  if (!value) return 'TBD';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return 'TBD';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

async function activeLeadExecutives() {
  return prisma.user.findMany({
    where: {
      role: UserRole.LEAD_EXECUTIVE,
      status: 'ACTIVE',
      deletedAt: null,
      leadExecutiveProfile: { status: 'ACTIVE' },
      phone: { not: null },
    },
    select: { id: true, phone: true, firstName: true, lastName: true },
  });
}

async function userPhone(userId: string) {
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null, status: 'ACTIVE' },
    select: { id: true, phone: true, firstName: true, lastName: true, email: true },
  });
  return user;
}

async function activeAdmins() {
  return prisma.user.findMany({
    where: {
      role: { in: [UserRole.SUPER_ADMIN, UserRole.SALES_EXECUTIVE] },
      status: 'ACTIVE',
      deletedAt: null,
      phone: { not: null },
    },
    select: { id: true, phone: true, firstName: true, lastName: true },
  });
}

/** Fire-and-forget WhatsApp to all active lead executives. */
export async function notifyLeadCreatedWhatsApp(lead: ConciergeLeadLike) {
  try {
    const executives = await activeLeadExecutives();
    if (executives.length === 0) {
      logger.warn('[notifications] No active lead executives with phone — skipping LEAD_CREATED WhatsApp');
      return;
    }
    const openUrl = leadPortalUrl(lead.id, true);
    const payload = {
      customerName: lead.customerName,
      customerPhone: lead.phone,
      city: lead.preferredCity,
      budget: budgetOf(lead),
      guests: lead.guestCount,
      eventType: lead.eventType,
      eventDate: eventDateLabel(lead.preferredDate),
      venueName: lead.venueName,
      phoneVerified: lead.phoneVerified,
      leadNumber: lead.leadNumber,
      leadId: lead.id,
      openUrl,
    };

    await outboundNotificationService.sendMany(
      executives.map((exec) => ({
        event: NotificationEvent.LEAD_CREATED,
        channel: 'whatsapp' as const,
        recipient: {
          phone: exec.phone,
          userId: exec.id,
          name: `${exec.firstName} ${exec.lastName}`.trim(),
        },
        payload,
        conciergeLeadId: lead.id,
        dedupeKey: `lead-created-${lead.id}-${exec.id}`,
      })),
    );
  } catch (err) {
    logger.warn(
      `[notifications] lead-created WhatsApp failed: ${
        err instanceof Error ? err.message : 'unknown'
      }`,
    );
  }
}

export async function notifyLeadAssignedWhatsApp(
  lead: ConciergeLeadLike,
  assigneeId: string,
  opts?: { reassigned?: boolean },
) {
  try {
    const assignee = await userPhone(assigneeId);
    if (!assignee?.phone) return;

    await outboundNotificationService.send({
      event: opts?.reassigned
        ? NotificationEvent.LEAD_REASSIGNED
        : NotificationEvent.LEAD_ASSIGNED,
      channel: 'whatsapp',
      recipient: {
        phone: assignee.phone,
        userId: assignee.id,
        name: `${assignee.firstName} ${assignee.lastName}`.trim(),
      },
      payload: {
        customerName: lead.customerName,
        priority: 'Normal',
        budget: budgetOf(lead),
        eventDate: eventDateLabel(lead.preferredDate),
        leadNumber: lead.leadNumber,
        leadId: lead.id,
        openUrl: leadPortalUrl(lead.id, true),
      },
      conciergeLeadId: lead.id,
      dedupeKey: `lead-assign-${lead.id}-${assigneeId}-${opts?.reassigned ? 're' : 'new'}`,
    });
  } catch (err) {
    logger.warn(
      `[notifications] lead-assigned WhatsApp failed: ${
        err instanceof Error ? err.message : 'unknown'
      }`,
    );
  }
}

export async function notifyOwnerShortlistWhatsApp(params: {
  ownerPhone?: string | null;
  ownerName?: string | null;
  ownerUserId?: string | null;
  customerName: string;
  customerPhone?: string | null;
  eventType?: string | null;
  eventDate?: Date | string | null;
  guests?: number | null;
  budget?: number | null;
  venueName?: string | null;
  leadNumber?: string | null;
  phoneVerified?: boolean | null;
  businessId?: string;
  leadId?: string;
  conciergeLeadId?: string;
}) {
  if (!params.ownerPhone) {
    logger.warn('[notifications] Owner has no phone — skipping OWNER_NEW_LEAD WhatsApp');
    return;
  }
  try {
    const enquiryId = params.leadId || params.conciergeLeadId;
    await outboundNotificationService.send({
      event: NotificationEvent.OWNER_NEW_LEAD,
      channel: 'whatsapp',
      recipient: {
        phone: params.ownerPhone,
        name: params.ownerName,
        userId: params.ownerUserId,
      },
      payload: {
        customerName: params.customerName,
        customerPhone: params.customerPhone,
        eventType: params.eventType,
        eventDate: eventDateLabel(params.eventDate),
        guests: params.guests,
        budget: params.budget,
        venueName: params.venueName,
        leadNumber: params.leadNumber,
        phoneVerified: params.phoneVerified,
        businessId: params.businessId,
        leadId: enquiryId,
        openUrl: enquiryId
          ? ownerLeadUrl(enquiryId)
          : params.businessId
            ? ownerLeadUrl(params.businessId)
            : undefined,
      },
      conciergeLeadId: params.conciergeLeadId,
      dedupeKey: enquiryId
        ? `owner-new-lead-${enquiryId}-${params.ownerUserId || params.ownerPhone}`
        : undefined,
    });
  } catch (err) {
    logger.warn(
      `[notifications] owner shortlist WhatsApp failed: ${
        err instanceof Error ? err.message : 'unknown'
      }`,
    );
  }
}

/** Resolve venue owner phone + send OWNER_NEW_LEAD WhatsApp for a business. */
export async function notifyBusinessOwnerEnquiryWhatsApp(params: {
  businessId: string;
  venueName?: string | null;
  customerName: string;
  customerPhone?: string | null;
  eventType?: string | null;
  eventDate?: Date | string | null;
  guests?: number | null;
  budget?: number | null;
  leadNumber?: string | null;
  phoneVerified?: boolean | null;
  conciergeLeadId: string;
}) {
  try {
    const business = await prisma.business.findFirst({
      where: { id: params.businessId, deletedAt: null },
      select: {
        id: true,
        businessName: true,
        ownerPhone: true,
        ownerName: true,
        ownerId: true,
        owner: { select: { phone: true, firstName: true, lastName: true } },
      },
    });
    if (!business) return;

    await notifyOwnerShortlistWhatsApp({
      ownerPhone: business.owner?.phone || business.ownerPhone,
      ownerName:
        business.ownerName ||
        (business.owner
          ? `${business.owner.firstName} ${business.owner.lastName}`.trim()
          : null),
      ownerUserId: business.ownerId,
      customerName: params.customerName,
      customerPhone: params.customerPhone,
      eventType: params.eventType,
      eventDate: params.eventDate,
      guests: params.guests,
      budget: params.budget,
      venueName: params.venueName || business.businessName,
      leadNumber: params.leadNumber,
      phoneVerified: params.phoneVerified,
      businessId: business.id,
      leadId: params.conciergeLeadId,
      conciergeLeadId: params.conciergeLeadId,
    });
  } catch (err) {
    logger.warn(
      `[notifications] business owner enquiry WhatsApp failed: ${
        err instanceof Error ? err.message : 'unknown'
      }`,
    );
  }
}

export async function notifyBookingWhatsApp(params: {
  event:
    | NotificationEvent.BOOKING_CREATED
    | NotificationEvent.BOOKING_CONFIRMED
    | NotificationEvent.BOOKING_CANCELLED
    | NotificationEvent.OWNER_BOOKING_CONFIRMED;
  phone?: string | null;
  name?: string | null;
  userId?: string | null;
  bookingId: string;
  bookingNumber: string;
  venueName: string;
  customerName?: string;
  eventDate?: Date | string | null;
  amount?: number | null;
  amountPaid?: number | null;
  reason?: string;
  audience: 'customer' | 'owner' | 'admin';
}) {
  if (!params.phone) return;
  try {
    const openUrl =
      params.audience === 'customer'
        ? customerBookingUrl(params.bookingId)
        : ownerBookingUrl(params.bookingId);

    await outboundNotificationService.send({
      event: params.event,
      channel: 'whatsapp',
      recipient: {
        phone: params.phone,
        name: params.name,
        userId: params.userId,
      },
      payload: {
        bookingId: params.bookingId,
        bookingNumber: params.bookingNumber,
        venueName: params.venueName,
        customerName: params.customerName,
        eventDate: eventDateLabel(params.eventDate),
        amount: params.amount,
        amountPaid: params.amountPaid,
        reason: params.reason,
        openUrl,
      },
    });

    const amount = Number(params.amount ?? params.amountPaid ?? 0);
    if (
      params.audience !== 'admin' &&
      amount >= config.notifications.highValueBookingAmount &&
      (params.event === NotificationEvent.BOOKING_CREATED ||
        params.event === NotificationEvent.BOOKING_CONFIRMED ||
        params.event === NotificationEvent.OWNER_BOOKING_CONFIRMED)
    ) {
      const admins = await activeAdmins();
      await outboundNotificationService.sendMany(
        admins.map((admin) => ({
          event: NotificationEvent.ADMIN_HIGH_VALUE_BOOKING,
          channel: 'whatsapp' as const,
          recipient: {
            phone: admin.phone,
            userId: admin.id,
            name: `${admin.firstName} ${admin.lastName}`.trim(),
          },
          payload: {
            bookingId: params.bookingId,
            bookingNumber: params.bookingNumber,
            venueName: params.venueName,
            customerName: params.customerName,
            amount,
            openUrl: ownerBookingUrl(params.bookingId),
          },
          dedupeKey: `admin-high-value-${params.bookingId}-${admin.id}`,
        })),
      );
    }
  } catch (err) {
    logger.warn(
      `[notifications] booking WhatsApp failed: ${
        err instanceof Error ? err.message : 'unknown'
      }`,
    );
  }
}

export async function notifyPaymentWhatsApp(params: {
  event:
    | NotificationEvent.PAYMENT_RECEIVED
    | NotificationEvent.PAYMENT_FAILED
    | NotificationEvent.REFUND_INITIATED
    | NotificationEvent.REFUND_COMPLETED
    | NotificationEvent.OWNER_PAYMENT_RECEIVED;
  phone?: string | null;
  name?: string | null;
  userId?: string | null;
  bookingId: string;
  bookingNumber: string;
  amount: number;
  customerName?: string;
  reason?: string;
  audience: 'customer' | 'owner' | 'admin';
}) {
  if (!params.phone) return;
  try {
    await outboundNotificationService.send({
      event: params.event,
      channel: 'whatsapp',
      recipient: {
        phone: params.phone,
        name: params.name,
        userId: params.userId,
      },
      payload: {
        bookingId: params.bookingId,
        bookingNumber: params.bookingNumber,
        amount: params.amount,
        customerName: params.customerName,
        reason: params.reason,
        openUrl:
          params.audience === 'customer'
            ? customerBookingUrl(params.bookingId)
            : ownerBookingUrl(params.bookingId),
      },
    });

    if (params.event === NotificationEvent.PAYMENT_FAILED) {
      const admins = await activeAdmins();
      await outboundNotificationService.sendMany(
        admins.map((admin) => ({
          event: NotificationEvent.ADMIN_PAYMENT_FAILURE,
          channel: 'whatsapp' as const,
          recipient: {
            phone: admin.phone,
            userId: admin.id,
            name: `${admin.firstName} ${admin.lastName}`.trim(),
          },
          payload: {
            bookingId: params.bookingId,
            bookingNumber: params.bookingNumber,
            amount: params.amount,
            reason: params.reason,
            openUrl: ownerBookingUrl(params.bookingId),
          },
          dedupeKey: `admin-pay-fail-${params.bookingId}-${admin.id}-${Date.now()}`,
        })),
      );
    }

    if (
      (params.event === NotificationEvent.REFUND_INITIATED ||
        params.event === NotificationEvent.REFUND_COMPLETED) &&
      params.amount >= config.notifications.largeRefundAmount
    ) {
      const admins = await activeAdmins();
      await outboundNotificationService.sendMany(
        admins.map((admin) => ({
          event: NotificationEvent.ADMIN_LARGE_REFUND,
          channel: 'whatsapp' as const,
          recipient: {
            phone: admin.phone,
            userId: admin.id,
            name: `${admin.firstName} ${admin.lastName}`.trim(),
          },
          payload: {
            bookingId: params.bookingId,
            bookingNumber: params.bookingNumber,
            amount: params.amount,
            openUrl: ownerBookingUrl(params.bookingId),
          },
          dedupeKey: `admin-large-refund-${params.bookingId}-${admin.id}`,
        })),
      );
    }
  } catch (err) {
    logger.warn(
      `[notifications] payment WhatsApp failed: ${
        err instanceof Error ? err.message : 'unknown'
      }`,
    );
  }
}

export async function notifyRecommendationWhatsApp(params: {
  actorId: string;
  leadId: string;
  customerName: string;
  phone: string;
  venues: Array<{ name: string; slug?: string | null; id?: string }>;
  optionalMessage?: string;
}) {
  const venueUrls = params.venues.map((v) => ({
    name: v.name,
    url: v.slug
      ? businessPublicUrl(v.slug)
      : `${config.urls.customerApp}/venues/${v.id || ''}`,
  }));

  return outboundNotificationService.send({
    event: NotificationEvent.VENUE_RECOMMENDED,
    channel: 'whatsapp',
    actorId: params.actorId,
    conciergeLeadId: params.leadId,
    recipient: {
      phone: params.phone,
      name: params.customerName,
    },
    payload: {
      customerName: params.customerName,
      venueUrls,
      optionalMessage: params.optionalMessage,
      leadId: params.leadId,
    },
  });
}

export { activeAdmins, activeLeadExecutives, userPhone, eventDateLabel, budgetOf };
