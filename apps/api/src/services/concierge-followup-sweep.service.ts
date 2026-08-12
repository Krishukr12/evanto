import {
  ConciergeFollowUpStatus,
  ConciergeTimelineEventType,
  prisma,
} from '@venue-manager/database';
import { logger } from '../lib/logger';
import { notificationService } from '../services/notification.service';

/**
 * Follow-up hygiene:
 * 1) Remind assignees of PENDING follow-ups due within the next hour
 * 2) Mark overdue PENDING follow-ups as MISSED and notify once
 */
export async function runConciergeFollowUpSweep() {
  const now = new Date();
  const inOneHour = new Date(now.getTime() + 60 * 60 * 1000);

  const dueSoon = await prisma.conciergeLeadFollowUp.findMany({
    where: {
      status: ConciergeFollowUpStatus.PENDING,
      dueAt: { gte: now, lte: inOneHour },
      lead: { deletedAt: null },
    },
    include: {
      lead: { select: { id: true, leadNumber: true, customerName: true } },
    },
    take: 100,
  });

  let reminded = 0;
  for (const fu of dueSoon) {
    const already = await prisma.notification.findFirst({
      where: {
        userId: fu.assigneeId,
        type: 'TASK_REMINDER',
        createdAt: { gte: new Date(now.getTime() - 12 * 60 * 60 * 1000) },
        data: { path: ['followUpId'], equals: fu.id },
      },
      select: { id: true },
    });
    if (already) continue;

    await notificationService.notify({
      userId: fu.assigneeId,
      type: 'TASK_REMINDER',
      title: 'Follow-up due soon',
      message: `${fu.lead.customerName} · ${fu.lead.leadNumber}`,
      data: {
        portal: 'concierge',
        conciergeLeadId: fu.leadId,
        followUpId: fu.id,
      },
    });
    reminded += 1;
  }

  const overdue = await prisma.conciergeLeadFollowUp.findMany({
    where: {
      status: ConciergeFollowUpStatus.PENDING,
      dueAt: { lt: now },
      lead: { deletedAt: null },
    },
    include: {
      lead: { select: { id: true, leadNumber: true, customerName: true } },
    },
    take: 100,
  });

  let missed = 0;
  for (const fu of overdue) {
    await prisma.$transaction(async (tx) => {
      await tx.conciergeLeadFollowUp.update({
        where: { id: fu.id },
        data: {
          status: ConciergeFollowUpStatus.MISSED,
          completedAt: now,
        },
      });
      await tx.conciergeLeadTimeline.create({
        data: {
          leadId: fu.leadId,
          eventType: ConciergeTimelineEventType.FOLLOW_UP_DONE,
          title: 'Follow-up marked missed',
          body: 'Auto-marked overdue by Booking Concierge sweep',
          metadata: { followUpId: fu.id, auto: true },
        },
      });
    });

    await notificationService.notify({
      userId: fu.assigneeId,
      type: 'SYSTEM',
      title: 'Follow-up missed',
      message: `${fu.lead.customerName} · ${fu.lead.leadNumber} was overdue`,
      data: {
        portal: 'concierge',
        conciergeLeadId: fu.leadId,
        followUpId: fu.id,
      },
    });
    missed += 1;
  }

  return { reminded, missed, scannedDueSoon: dueSoon.length, scannedOverdue: overdue.length };
}

export async function runConciergeFollowUpSafely(source: string) {
  try {
    const result = await runConciergeFollowUpSweep();
    logger.info(
      `Concierge follow-up sweep (${source}): reminded=${result.reminded} missed=${result.missed}`,
    );
    return result;
  } catch (err) {
    logger.error(
      `Concierge follow-up sweep error (${source}): ${
        err instanceof Error ? err.message : 'unknown'
      }`,
    );
    return null;
  }
}
