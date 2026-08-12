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

const notify = vi.fn().mockResolvedValue(undefined);
vi.mock('./notification.service', () => ({
  notificationService: {
    notify: (...a: unknown[]) => notify(...a),
    notifyLeadExecutives: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('./business.service', () => ({
  businessService: { searchPublic: vi.fn() },
}));

const followUpFindMany = vi.fn();
const followUpUpdate = vi.fn();
const notificationFindFirst = vi.fn();
const timelineCreate = vi.fn();

vi.mock('@venue-manager/database', () => ({
  ConciergeFollowUpStatus: {
    PENDING: 'PENDING',
    COMPLETED: 'COMPLETED',
    MISSED: 'MISSED',
    CANCELLED: 'CANCELLED',
  },
  ConciergeTimelineEventType: {
    FOLLOW_UP_DONE: 'FOLLOW_UP_DONE',
  },
  prisma: {
    conciergeLeadFollowUp: {
      findMany: (...a: unknown[]) => followUpFindMany(...a),
      update: (...a: unknown[]) => followUpUpdate(...a),
    },
    notification: {
      findFirst: (...a: unknown[]) => notificationFindFirst(...a),
    },
    conciergeLeadTimeline: {
      create: (...a: unknown[]) => timelineCreate(...a),
    },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        conciergeLeadFollowUp: {
          update: (...a: unknown[]) => followUpUpdate(...a),
        },
        conciergeLeadTimeline: {
          create: (...a: unknown[]) => timelineCreate(...a),
        },
      };
      return fn(tx);
    },
  },
}));

import { runConciergeFollowUpSweep } from './concierge-followup-sweep.service';

describe('runConciergeFollowUpSweep', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('reminds due-soon follow-ups once and marks overdue as missed', async () => {
    const soon = new Date(Date.now() + 30 * 60 * 1000);
    const overdue = new Date(Date.now() - 60 * 60 * 1000);

    followUpFindMany
      .mockResolvedValueOnce([
        {
          id: 'fu-soon',
          assigneeId: 'le1',
          leadId: 'lead1',
          dueAt: soon,
          lead: { id: 'lead1', leadNumber: 'CL-1', customerName: 'Asha' },
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 'fu-late',
          assigneeId: 'le1',
          leadId: 'lead2',
          dueAt: overdue,
          lead: { id: 'lead2', leadNumber: 'CL-2', customerName: 'Bala' },
        },
      ]);

    notificationFindFirst.mockResolvedValue(null);
    followUpUpdate.mockResolvedValue({});
    timelineCreate.mockResolvedValue({});

    const result = await runConciergeFollowUpSweep();

    expect(result.reminded).toBe(1);
    expect(result.missed).toBe(1);
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'le1',
        type: 'TASK_REMINDER',
        data: expect.objectContaining({ followUpId: 'fu-soon', portal: 'concierge' }),
      }),
    );
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'SYSTEM',
        data: expect.objectContaining({ followUpId: 'fu-late' }),
      }),
    );
    expect(followUpUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'fu-late' },
        data: expect.objectContaining({ status: 'MISSED' }),
      }),
    );
  });

  it('skips reminder when already notified recently', async () => {
    followUpFindMany
      .mockResolvedValueOnce([
        {
          id: 'fu-soon',
          assigneeId: 'le1',
          leadId: 'lead1',
          dueAt: new Date(Date.now() + 10 * 60 * 1000),
          lead: { id: 'lead1', leadNumber: 'CL-1', customerName: 'Asha' },
        },
      ])
      .mockResolvedValueOnce([]);

    notificationFindFirst.mockResolvedValue({ id: 'n1' });

    const result = await runConciergeFollowUpSweep();
    expect(result.reminded).toBe(0);
    expect(notify).not.toHaveBeenCalled();
  });
});
