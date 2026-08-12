import {
  BookingStatus,
  BusinessStatus,
  ConciergeAssignmentType,
  ConciergeFollowUpReason,
  ConciergeFollowUpStatus,
  ConciergeLeadStatus,
  ConciergeNegotiationEntryType,
  ConciergeRecommendationStatus,
  ConciergeSiteVisitStatus,
  ConciergeTaskType,
  ConciergeTimelineEventType,
  EventType,
  Prisma,
  TaskPriority,
  TaskStatus,
  UserRole,
  prisma,
  softDeleteData,
} from '@venue-manager/database';
import {
  calculateGST,
  generateBookingNumber,
  generateConciergeLeadNumber,
} from '@venue-manager/utils';
import type {
  ConvertConciergeLeadInput,
  CreateConciergeFollowUpInput,
  CreateConciergeLeadInput,
  CreateConciergeNegotiationLogInput,
  CreateConciergeNoteInput,
  CreateConciergeRecommendationInput,
  CreateConciergeSiteVisitInput,
  CreateConciergeTaskInput,
  ListConciergeLeadsQuery,
  SearchConciergeVenuesQuery,
  UpdateConciergeFollowUpInput,
  UpdateConciergeLeadInput,
  UpdateConciergeRecommendationInput,
  UpdateConciergeSiteVisitInput,
  UpdateConciergeTaskInput,
} from '@venue-manager/validation';
import bcrypt from 'bcryptjs';
import { config } from '../config';
import { AppError } from '../lib/errors';
import { logger } from '../lib/logger';
import { enqueueEmail } from '../jobs/queues';
import { auditService } from './audit.service';
import { notificationService } from './notification.service';
import {
  NotificationEvent,
  notifyBookingWhatsApp,
  notifyLeadAssignedWhatsApp,
  notifyLeadCreatedWhatsApp,
  notifyOwnerShortlistWhatsApp,
} from '../modules/notifications';
import { businessService } from './business.service';
import {
  rankBusinessesForLead,
  REQUIREMENTS_COMPLETENESS_GATE,
  suggestionGateMessage,
  type BusinessCandidate,
  type LeadRequirementInput,
} from './concierge-recommendation.engine';

const SALT_ROUNDS = 12;

function walkInEmail(phone: string, email?: string | null) {
  if (email?.trim()) return email.trim().toLowerCase();
  const digits = phone.replace(/\D/g, '').slice(-10) || String(Date.now());
  return `walkin.${digits}@venuemanager.local`;
}

/** Real customer emails only — skip synthetic walk-in addresses for outbound mail. */
function realCustomerEmail(email?: string | null): string | undefined {
  const value = email?.trim().toLowerCase();
  if (!value) return undefined;
  if (value.endsWith('@venuemanager.local')) return undefined;
  return value;
}

function splitCustomerName(fullName: string) {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: 'Guest', lastName: 'Customer' };
  if (parts.length === 1) return { firstName: parts[0]!, lastName: 'Customer' };
  return { firstName: parts[0]!, lastName: parts.slice(1).join(' ') };
}
const personSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
} as const;

const leadInclude = {
  currentAssignee: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      status: true,
      leadExecutiveProfile: {
        select: { city: true, isOnline: true },
      },
      employee: {
        select: { employeeCode: true },
      },
    },
  },
  customer: {
    select: { id: true, firstName: true, lastName: true, email: true, phone: true },
  },
  assignments: {
    where: { isCurrent: true },
    take: 1,
    include: {
      assignee: {
        select: { id: true, firstName: true, lastName: true, email: true },
      },
      assignedBy: {
        select: { id: true, firstName: true, lastName: true },
      },
    },
  },
} as const;

const detailInclude = {
  ...leadInclude,
  venueAssignments: {
    orderBy: { assignedAt: 'desc' as const },
    include: {
      business: { select: { id: true, businessName: true, slug: true } },
      venue: { select: { id: true, name: true, slug: true } },
      assignedBy: { select: { id: true, firstName: true, lastName: true } },
    },
  },
  assignments: {
    orderBy: { assignedAt: 'desc' as const },
    take: 10,
    include: {
      assignee: {
        select: { id: true, firstName: true, lastName: true, email: true },
      },
      assignedBy: {
        select: { id: true, firstName: true, lastName: true },
      },
    },
  },
  statusHistory: {
    orderBy: { createdAt: 'desc' as const },
    take: 30,
    include: {
      changedBy: { select: personSelect },
    },
  },
  timeline: {
    orderBy: { createdAt: 'desc' as const },
    take: 50,
    include: {
      actor: { select: personSelect },
    },
  },
  notes: {
    orderBy: { createdAt: 'desc' as const },
    take: 50,
    include: {
      author: { select: personSelect },
    },
  },
  followUps: {
    orderBy: [{ status: 'asc' as const }, { dueAt: 'asc' as const }],
    take: 50,
    include: {
      assignee: { select: personSelect },
    },
  },
  tasks: {
    where: { deletedAt: null },
    orderBy: [{ status: 'asc' as const }, { dueAt: 'asc' as const }],
    take: 50,
    include: {
      assignee: { select: personSelect },
    },
  },
  recommendations: {
    orderBy: [{ rank: 'asc' as const }, { createdAt: 'desc' as const }],
    take: 30,
    include: {
      recommendedBy: { select: personSelect },
      business: {
        select: {
          id: true,
          businessName: true,
          slug: true,
          city: true,
          basePrice: true,
          capacityMin: true,
          capacityMax: true,
          rating: true,
          type: true,
        },
      },
      venue: {
        select: { id: true, name: true, slug: true },
      },
    },
  },
  siteVisits: {
    orderBy: [{ scheduledAt: 'desc' as const }],
    take: 30,
    include: {
      createdBy: { select: personSelect },
      business: {
        select: { id: true, businessName: true, slug: true, city: true },
      },
      venue: { select: { id: true, name: true, slug: true } },
      recommendation: {
        select: {
          id: true,
          business: { select: { id: true, businessName: true } },
        },
      },
    },
  },
  negotiationLogs: {
    orderBy: { createdAt: 'desc' as const },
    take: 40,
    include: {
      actor: { select: personSelect },
      business: {
        select: { id: true, businessName: true, slug: true },
      },
      recommendation: {
        select: {
          id: true,
          business: { select: { id: true, businessName: true } },
        },
      },
    },
  },
  convertedBooking: {
    select: {
      id: true,
      bookingNumber: true,
      status: true,
      totalAmount: true,
      eventDate: true,
      guestCount: true,
      businessId: true,
      business: { select: { id: true, businessName: true, slug: true } },
    },
  },
};

function parseOptionalDate(value?: string | null): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw AppError.badRequest('Invalid date');
  return d;
}

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfToday() {
  const d = new Date();
  d.setHours(23, 59, 59, 999);
  return d;
}

async function assertLeadExecutive(assigneeId: string) {
  const user = await prisma.user.findFirst({
    where: {
      id: assigneeId,
      role: UserRole.LEAD_EXECUTIVE,
      deletedAt: null,
      status: 'ACTIVE',
    },
    include: { leadExecutiveProfile: true },
  });
  if (!user || user.leadExecutiveProfile?.status !== 'ACTIVE') {
    throw AppError.badRequest('Assignee must be an active Lead Executive');
  }
  return user;
}

const REQUIREMENT_TRACK_KEYS = [
  'customerName',
  'phone',
  'email',
  'preferredContactTime',
  'eventType',
  'budget',
  'budgetMin',
  'budgetMax',
  'guestCount',
  'preferredCity',
  'preferredLocality',
  'preferredDate',
  'dateFlexible',
  'indoorOutdoor',
  'venueTypePreference',
  'foodPreference',
  'decorationRequired',
  'photographyRequired',
  'entertainmentRequired',
  'parkingRequired',
  'roomsRequired',
  'roomsCount',
  'accommodationRequired',
  'specialRequirements',
  'additionalNotes',
  'source',
  'lostReason',
] as const;

type RequirementSnapshot = {
  eventType?: string | null;
  preferredCity?: string | null;
  preferredDate?: Date | string | null;
  dateFlexible?: boolean | null;
  guestCount?: number | null;
  budget?: unknown;
  budgetMin?: unknown;
  budgetMax?: unknown;
  indoorOutdoor?: string | null;
  decorationRequired?: boolean | null;
  photographyRequired?: boolean | null;
  entertainmentRequired?: boolean | null;
  parkingRequired?: boolean | null;
  roomsRequired?: boolean | null;
  accommodationRequired?: boolean | null;
  venueTypePreference?: string | null;
  foodPreference?: string | null;
};

function serializeFieldValue(value: unknown): string | null {
  if (value === undefined || value === null || value === '') return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'object' && value !== null && 'toString' in value) {
    return String(value);
  }
  return String(value);
}

function computeRequirementsCompleteness(lead: RequirementSnapshot): number {
  const checks: boolean[] = [
    Boolean(lead.eventType),
    Boolean(lead.preferredCity?.trim()),
    Boolean(lead.dateFlexible) || Boolean(lead.preferredDate),
    lead.guestCount != null && Number(lead.guestCount) > 0,
    lead.budgetMin != null || lead.budgetMax != null || lead.budget != null,
    Boolean(lead.indoorOutdoor),
    Boolean(lead.venueTypePreference?.trim()) || Boolean(lead.foodPreference?.trim()),
    lead.decorationRequired != null ||
      lead.photographyRequired != null ||
      lead.entertainmentRequired != null ||
      lead.parkingRequired != null ||
      lead.roomsRequired != null ||
      lead.accommodationRequired != null,
  ];
  const score = Math.round((checks.filter(Boolean).length / checks.length) * 100);
  return Math.min(100, Math.max(0, score));
}

function toOptionalDecimal(value: number | null | undefined) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  return new Prisma.Decimal(value);
}

export class ConciergeLeadService {
  async create(actorId: string, data: CreateConciergeLeadInput) {
    const preferredDate = parseOptionalDate(data.preferredDate);
    const leadNumber = generateConciergeLeadNumber();

    const lead = await prisma.$transaction(async (tx) => {
      const created = await tx.conciergeLead.create({
        data: {
          leadNumber,
          customerName: data.customerName.trim(),
          phone: data.phone.trim(),
          email: data.email?.toLowerCase().trim() || undefined,
          preferredContactTime: data.preferredContactTime?.trim() || undefined,
          eventType: data.eventType,
          budget: data.budget != null ? new Prisma.Decimal(data.budget) : undefined,
          budgetMin: data.budgetMin != null ? new Prisma.Decimal(data.budgetMin) : undefined,
          budgetMax: data.budgetMax != null ? new Prisma.Decimal(data.budgetMax) : undefined,
          guestCount: data.guestCount,
          preferredCity: data.preferredCity?.trim() || undefined,
          preferredLocality: data.preferredLocality?.trim() || undefined,
          preferredDate: preferredDate instanceof Date ? preferredDate : undefined,
          dateFlexible: data.dateFlexible ?? false,
          indoorOutdoor: data.indoorOutdoor,
          venueTypePreference: data.venueTypePreference?.trim() || undefined,
          foodPreference: data.foodPreference?.trim() || undefined,
          decorationRequired: data.decorationRequired,
          photographyRequired: data.photographyRequired,
          entertainmentRequired: data.entertainmentRequired,
          parkingRequired: data.parkingRequired,
          roomsRequired: data.roomsRequired,
          roomsCount: data.roomsCount,
          accommodationRequired: data.accommodationRequired,
          specialRequirements: data.specialRequirements?.trim() || undefined,
          additionalNotes: data.additionalNotes?.trim() || undefined,
          source: data.source ?? 'OTHER',
          customerId: data.customerId,
          status: 'NEW',
          currentAssigneeId: null,
          requirementsCompleteness: computeRequirementsCompleteness({
            eventType: data.eventType,
            preferredCity: data.preferredCity,
            preferredDate: preferredDate instanceof Date ? preferredDate : null,
            dateFlexible: data.dateFlexible ?? false,
            guestCount: data.guestCount,
            budget: data.budget,
            budgetMin: data.budgetMin,
            budgetMax: data.budgetMax,
            indoorOutdoor: data.indoorOutdoor,
            decorationRequired: data.decorationRequired,
            photographyRequired: data.photographyRequired,
            entertainmentRequired: data.entertainmentRequired,
            parkingRequired: data.parkingRequired,
            roomsRequired: data.roomsRequired,
            accommodationRequired: data.accommodationRequired,
            venueTypePreference: data.venueTypePreference,
            foodPreference: data.foodPreference,
          }),
        },
      });

      await tx.conciergeLeadStatusHistory.create({
        data: {
          leadId: created.id,
          fromStatus: null,
          toStatus: 'NEW',
          changedById: actorId,
          reason: 'Lead created — notified all Lead Executives',
        },
      });

      await tx.conciergeLeadTimeline.create({
        data: {
          leadId: created.id,
          actorId,
          eventType: ConciergeTimelineEventType.LEAD_CREATED,
          title: 'Lead created',
          body: `Lead ${leadNumber} created from ${created.source}. All Lead Executives notified.`,
        },
      });

      await tx.conciergeLeadAudit.create({
        data: {
          leadId: created.id,
          actorId,
          action: 'LEAD_CREATED',
          newData: {
            leadNumber,
            status: 'NEW',
            notified: 'ALL_LEAD_EXECUTIVES',
          },
        },
      });

      return created;
    });

    await notificationService.notifyLeadExecutives({
      type: 'NEW_LEAD',
      title: 'New concierge lead',
      message: `${lead.customerName} · ${lead.preferredCity || 'City TBD'} · ${lead.leadNumber}`,
      data: {
        portal: 'concierge',
        conciergeLeadId: lead.id,
        leadId: lead.id,
        leadNumber: lead.leadNumber,
      },
    });

    void notifyLeadCreatedWhatsApp(lead);

    await auditService.log({
      userId: actorId,
      action: 'CONCIERGE_LEAD_CREATED',
      entity: 'ConciergeLead',
      entityId: lead.id,
      newData: { leadNumber: lead.leadNumber, status: lead.status },
    });

    return this.getById(lead.id);
  }

  async list(
    query: ListConciergeLeadsQuery,
    scope?: { assigneeId?: string; assignedOnly?: boolean; includePool?: boolean },
  ) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 25;
    const where: Prisma.ConciergeLeadWhereInput = {
      deletedAt: null,
    };

    if (scope?.includePool && scope.assigneeId) {
      // Own claimed leads + unassigned pool (available to claim).
      // Customer Check Availability enquiries may already be VENUE_SHORTLISTED.
      where.OR = [
        { currentAssigneeId: scope.assigneeId },
        {
          currentAssigneeId: null,
          status: { notIn: ['LOST', 'CANCELLED', 'SPAM', 'BOOKING_CONFIRMED'] },
        },
      ];
      if (query.status) {
        where.AND = [{ status: query.status }];
      }
    } else if (scope?.assigneeId) {
      where.currentAssigneeId = scope.assigneeId;
      if (query.status) where.status = query.status;
    } else if (scope?.assignedOnly) {
      where.currentAssigneeId = { not: null };
      if (query.status) where.status = query.status;
    } else if (query.unassigned === 'true') {
      where.currentAssigneeId = null;
      if (query.status) where.status = query.status;
    } else if (query.assigneeId) {
      where.currentAssigneeId = query.assigneeId;
      if (query.status) where.status = query.status;
    } else if (query.status) {
      where.status = query.status;
    }

    if (query.source) where.source = query.source;
    if (query.city) {
      where.preferredCity = { contains: query.city, mode: 'insensitive' };
    }
    if (query.q?.trim()) {
      const q = query.q.trim();
      const textFilter: Prisma.ConciergeLeadWhereInput = {
        OR: [
          { customerName: { contains: q, mode: 'insensitive' } },
          { phone: { contains: q } },
          { email: { contains: q, mode: 'insensitive' } },
          { leadNumber: { contains: q, mode: 'insensitive' } },
          { preferredCity: { contains: q, mode: 'insensitive' } },
        ],
      };
      where.AND = [...(Array.isArray(where.AND) ? where.AND : where.AND ? [where.AND] : []), textFilter];
    }

    const [total, items] = await Promise.all([
      prisma.conciergeLead.count({ where }),
      prisma.conciergeLead.findMany({
        where,
        include: leadInclude,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      items,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    };
  }

  async claim(executiveId: string, leadId: string) {
    await assertLeadExecutive(executiveId);

    await prisma.$transaction(async (tx) => {
      const existing = await tx.conciergeLead.findFirst({
        where: { id: leadId, deletedAt: null },
      });
      if (!existing) throw AppError.notFound('Concierge lead not found');
      if (existing.currentAssigneeId === executiveId) return;
      if (existing.currentAssigneeId) {
        throw AppError.conflict('This lead was already claimed by another executive');
      }

      // Atomic claim — only succeeds if still unassigned (prevents race)
      const locked = await tx.conciergeLead.updateMany({
        where: { id: leadId, deletedAt: null, currentAssigneeId: null },
        data: {
          currentAssigneeId: executiveId,
          status: existing.status === 'NEW' ? 'ASSIGNED' : existing.status,
        },
      });
      if (locked.count === 0) {
        throw AppError.conflict('This lead was already claimed by another executive');
      }

      await tx.conciergeLeadAssignment.updateMany({
        where: { leadId, isCurrent: true },
        data: { isCurrent: false, unassignedAt: new Date() },
      });

      await tx.conciergeLeadAssignment.create({
        data: {
          leadId,
          assigneeId: executiveId,
          assignedById: executiveId,
          type: ConciergeAssignmentType.MANUAL,
          isCurrent: true,
          notes: 'Claimed from shared pool',
        },
      });

      if (existing.status === 'NEW') {
        await tx.conciergeLeadStatusHistory.create({
          data: {
            leadId,
            fromStatus: existing.status,
            toStatus: 'ASSIGNED',
            changedById: executiveId,
            reason: 'Claimed from shared pool',
          },
        });
      }

      await tx.conciergeLeadTimeline.create({
        data: {
          leadId,
          actorId: executiveId,
          eventType: ConciergeTimelineEventType.ASSIGNED,
          title: 'Lead claimed',
          body: 'Claimed from shared pool',
          metadata: { toAssigneeId: executiveId, type: ConciergeAssignmentType.MANUAL },
        },
      });

      await tx.conciergeLeadAudit.create({
        data: {
          leadId,
          actorId: executiveId,
          action: 'LEAD_CLAIMED',
          oldData: { assigneeId: null },
          newData: { assigneeId: executiveId },
        },
      });
    });

    await auditService.log({
      userId: executiveId,
      action: 'CONCIERGE_LEAD_CLAIMED',
      entity: 'ConciergeLead',
      entityId: leadId,
      newData: { assigneeId: executiveId },
    });

    return this.getById(leadId, { assigneeId: executiveId });
  }

  async getById(id: string, scope?: { assigneeId?: string; allowPool?: boolean }) {
    const where: Prisma.ConciergeLeadWhereInput = {
      id,
      deletedAt: null,
    };
    if (scope?.assigneeId && scope.allowPool) {
      // Own claimed leads + any unassigned pool lead (claimable), including
      // customer venue enquiries that may already be VENUE_SHORTLISTED.
      where.OR = [
        { currentAssigneeId: scope.assigneeId },
        {
          currentAssigneeId: null,
          status: { notIn: ['LOST', 'CANCELLED', 'SPAM', 'BOOKING_CONFIRMED'] },
        },
      ];
    } else if (scope?.assigneeId) {
      where.currentAssigneeId = scope.assigneeId;
    }

    const lead = await prisma.conciergeLead.findFirst({
      where,
      include: detailInclude,
    });
    if (!lead) throw AppError.notFound('Concierge lead not found');
    return lead;
  }

  private async requireLead(
    id: string,
    scope?: { assigneeId?: string; allowPool?: boolean },
  ) {
    const where: Prisma.ConciergeLeadWhereInput = { id, deletedAt: null };
    if (scope?.assigneeId && scope.allowPool) {
      where.OR = [
        { currentAssigneeId: scope.assigneeId },
        {
          currentAssigneeId: null,
          status: { notIn: ['LOST', 'CANCELLED', 'SPAM', 'BOOKING_CONFIRMED'] },
        },
      ];
    } else if (scope?.assigneeId) {
      where.currentAssigneeId = scope.assigneeId;
    }
    const lead = await prisma.conciergeLead.findFirst({ where });
    if (!lead) throw AppError.notFound('Concierge lead not found');
    return lead;
  }

  private async requireOwnedLead(id: string, scope?: { assigneeId?: string }) {
    const lead = await this.requireLead(id, scope);
    if (scope?.assigneeId && lead.currentAssigneeId !== scope.assigneeId) {
      throw AppError.forbidden('Claim this lead before adding activity');
    }
    return lead;
  }

  async addNote(
    actorId: string,
    leadId: string,
    data: CreateConciergeNoteInput,
    scope?: { assigneeId?: string },
  ) {
    await this.requireOwnedLead(leadId, scope);
    const visibility = data.visibility ?? 'SHARED';
    const note = await prisma.$transaction(async (tx) => {
      const created = await tx.conciergeLeadNote.create({
        data: {
          leadId,
          authorId: actorId,
          body: data.body.trim(),
          visibility,
        },
        include: { author: { select: personSelect } },
      });
      await tx.conciergeLeadTimeline.create({
        data: {
          leadId,
          actorId,
          eventType: ConciergeTimelineEventType.NOTE_ADDED,
          title: 'Note added',
          body: data.body.trim().slice(0, 280),
          metadata: { visibility },
        },
      });
      await tx.conciergeLeadAudit.create({
        data: {
          leadId,
          actorId,
          action: 'NOTE_ADDED',
          newData: { body: data.body.trim().slice(0, 500), visibility },
        },
      });
      return created;
    });
    return note;
  }

  async addFollowUp(
    actorId: string,
    leadId: string,
    data: CreateConciergeFollowUpInput,
    scope?: { assigneeId?: string },
  ) {
    const lead = await this.requireOwnedLead(leadId, scope);
    const dueAt = parseOptionalDate(data.dueAt);
    if (!dueAt) throw AppError.badRequest('dueAt is required');
    // Lead executives can only schedule follow-ups for themselves on their leads
    const assigneeId = scope?.assigneeId || data.assigneeId || lead.currentAssigneeId;
    if (!assigneeId) {
      throw AppError.badRequest('assigneeId is required when the lead is unclaimed');
    }
    if (scope?.assigneeId && assigneeId !== scope.assigneeId) {
      throw AppError.forbidden('You can only manage follow-ups on your own claimed leads');
    }
    await assertLeadExecutive(assigneeId);

    const followUp = await prisma.$transaction(async (tx) => {
      const created = await tx.conciergeLeadFollowUp.create({
        data: {
          leadId,
          assigneeId,
          dueAt,
          reason: (data.reason as ConciergeFollowUpReason | undefined) || undefined,
          notes: data.notes?.trim() || undefined,
        },
        include: { assignee: { select: personSelect } },
      });
      await tx.conciergeLeadTimeline.create({
        data: {
          leadId,
          actorId,
          eventType: ConciergeTimelineEventType.FOLLOW_UP_SCHEDULED,
          title: data.reason
            ? `Follow-up scheduled · ${String(data.reason).replace(/_/g, ' ').toLowerCase()}`
            : 'Follow-up scheduled',
          body: data.notes?.trim() || undefined,
          metadata: {
            followUpId: created.id,
            dueAt: dueAt.toISOString(),
            reason: data.reason ?? null,
          },
        },
      });
      return created;
    });
    return followUp;
  }

  async updateFollowUp(
    actorId: string,
    leadId: string,
    followUpId: string,
    data: UpdateConciergeFollowUpInput,
    scope?: { assigneeId?: string },
  ) {
    await this.requireOwnedLead(leadId, scope);
    const existing = await prisma.conciergeLeadFollowUp.findFirst({
      where: { id: followUpId, leadId },
    });
    if (!existing) throw AppError.notFound('Follow-up not found');

    const dueAt = parseOptionalDate(data.dueAt);
    const nextStatus = data.status as ConciergeFollowUpStatus | undefined;
    const completed =
      nextStatus === 'COMPLETED' || nextStatus === 'CANCELLED' || nextStatus === 'MISSED';

    const followUp = await prisma.$transaction(async (tx) => {
      const updated = await tx.conciergeLeadFollowUp.update({
        where: { id: followUpId },
        data: {
          ...(nextStatus ? { status: nextStatus } : {}),
          ...(dueAt !== undefined ? { dueAt: dueAt ?? existing.dueAt } : {}),
          ...(data.reason !== undefined
            ? { reason: (data.reason as ConciergeFollowUpReason | null) || null }
            : {}),
          ...(data.notes !== undefined ? { notes: data.notes?.trim() || null } : {}),
          ...(completed && !existing.completedAt ? { completedAt: new Date() } : {}),
          ...(nextStatus === 'PENDING' ? { completedAt: null } : {}),
        },
        include: { assignee: { select: personSelect } },
      });

      if (nextStatus && nextStatus !== existing.status) {
        await tx.conciergeLeadTimeline.create({
          data: {
            leadId,
            actorId,
            eventType:
              nextStatus === 'COMPLETED'
                ? ConciergeTimelineEventType.FOLLOW_UP_DONE
                : ConciergeTimelineEventType.FOLLOW_UP_SCHEDULED,
            title: `Follow-up ${nextStatus.toLowerCase()}`,
            metadata: { followUpId, from: existing.status, to: nextStatus },
          },
        });
      }
      return updated;
    });
    return followUp;
  }

  async addTask(
    actorId: string,
    leadId: string,
    data: CreateConciergeTaskInput,
    scope?: { assigneeId?: string },
  ) {
    const lead = await this.requireOwnedLead(leadId, scope);
    // Lead executives can only create tasks for themselves on their leads
    const assigneeId = scope?.assigneeId || data.assigneeId || lead.currentAssigneeId;
    if (!assigneeId) {
      throw AppError.badRequest('assigneeId is required when the lead is unclaimed');
    }
    if (scope?.assigneeId && assigneeId !== scope.assigneeId) {
      throw AppError.forbidden('You can only manage tasks on your own claimed leads');
    }
    await assertLeadExecutive(assigneeId);
    const dueAt = parseOptionalDate(data.dueAt);

    const task = await prisma.$transaction(async (tx) => {
      const created = await tx.conciergeLeadTask.create({
        data: {
          leadId,
          assigneeId,
          title: data.title.trim(),
          type: (data.type as ConciergeTaskType | undefined) ?? ConciergeTaskType.OTHER,
          description: data.description?.trim() || undefined,
          priority: (data.priority as TaskPriority | undefined) ?? TaskPriority.MEDIUM,
          dueAt: dueAt ?? undefined,
        },
        include: { assignee: { select: personSelect } },
      });
      await tx.conciergeLeadTimeline.create({
        data: {
          leadId,
          actorId,
          eventType: ConciergeTimelineEventType.TASK_CREATED,
          title: `Task created: ${created.title}`,
          body: data.description?.trim() || undefined,
          metadata: { taskId: created.id, type: created.type },
        },
      });
      return created;
    });
    return task;
  }

  async updateTask(
    actorId: string,
    leadId: string,
    taskId: string,
    data: UpdateConciergeTaskInput,
    scope?: { assigneeId?: string },
  ) {
    await this.requireOwnedLead(leadId, scope);
    const existing = await prisma.conciergeLeadTask.findFirst({
      where: { id: taskId, leadId, deletedAt: null },
    });
    if (!existing) throw AppError.notFound('Task not found');

    const dueAt = parseOptionalDate(data.dueAt);
    const nextStatus = data.status as TaskStatus | undefined;

    const task = await prisma.$transaction(async (tx) => {
      const updated = await tx.conciergeLeadTask.update({
        where: { id: taskId },
        data: {
          ...(data.title !== undefined ? { title: data.title.trim() } : {}),
          ...(data.type !== undefined ? { type: data.type as ConciergeTaskType } : {}),
          ...(data.description !== undefined
            ? { description: data.description?.trim() || null }
            : {}),
          ...(nextStatus ? { status: nextStatus } : {}),
          ...(data.priority !== undefined
            ? { priority: data.priority as TaskPriority }
            : {}),
          ...(dueAt !== undefined ? { dueAt } : {}),
          ...(nextStatus === 'COMPLETED' && !existing.completedAt
            ? { completedAt: new Date() }
            : {}),
          ...(nextStatus && nextStatus !== 'COMPLETED' ? { completedAt: null } : {}),
        },
        include: { assignee: { select: personSelect } },
      });

      if (nextStatus && nextStatus !== existing.status) {
        await tx.conciergeLeadTimeline.create({
          data: {
            leadId,
            actorId,
            eventType:
              nextStatus === 'COMPLETED'
                ? ConciergeTimelineEventType.TASK_COMPLETED
                : ConciergeTimelineEventType.TASK_CREATED,
            title:
              nextStatus === 'COMPLETED'
                ? `Task completed: ${updated.title}`
                : `Task updated: ${updated.title}`,
            metadata: { taskId, from: existing.status, to: nextStatus },
          },
        });
      }
      return updated;
    });
    return task;
  }

  private async resolveVenueRefs(params: {
    leadId: string;
    recommendationId?: string;
    businessId?: string;
    venueId?: string;
  }) {
    let businessId = params.businessId;
    let venueId = params.venueId;
    let recommendationId = params.recommendationId;

    if (recommendationId) {
      const rec = await prisma.conciergeLeadRecommendation.findFirst({
        where: { id: recommendationId, leadId: params.leadId },
      });
      if (!rec) throw AppError.notFound('Recommendation not found');
      businessId = businessId || rec.businessId || undefined;
      venueId = venueId || rec.venueId || undefined;
    }

    if (businessId) {
      const business = await prisma.business.findFirst({
        where: { id: businessId, deletedAt: null },
        select: { id: true },
      });
      if (!business) throw AppError.notFound('Business not found');
    }

    if (venueId) {
      const venue = await prisma.venue.findFirst({
        where: {
          id: venueId,
          deletedAt: null,
          ...(businessId ? { businessId } : {}),
        },
        select: { id: true, businessId: true },
      });
      if (!venue) throw AppError.badRequest('Venue not found for this business');
      if (!businessId && venue.businessId) businessId = venue.businessId;
    }

    return { businessId, venueId, recommendationId };
  }

  async addSiteVisit(
    actorId: string,
    leadId: string,
    data: CreateConciergeSiteVisitInput,
    scope?: { assigneeId?: string },
  ) {
    await this.requireOwnedLead(leadId, scope);
    const scheduledAt = parseOptionalDate(data.scheduledAt);
    if (!scheduledAt) throw AppError.badRequest('scheduledAt is required');

    const refs = await this.resolveVenueRefs({
      leadId,
      recommendationId: data.recommendationId,
      businessId: data.businessId,
      venueId: data.venueId,
    });

    const visit = await prisma.$transaction(async (tx) => {
      const created = await tx.conciergeLeadSiteVisit.create({
        data: {
          leadId,
          createdById: actorId,
          scheduledAt,
          businessId: refs.businessId,
          venueId: refs.venueId,
          recommendationId: refs.recommendationId,
          locationNotes: data.locationNotes?.trim() || undefined,
          attendeeNotes: data.attendeeNotes?.trim() || undefined,
        },
        include: {
          createdBy: { select: personSelect },
          business: { select: { id: true, businessName: true, slug: true, city: true } },
          venue: { select: { id: true, name: true, slug: true } },
        },
      });

      await tx.conciergeLeadTimeline.create({
        data: {
          leadId,
          actorId,
          eventType: ConciergeTimelineEventType.SITE_VISIT_SCHEDULED,
          title: 'Site visit scheduled',
          body: created.business?.businessName
            ? `${created.business.businessName} · ${scheduledAt.toLocaleString('en-IN')}`
            : scheduledAt.toLocaleString('en-IN'),
          metadata: {
            siteVisitId: created.id,
            scheduledAt: scheduledAt.toISOString(),
            businessId: refs.businessId ?? null,
            recommendationId: refs.recommendationId ?? null,
          },
        },
      });

      return created;
    });

    return visit;
  }

  async updateSiteVisit(
    actorId: string,
    leadId: string,
    siteVisitId: string,
    data: UpdateConciergeSiteVisitInput,
    scope?: { assigneeId?: string },
  ) {
    await this.requireOwnedLead(leadId, scope);
    const existing = await prisma.conciergeLeadSiteVisit.findFirst({
      where: { id: siteVisitId, leadId },
    });
    if (!existing) throw AppError.notFound('Site visit not found');

    const scheduledAt = parseOptionalDate(data.scheduledAt);
    const nextStatus = data.status as ConciergeSiteVisitStatus | undefined;
    const terminal =
      nextStatus === 'COMPLETED' || nextStatus === 'CANCELLED' || nextStatus === 'NO_SHOW';

    const visit = await prisma.$transaction(async (tx) => {
      const updated = await tx.conciergeLeadSiteVisit.update({
        where: { id: siteVisitId },
        data: {
          ...(scheduledAt !== undefined ? { scheduledAt: scheduledAt ?? existing.scheduledAt } : {}),
          ...(nextStatus ? { status: nextStatus } : {}),
          ...(data.locationNotes !== undefined
            ? { locationNotes: data.locationNotes?.trim() || null }
            : {}),
          ...(data.attendeeNotes !== undefined
            ? { attendeeNotes: data.attendeeNotes?.trim() || null }
            : {}),
          ...(data.outcomeNotes !== undefined
            ? { outcomeNotes: data.outcomeNotes?.trim() || null }
            : {}),
          ...(terminal && !existing.completedAt ? { completedAt: new Date() } : {}),
          ...(nextStatus === 'SCHEDULED' ? { completedAt: null } : {}),
        },
        include: {
          createdBy: { select: personSelect },
          business: { select: { id: true, businessName: true, slug: true, city: true } },
          venue: { select: { id: true, name: true, slug: true } },
        },
      });

      if (nextStatus && nextStatus !== existing.status) {
        const eventType =
          nextStatus === 'COMPLETED'
            ? ConciergeTimelineEventType.SITE_VISIT_COMPLETED
            : nextStatus === 'CANCELLED' || nextStatus === 'NO_SHOW'
              ? ConciergeTimelineEventType.SITE_VISIT_CANCELLED
              : ConciergeTimelineEventType.SITE_VISIT_SCHEDULED;

        await tx.conciergeLeadTimeline.create({
          data: {
            leadId,
            actorId,
            eventType,
            title: `Site visit ${nextStatus.toLowerCase().replace(/_/g, ' ')}`,
            body: data.outcomeNotes?.trim() || undefined,
            metadata: {
              siteVisitId,
              from: existing.status,
              to: nextStatus,
            },
          },
        });
      }

      return updated;
    });

    return visit;
  }

  async addNegotiationLog(
    actorId: string,
    leadId: string,
    data: CreateConciergeNegotiationLogInput,
    scope?: { assigneeId?: string },
  ) {
    const lead = await this.requireOwnedLead(leadId, scope);
    const refs = await this.resolveVenueRefs({
      leadId,
      recommendationId: data.recommendationId,
      businessId: data.businessId,
      venueId: data.venueId,
    });

    const entryType =
      (data.entryType as ConciergeNegotiationEntryType | undefined) ||
      ConciergeNegotiationEntryType.NOTE;
    const startNegotiation = lead.status !== 'NEGOTIATION' && lead.status !== 'BOOKING_CONFIRMED';

    const entry = await prisma.$transaction(async (tx) => {
      const created = await tx.conciergeLeadNegotiationLog.create({
        data: {
          leadId,
          actorId,
          entryType,
          summary: data.summary.trim(),
          details: data.details?.trim() || undefined,
          amount: data.amount,
          currency: data.currency?.trim() || 'INR',
          businessId: refs.businessId,
          venueId: refs.venueId,
          recommendationId: refs.recommendationId,
        },
        include: {
          actor: { select: personSelect },
          business: { select: { id: true, businessName: true, slug: true } },
        },
      });

      if (startNegotiation) {
        await tx.conciergeLead.update({
          where: { id: leadId },
          data: { status: 'NEGOTIATION' },
        });
        await tx.conciergeLeadStatusHistory.create({
          data: {
            leadId,
            fromStatus: lead.status,
            toStatus: 'NEGOTIATION',
            changedById: actorId,
            reason: 'Negotiation log started',
          },
        });
        await tx.conciergeLeadTimeline.create({
          data: {
            leadId,
            actorId,
            eventType: ConciergeTimelineEventType.NEGOTIATION_STARTED,
            title: 'Negotiation started',
            body: created.summary,
            metadata: { negotiationLogId: created.id, from: lead.status },
          },
        });
      }

      const priceEvent =
        entryType === 'PRICE_UPDATE' ||
        entryType === 'OFFER' ||
        entryType === 'COUNTER' ||
        entryType === 'CONCESSION';

      await tx.conciergeLeadTimeline.create({
        data: {
          leadId,
          actorId,
          eventType: priceEvent
            ? ConciergeTimelineEventType.VENUE_UPDATED_PRICING
            : ConciergeTimelineEventType.NEGOTIATION_LOGGED,
          title: `Negotiation · ${entryType.toLowerCase().replace(/_/g, ' ')}`,
          body:
            data.amount != null
              ? `${created.summary} · ₹${Number(data.amount).toLocaleString('en-IN')}`
              : created.summary,
          metadata: {
            negotiationLogId: created.id,
            entryType,
            amount: data.amount ?? null,
            businessId: refs.businessId ?? null,
            recommendationId: refs.recommendationId ?? null,
          },
        },
      });

      return created;
    });

    return entry;
  }

  async searchVenues(query: SearchConciergeVenuesQuery) {
    return businessService.searchPublic({
      city: query.city,
      query: query.query,
      minCapacity: query.minCapacity,
      maxPrice: query.maxPrice,
      page: query.page ?? 1,
      limit: query.limit ?? 12,
    });
  }

  private assertRequirementsGate(lead: {
    preferredCity?: string | null;
    guestCount?: number | null;
    budget?: unknown;
    budgetMin?: unknown;
    budgetMax?: unknown;
    eventType?: string | null;
    requirementsCompleteness?: number | null;
    requirementsCapturedAt?: Date | null;
  }) {
    const message = suggestionGateMessage(lead);
    if (message) {
      throw AppError.badRequest(message);
    }
  }

  private businessSuggestSelect = {
    id: true,
    businessName: true,
    slug: true,
    city: true,
    address: true,
    description: true,
    shortDescription: true,
    capacityMin: true,
    capacityMax: true,
    basePrice: true,
    rating: true,
    isFeatured: true,
    venueType: true,
    amenities: true,
    indoorOutdoor: true,
    foodOptions: true,
    parkingAvailable: true,
    parkingCapacity: true,
    roomsAvailable: true,
    roomsCount: true,
    avFeatures: true,
    styleTags: true,
    type: true,
    images: { orderBy: { sortOrder: 'asc' as const }, take: 1 },
  };

  private async loadMatchCandidatePool(
    requirements: {
      preferredCity?: string | null;
      guestCount?: number | null;
      preferredDate?: Date | string | null;
    },
  ): Promise<{
    pool: BusinessCandidate[];
    matchMode: 'exact' | 'contains' | 'all';
  }> {
    const city = requirements.preferredCity?.trim() || '';
    let matchMode: 'exact' | 'contains' | 'all' = 'exact';

    let pool = city
      ? await prisma.business.findMany({
          where: {
            status: BusinessStatus.APPROVED,
            deletedAt: null,
            city: { equals: city, mode: 'insensitive' },
            ...(requirements.guestCount != null && requirements.guestCount > 0
              ? { capacityMax: { gte: requirements.guestCount } }
              : {}),
          },
          take: 80,
          orderBy: [{ isFeatured: 'desc' }, { rating: 'desc' }, { createdAt: 'desc' }],
          select: this.businessSuggestSelect,
        })
      : [];

    if (pool.length === 0 && city) {
      pool = await prisma.business.findMany({
        where: {
          status: BusinessStatus.APPROVED,
          deletedAt: null,
          city: { equals: city, mode: 'insensitive' },
        },
        take: 80,
        orderBy: [{ isFeatured: 'desc' }, { rating: 'desc' }],
        select: this.businessSuggestSelect,
      });
    }

    if (pool.length === 0 && city) {
      matchMode = 'contains';
      pool = await prisma.business.findMany({
        where: {
          status: BusinessStatus.APPROVED,
          deletedAt: null,
          city: { contains: city, mode: 'insensitive' },
        },
        take: 80,
        orderBy: [{ isFeatured: 'desc' }, { rating: 'desc' }],
        select: this.businessSuggestSelect,
      });
    }

    if (pool.length === 0) {
      matchMode = 'all';
      pool = await prisma.business.findMany({
        where: { status: BusinessStatus.APPROVED, deletedAt: null },
        take: 80,
        orderBy: [{ isFeatured: 'desc' }, { rating: 'desc' }],
        select: this.businessSuggestSelect,
      });
    }

    // Soft availability: attach blocked dates when preferredDate is set
    let wantDate: Date | null = null;
    if (requirements.preferredDate instanceof Date) {
      wantDate = requirements.preferredDate;
    } else if (typeof requirements.preferredDate === 'string') {
      wantDate = parseOptionalDate(requirements.preferredDate) ?? null;
    }

    let withAvailability = pool as BusinessCandidate[];
    if (wantDate && pool.length > 0) {
      const blocked = await prisma.businessAvailability.findMany({
        where: {
          businessId: { in: pool.map((p) => p.id) },
          date: wantDate,
          isAvailable: false,
        },
        select: { businessId: true, date: true },
      });
      const byBiz = new Map<string, string[]>();
      for (const row of blocked) {
        const key = row.date.toISOString().slice(0, 10);
        const list = byBiz.get(row.businessId) || [];
        list.push(key);
        byBiz.set(row.businessId, list);
      }
      withAvailability = pool.map((b) => ({
        ...(b as BusinessCandidate),
        unavailableDates: byBiz.get(b.id) || [],
      }));
    }

    return { pool: withAvailability, matchMode };
  }

  /**
   * Shared matcher used by staff suggest + public customer hero.
   */
  async matchVenuesForRequirements(
    requirements: LeadRequirementInput,
    limit = 12,
  ) {
    const gate = suggestionGateMessage(requirements);
    if (gate) throw AppError.badRequest(gate);

    const { pool, matchMode } = await this.loadMatchCandidatePool(requirements);
    if (pool.length === 0) {
      throw AppError.badRequest(
        'No approved venues are available yet. Ask Super Admin to approve businesses, or try again later.',
      );
    }

    const ranked = rankBusinessesForLead(
      requirements,
      pool,
      Math.min(Math.max(limit, 1), 24),
    );

    return {
      completeness: requirements.requirementsCompleteness ?? 0,
      gate: REQUIREMENTS_COMPLETENESS_GATE,
      matchMode,
      preferredCity: requirements.preferredCity?.trim() || null,
      candidateCount: pool.length,
      items: ranked.map((item) => ({
        ...item,
        business: {
          id: item.business.id,
          businessName: item.business.businessName,
          slug: item.business.slug,
          city: item.business.city,
          capacityMin: item.business.capacityMin,
          capacityMax: item.business.capacityMax,
          basePrice: item.business.basePrice,
          rating: item.business.rating,
          type: item.business.type,
          venueType: item.business.venueType,
        },
      })),
    };
  }

  async suggestVenues(leadId: string, scope?: { assigneeId?: string }, limit = 12) {
    const lead = await this.requireLead(leadId, scope);
    const matched = await this.matchVenuesForRequirements(lead, limit);

    const already = await prisma.conciergeLeadRecommendation.findMany({
      where: { leadId },
      select: { businessId: true },
    });
    const shortlistedIds = new Set(already.map((r) => r.businessId).filter(Boolean));

    return {
      ...matched,
      completeness: lead.requirementsCompleteness ?? 0,
      items: matched.items.map((item) => ({
        ...item,
        alreadyShortlisted: shortlistedIds.has(item.business.id),
      })),
    };
  }

  async addRecommendationsBulk(
    actorId: string,
    leadId: string,
    businessIds: string[],
    scope?: { assigneeId?: string },
  ) {
    await this.requireOwnedLead(leadId, scope);
    const uniqueIds = [...new Set(businessIds.filter(Boolean))];
    if (uniqueIds.length === 0) {
      throw AppError.badRequest('At least one businessId is required');
    }

    const existing = await prisma.conciergeLeadRecommendation.findMany({
      where: { leadId, businessId: { in: uniqueIds } },
      select: { businessId: true },
    });
    const existingSet = new Set(existing.map((e) => e.businessId));
    const toAdd = uniqueIds.filter((id) => !existingSet.has(id));

    const created = [];
    for (const businessId of toAdd) {
      created.push(
        await this.addRecommendation(
          actorId,
          leadId,
          { businessId, notes: 'Added from requirement-matched suggestions' },
          scope,
        ),
      );
    }

    return {
      added: created.length,
      skipped: uniqueIds.length - toAdd.length,
      items: created,
    };
  }

  async shareShortlist(
    actorId: string,
    leadId: string,
    data: { recommendationIds?: string[]; message?: string },
    scope?: { assigneeId?: string },
  ) {
    const lead = await this.requireOwnedLead(leadId, scope);
    this.assertRequirementsGate(lead);

    const email = lead.email?.trim().toLowerCase();
    if (!email) {
      throw AppError.badRequest('Add customer email before sharing the shortlist');
    }

    const where: Prisma.ConciergeLeadRecommendationWhereInput = { leadId };
    if (data.recommendationIds?.length) {
      where.id = { in: data.recommendationIds };
    }

    const recommendations = await prisma.conciergeLeadRecommendation.findMany({
      where,
      orderBy: { rank: 'asc' },
      include: {
        business: {
          select: {
            id: true,
            businessName: true,
            city: true,
            basePrice: true,
            capacityMax: true,
          },
        },
      },
    });

    if (recommendations.length === 0) {
      throw AppError.badRequest('Add at least one venue to the shortlist before sharing');
    }

    const lines = recommendations.map((rec, idx) => {
      const name = rec.business?.businessName || 'Venue';
      const city = rec.business?.city || '—';
      const capacity = rec.business?.capacityMax
        ? `up to ${rec.business.capacityMax} guests`
        : 'capacity TBD';
      const price =
        rec.business?.basePrice != null
          ? `₹${Number(rec.business.basePrice).toLocaleString('en-IN')}`
          : 'price on request';
      const note = rec.notes ? ` — ${rec.notes}` : '';
      return `${idx + 1}. ${name} (${city}) · ${capacity} · ${price}${note}`;
    });

    const extra = data.message?.trim() ? `\n\n${data.message.trim()}` : '';
    const message = [
      `Hi ${lead.customerName},`,
      '',
      `Your booking consultant shortlisted these venues for enquiry ${lead.leadNumber}:`,
      '',
      ...lines,
      extra,
      '',
      'Reply to this email or call us if you would like to proceed, schedule a visit, or adjust requirements.',
      '',
      '— Evanto Concierge',
    ]
      .filter((line) => line !== undefined)
      .join('\n');

    await enqueueEmail({
      to: email,
      subject: `Venue shortlist for ${lead.customerName} · ${lead.leadNumber}`,
      message,
      kind: 'generic',
    });

    const idsToShare = recommendations
      .filter((r) => r.status === ConciergeRecommendationStatus.SUGGESTED)
      .map((r) => r.id);

    await prisma.$transaction(async (tx) => {
      if (idsToShare.length > 0) {
        await tx.conciergeLeadRecommendation.updateMany({
          where: { id: { in: idsToShare } },
          data: { status: ConciergeRecommendationStatus.SHARED },
        });
      }

      await tx.conciergeLeadTimeline.create({
        data: {
          leadId,
          actorId,
          eventType: ConciergeTimelineEventType.EMAIL_SENT,
          title: 'Shortlist emailed to customer',
          body: `Sent ${recommendations.length} venue(s) to ${email}`,
          metadata: {
            to: email,
            recommendationIds: recommendations.map((r) => r.id),
            businessIds: recommendations.map((r) => r.businessId),
          },
        },
      });

      await tx.conciergeLeadAudit.create({
        data: {
          leadId,
          actorId,
          action: 'SHORTLIST_SHARED',
          newData: {
            to: email,
            count: recommendations.length,
            recommendationIds: recommendations.map((r) => r.id),
          },
        },
      });
    });

    await auditService.log({
      userId: actorId,
      action: 'CONCIERGE_SHORTLIST_SHARED',
      entity: 'ConciergeLead',
      entityId: leadId,
      newData: { to: email, count: recommendations.length },
    });

    return this.getById(leadId, scope);
  }

  async addRecommendation(
    actorId: string,
    leadId: string,
    data: CreateConciergeRecommendationInput,
    scope?: { assigneeId?: string },
  ) {
    await this.requireOwnedLead(leadId, scope);

    const business = await prisma.business.findFirst({
      where: {
        id: data.businessId,
        status: BusinessStatus.APPROVED,
        deletedAt: null,
      },
    });
    if (!business) throw AppError.notFound('Business not found or not approved');

    let venueId = data.venueId;
    if (venueId) {
      const venue = await prisma.venue.findFirst({
        where: { id: venueId, businessId: business.id },
      });
      if (!venue) throw AppError.badRequest('Venue does not belong to this business');
    } else {
      venueId =
        (await prisma.venue.findFirst({ where: { businessId: business.id } }))?.id ||
        undefined;
    }

    const existingCount = await prisma.conciergeLeadRecommendation.count({
      where: { leadId },
    });

    const recommendation = await prisma.$transaction(async (tx) => {
      const created = await tx.conciergeLeadRecommendation.create({
        data: {
          leadId,
          businessId: business.id,
          venueId: venueId || undefined,
          recommendedById: actorId,
          rank: data.rank ?? existingCount + 1,
          notes: data.notes?.trim() || undefined,
          pricingSnapshot: (data.pricingSnapshot ?? {
            basePrice: Number(business.basePrice || 0),
            businessName: business.businessName,
            city: business.city,
          }) as Prisma.InputJsonValue,
          status: ConciergeRecommendationStatus.SUGGESTED,
        },
        include: {
          recommendedBy: { select: personSelect },
          business: {
            select: {
              id: true,
              businessName: true,
              slug: true,
              city: true,
              basePrice: true,
              capacityMin: true,
              capacityMax: true,
              rating: true,
              type: true,
            },
          },
          venue: { select: { id: true, name: true, slug: true } },
        },
      });

      await tx.conciergeLeadTimeline.create({
        data: {
          leadId,
          actorId,
          eventType: ConciergeTimelineEventType.VENUE_RECOMMENDED,
          title: `Venue recommended: ${business.businessName}`,
          body: data.notes?.trim() || undefined,
          metadata: {
            recommendationId: created.id,
            businessId: business.id,
            venueId: venueId ?? null,
          },
        },
      });

      const current = await tx.conciergeLead.findFirst({
        where: { id: leadId },
        select: { status: true },
      });
      if (
        current &&
        ['NEW', 'ASSIGNED', 'CONTACTED', 'CUSTOMER_INTERESTED'].includes(current.status)
      ) {
        await tx.conciergeLead.update({
          where: { id: leadId },
          data: { status: 'VENUE_SHORTLISTED' },
        });
        await tx.conciergeLeadStatusHistory.create({
          data: {
            leadId,
            fromStatus: current.status,
            toStatus: 'VENUE_SHORTLISTED',
            changedById: actorId,
            reason: 'Venue recommended',
          },
        });
      }

      return created;
    });

    return recommendation;
  }

  async updateRecommendation(
    actorId: string,
    leadId: string,
    recommendationId: string,
    data: UpdateConciergeRecommendationInput,
    scope?: { assigneeId?: string },
  ) {
    await this.requireOwnedLead(leadId, scope);
    const existing = await prisma.conciergeLeadRecommendation.findFirst({
      where: { id: recommendationId, leadId },
    });
    if (!existing) throw AppError.notFound('Recommendation not found');

    const updated = await prisma.conciergeLeadRecommendation.update({
      where: { id: recommendationId },
      data: {
        ...(data.status
          ? { status: data.status as ConciergeRecommendationStatus }
          : {}),
        ...(data.rank !== undefined ? { rank: data.rank } : {}),
        ...(data.notes !== undefined ? { notes: data.notes?.trim() || null } : {}),
      },
      include: {
        recommendedBy: { select: personSelect },
        business: {
          select: {
            id: true,
            businessName: true,
            slug: true,
            city: true,
            basePrice: true,
            capacityMin: true,
            capacityMax: true,
            rating: true,
            type: true,
          },
        },
        venue: { select: { id: true, name: true, slug: true } },
      },
    });

    if (data.status && data.status !== existing.status) {
      await prisma.conciergeLeadTimeline.create({
        data: {
          leadId,
          actorId,
          eventType: ConciergeTimelineEventType.VENUE_RECOMMENDED,
          title: `Recommendation ${data.status.toLowerCase()}`,
          metadata: {
            recommendationId,
            from: existing.status,
            to: data.status,
          },
        },
      });

      if (
        (data.status === 'SHARED' || data.status === 'ACCEPTED') &&
        updated.business?.id
      ) {
        const business = await prisma.business.findFirst({
          where: { id: updated.business.id, deletedAt: null },
          select: {
            id: true,
            ownerPhone: true,
            ownerName: true,
            ownerId: true,
            owner: { select: { phone: true, firstName: true, lastName: true } },
          },
        });
        const lead = await prisma.conciergeLead.findFirst({
          where: { id: leadId },
          select: {
            customerName: true,
            eventType: true,
            preferredDate: true,
            guestCount: true,
          },
        });
        if (business && lead) {
          void notifyOwnerShortlistWhatsApp({
            ownerPhone: business.owner?.phone || business.ownerPhone,
            ownerName:
              business.ownerName ||
              (business.owner
                ? `${business.owner.firstName} ${business.owner.lastName}`.trim()
                : null),
            ownerUserId: business.ownerId,
            customerName: lead.customerName,
            eventType: lead.eventType,
            eventDate: lead.preferredDate,
            guests: lead.guestCount,
            businessId: business.id,
            conciergeLeadId: leadId,
          });
        }
      }
    }

    return updated;
  }

  async convertToBooking(
    actorId: string,
    leadId: string,
    data: ConvertConciergeLeadInput,
    scope?: { assigneeId?: string },
  ) {
    const lead = await this.requireOwnedLead(leadId, scope);
    if (lead.convertedBookingId) {
      throw AppError.conflict('This lead is already converted to a booking');
    }

    let businessId = data.businessId;
    let venueId = data.venueId;
    const recommendationId = data.recommendationId;

    if (recommendationId) {
      const rec = await prisma.conciergeLeadRecommendation.findFirst({
        where: { id: recommendationId, leadId },
      });
      if (!rec) throw AppError.notFound('Recommendation not found');
      businessId = rec.businessId || businessId;
      venueId = rec.venueId || venueId;
    }

    if (!businessId) {
      throw AppError.badRequest('businessId or recommendationId is required');
    }

    const business = await prisma.business.findFirst({
      where: { id: businessId, status: BusinessStatus.APPROVED, deletedAt: null },
    });
    if (!business) throw AppError.notFound('Business not found or not approved');

    if (!venueId) {
      venueId =
        (await prisma.venue.findFirst({ where: { businessId: business.id } }))?.id ||
        undefined;
    } else {
      const venue = await prisma.venue.findFirst({
        where: { id: venueId, businessId: business.id },
      });
      if (!venue) throw AppError.badRequest('Venue does not belong to this business');
    }

    const eventDate = parseOptionalDate(data.eventDate);
    if (!eventDate) throw AppError.badRequest('eventDate is required');

    const availability = await prisma.businessAvailability.findUnique({
      where: { businessId_date: { businessId: business.id, date: eventDate } },
    });
    if (availability && !availability.isAvailable) {
      throw AppError.badRequest('Selected date is not available for this venue');
    }

    const eventType = (data.eventType || lead.eventType || 'OTHER') as EventType;
    const guestCount = data.guestCount || lead.guestCount;
    if (!guestCount) throw AppError.badRequest('guestCount is required');

    const phone = lead.phone.trim();
    const email = walkInEmail(phone, lead.email);
    const { firstName, lastName } = splitCustomerName(lead.customerName);

    let customer =
      (lead.customerId
        ? await prisma.user.findFirst({
            where: { id: lead.customerId, deletedAt: null },
          })
        : null) ||
      (await prisma.user.findFirst({
        where: { deletedAt: null, OR: [{ phone }, { email }] },
      }));

    if (!customer) {
      customer = await prisma.user.create({
        data: {
          email,
          phone,
          passwordHash: await bcrypt.hash(`WalkIn@${phone.slice(-4)}`, SALT_ROUNDS),
          firstName,
          lastName: lastName || 'Customer',
          role: UserRole.CUSTOMER,
          status: 'ACTIVE',
          phoneVerified: true,
        },
      });
    } else if (
      customer.role !== UserRole.CUSTOMER &&
      customer.role !== UserRole.VENUE_OWNER
    ) {
      throw AppError.badRequest('Lead phone/email belongs to a non-customer account');
    }

    const subtotal =
      data.quotedAmount ??
      (lead.budget != null ? Number(lead.budget) : Number(business.basePrice || 0));
    const gst = calculateGST(subtotal, config.platform.gstPercent);
    const totalAmount = gst.total;
    const bookingStatus =
      (data.bookingStatus as BookingStatus | undefined) ||
      BookingStatus.PENDING_OWNER_APPROVAL;
    const eventDateLabel = eventDate.toISOString().slice(0, 10);

    const booking = await prisma.$transaction(async (tx) => {
      const created = await tx.booking.create({
        data: {
          bookingNumber: generateBookingNumber(),
          customerId: customer!.id,
          businessId: business.id,
          venueId: venueId || undefined,
          eventType,
          eventDate,
          eventStartTime: data.eventStartTime,
          eventEndTime: data.eventEndTime,
          guestCount,
          status: bookingStatus,
          subtotal,
          taxAmount: gst.cgst + gst.sgst + gst.igst,
          totalAmount,
          specialRequests:
            data.specialRequests?.trim() || lead.specialRequirements || undefined,
          internalNotes:
            data.internalNotes?.trim() ||
            `Booked on behalf of customer from concierge lead ${lead.leadNumber}`,
        },
        include: {
          business: { select: { id: true, businessName: true, slug: true } },
          customer: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              phone: true,
            },
          },
        },
      });

      await tx.bookingStatusHistory.create({
        data: {
          bookingId: created.id,
          fromStatus: null,
          toStatus: bookingStatus,
          changedBy: actorId,
          reason: `Booked on behalf from concierge lead ${lead.leadNumber}`,
        },
      });

      await tx.bookingTimeline.create({
        data: {
          bookingId: created.id,
          title: 'Booked by Booking Concierge',
          description: `Created on behalf of customer from lead ${lead.leadNumber} · ${bookingStatus}`,
          createdBy: actorId,
        },
      });

      await tx.business.update({
        where: { id: business.id },
        data: { bookingCount: { increment: 1 } },
      });

      if (recommendationId) {
        await tx.conciergeLeadRecommendation.update({
          where: { id: recommendationId },
          data: { status: ConciergeRecommendationStatus.ACCEPTED },
        });
      }

      await tx.conciergeLead.update({
        where: { id: leadId },
        data: {
          convertedBookingId: created.id,
          customerId: customer!.id,
          status: 'BOOKING_CONFIRMED',
        },
      });

      await tx.conciergeLeadStatusHistory.create({
        data: {
          leadId,
          fromStatus: lead.status,
          toStatus: 'BOOKING_CONFIRMED',
          changedById: actorId,
          reason: `Converted to booking ${created.bookingNumber}`,
        },
      });

      await tx.conciergeLeadTimeline.create({
        data: {
          leadId,
          actorId,
          eventType: ConciergeTimelineEventType.BOOKING_CONFIRMED,
          title: `Booked on behalf · ${created.bookingNumber}`,
          body: created.business?.businessName
            ? `Venue: ${created.business.businessName} · Status: ${bookingStatus}`
            : `Status: ${bookingStatus}`,
          metadata: {
            bookingId: created.id,
            bookingNumber: created.bookingNumber,
            businessId: business.id,
            recommendationId: recommendationId ?? null,
            bookingStatus,
            customerId: customer!.id,
          },
        },
      });

      await tx.conciergeLeadAudit.create({
        data: {
          leadId,
          actorId,
          action: 'LEAD_CONVERTED',
          oldData: { status: lead.status, convertedBookingId: null },
          newData: {
            status: 'BOOKING_CONFIRMED',
            convertedBookingId: created.id,
            bookingNumber: created.bookingNumber,
            bookingStatus,
            customerId: customer!.id,
          },
        },
      });

      return created;
    });

    await auditService.log({
      userId: actorId,
      action: 'CONCIERGE_LEAD_CONVERTED',
      entity: 'ConciergeLead',
      entityId: leadId,
      newData: {
        bookingId: booking.id,
        bookingNumber: booking.bookingNumber,
        businessId: business.id,
        customerId: customer.id,
        bookingStatus,
      },
    });

    try {
      const customerMail = realCustomerEmail(customer.email);
      await notificationService.notify({
        userId: customer.id,
        type: 'BOOKING_CREATED',
        title: 'Your booking consultant created a booking',
        message: `Booking ${booking.bookingNumber} at ${business.businessName} for ${eventDateLabel}.`,
        data: {
          bookingId: booking.id,
          bookingNumber: booking.bookingNumber,
          businessId: business.id,
          source: 'concierge',
        },
        email: customerMail,
      });

      if (customerMail) {
        await prisma.conciergeLeadTimeline.create({
          data: {
            leadId,
            actorId,
            eventType: ConciergeTimelineEventType.EMAIL_SENT,
            title: 'Customer notified of booking',
            body: `Emailed ${customerMail} about ${booking.bookingNumber}`,
            metadata: {
              bookingId: booking.id,
              bookingNumber: booking.bookingNumber,
              to: customerMail,
            },
          },
        });
      }

      await notificationService.notifyBusinessOperators(business.id, {
        type: 'BOOKING_CREATED',
        title: 'New booking from Booking Concierge',
        message: `${lead.customerName} · ${booking.bookingNumber} · ${eventDateLabel}`,
        data: {
          bookingId: booking.id,
          bookingNumber: booking.bookingNumber,
          businessId: business.id,
          source: 'concierge',
        },
        excludeUserId: actorId,
      });

      if (lead.currentAssigneeId) {
        await notificationService.notify({
          userId: lead.currentAssigneeId,
          type: 'BOOKING_CREATED',
          title: 'Lead converted to booking',
          message: `${lead.customerName} · ${booking.bookingNumber}`,
          data: {
            portal: 'concierge',
            conciergeLeadId: leadId,
            bookingId: booking.id,
            bookingNumber: booking.bookingNumber,
          },
        });
      }

      const ownerPhone = business.ownerPhone;
      const ownerUser = business.ownerId
        ? await prisma.user.findFirst({
            where: { id: business.ownerId, deletedAt: null },
            select: { id: true, phone: true, firstName: true, lastName: true },
          })
        : null;

      void notifyBookingWhatsApp({
        event: NotificationEvent.OWNER_BOOKING_CONFIRMED,
        phone: ownerUser?.phone || ownerPhone,
        name:
          business.ownerName ||
          (ownerUser ? `${ownerUser.firstName} ${ownerUser.lastName}`.trim() : null),
        userId: ownerUser?.id || business.ownerId,
        bookingId: booking.id,
        bookingNumber: booking.bookingNumber,
        venueName: business.businessName,
        customerName: lead.customerName,
        eventDate: lead.preferredDate,
        amount: booking.totalAmount != null ? Number(booking.totalAmount) : null,
        audience: 'owner',
      });
      void notifyBookingWhatsApp({
        event: NotificationEvent.BOOKING_CONFIRMED,
        phone: lead.phone,
        name: lead.customerName,
        userId: customer.id,
        bookingId: booking.id,
        bookingNumber: booking.bookingNumber,
        venueName: business.businessName,
        customerName: lead.customerName,
        eventDate: lead.preferredDate,
        amountPaid: booking.totalAmount != null ? Number(booking.totalAmount) : null,
        audience: 'customer',
      });
    } catch {
      // non-blocking
    }

    return this.getById(leadId, scope);
  }

  /**
   * Public customer hero: create a concierge lead into the pool and return ranked venues.
   */
  async createFromPublicEnquiry(
    data: CreateConciergeLeadInput & { limit?: number },
  ) {
    const preferredDate = parseOptionalDate(data.preferredDate);
    const leadNumber = generateConciergeLeadNumber();
    const source = data.source ?? 'NEED_HELP_BOOKING';

    const lead = await prisma.$transaction(async (tx) => {
      const created = await tx.conciergeLead.create({
        data: {
          leadNumber,
          customerName: data.customerName.trim(),
          phone: data.phone.trim(),
          email: data.email?.toLowerCase().trim() || undefined,
          preferredContactTime: data.preferredContactTime?.trim() || undefined,
          eventType: data.eventType,
          budget: data.budget != null ? new Prisma.Decimal(data.budget) : undefined,
          budgetMin: data.budgetMin != null ? new Prisma.Decimal(data.budgetMin) : undefined,
          budgetMax: data.budgetMax != null ? new Prisma.Decimal(data.budgetMax) : undefined,
          guestCount: data.guestCount,
          preferredCity: data.preferredCity?.trim() || undefined,
          preferredLocality: data.preferredLocality?.trim() || undefined,
          preferredDate: preferredDate instanceof Date ? preferredDate : undefined,
          dateFlexible: data.dateFlexible ?? false,
          indoorOutdoor: data.indoorOutdoor,
          venueTypePreference: data.venueTypePreference?.trim() || undefined,
          foodPreference: data.foodPreference?.trim() || undefined,
          decorationRequired: data.decorationRequired,
          photographyRequired: data.photographyRequired,
          entertainmentRequired: data.entertainmentRequired,
          parkingRequired: data.parkingRequired,
          roomsRequired: data.roomsRequired,
          roomsCount: data.roomsCount,
          accommodationRequired: data.accommodationRequired,
          specialRequirements: data.specialRequirements?.trim() || undefined,
          additionalNotes: data.additionalNotes?.trim() || undefined,
          source,
          status: 'NEW',
          currentAssigneeId: null,
          requirementsCompleteness: computeRequirementsCompleteness({
            eventType: data.eventType,
            preferredCity: data.preferredCity,
            preferredDate: preferredDate instanceof Date ? preferredDate : null,
            dateFlexible: data.dateFlexible ?? false,
            guestCount: data.guestCount,
            budget: data.budget,
            budgetMin: data.budgetMin,
            budgetMax: data.budgetMax,
            indoorOutdoor: data.indoorOutdoor,
            decorationRequired: data.decorationRequired,
            photographyRequired: data.photographyRequired,
            entertainmentRequired: data.entertainmentRequired,
            parkingRequired: data.parkingRequired,
            roomsRequired: data.roomsRequired,
            accommodationRequired: data.accommodationRequired,
            venueTypePreference: data.venueTypePreference,
            foodPreference: data.foodPreference,
          }),
        },
      });

      await tx.conciergeLeadStatusHistory.create({
        data: {
          leadId: created.id,
          fromStatus: null,
          toStatus: 'NEW',
          changedById: null,
          reason: 'Lead created from customer venue matching',
        },
      });

      await tx.conciergeLeadTimeline.create({
        data: {
          leadId: created.id,
          actorId: null,
          eventType: ConciergeTimelineEventType.LEAD_CREATED,
          title: 'Lead created from customer site',
          body: `Lead ${leadNumber} created via venue matching (${source}).`,
        },
      });

      await tx.conciergeLeadAudit.create({
        data: {
          leadId: created.id,
          actorId: null,
          action: 'LEAD_CREATED_PUBLIC',
          newData: { leadNumber, status: 'NEW', source },
        },
      });

      return created;
    });

    await notificationService.notifyLeadExecutives({
      type: 'NEW_LEAD',
      title: 'New customer matching enquiry',
      message: `${lead.customerName} · ${lead.preferredCity || 'City TBD'} · ${lead.leadNumber}`,
      data: {
        portal: 'concierge',
        conciergeLeadId: lead.id,
        leadId: lead.id,
        leadNumber: lead.leadNumber,
      },
    });

    void notifyLeadCreatedWhatsApp(lead);

    let suggestions: Awaited<ReturnType<ConciergeLeadService['matchVenuesForRequirements']>> | null =
      null;
    try {
      suggestions = await this.matchVenuesForRequirements(lead, data.limit ?? 12);
    } catch {
      suggestions = {
        completeness: lead.requirementsCompleteness ?? 0,
        gate: REQUIREMENTS_COMPLETENESS_GATE,
        matchMode: 'all',
        preferredCity: lead.preferredCity,
        candidateCount: 0,
        items: [],
      };
    }

    return {
      lead: {
        id: lead.id,
        leadNumber: lead.leadNumber,
        status: lead.status,
        preferredCity: lead.preferredCity,
        guestCount: lead.guestCount,
      },
      suggestions,
    };
  }

  /**
   * Change venue after convert: cancel previous booking, create a new one on the same lead.
   */
  async rebookConciergeLead(
    actorId: string,
    leadId: string,
    data: ConvertConciergeLeadInput,
    scope?: { assigneeId?: string },
  ) {
    const lead = await this.requireOwnedLead(leadId, scope);
    if (!lead.convertedBookingId) {
      throw AppError.badRequest('Lead has no booking to rebook — use convert instead');
    }

    const previous = await prisma.booking.findFirst({
      where: { id: lead.convertedBookingId, deletedAt: null },
      include: {
        business: { select: { id: true, businessName: true } },
      },
    });
    if (!previous) throw AppError.notFound('Previous booking not found');
    if (previous.status === BookingStatus.CANCELLED) {
      throw AppError.badRequest('Previous booking is already cancelled');
    }
    if (
      previous.status === BookingStatus.COMPLETED ||
      previous.status === BookingStatus.REFUNDED
    ) {
      throw AppError.badRequest('Cannot rebook a completed or refunded booking');
    }

    // Temporarily clear convert lock so convertToBooking path can run after cancel
    let businessId = data.businessId;
    let venueId = data.venueId;
    const recommendationId = data.recommendationId;

    if (recommendationId) {
      const rec = await prisma.conciergeLeadRecommendation.findFirst({
        where: { id: recommendationId, leadId },
      });
      if (!rec) throw AppError.notFound('Recommendation not found');
      businessId = rec.businessId || businessId;
      venueId = rec.venueId || venueId;
    }
    if (!businessId) {
      throw AppError.badRequest('businessId or recommendationId is required');
    }
    if (businessId === previous.businessId) {
      throw AppError.badRequest('Select a different venue to rebook');
    }

    const business = await prisma.business.findFirst({
      where: { id: businessId, status: BusinessStatus.APPROVED, deletedAt: null },
    });
    if (!business) throw AppError.notFound('Business not found or not approved');

    if (!venueId) {
      venueId =
        (await prisma.venue.findFirst({ where: { businessId: business.id } }))?.id ||
        undefined;
    }

    const eventDate = parseOptionalDate(data.eventDate);
    if (!eventDate) throw AppError.badRequest('eventDate is required');

    const availability = await prisma.businessAvailability.findUnique({
      where: { businessId_date: { businessId: business.id, date: eventDate } },
    });
    if (availability && !availability.isAvailable) {
      throw AppError.badRequest('Selected date is not available for this venue');
    }

    const eventType = (data.eventType || lead.eventType || previous.eventType || 'OTHER') as EventType;
    const guestCount = data.guestCount || lead.guestCount || previous.guestCount;
    if (!guestCount) throw AppError.badRequest('guestCount is required');

    const customer = await prisma.user.findFirst({
      where: { id: previous.customerId, deletedAt: null },
    });
    if (!customer) throw AppError.notFound('Customer not found');

    const subtotal =
      data.quotedAmount ??
      (lead.budget != null ? Number(lead.budget) : Number(business.basePrice || 0));
    const gst = calculateGST(subtotal, config.platform.gstPercent);
    const totalAmount = gst.total;
    const bookingStatus =
      (data.bookingStatus as BookingStatus | undefined) ||
      BookingStatus.PENDING_OWNER_APPROVAL;
    const eventDateLabel = eventDate.toISOString().slice(0, 10);
    const previousBusinessId = previous.businessId;

    const booking = await prisma.$transaction(async (tx) => {
      await tx.booking.update({
        where: { id: previous.id },
        data: {
          status: BookingStatus.CANCELLED,
          cancelledAt: new Date(),
          cancelReason: 'CONCIERGE_REBOOK',
        },
      });

      await tx.bookingStatusHistory.create({
        data: {
          bookingId: previous.id,
          fromStatus: previous.status,
          toStatus: BookingStatus.CANCELLED,
          changedBy: actorId,
          reason: `Superseded by rebook from lead ${lead.leadNumber}`,
        },
      });

      await tx.bookingTimeline.create({
        data: {
          bookingId: previous.id,
          title: 'Cancelled for venue change',
          description: `Concierge rebook · lead ${lead.leadNumber}`,
          createdBy: actorId,
        },
      });

      const created = await tx.booking.create({
        data: {
          bookingNumber: generateBookingNumber(),
          customerId: customer.id,
          businessId: business.id,
          venueId: venueId || undefined,
          eventType,
          eventDate,
          eventStartTime: data.eventStartTime || previous.eventStartTime || undefined,
          eventEndTime: data.eventEndTime || previous.eventEndTime || undefined,
          guestCount,
          status: bookingStatus,
          subtotal,
          taxAmount: gst.cgst + gst.sgst + gst.igst,
          totalAmount,
          specialRequests:
            data.specialRequests?.trim() || lead.specialRequirements || undefined,
          internalNotes:
            data.internalNotes?.trim() ||
            `Rebooked from ${previous.bookingNumber} · lead ${lead.leadNumber}`,
        },
        include: {
          business: { select: { id: true, businessName: true, slug: true } },
          customer: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              phone: true,
            },
          },
        },
      });

      await tx.bookingStatusHistory.create({
        data: {
          bookingId: created.id,
          fromStatus: null,
          toStatus: bookingStatus,
          changedBy: actorId,
          reason: `Rebooked from ${previous.bookingNumber} · lead ${lead.leadNumber}`,
        },
      });

      await tx.bookingTimeline.create({
        data: {
          bookingId: created.id,
          title: 'Booked by Booking Concierge (rebook)',
          description: `Replaced ${previous.bookingNumber} · ${bookingStatus}`,
          createdBy: actorId,
        },
      });

      await tx.business.update({
        where: { id: business.id },
        data: { bookingCount: { increment: 1 } },
      });

      if (recommendationId) {
        await tx.conciergeLeadRecommendation.update({
          where: { id: recommendationId },
          data: { status: ConciergeRecommendationStatus.ACCEPTED },
        });
      }

      await tx.conciergeLead.update({
        where: { id: leadId },
        data: {
          convertedBookingId: created.id,
          status: 'BOOKING_CONFIRMED',
        },
      });

      await tx.conciergeLeadTimeline.create({
        data: {
          leadId,
          actorId,
          eventType: ConciergeTimelineEventType.BOOKING_REBOOKED,
          title: `Rebooked · ${created.bookingNumber}`,
          body: `From ${previous.bookingNumber}${previous.business ? ` (${previous.business.businessName})` : ''} → ${created.business?.businessName || business.businessName}`,
          metadata: {
            previousBookingId: previous.id,
            previousBookingNumber: previous.bookingNumber,
            bookingId: created.id,
            bookingNumber: created.bookingNumber,
            businessId: business.id,
          },
        },
      });

      await tx.conciergeLeadAudit.create({
        data: {
          leadId,
          actorId,
          action: 'LEAD_REBOOKED',
          oldData: {
            convertedBookingId: previous.id,
            bookingNumber: previous.bookingNumber,
          },
          newData: {
            convertedBookingId: created.id,
            bookingNumber: created.bookingNumber,
            businessId: business.id,
          },
        },
      });

      return created;
    });

    try {
      if (previousBusinessId) {
        await notificationService.notifyBusinessOperators(previousBusinessId, {
          type: 'BOOKING_CANCELLED',
          title: 'Booking cancelled — customer moved venue',
          message: `${previous.bookingNumber} cancelled (concierge rebook)`,
          data: {
            bookingId: previous.id,
            bookingNumber: previous.bookingNumber,
            businessId: previousBusinessId,
            reason: 'CONCIERGE_REBOOK',
          },
          excludeUserId: actorId,
        });
      }

      await notificationService.notifyBusinessOperators(business.id, {
        type: 'BOOKING_CREATED',
        title: 'New booking from Booking Concierge (rebook)',
        message: `${lead.customerName} · ${booking.bookingNumber} · ${eventDateLabel}`,
        data: {
          bookingId: booking.id,
          bookingNumber: booking.bookingNumber,
          businessId: business.id,
          source: 'concierge_rebook',
        },
        excludeUserId: actorId,
      });

      const customerMail = realCustomerEmail(customer.email);
      await notificationService.notify({
        userId: customer.id,
        type: 'BOOKING_CREATED',
        title: 'Your booking venue was updated',
        message: `New booking ${booking.bookingNumber} at ${business.businessName} for ${eventDateLabel}.`,
        data: {
          bookingId: booking.id,
          bookingNumber: booking.bookingNumber,
          businessId: business.id,
          previousBookingNumber: previous.bookingNumber,
          source: 'concierge_rebook',
        },
        email: customerMail,
      });
    } catch {
      // non-blocking
    }

    await auditService.log({
      userId: actorId,
      action: 'CONCIERGE_LEAD_REBOOKED',
      entity: 'ConciergeLead',
      entityId: leadId,
      newData: {
        previousBookingId: previous.id,
        bookingId: booking.id,
        bookingNumber: booking.bookingNumber,
        businessId: business.id,
      },
    });

    return this.getById(leadId, scope);
  }

  async update(actorId: string, id: string, data: UpdateConciergeLeadInput) {
    const existing = await prisma.conciergeLead.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) throw AppError.notFound('Concierge lead not found');

    const preferredDate = parseOptionalDate(data.preferredDate);

    const patch: Prisma.ConciergeLeadUpdateInput = {
      ...(data.customerName !== undefined ? { customerName: data.customerName.trim() } : {}),
      ...(data.phone !== undefined ? { phone: data.phone.trim() } : {}),
      ...(data.email !== undefined
        ? { email: data.email?.toLowerCase().trim() || null }
        : {}),
      ...(data.preferredContactTime !== undefined
        ? { preferredContactTime: data.preferredContactTime?.trim() || null }
        : {}),
      ...(data.eventType !== undefined ? { eventType: data.eventType } : {}),
      ...(data.budget !== undefined
        ? { budget: data.budget == null ? null : new Prisma.Decimal(data.budget) }
        : {}),
      ...(data.budgetMin !== undefined ? { budgetMin: toOptionalDecimal(data.budgetMin) } : {}),
      ...(data.budgetMax !== undefined ? { budgetMax: toOptionalDecimal(data.budgetMax) } : {}),
      ...(data.guestCount !== undefined ? { guestCount: data.guestCount } : {}),
      ...(data.preferredCity !== undefined
        ? { preferredCity: data.preferredCity?.trim() || null }
        : {}),
      ...(data.preferredLocality !== undefined
        ? { preferredLocality: data.preferredLocality?.trim() || null }
        : {}),
      ...(preferredDate !== undefined ? { preferredDate } : {}),
      ...(data.dateFlexible !== undefined ? { dateFlexible: data.dateFlexible } : {}),
      ...(data.indoorOutdoor !== undefined ? { indoorOutdoor: data.indoorOutdoor } : {}),
      ...(data.venueTypePreference !== undefined
        ? { venueTypePreference: data.venueTypePreference?.trim() || null }
        : {}),
      ...(data.foodPreference !== undefined
        ? { foodPreference: data.foodPreference?.trim() || null }
        : {}),
      ...(data.decorationRequired !== undefined
        ? { decorationRequired: data.decorationRequired }
        : {}),
      ...(data.photographyRequired !== undefined
        ? { photographyRequired: data.photographyRequired }
        : {}),
      ...(data.entertainmentRequired !== undefined
        ? { entertainmentRequired: data.entertainmentRequired }
        : {}),
      ...(data.parkingRequired !== undefined ? { parkingRequired: data.parkingRequired } : {}),
      ...(data.roomsRequired !== undefined ? { roomsRequired: data.roomsRequired } : {}),
      ...(data.roomsCount !== undefined ? { roomsCount: data.roomsCount } : {}),
      ...(data.accommodationRequired !== undefined
        ? { accommodationRequired: data.accommodationRequired }
        : {}),
      ...(data.specialRequirements !== undefined
        ? { specialRequirements: data.specialRequirements?.trim() || null }
        : {}),
      ...(data.additionalNotes !== undefined
        ? { additionalNotes: data.additionalNotes?.trim() || null }
        : {}),
      ...(data.source !== undefined ? { source: data.source } : {}),
      ...(data.lostReason !== undefined
        ? { lostReason: data.lostReason?.trim() || null }
        : {}),
    };

    const mergedForScore: RequirementSnapshot = {
      eventType: data.eventType !== undefined ? data.eventType : existing.eventType,
      preferredCity:
        data.preferredCity !== undefined ? data.preferredCity : existing.preferredCity,
      preferredDate:
        preferredDate !== undefined ? preferredDate : existing.preferredDate,
      dateFlexible:
        data.dateFlexible !== undefined ? data.dateFlexible : existing.dateFlexible,
      guestCount: data.guestCount !== undefined ? data.guestCount : existing.guestCount,
      budget: data.budget !== undefined ? data.budget : existing.budget,
      budgetMin: data.budgetMin !== undefined ? data.budgetMin : existing.budgetMin,
      budgetMax: data.budgetMax !== undefined ? data.budgetMax : existing.budgetMax,
      indoorOutdoor:
        data.indoorOutdoor !== undefined ? data.indoorOutdoor : existing.indoorOutdoor,
      decorationRequired:
        data.decorationRequired !== undefined
          ? data.decorationRequired
          : existing.decorationRequired,
      photographyRequired:
        data.photographyRequired !== undefined
          ? data.photographyRequired
          : existing.photographyRequired,
      entertainmentRequired:
        data.entertainmentRequired !== undefined
          ? data.entertainmentRequired
          : existing.entertainmentRequired,
      parkingRequired:
        data.parkingRequired !== undefined
          ? data.parkingRequired
          : existing.parkingRequired,
      roomsRequired:
        data.roomsRequired !== undefined ? data.roomsRequired : existing.roomsRequired,
      accommodationRequired:
        data.accommodationRequired !== undefined
          ? data.accommodationRequired
          : existing.accommodationRequired,
      venueTypePreference:
        data.venueTypePreference !== undefined
          ? data.venueTypePreference
          : existing.venueTypePreference,
      foodPreference:
        data.foodPreference !== undefined ? data.foodPreference : existing.foodPreference,
    };

    const completeness = computeRequirementsCompleteness(mergedForScore);
    patch.requirementsCompleteness = completeness;
    if (data.markRequirementsCaptured || (completeness >= 70 && !existing.requirementsCapturedAt)) {
      patch.requirementsCapturedAt = existing.requirementsCapturedAt ?? new Date();
    }

    const changedFields: string[] = [];
    const before: Record<string, string | null> = {};
    const after: Record<string, string | null> = {};
    for (const key of REQUIREMENT_TRACK_KEYS) {
      if (!(key in data) || (data as Record<string, unknown>)[key] === undefined) continue;
      const oldVal = serializeFieldValue((existing as Record<string, unknown>)[key]);
      let newVal: string | null;
      if (key === 'preferredDate') {
        newVal = serializeFieldValue(preferredDate === undefined ? existing.preferredDate : preferredDate);
      } else {
        newVal = serializeFieldValue((data as Record<string, unknown>)[key]);
      }
      if (oldVal !== newVal) {
        changedFields.push(key);
        before[key] = oldVal;
        after[key] = newVal;
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.conciergeLead.update({
        where: { id },
        data: patch,
      });

      if (changedFields.length > 0) {
        await tx.conciergeLeadTimeline.create({
          data: {
            leadId: id,
            actorId,
            eventType: ConciergeTimelineEventType.REQUIREMENTS_UPDATED,
            title: 'Requirements updated',
            body: `Updated ${changedFields.length} field${changedFields.length === 1 ? '' : 's'}: ${changedFields.join(', ')}`,
            metadata: { changedFields, before, after, completeness },
          },
        });
      }

      await tx.conciergeLeadAudit.create({
        data: {
          leadId: id,
          actorId,
          action: 'LEAD_UPDATED',
          oldData: {
            customerName: existing.customerName,
            phone: existing.phone,
            status: existing.status,
            requirementsCompleteness: existing.requirementsCompleteness,
          },
          newData: { ...data, requirementsCompleteness: completeness } as object,
        },
      });
    });

    await auditService.log({
      userId: actorId,
      action: 'CONCIERGE_LEAD_UPDATED',
      entity: 'ConciergeLead',
      entityId: id,
      newData: data,
    });

    return this.getById(id);
  }

  async updateStatus(
    actorId: string,
    id: string,
    status: ConciergeLeadStatus,
    reason?: string,
    scope?: { assigneeId?: string },
  ) {
    const existing = await prisma.conciergeLead.findFirst({
      where: {
        id,
        deletedAt: null,
        ...(scope?.assigneeId ? { currentAssigneeId: scope.assigneeId } : {}),
      },
    });
    if (!existing) throw AppError.notFound('Concierge lead not found');
    if (existing.status === status) return this.getById(id, scope);

    await prisma.$transaction(async (tx) => {
      await tx.conciergeLead.update({
        where: { id },
        data: {
          status,
          ...(status === 'LOST' && reason ? { lostReason: reason } : {}),
        },
      });

      await tx.conciergeLeadStatusHistory.create({
        data: {
          leadId: id,
          fromStatus: existing.status,
          toStatus: status,
          changedById: actorId,
          reason,
        },
      });

      await tx.conciergeLeadTimeline.create({
        data: {
          leadId: id,
          actorId,
          eventType:
            status === 'LOST'
              ? ConciergeTimelineEventType.LOST
              : status === 'CANCELLED'
                ? ConciergeTimelineEventType.CANCELLED
                : status === 'BOOKING_CONFIRMED'
                  ? ConciergeTimelineEventType.BOOKING_CONFIRMED
                  : status === 'NEGOTIATION'
                    ? ConciergeTimelineEventType.NEGOTIATION_STARTED
                    : ConciergeTimelineEventType.STATUS_CHANGED,
          title: `Status changed to ${status}`,
          body: reason || undefined,
          metadata: { from: existing.status, to: status },
        },
      });

      await tx.conciergeLeadAudit.create({
        data: {
          leadId: id,
          actorId,
          action: 'STATUS_CHANGED',
          oldData: { status: existing.status },
          newData: { status, reason: reason ?? null },
        },
      });
    });

    await auditService.log({
      userId: actorId,
      action: 'CONCIERGE_LEAD_STATUS_CHANGED',
      entity: 'ConciergeLead',
      entityId: id,
      oldData: { status: existing.status },
      newData: { status, reason },
    });

    return this.getById(id, scope);
  }

  async assign(
    actorId: string,
    leadId: string,
    assigneeId: string,
    opts?: { notes?: string; type?: ConciergeAssignmentType },
  ) {
    await assertLeadExecutive(assigneeId);
    const existing = await prisma.conciergeLead.findFirst({
      where: { id: leadId, deletedAt: null },
    });
    if (!existing) throw AppError.notFound('Concierge lead not found');

    const isReassign =
      Boolean(existing.currentAssigneeId) && existing.currentAssigneeId !== assigneeId;
    const type = opts?.type ?? ConciergeAssignmentType.MANUAL;

    await prisma.$transaction(async (tx) => {
      if (existing.currentAssigneeId) {
        await tx.conciergeLeadAssignment.updateMany({
          where: { leadId, isCurrent: true },
          data: { isCurrent: false, unassignedAt: new Date() },
        });
      }

      await tx.conciergeLeadAssignment.create({
        data: {
          leadId,
          assigneeId,
          assignedById: actorId,
          type,
          isCurrent: true,
          notes: opts?.notes,
        },
      });

      const nextStatus: ConciergeLeadStatus =
        existing.status === 'NEW' || !existing.currentAssigneeId
          ? 'ASSIGNED'
          : existing.status;

      await tx.conciergeLead.update({
        where: { id: leadId },
        data: {
          currentAssigneeId: assigneeId,
          status: nextStatus,
        },
      });

      // Hand open work to the new executive; completed history stays as-is
      if (isReassign) {
        await tx.conciergeLeadFollowUp.updateMany({
          where: { leadId, status: 'PENDING' },
          data: { assigneeId },
        });
        await tx.conciergeLeadTask.updateMany({
          where: {
            leadId,
            deletedAt: null,
            status: { in: ['PENDING', 'IN_PROGRESS'] },
          },
          data: { assigneeId },
        });
      }

      if (existing.status !== nextStatus) {
        await tx.conciergeLeadStatusHistory.create({
          data: {
            leadId,
            fromStatus: existing.status,
            toStatus: nextStatus,
            changedById: actorId,
            reason: isReassign ? 'Reassigned' : 'Assigned',
          },
        });
      }

      await tx.conciergeLeadTimeline.create({
        data: {
          leadId,
          actorId,
          eventType: isReassign
            ? ConciergeTimelineEventType.REASSIGNED
            : ConciergeTimelineEventType.ASSIGNED,
          title: isReassign ? 'Lead reassigned' : 'Lead assigned',
          body: opts?.notes,
          metadata: {
            fromAssigneeId: existing.currentAssigneeId,
            toAssigneeId: assigneeId,
            type,
          },
        },
      });

      await tx.conciergeLeadAudit.create({
        data: {
          leadId,
          actorId,
          action: isReassign ? 'LEAD_REASSIGNED' : 'LEAD_ASSIGNED',
          oldData: { assigneeId: existing.currentAssigneeId },
          newData: { assigneeId, type, notes: opts?.notes ?? null },
        },
      });
    });

    await auditService.log({
      userId: actorId,
      action: isReassign ? 'CONCIERGE_LEAD_REASSIGNED' : 'CONCIERGE_LEAD_ASSIGNED',
      entity: 'ConciergeLead',
      entityId: leadId,
      newData: { assigneeId, type },
    });

    // Notify assignee when someone else assigns/reassigns (skip self-claim)
    if (actorId !== assigneeId) {
      try {
        await notificationService.notify({
          userId: assigneeId,
          type: 'NEW_LEAD',
          title: isReassign ? 'Lead reassigned to you' : 'Lead assigned to you',
          message: `${existing.customerName} · ${existing.leadNumber}`,
          data: {
            portal: 'concierge',
            conciergeLeadId: leadId,
            leadNumber: existing.leadNumber,
          },
        });
      } catch {
        // non-blocking
      }
      void notifyLeadAssignedWhatsApp(existing, assigneeId, { reassigned: isReassign });
    }
    if (
      isReassign &&
      existing.currentAssigneeId &&
      existing.currentAssigneeId !== assigneeId
    ) {
      try {
        await notificationService.notify({
          userId: existing.currentAssigneeId,
          type: 'SYSTEM',
          title: 'Lead reassigned away',
          message: `${existing.customerName} · ${existing.leadNumber} was moved to another executive`,
          data: {
            portal: 'concierge',
            conciergeLeadId: leadId,
            leadNumber: existing.leadNumber,
          },
        });
      } catch {
        // non-blocking
      }
    }

    return this.getById(leadId);
  }

  async bulkAssign(
    actorId: string,
    leadIds: string[],
    assigneeId: string,
    notes?: string,
  ) {
    await assertLeadExecutive(assigneeId);
    const uniqueIds = [...new Set(leadIds)];
    const results: Array<{ id: string; ok: boolean; error?: string }> = [];

    for (const leadId of uniqueIds) {
      try {
        await this.assign(actorId, leadId, assigneeId, {
          notes,
          type: ConciergeAssignmentType.BULK,
        });
        results.push({ id: leadId, ok: true });
      } catch (err) {
        results.push({
          id: leadId,
          ok: false,
          error: err instanceof Error ? err.message : 'Failed',
        });
      }
    }

    await auditService.log({
      userId: actorId,
      action: 'CONCIERGE_LEADS_BULK_ASSIGNED',
      entity: 'ConciergeLead',
      newData: {
        assigneeId,
        total: uniqueIds.length,
        succeeded: results.filter((r) => r.ok).length,
      },
    });

    return {
      assigneeId,
      results,
      succeeded: results.filter((r) => r.ok).length,
      failed: results.filter((r) => !r.ok).length,
    };
  }

  async softDelete(actorId: string, id: string) {
    const existing = await prisma.conciergeLead.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) throw AppError.notFound('Concierge lead not found');

    await prisma.conciergeLead.update({
      where: { id },
      data: softDeleteData(),
    });

    await prisma.conciergeLeadAudit.create({
      data: {
        leadId: id,
        actorId,
        action: 'LEAD_DELETED',
        oldData: { leadNumber: existing.leadNumber, status: existing.status },
      },
    });

    await auditService.log({
      userId: actorId,
      action: 'CONCIERGE_LEAD_DELETED',
      entity: 'ConciergeLead',
      entityId: id,
    });

    return { id, deleted: true };
  }

  async getExecutiveDashboard(executiveId: string) {
    const todayStart = startOfToday();
    const todayEnd = endOfToday();
    const base = { deletedAt: null, currentAssigneeId: executiveId } as const;

    const openStatuses: ConciergeLeadStatus[] = [
      'NEW',
      'ASSIGNED',
      'CONTACTED',
      'CUSTOMER_INTERESTED',
      'VENUE_SHORTLISTED',
      'NEGOTIATION',
      'WAITING_FOR_CUSTOMER',
      'WAITING_FOR_VENUE',
    ];

    const [
      todaysLeads,
      newLeads,
      pendingFollowUps,
      missedFollowUps,
      tasksDueToday,
      upcomingFollowUps,
      confirmedBookings,
      lostLeads,
      totalAssigned,
      wonCount,
      availablePool,
      recentLeads,
      recentPool,
      confirmedWithBooking,
      siteVisitsUpcoming,
      negotiationLogsRecent,
    ] = await Promise.all([
      prisma.conciergeLead.count({
        where: { ...base, createdAt: { gte: todayStart, lte: todayEnd } },
      }),
      prisma.conciergeLead.count({
        where: { ...base, status: { in: ['NEW', 'ASSIGNED'] } },
      }),
      prisma.conciergeLeadFollowUp.count({
        where: {
          assigneeId: executiveId,
          status: 'PENDING',
          dueAt: { lte: todayEnd },
          lead: { deletedAt: null, currentAssigneeId: executiveId },
        },
      }),
      prisma.conciergeLeadFollowUp.count({
        where: {
          assigneeId: executiveId,
          status: 'MISSED',
          lead: { deletedAt: null, currentAssigneeId: executiveId },
        },
      }),
      prisma.conciergeLeadTask.count({
        where: {
          assigneeId: executiveId,
          deletedAt: null,
          status: { in: ['PENDING', 'IN_PROGRESS'] },
          dueAt: { gte: todayStart, lte: todayEnd },
          lead: { deletedAt: null, currentAssigneeId: executiveId },
        },
      }),
      prisma.conciergeLeadFollowUp.count({
        where: {
          assigneeId: executiveId,
          status: 'PENDING',
          dueAt: { gt: todayEnd },
          lead: { deletedAt: null, currentAssigneeId: executiveId },
        },
      }),
      prisma.conciergeLead.count({
        where: { ...base, status: 'BOOKING_CONFIRMED' },
      }),
      prisma.conciergeLead.count({
        where: { ...base, status: 'LOST' },
      }),
      prisma.conciergeLead.count({ where: base }),
      prisma.conciergeLead.count({
        where: { ...base, status: 'BOOKING_CONFIRMED' },
      }),
      prisma.conciergeLead.count({
        where: {
          deletedAt: null,
          currentAssigneeId: null,
          status: { notIn: ['LOST', 'CANCELLED', 'SPAM', 'BOOKING_CONFIRMED'] },
        },
      }),
      prisma.conciergeLead.findMany({
        where: { ...base, status: { in: openStatuses } },
        orderBy: { updatedAt: 'desc' },
        take: 6,
        include: leadInclude,
      }),
      prisma.conciergeLead.findMany({
        where: {
          deletedAt: null,
          currentAssigneeId: null,
          status: { notIn: ['LOST', 'CANCELLED', 'SPAM', 'BOOKING_CONFIRMED'] },
        },
        orderBy: { createdAt: 'desc' },
        take: 6,
        include: leadInclude,
      }),
      prisma.conciergeLead.findMany({
        where: { ...base, status: 'BOOKING_CONFIRMED' },
        select: {
          budget: true,
          convertedBooking: { select: { totalAmount: true } },
        },
      }),
      prisma.conciergeLeadSiteVisit.count({
        where: {
          status: 'SCHEDULED',
          scheduledAt: { gte: todayStart },
          lead: { deletedAt: null, currentAssigneeId: executiveId },
        },
      }),
      prisma.conciergeLeadNegotiationLog.count({
        where: {
          createdAt: { gte: todayStart, lte: todayEnd },
          lead: { deletedAt: null, currentAssigneeId: executiveId },
        },
      }),
    ]);

    const closed = wonCount + lostLeads;
    const conversionRate =
      closed > 0 ? Math.round((wonCount / closed) * 1000) / 10 : 0;

    const revenueGenerated = confirmedWithBooking.reduce((sum, row) => {
      if (row.convertedBooking?.totalAmount != null) {
        return sum + Number(row.convertedBooking.totalAmount);
      }
      return sum + (row.budget != null ? Number(row.budget) : 0);
    }, 0);

    const chartDays = 14;
    const chartStart = new Date(todayStart);
    chartStart.setDate(chartStart.getDate() - (chartDays - 1));

    const [openLeads, statusGroups, sourceGroups, trendLeads] = await Promise.all([
      prisma.conciergeLead.count({
        where: { ...base, status: { in: openStatuses } },
      }),
      prisma.conciergeLead.groupBy({
        by: ['status'],
        where: base,
        _count: { id: true },
      }),
      prisma.conciergeLead.groupBy({
        by: ['source'],
        where: base,
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 6,
      }),
      prisma.conciergeLead.findMany({
        where: {
          ...base,
          OR: [
            { createdAt: { gte: chartStart } },
            { status: { in: ['BOOKING_CONFIRMED', 'LOST'] }, updatedAt: { gte: chartStart } },
          ],
        },
        select: { createdAt: true, updatedAt: true, status: true },
      }),
    ]);

    const dayKey = (d: Date) => d.toISOString().slice(0, 10);
    const trendBuckets = new Map<string, { created: number; confirmed: number; lost: number }>();
    for (let i = chartDays - 1; i >= 0; i--) {
      const day = new Date(todayStart);
      day.setDate(day.getDate() - i);
      trendBuckets.set(dayKey(day), { created: 0, confirmed: 0, lost: 0 });
    }
    for (const lead of trendLeads) {
      const createdKey = dayKey(new Date(lead.createdAt));
      const createdBucket = trendBuckets.get(createdKey);
      if (createdBucket) createdBucket.created += 1;
      if (lead.status === 'BOOKING_CONFIRMED' || lead.status === 'LOST') {
        const closedKey = dayKey(new Date(lead.updatedAt));
        const closedBucket = trendBuckets.get(closedKey);
        if (closedBucket) {
          if (lead.status === 'BOOKING_CONFIRMED') closedBucket.confirmed += 1;
          else closedBucket.lost += 1;
        }
      }
    }
    const leadsTrend = [...trendBuckets.entries()].map(([date, values]) => ({
      date,
      label: new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
      ...values,
    }));

    const statusMap = new Map(statusGroups.map((g) => [g.status, g._count.id]));
    const statusBreakdown = [
      {
        key: 'pipeline',
        label: 'In pipeline',
        count: openStatuses.reduce((sum, s) => sum + (statusMap.get(s) || 0), 0),
      },
      {
        key: 'confirmed',
        label: 'Confirmed',
        count: statusMap.get('BOOKING_CONFIRMED') || 0,
      },
      { key: 'lost', label: 'Lost', count: statusMap.get('LOST') || 0 },
      {
        key: 'other',
        label: 'Cancelled / spam',
        count: (statusMap.get('CANCELLED') || 0) + (statusMap.get('SPAM') || 0),
      },
    ];

    const sourceBreakdown = sourceGroups.map((g) => ({
      source: g.source,
      count: g._count.id,
    }));

    return {
      kpis: {
        todaysLeads,
        pendingFollowUps,
        newLeads,
        missedFollowUps,
        tasksDueToday,
        upcomingFollowUps,
        confirmedBookings,
        lostLeads,
        conversionRate,
        revenueGenerated,
        totalAssigned,
        availablePool,
        siteVisitsUpcoming,
        negotiationLogsToday: negotiationLogsRecent,
        openLeads,
      },
      charts: {
        leadsTrend,
        statusBreakdown,
        sourceBreakdown,
      },
      recentLeads: recentLeads.slice(0, 3),
      availableLeads: recentPool.slice(0, 3),
    };
  }

  async getAdminOverview() {
    const base = { deletedAt: null } as const;
    const closedStatuses = ['BOOKING_CONFIRMED', 'LOST', 'CANCELLED', 'SPAM'] as const;
    const [total, unassigned, assigned, confirmed, lost, byStatus, openAssigned] =
      await Promise.all([
        prisma.conciergeLead.count({ where: base }),
        prisma.conciergeLead.count({ where: { ...base, currentAssigneeId: null } }),
        prisma.conciergeLead.count({ where: { ...base, currentAssigneeId: { not: null } } }),
        prisma.conciergeLead.count({ where: { ...base, status: 'BOOKING_CONFIRMED' } }),
        prisma.conciergeLead.count({ where: { ...base, status: 'LOST' } }),
        prisma.conciergeLead.groupBy({
          by: ['status'],
          where: base,
          _count: { _all: true },
        }),
        prisma.conciergeLead.findMany({
          where: {
            ...base,
            currentAssigneeId: { not: null },
            status: { notIn: [...closedStatuses] },
          },
          include: {
            currentAssignee: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                status: true,
                employee: {
                  select: {
                    id: true,
                    employeeCode: true,
                    status: true,
                    attendanceSessions: {
                      where: { checkOutAt: null },
                      take: 1,
                      select: { id: true, checkInAt: true },
                    },
                  },
                },
              },
            },
            followUps: {
              where: { status: 'PENDING' },
              orderBy: { dueAt: 'asc' },
              take: 3,
              select: { id: true, dueAt: true, notes: true, status: true },
            },
            _count: {
              select: {
                followUps: { where: { status: 'PENDING' } },
                tasks: {
                  where: {
                    deletedAt: null,
                    status: { in: ['PENDING', 'IN_PROGRESS'] },
                  },
                },
              },
            },
          },
          orderBy: { updatedAt: 'asc' },
          take: 500,
        }),
      ]);

    const now = Date.now();
    const ownerAbsentOpen = openAssigned
      .map((lead) => {
        const assignee = lead.currentAssignee;
        if (!assignee) return null;
        const checkedIn = (assignee.employee?.attendanceSessions?.length ?? 0) > 0;
        const accountInactive = assignee.status !== 'ACTIVE';
        const employeeInactive =
          Boolean(assignee.employee) && assignee.employee!.status !== 'ACTIVE';
        const absent = !checkedIn || accountInactive || employeeInactive;
        if (!absent) return null;

        const pendingFollowUps = lead._count.followUps;
        const openTasks = lead._count.tasks;
        const nextFollowUp = lead.followUps[0] ?? null;
        const overdueFollowUp = lead.followUps.some((f) => f.dueAt.getTime() < now);
        const reasons: string[] = [];
        if (accountInactive || employeeInactive) reasons.push('Account inactive');
        else if (!checkedIn) reasons.push('Not checked in');
        if (overdueFollowUp) reasons.push('Overdue follow-up');
        else if (pendingFollowUps > 0) reasons.push('Pending follow-up');
        if (openTasks > 0) reasons.push(`${openTasks} open task${openTasks === 1 ? '' : 's'}`);
        if (reasons.length === 1 && (reasons[0] === 'Not checked in' || reasons[0] === 'Account inactive')) {
          reasons.push('Open lead');
        }

        return {
          id: lead.id,
          leadNumber: lead.leadNumber,
          customerName: lead.customerName,
          phone: lead.phone,
          status: lead.status,
          preferredCity: lead.preferredCity,
          updatedAt: lead.updatedAt,
          pendingFollowUps,
          openTasks,
          overdueFollowUp,
          nextFollowUpDueAt: nextFollowUp?.dueAt ?? null,
          reasons,
          assignee: {
            id: assignee.id,
            firstName: assignee.firstName,
            lastName: assignee.lastName,
            email: assignee.email,
            employeeCode: assignee.employee?.employeeCode ?? null,
            checkedIn,
            status: assignee.status,
          },
        };
      })
      .filter((row): row is NonNullable<typeof row> => Boolean(row))
      // Prioritize overdue follow-ups, then pending work, then rest
      .sort((a, b) => {
        if (a.overdueFollowUp !== b.overdueFollowUp) return a.overdueFollowUp ? -1 : 1;
        if (a.pendingFollowUps !== b.pendingFollowUps) {
          return b.pendingFollowUps - a.pendingFollowUps;
        }
        return new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
      })
      .slice(0, 100);

    return {
      total,
      unassigned,
      assigned,
      confirmed,
      lost,
      byStatus: Object.fromEntries(byStatus.map((row) => [row.status, row._count._all])),
      ownerAbsentOpenCount: ownerAbsentOpen.length,
      ownerAbsentScanned: openAssigned.length,
      ownerAbsentOpen,
    };
  }

  /**
   * Customer booked a venue directly — mirror into the concierge pool so Lead Executives
   * can coordinate between customer and venue. Does not change CRM booking ownership.
   */
  async createFromCustomerBooking(input: {
    bookingId: string;
    bookingNumber: string;
    customerId: string;
    businessId: string;
    businessName: string;
    businessCity?: string | null;
    venueId?: string | null;
    eventType: EventType;
    eventDate: Date;
    guestCount: number;
    specialRequests?: string | null;
    totalAmount?: number | null;
  }) {
    const existing = await prisma.conciergeLead.findFirst({
      where: { convertedBookingId: input.bookingId, deletedAt: null },
      select: { id: true, leadNumber: true },
    });
    if (existing) return existing;

    const customer = await prisma.user.findFirst({
      where: { id: input.customerId, deletedAt: null },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
      },
    });
    if (!customer) {
      throw AppError.notFound('Customer not found for concierge lead');
    }

    const customerName =
      `${customer.firstName} ${customer.lastName}`.trim() || 'Customer';
    const phone =
      customer.phone?.trim() ||
      `unlisted-${customer.id.replace(/\W/g, '').slice(-10)}`;
    const leadNumber = generateConciergeLeadNumber();
    const notes = [
      `Customer booked ${input.businessName} directly.`,
      `Booking ${input.bookingNumber} is pending venue approval.`,
      input.specialRequests?.trim() ? `Special requests: ${input.specialRequests.trim()}` : null,
    ]
      .filter(Boolean)
      .join('\n');

    const lead = await prisma.$transaction(async (tx) => {
      const created = await tx.conciergeLead.create({
        data: {
          leadNumber,
          customerId: customer.id,
          customerName,
          phone,
          email: realCustomerEmail(customer.email),
          eventType: input.eventType,
          guestCount: input.guestCount,
          preferredCity: input.businessCity?.trim() || undefined,
          preferredDate: input.eventDate,
          budget: input.totalAmount != null ? new Prisma.Decimal(input.totalAmount) : undefined,
          specialRequirements: input.specialRequests?.trim() || undefined,
          additionalNotes: notes,
          source: 'CONTACT_VENUE',
          status: 'NEW',
          currentAssigneeId: null,
          convertedBookingId: input.bookingId,
          requirementsCompleteness: computeRequirementsCompleteness({
            eventType: input.eventType,
            preferredCity: input.businessCity,
            preferredDate: input.eventDate,
            dateFlexible: false,
            guestCount: input.guestCount,
            budget: input.totalAmount ?? null,
          }),
        },
      });

      await tx.conciergeLeadStatusHistory.create({
        data: {
          leadId: created.id,
          fromStatus: null,
          toStatus: 'NEW',
          changedById: customer.id,
          reason: 'Lead created from customer venue booking request',
        },
      });

      await tx.conciergeLeadTimeline.create({
        data: {
          leadId: created.id,
          actorId: customer.id,
          eventType: ConciergeTimelineEventType.LEAD_CREATED,
          title: 'Lead created from customer booking',
          body: `Customer requested ${input.businessName}. Booking ${input.bookingNumber} awaits venue approval.`,
          metadata: {
            bookingId: input.bookingId,
            bookingNumber: input.bookingNumber,
            businessId: input.businessId,
            source: 'CONTACT_VENUE',
          },
        },
      });

      await tx.conciergeLeadRecommendation.create({
        data: {
          leadId: created.id,
          businessId: input.businessId,
          venueId: input.venueId || undefined,
          recommendedById: customer.id,
          rank: 1,
          notes: `Customer selected this venue via direct booking (${input.bookingNumber}).`,
          pricingSnapshot: {
            businessName: input.businessName,
            city: input.businessCity ?? null,
            totalAmount: input.totalAmount ?? null,
            source: 'customer_booking',
          } as Prisma.InputJsonValue,
          status: ConciergeRecommendationStatus.SHARED,
        },
      });

      await tx.conciergeLeadAudit.create({
        data: {
          leadId: created.id,
          actorId: customer.id,
          action: 'LEAD_CREATED_FROM_BOOKING',
          newData: {
            leadNumber,
            status: 'NEW',
            source: 'CONTACT_VENUE',
            bookingId: input.bookingId,
            bookingNumber: input.bookingNumber,
          },
        },
      });

      return created;
    });

    await notificationService.notifyLeadExecutives({
      type: 'NEW_LEAD',
      title: 'New venue booking request',
      message: `${lead.customerName} booked ${input.businessName} · ${lead.leadNumber}`,
      data: {
        portal: 'concierge',
        conciergeLeadId: lead.id,
        leadId: lead.id,
        leadNumber: lead.leadNumber,
        bookingId: input.bookingId,
        bookingNumber: input.bookingNumber,
        businessId: input.businessId,
      },
    });

    void notifyLeadCreatedWhatsApp(lead).catch((err) => {
      logger.warn(
        `WhatsApp lead-created notify failed for ${lead.leadNumber}: ${
          err instanceof Error ? err.message : 'unknown'
        }`,
      );
    });

    return lead;
  }
}

export const conciergeLeadService = new ConciergeLeadService();
