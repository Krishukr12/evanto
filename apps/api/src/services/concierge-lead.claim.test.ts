import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../config', () => ({
  config: {
    platform: { gstPercent: 18, commissionPercent: 12 },
    urls: { superAdmin: 'http://localhost:3002' },
    saas: { enforcement: true },
  },
}));

vi.mock('./audit.service', () => ({
  auditService: { log: vi.fn().mockResolvedValue(undefined) },
}));

vi.mock('./notification.service', () => ({
  notificationService: {
    notify: vi.fn().mockResolvedValue(undefined),
    notifyLeadExecutives: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('./business.service', () => ({
  businessService: { searchPublic: vi.fn() },
}));

const userFindFirst = vi.fn();
const leadFindFirst = vi.fn();
const leadUpdate = vi.fn();
const leadFindMany = vi.fn();
const leadCount = vi.fn();
const assignmentUpdateMany = vi.fn();
const assignmentCreate = vi.fn();
const statusHistoryCreate = vi.fn();
const timelineCreate = vi.fn();
const auditCreate = vi.fn();

vi.mock('@venue-manager/database', () => ({
  ConciergeAssignmentType: { MANUAL: 'MANUAL', BULK: 'BULK', AUTO: 'AUTO' },
  ConciergeFollowUpStatus: {
    PENDING: 'PENDING',
    COMPLETED: 'COMPLETED',
    MISSED: 'MISSED',
    CANCELLED: 'CANCELLED',
  },
  ConciergeLeadStatus: {
    NEW: 'NEW',
    ASSIGNED: 'ASSIGNED',
    CONTACTED: 'CONTACTED',
    BOOKING_CONFIRMED: 'BOOKING_CONFIRMED',
  },
  ConciergeRecommendationStatus: {
    SUGGESTED: 'SUGGESTED',
    SHARED: 'SHARED',
    ACCEPTED: 'ACCEPTED',
    REJECTED: 'REJECTED',
  },
  ConciergeTaskType: { OTHER: 'OTHER', CALL_CUSTOMER: 'CALL_CUSTOMER' },
  ConciergeTimelineEventType: {
    ASSIGNED: 'ASSIGNED',
    REASSIGNED: 'REASSIGNED',
    NOTE_ADDED: 'NOTE_ADDED',
    FOLLOW_UP_SCHEDULED: 'FOLLOW_UP_SCHEDULED',
    FOLLOW_UP_DONE: 'FOLLOW_UP_DONE',
    TASK_CREATED: 'TASK_CREATED',
    TASK_COMPLETED: 'TASK_COMPLETED',
    VENUE_RECOMMENDED: 'VENUE_RECOMMENDED',
    BOOKING_CONFIRMED: 'BOOKING_CONFIRMED',
    STATUS_CHANGED: 'STATUS_CHANGED',
    LOST: 'LOST',
    CANCELLED: 'CANCELLED',
    LEAD_CREATED: 'LEAD_CREATED',
  },
  BookingStatus: {
    PENDING_OWNER_APPROVAL: 'PENDING_OWNER_APPROVAL',
    CONFIRMED: 'CONFIRMED',
  },
  BusinessStatus: { APPROVED: 'APPROVED' },
  EventType: { WEDDING: 'WEDDING', OTHER: 'OTHER' },
  TaskPriority: { MEDIUM: 'MEDIUM' },
  TaskStatus: { PENDING: 'PENDING', COMPLETED: 'COMPLETED' },
  UserRole: { LEAD_EXECUTIVE: 'LEAD_EXECUTIVE', CUSTOMER: 'CUSTOMER', SUPER_ADMIN: 'SUPER_ADMIN' },
  Prisma: { Decimal: class Decimal { constructor(public v: number) {} }, InputJsonValue: {} },
  softDeleteData: () => ({ deletedAt: new Date() }),
  prisma: {
    user: { findFirst: (...a: unknown[]) => userFindFirst(...a), create: vi.fn() },
    conciergeLead: {
      findFirst: (...a: unknown[]) => leadFindFirst(...a),
      update: (...a: unknown[]) => leadUpdate(...a),
      findMany: (...a: unknown[]) => leadFindMany(...a),
      count: (...a: unknown[]) => leadCount(...a),
      create: vi.fn(),
      groupBy: vi.fn().mockResolvedValue([]),
    },
    conciergeLeadAssignment: {
      updateMany: (...a: unknown[]) => assignmentUpdateMany(...a),
      create: (...a: unknown[]) => assignmentCreate(...a),
    },
    conciergeLeadStatusHistory: {
      create: (...a: unknown[]) => statusHistoryCreate(...a),
    },
    conciergeLeadTimeline: {
      create: (...a: unknown[]) => timelineCreate(...a),
    },
    conciergeLeadAudit: {
      create: (...a: unknown[]) => auditCreate(...a),
    },
    conciergeLeadNote: { create: vi.fn() },
    conciergeLeadFollowUp: { create: vi.fn(), findFirst: vi.fn(), update: vi.fn(), count: vi.fn() },
    conciergeLeadTask: { create: vi.fn(), findFirst: vi.fn(), update: vi.fn() },
    conciergeLeadRecommendation: {
      create: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
    business: { findFirst: vi.fn() },
    venue: { findFirst: vi.fn() },
    booking: { create: vi.fn() },
    bookingStatusHistory: { create: vi.fn() },
    notification: { findFirst: vi.fn() },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        conciergeLead: {
          findFirst: (...a: unknown[]) => leadFindFirst(...a),
          update: (...a: unknown[]) => leadUpdate(...a),
          create: vi.fn(),
        },
        conciergeLeadAssignment: {
          updateMany: (...a: unknown[]) => assignmentUpdateMany(...a),
          create: (...a: unknown[]) => assignmentCreate(...a),
        },
        conciergeLeadStatusHistory: {
          create: (...a: unknown[]) => statusHistoryCreate(...a),
        },
        conciergeLeadTimeline: {
          create: (...a: unknown[]) => timelineCreate(...a),
        },
        conciergeLeadAudit: {
          create: (...a: unknown[]) => auditCreate(...a),
        },
        conciergeLeadNote: { create: vi.fn() },
        conciergeLeadRecommendation: {
          create: vi.fn(),
          update: vi.fn(),
        },
        booking: { create: vi.fn() },
        bookingStatusHistory: { create: vi.fn() },
      };
      return fn(tx);
    },
  },
}));

vi.mock('@venue-manager/utils', async () => {
  const actual = await vi.importActual<typeof import('@venue-manager/utils')>(
    '@venue-manager/utils',
  );
  return {
    ...actual,
    generateConciergeLeadNumber: () => 'CL-TEST-1',
    generateBookingNumber: () => 'BK-TEST-1',
    calculateGST: (subtotal: number) => ({
      cgst: subtotal * 0.09,
      sgst: subtotal * 0.09,
      igst: 0,
      total: subtotal * 1.18,
    }),
  };
});

import { conciergeLeadService } from './concierge-lead.service';

const execUser = {
  id: 'le1',
  role: 'LEAD_EXECUTIVE',
  status: 'ACTIVE',
  deletedAt: null,
  leadExecutiveProfile: { status: 'ACTIVE' },
};

describe('conciergeLeadService.claim', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    userFindFirst.mockResolvedValue(execUser);
  });

  it('rejects when lead is missing', async () => {
    leadFindFirst.mockResolvedValue(null);
    await expect(conciergeLeadService.claim('le1', 'missing')).rejects.toMatchObject({
      statusCode: 404,
    });
  });

  it('rejects when another executive already claimed', async () => {
    leadFindFirst.mockResolvedValue({
      id: 'lead1',
      currentAssigneeId: 'le2',
      status: 'ASSIGNED',
      deletedAt: null,
      customerName: 'A',
      leadNumber: 'CL-1',
    });
    await expect(conciergeLeadService.claim('le1', 'lead1')).rejects.toMatchObject({
      statusCode: 409,
    });
  });

  it('is idempotent when already claimed by self', async () => {
    leadFindFirst
      .mockResolvedValueOnce({
        id: 'lead1',
        currentAssigneeId: 'le1',
        status: 'ASSIGNED',
        deletedAt: null,
      })
      // getById
      .mockResolvedValueOnce({
        id: 'lead1',
        currentAssigneeId: 'le1',
        status: 'ASSIGNED',
        deletedAt: null,
        assignments: [],
        notes: [],
        followUps: [],
        tasks: [],
        recommendations: [],
        timeline: [],
        statusHistory: [],
      });

    const result = await conciergeLeadService.claim('le1', 'lead1');
    expect(result.id).toBe('lead1');
    expect(assignmentCreate).not.toHaveBeenCalled();
  });

  it('claims an unassigned NEW lead', async () => {
    leadFindFirst
      .mockResolvedValueOnce({
        id: 'lead1',
        currentAssigneeId: null,
        status: 'NEW',
        deletedAt: null,
        customerName: 'Riya',
        leadNumber: 'CL-1',
      })
      // assign → find existing
      .mockResolvedValueOnce({
        id: 'lead1',
        currentAssigneeId: null,
        status: 'NEW',
        deletedAt: null,
        customerName: 'Riya',
        leadNumber: 'CL-1',
      })
      // getById after assign
      .mockResolvedValueOnce({
        id: 'lead1',
        currentAssigneeId: 'le1',
        status: 'ASSIGNED',
        deletedAt: null,
        assignments: [],
        notes: [],
        followUps: [],
        tasks: [],
        recommendations: [],
        timeline: [],
        statusHistory: [],
      });

    userFindFirst
      .mockResolvedValueOnce(execUser) // claim assert
      .mockResolvedValueOnce(execUser); // assign assert

    const result = await conciergeLeadService.claim('le1', 'lead1');
    expect(result.currentAssigneeId).toBe('le1');
    expect(assignmentCreate).toHaveBeenCalled();
    expect(leadUpdate).toHaveBeenCalled();
  });
});

describe('conciergeLeadService activity ownership', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('blocks notes on unclaimed pool leads for executives', async () => {
    leadFindFirst.mockResolvedValue({
      id: 'lead1',
      currentAssigneeId: null,
      status: 'NEW',
      deletedAt: null,
    });
    await expect(
      conciergeLeadService.addNote('le1', 'lead1', { body: 'hi' }, { assigneeId: 'le1' }),
    ).rejects.toMatchObject({ statusCode: 403 });
  });
});
