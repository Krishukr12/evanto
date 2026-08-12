import {
  prisma,
  Prisma,
  ConciergeLeadStatus,
  ConciergeLeadSource,
  ConciergeTimelineEventType,
  EnquiryNoteVisibility,
  EnquiryVenueAssignmentRole,
  type EventType,
} from '@venue-manager/database';
import { generateConciergeLeadNumber } from '@venue-manager/utils';
import { AppError } from '../lib/errors';
import {
  notifyBusinessOwnerEnquiryWhatsApp,
  notifyLeadCreatedWhatsApp,
} from '../modules/notifications';
import { conciergeLeadService } from './concierge-lead.service';
import { notificationService } from './notification.service';
import { getAccessibleBusinessIds } from './owner-access';

/** Owner-allowed status transitions on the shared MasterEnquiry. */
export const OWNER_ENQUIRY_STATUSES = [
  'CONTACTED',
  'NEGOTIATION',
  'QUOTATION_SENT',
  'WAITING_FOR_CUSTOMER',
  'WAITING_FOR_VENUE',
  'BOOKING_CONFIRMED',
  'LOST',
] as const;

export type OwnerEnquiryStatus = (typeof OWNER_ENQUIRY_STATUSES)[number];

/** Map legacy CRM statuses sent by older clients onto MasterEnquiry statuses. */
export function mapOwnerStatusInput(status: string): ConciergeLeadStatus {
  if (status === 'WON') return 'BOOKING_CONFIRMED';
  if (status === 'NEW') return 'CONTACTED';
  if ((OWNER_ENQUIRY_STATUSES as readonly string[]).includes(status)) {
    return status as ConciergeLeadStatus;
  }
  throw AppError.badRequest(`Owners cannot set status ${status}`);
}

function splitName(full: string): { firstName: string; lastName?: string } {
  const parts = full.trim().split(/\s+/);
  if (parts.length <= 1) return { firstName: full.trim() || 'Guest' };
  return { firstName: parts[0]!, lastName: parts.slice(1).join(' ') };
}

function toOwnerLeadShape(enquiry: {
  id: string;
  leadNumber: string;
  status: ConciergeLeadStatus;
  customerName: string;
  phone: string;
  phoneVerified?: boolean;
  email: string | null;
  eventType: EventType | null;
  preferredDate: Date | null;
  guestCount: number | null;
  budget: Prisma.Decimal | null;
  specialRequirements: string | null;
  additionalNotes: string | null;
  lostReason: string | null;
  quotationAmount: Prisma.Decimal | null;
  followUpAt: Date | null;
  source: ConciergeLeadSource;
  convertedBookingId?: string | null;
  createdAt: Date;
  updatedAt: Date;
  venueAssignments?: Array<{
    id: string;
    role: EnquiryVenueAssignmentRole;
    businessId: string | null;
    venueId: string | null;
    business?: { businessName: string } | null;
    venue?: { name: string } | null;
  }>;
}) {
  const { firstName, lastName } = splitName(enquiry.customerName);
  const primary = enquiry.venueAssignments?.[0];
  return {
    id: enquiry.id,
    leadNumber: enquiry.leadNumber,
    status: enquiry.status,
    source: enquiry.source,
    firstName,
    lastName: lastName ?? null,
    phone: enquiry.phone,
    phoneVerified: enquiry.phoneVerified ?? false,
    email: enquiry.email,
    eventType: enquiry.eventType,
    eventDate: enquiry.preferredDate,
    guestCount: enquiry.guestCount,
    budget: enquiry.budget,
    notes: enquiry.specialRequirements || enquiry.additionalNotes,
    lostReason: enquiry.lostReason,
    quotationAmount: enquiry.quotationAmount,
    followUpAt: enquiry.followUpAt,
    convertedBookingId: enquiry.convertedBookingId ?? null,
    businessId: primary?.businessId ?? null,
    venueId: primary?.venueId ?? null,
    venue: primary?.venue ? { name: primary.venue.name } : null,
    business: primary?.business ? { businessName: primary.business.businessName } : null,
    venueAssignments: enquiry.venueAssignments ?? [],
    createdAt: enquiry.createdAt,
    updatedAt: enquiry.updatedAt,
    /** Same MasterEnquiry id — Lead Exec and Owner share this record. */
    masterEnquiryId: enquiry.id,
  };
}

export class MasterEnquiryService {
  /** Re-export concierge service for Lead Exec / admin (same SSOT). */
  readonly concierge = conciergeLeadService;

  async assignVenue(input: {
    enquiryId: string;
    businessId?: string | null;
    venueId?: string | null;
    role?: EnquiryVenueAssignmentRole;
    assignedById?: string | null;
    notes?: string | null;
  }) {
    const enquiry = await prisma.conciergeLead.findFirst({
      where: { id: input.enquiryId, deletedAt: null },
    });
    if (!enquiry) throw AppError.notFound('Enquiry not found');

    let businessId = input.businessId ?? null;
    let venueId = input.venueId ?? null;

    if (venueId && !businessId) {
      const venue = await prisma.venue.findFirst({
        where: { id: venueId, deletedAt: null },
        select: { id: true, businessId: true },
      });
      if (!venue) throw AppError.notFound('Venue not found');
      businessId = venue.businessId;
    }

    if (businessId && !venueId) {
      const venue = await prisma.venue.findFirst({
        where: { businessId, deletedAt: null },
        select: { id: true },
      });
      venueId = venue?.id ?? null;
    }

    if (!businessId && !venueId) {
      throw AppError.badRequest('businessId or venueId is required');
    }

    const role = input.role ?? 'PRIMARY';

    const assignment = await prisma.$transaction(async (tx) => {
      const existing = businessId
        ? await tx.enquiryAssignment.findFirst({
            where: { enquiryId: input.enquiryId, businessId },
          })
        : null;

      const row = existing
        ? await tx.enquiryAssignment.update({
            where: { id: existing.id },
            data: {
              venueId,
              role,
              assignedById: input.assignedById ?? undefined,
              notes: input.notes ?? undefined,
            },
          })
        : await tx.enquiryAssignment.create({
            data: {
              enquiryId: input.enquiryId,
              businessId,
              venueId,
              role,
              assignedById: input.assignedById ?? undefined,
              notes: input.notes ?? undefined,
            },
          });

      await tx.conciergeLeadTimeline.create({
        data: {
          leadId: input.enquiryId,
          actorId: input.assignedById ?? undefined,
          eventType: ConciergeTimelineEventType.VENUE_RECOMMENDED,
          title: `Venue assigned (${role})`,
          body: input.notes || undefined,
          metadata: { assignmentId: row.id, businessId, venueId, role },
        },
      });

      await tx.conciergeLeadAudit.create({
        data: {
          leadId: input.enquiryId,
          actorId: input.assignedById ?? undefined,
          action: 'VENUE_ASSIGNED',
          newData: { businessId, venueId, role },
        },
      });

      if (enquiry.status === 'NEW' || enquiry.status === 'ASSIGNED') {
        await tx.conciergeLead.update({
          where: { id: input.enquiryId },
          data: { status: 'VENUE_SHORTLISTED' },
        });
        await tx.conciergeLeadStatusHistory.create({
          data: {
            leadId: input.enquiryId,
            fromStatus: enquiry.status,
            toStatus: 'VENUE_SHORTLISTED',
            changedById: input.assignedById ?? undefined,
            reason: 'Venue assignment created',
          },
        });
      }

      return row;
    });

    if (businessId) {
      await notificationService.notifyBusinessOperators(businessId, {
        type: 'NEW_LEAD',
        title: 'New enquiry',
        message: `${enquiry.customerName} · ${enquiry.leadNumber}`,
        data: {
          leadId: enquiry.id,
          enquiryId: enquiry.id,
          masterEnquiryId: enquiry.id,
          businessId,
        },
        excludeUserId: input.assignedById ?? undefined,
      });
    }

    return assignment;
  }

  /**
   * Customer Check Availability — creates MasterEnquiry + PRIMARY venue assignment.
   * Lead is created immediately (even before OTP) with phoneVerified=false by default.
   */
  async createFromVenueEnquiry(input: {
    customerName?: string;
    phone: string;
    email?: string;
    customerId?: string;
    eventType?: EventType | string;
    eventDate?: string;
    guestCount?: number;
    budget?: number;
    specialRequirements?: string;
    indoorOutdoor?: 'INDOOR' | 'OUTDOOR' | 'EITHER';
    preferredCity?: string;
    venueId?: string;
    venueSlug?: string;
    businessId?: string;
    phoneVerified?: boolean;
  }) {
    let venueId = input.venueId ?? null;
    let businessId = input.businessId ?? null;
    let preferredCity = input.preferredCity;
    let venueName: string | null = null;

    if (input.venueSlug || venueId) {
      const venue = await prisma.venue.findFirst({
        where: {
          deletedAt: null,
          status: 'APPROVED',
          ...(input.venueSlug ? { slug: input.venueSlug } : { id: venueId! }),
        },
        include: { city: { select: { name: true } }, business: { select: { id: true } } },
      });
      if (!venue) throw AppError.notFound('Venue not found');
      venueId = venue.id;
      venueName = venue.name;
      businessId = venue.businessId ?? venue.business?.id ?? businessId;
      preferredCity = preferredCity || venue.city?.name;
    }

    // Business-only Request booking: attach linked venue when present (no venue required).
    if (businessId && !venueId) {
      const linked = await prisma.venue.findFirst({
        where: { businessId, deletedAt: null, status: 'APPROVED' },
        include: { city: { select: { name: true } } },
      });
      if (linked) {
        venueId = linked.id;
        venueName = linked.name;
        preferredCity = preferredCity || linked.city?.name;
      } else {
        const business = await prisma.business.findFirst({
          where: { id: businessId, deletedAt: null, status: 'APPROVED' },
          select: { id: true, city: true, businessName: true },
        });
        if (!business) throw AppError.notFound('Business not found');
        preferredCity = preferredCity || business.city;
        venueName = venueName || business.businessName;
      }
    }

    if (!businessId && !venueId) {
      throw AppError.badRequest('A venue or business is required for this enquiry');
    }

    const phone = input.phone.replace(/\D/g, '').slice(-10);
    const customerName =
      input.customerName?.trim() || `Guest ${phone.slice(-4)}`;
    const phoneVerified = Boolean(input.phoneVerified);
    const leadNumber = generateConciergeLeadNumber();
    const preferredDate = input.eventDate ? new Date(input.eventDate) : undefined;

    const enquiry = await prisma.$transaction(async (tx) => {
      const created = await tx.conciergeLead.create({
        data: {
          leadNumber,
          customerName,
          phone,
          phoneVerified,
          email: input.email?.toLowerCase().trim() || undefined,
          customerId: input.customerId,
          eventType: input.eventType as EventType | undefined,
          preferredDate: preferredDate instanceof Date && !Number.isNaN(preferredDate.getTime())
            ? preferredDate
            : undefined,
          guestCount: input.guestCount,
          budget: input.budget != null ? new Prisma.Decimal(input.budget) : undefined,
          preferredCity: preferredCity?.trim() || undefined,
          indoorOutdoor: input.indoorOutdoor,
          specialRequirements: input.specialRequirements?.trim() || undefined,
          source: 'CONTACT_VENUE',
          status: 'NEW',
        },
      });

      await tx.conciergeLeadStatusHistory.create({
        data: {
          leadId: created.id,
          fromStatus: null,
          toStatus: 'NEW',
          reason: phoneVerified
            ? 'Customer enquiry (phone verified)'
            : 'Customer enquiry (phone not verified yet)',
        },
      });

      await tx.conciergeLeadTimeline.create({
        data: {
          leadId: created.id,
          actorId: input.customerId ?? undefined,
          eventType: ConciergeTimelineEventType.LEAD_CREATED,
          title: 'Enquiry created from customer app',
          body: `Lead ${leadNumber} created from customer request${
            venueName ? ` for ${venueName}` : ''
          }. Phone ${phoneVerified ? 'verified' : 'not verified'}.`,
          metadata: { phoneVerified, businessId, venueId },
        },
      });

      await tx.enquiryAssignment.create({
        data: {
          enquiryId: created.id,
          businessId,
          venueId,
          role: 'PRIMARY',
          assignedById: input.customerId ?? undefined,
          notes: 'Customer selected this venue',
        },
      });

      await tx.conciergeLead.update({
        where: { id: created.id },
        data: { status: 'VENUE_SHORTLISTED' },
      });

      await tx.conciergeLeadStatusHistory.create({
        data: {
          leadId: created.id,
          fromStatus: 'NEW',
          toStatus: 'VENUE_SHORTLISTED',
          reason: 'Primary venue assigned from customer enquiry',
        },
      });

      return created;
    });

    await notificationService.notifyLeadExecutives({
      type: 'NEW_LEAD',
      title: phoneVerified ? 'New venue enquiry' : 'New venue enquiry (unverified phone)',
      message: `${enquiry.customerName} · ${preferredCity || 'City TBD'} · ${enquiry.leadNumber}`,
      data: {
        portal: 'concierge',
        conciergeLeadId: enquiry.id,
        leadId: enquiry.id,
        masterEnquiryId: enquiry.id,
        leadNumber: enquiry.leadNumber,
        phoneVerified,
      },
    });

    if (businessId) {
      await notificationService.notifyBusinessOperators(businessId, {
        type: 'NEW_LEAD',
        title: phoneVerified ? 'New enquiry' : 'New enquiry (unverified phone)',
        message: `${enquiry.customerName} · ${enquiry.leadNumber}`,
        data: {
          leadId: enquiry.id,
          enquiryId: enquiry.id,
          masterEnquiryId: enquiry.id,
          businessId,
          phoneVerified,
        },
      });
    }

    // WhatsApp: Lead Executives + Venue Owner (fire-and-forget)
    void notifyLeadCreatedWhatsApp({
      id: enquiry.id,
      leadNumber: enquiry.leadNumber,
      customerName: enquiry.customerName,
      phone: enquiry.phone,
      preferredCity: preferredCity ?? enquiry.preferredCity,
      budget: enquiry.budget,
      guestCount: enquiry.guestCount,
      eventType: enquiry.eventType,
      preferredDate: enquiry.preferredDate,
      phoneVerified,
      venueName,
    });

    if (businessId) {
      void notifyBusinessOwnerEnquiryWhatsApp({
        businessId,
        venueName,
        customerName: enquiry.customerName,
        customerPhone: enquiry.phone,
        eventType: enquiry.eventType,
        eventDate: enquiry.preferredDate,
        guests: enquiry.guestCount,
        budget: enquiry.budget != null ? Number(enquiry.budget) : null,
        leadNumber: enquiry.leadNumber,
        phoneVerified,
        conciergeLeadId: enquiry.id,
      });
    }

    return this.getOwnerEnquiry(enquiry.id);
  }

  /** Mark enquiry phone as verified after successful OTP. */
  async markPhoneVerified(enquiryId: string, phone: string, customerId?: string) {
    const normalized = phone.replace(/\D/g, '').slice(-10);
    const enquiry = await prisma.conciergeLead.findFirst({
      where: { id: enquiryId, deletedAt: null },
    });
    if (!enquiry) throw AppError.notFound('Enquiry not found');
    if (enquiry.phone.slice(-10) !== normalized) {
      throw AppError.badRequest('Phone does not match this enquiry');
    }
    if (enquiry.phoneVerified) {
      return this.getOwnerEnquiry(enquiryId);
    }

    await prisma.$transaction(async (tx) => {
      await tx.conciergeLead.update({
        where: { id: enquiryId },
        data: {
          phoneVerified: true,
          ...(customerId ? { customerId } : {}),
        },
      });
      await tx.conciergeLeadTimeline.create({
        data: {
          leadId: enquiryId,
          actorId: customerId,
          eventType: ConciergeTimelineEventType.CUSTOMER_RESPONDED,
          title: 'Phone verified via OTP',
          body: 'Customer verified WhatsApp number.',
          metadata: { phoneVerified: true },
        },
      });
      await tx.conciergeLeadAudit.create({
        data: {
          leadId: enquiryId,
          actorId: customerId,
          action: 'PHONE_VERIFIED',
          oldData: { phoneVerified: false },
          newData: { phoneVerified: true },
        },
      });
    });

    return this.getOwnerEnquiry(enquiryId);
  }

  async listOwnerEnquiries(
    ownerId: string,
    opts: { status?: string; q?: string; businessId?: string } = {},
  ) {
    const accessible = await getAccessibleBusinessIds(ownerId);
    const businessIds = opts.businessId
      ? accessible.includes(opts.businessId)
        ? [opts.businessId]
        : []
      : accessible;

    if (businessIds.length === 0) return [];

    const mappedStatus =
      opts.status === 'WON'
        ? 'BOOKING_CONFIRMED'
        : opts.status;

    const rows = await prisma.conciergeLead.findMany({
      where: {
        deletedAt: null,
        venueAssignments: { some: { businessId: { in: businessIds } } },
        ...(mappedStatus ? { status: mappedStatus as ConciergeLeadStatus } : {}),
        ...(opts.q
          ? {
              OR: [
                { customerName: { contains: opts.q, mode: 'insensitive' } },
                { phone: { contains: opts.q } },
                { email: { contains: opts.q, mode: 'insensitive' } },
                { leadNumber: { contains: opts.q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        venueAssignments: {
          where: { businessId: { in: businessIds } },
          include: {
            business: { select: { businessName: true } },
            venue: { select: { name: true } },
          },
        },
      },
    });

    return rows.map(toOwnerLeadShape);
  }

  async getOwnerEnquiry(enquiryId: string, ownerId?: string) {
    const enquiry = await prisma.conciergeLead.findFirst({
      where: { id: enquiryId, deletedAt: null },
      include: {
        venueAssignments: {
          include: {
            business: { select: { id: true, businessName: true } },
            venue: { select: { id: true, name: true, slug: true } },
          },
        },
        timeline: {
          orderBy: { createdAt: 'desc' },
          take: 50,
          include: { actor: { select: { id: true, firstName: true, lastName: true, role: true } } },
        },
        notes: {
          where: ownerId
            ? { visibility: { in: ['SHARED', 'OWNER_VISIBLE'] } }
            : undefined,
          orderBy: { createdAt: 'desc' },
          take: 50,
          include: { author: { select: { id: true, firstName: true, lastName: true, role: true } } },
        },
        statusHistory: {
          orderBy: { createdAt: 'desc' },
          take: 30,
          include: { changedBy: { select: { id: true, firstName: true, lastName: true, role: true } } },
        },
        followUps: {
          orderBy: { dueAt: 'asc' },
          take: 20,
          include: { assignee: { select: { id: true, firstName: true, lastName: true } } },
        },
        audits: {
          orderBy: { createdAt: 'desc' },
          take: 40,
          include: { actor: { select: { id: true, firstName: true, lastName: true, role: true } } },
        },
      },
    });
    if (!enquiry) throw AppError.notFound('Enquiry not found');

    if (ownerId) {
      const accessible = await getAccessibleBusinessIds(ownerId);
      const ok = enquiry.venueAssignments.some(
        (a) => a.businessId && accessible.includes(a.businessId),
      );
      if (!ok) throw AppError.notFound('Enquiry not found');
    }

    return {
      ...toOwnerLeadShape(enquiry),
      timeline: enquiry.timeline,
      notes: enquiry.notes,
      statusHistory: enquiry.statusHistory,
      followUps: enquiry.followUps,
      audits: enquiry.audits,
    };
  }

  async createOwnerWalkIn(
    ownerId: string,
    data: {
      firstName: string;
      lastName?: string;
      phone: string;
      email?: string;
      eventType?: string;
      eventDate?: string;
      guestCount?: number;
      budget?: number;
      notes?: string;
      businessId?: string;
      venueId?: string;
    },
  ) {
    const accessible = await getAccessibleBusinessIds(ownerId);
    if (data.businessId && !accessible.includes(data.businessId)) {
      throw AppError.notFound('Business not found');
    }
    const businessId = data.businessId ?? accessible[0];
    if (!businessId) throw AppError.badRequest('No business available');

    const customerName = [data.firstName, data.lastName].filter(Boolean).join(' ').trim();
    const leadNumber = generateConciergeLeadNumber();
    const preferredDate = data.eventDate ? new Date(data.eventDate) : undefined;

    const enquiry = await prisma.$transaction(async (tx) => {
      const created = await tx.conciergeLead.create({
        data: {
          leadNumber,
          customerName,
          phone: data.phone.replace(/\D/g, '').slice(-10),
          email: data.email?.toLowerCase().trim() || undefined,
          eventType: data.eventType as EventType | undefined,
          preferredDate:
            preferredDate instanceof Date && !Number.isNaN(preferredDate.getTime())
              ? preferredDate
              : undefined,
          guestCount: data.guestCount,
          budget: data.budget != null ? new Prisma.Decimal(data.budget) : undefined,
          specialRequirements: data.notes?.trim() || undefined,
          source: 'OTHER',
          status: 'NEW',
          currentAssigneeId: null,
        },
      });

      await tx.conciergeLeadStatusHistory.create({
        data: {
          leadId: created.id,
          fromStatus: null,
          toStatus: 'NEW',
          changedById: ownerId,
          reason: 'Walk-in created by venue owner',
        },
      });

      await tx.conciergeLeadTimeline.create({
        data: {
          leadId: created.id,
          actorId: ownerId,
          eventType: ConciergeTimelineEventType.LEAD_CREATED,
          title: 'Walk-in enquiry created',
          body: `Lead ${leadNumber} created by venue owner.`,
        },
      });

      let venueId = data.venueId ?? null;
      if (!venueId) {
        const v = await tx.venue.findFirst({
          where: { businessId, deletedAt: null },
          select: { id: true },
        });
        venueId = v?.id ?? null;
      }

      await tx.enquiryAssignment.create({
        data: {
          enquiryId: created.id,
          businessId,
          venueId,
          role: 'PRIMARY',
          assignedById: ownerId,
          notes: 'Owner walk-in',
        },
      });

      return created;
    });

    await notificationService.notifyLeadExecutives({
      type: 'NEW_LEAD',
      title: 'Owner walk-in enquiry',
      message: `${customerName} · ${enquiry.leadNumber}`,
      data: {
        portal: 'concierge',
        conciergeLeadId: enquiry.id,
        leadId: enquiry.id,
        masterEnquiryId: enquiry.id,
      },
    });

    void notifyLeadCreatedWhatsApp({
      id: enquiry.id,
      leadNumber: enquiry.leadNumber,
      customerName: enquiry.customerName,
      phone: enquiry.phone,
      budget: enquiry.budget,
      guestCount: enquiry.guestCount,
      eventType: enquiry.eventType,
      preferredDate: enquiry.preferredDate,
      phoneVerified: true,
    });

    return this.getOwnerEnquiry(enquiry.id, ownerId);
  }

  async updateOwnerEnquiry(
    ownerId: string,
    enquiryId: string,
    data: Partial<{
      status: string;
      notes: string;
      quotationAmount: number;
      followUpAt: string;
      lostReason: string;
      guestCount: number;
      budget: number;
    }>,
  ) {
    await this.getOwnerEnquiry(enquiryId, ownerId);

    if (data.status) {
      const status = mapOwnerStatusInput(data.status);
      await conciergeLeadService.updateStatus(
        ownerId,
        enquiryId,
        status,
        data.lostReason || data.notes,
      );
    }

    const patch: Prisma.ConciergeLeadUpdateInput = {};
    if (data.quotationAmount != null) patch.quotationAmount = new Prisma.Decimal(data.quotationAmount);
    if (data.followUpAt) patch.followUpAt = new Date(data.followUpAt);
    if (data.lostReason != null) patch.lostReason = data.lostReason;
    if (data.guestCount != null) patch.guestCount = data.guestCount;
    if (data.budget != null) patch.budget = new Prisma.Decimal(data.budget);
    if (data.notes != null) patch.specialRequirements = data.notes;

    if (Object.keys(patch).length > 0) {
      const before = await prisma.conciergeLead.findUniqueOrThrow({ where: { id: enquiryId } });
      await prisma.$transaction(async (tx) => {
        await tx.conciergeLead.update({ where: { id: enquiryId }, data: patch });
        await tx.conciergeLeadAudit.create({
          data: {
            leadId: enquiryId,
            actorId: ownerId,
            action: 'OWNER_FIELDS_UPDATED',
            oldData: {
              quotationAmount: before.quotationAmount,
              followUpAt: before.followUpAt,
              guestCount: before.guestCount,
              budget: before.budget,
              lostReason: before.lostReason,
            },
            newData: data,
          },
        });
        await tx.conciergeLeadTimeline.create({
          data: {
            leadId: enquiryId,
            actorId: ownerId,
            eventType: ConciergeTimelineEventType.REQUIREMENTS_UPDATED,
            title: 'Owner updated enquiry',
            metadata: data as Prisma.InputJsonValue,
          },
        });

        if (data.notes) {
          await tx.conciergeLeadNote.create({
            data: {
              leadId: enquiryId,
              authorId: ownerId,
              body: data.notes.trim(),
              visibility: 'SHARED',
            },
          });
        }
      });
    }

    return this.getOwnerEnquiry(enquiryId, ownerId);
  }

  async addNote(
    actorId: string,
    enquiryId: string,
    body: string,
    visibility: EnquiryNoteVisibility = 'SHARED',
    scope?: { assigneeId?: string },
  ) {
    return conciergeLeadService.addNote(
      actorId,
      enquiryId,
      { body, visibility } as never,
      scope,
    );
  }

  /**
   * Venue owner converts a lead on their Leads page into a real Booking.
   * The customer already agreed, so the booking is created as CONFIRMED
   * (owner approval is implicit) unless a status is passed explicitly.
   */
  async convertOwnerEnquiry(
    ownerId: string,
    enquiryId: string,
    data: {
      businessId?: string;
      venueId?: string;
      eventType?: string;
      eventDate: string;
      eventStartTime?: string;
      eventEndTime?: string;
      guestCount?: number;
      quotedAmount?: number;
      specialRequests?: string;
      internalNotes?: string;
    },
  ) {
    const accessible = await getAccessibleBusinessIds(ownerId);
    const lead = await prisma.conciergeLead.findFirst({
      where: {
        id: enquiryId,
        deletedAt: null,
        venueAssignments: { some: { businessId: { in: accessible } } },
      },
      include: { venueAssignments: true },
    });
    if (!lead) throw AppError.notFound('Lead not found');
    if (lead.convertedBookingId) {
      throw AppError.conflict('This lead already has a booking');
    }

    const businessId =
      data.businessId && accessible.includes(data.businessId)
        ? data.businessId
        : lead.venueAssignments.find(
            (a) => a.businessId && accessible.includes(a.businessId),
          )?.businessId;
    if (!businessId) {
      throw AppError.badRequest('This lead is not assigned to one of your venues');
    }

    const venueId =
      data.venueId ??
      lead.venueAssignments.find((a) => a.businessId === businessId)?.venueId ??
      undefined;

    const guestCount = data.guestCount ?? lead.guestCount ?? undefined;
    if (!guestCount) {
      throw AppError.badRequest('guestCount is required to create the booking');
    }

    const quotedAmount =
      data.quotedAmount ??
      (lead.quotationAmount != null ? Number(lead.quotationAmount) : undefined);

    return conciergeLeadService.convertToBooking(ownerId, enquiryId, {
      businessId,
      venueId,
      eventType: data.eventType as never,
      eventDate: data.eventDate,
      eventStartTime: data.eventStartTime,
      eventEndTime: data.eventEndTime,
      guestCount,
      quotedAmount,
      specialRequests: data.specialRequests,
      internalNotes:
        data.internalNotes?.trim() ||
        `Converted by venue owner from lead ${lead.leadNumber}`,
      bookingStatus: 'CONFIRMED',
    });
  }
}

export const masterEnquiryService = new MasterEnquiryService();

/** @deprecated Use masterEnquiryService — ConciergeLead is the MasterEnquiry SSOT. */
export const masterEnquiry = masterEnquiryService;
