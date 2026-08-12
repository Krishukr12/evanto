import cron, { type ScheduledTask } from 'node-cron';
import {
  ConciergeTimelineEventType,
  prisma,
} from '@venue-manager/database';
import { config } from '../../../config';
import { logger } from '../../../lib/logger';
import {
  PLATFORM_CRON_IDS,
  recordCronFailure,
  recordCronStart,
  recordCronSuccess,
  registerCron,
} from '../../../lib/cron-run-tracker';
import { outboundNotificationService } from '../services/NotificationService';
import { NotificationEvent } from '../types/notification.types';
import { activeAdmins, activeLeadExecutives } from '../services/hooks';
import { leadPortalUrl } from '../services/links';

let task: ScheduledTask | null = null;
let running = false;

const LEAD_SLA_SCHEDULE = '*/10 * * * *';

/**
 * Follow-up + escalation for untouched concierge leads.
 * - After LEAD_FOLLOWUP_MINUTES: remind executives (pool) or assignee
 * - After LEAD_SLA_MINUTES: escalate to sales execs + super admins
 */
export async function runLeadSlaSweep() {
  if (!config.notifications.enabled) {
    return { followUps: 0, escalations: 0 };
  }

  const now = Date.now();
  const followUpMs = config.notifications.leadFollowUpMinutes * 60_000;
  const slaMs = config.notifications.leadSlaMinutes * 60_000;

  const candidates = await prisma.conciergeLead.findMany({
    where: {
      deletedAt: null,
      status: { in: ['NEW', 'ASSIGNED'] },
    },
    select: {
      id: true,
      leadNumber: true,
      customerName: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      currentAssigneeId: true,
      currentAssignee: {
        select: { id: true, phone: true, firstName: true, lastName: true },
      },
      timeline: {
        where: {
          eventType: {
            notIn: [
              ConciergeTimelineEventType.LEAD_CREATED,
              ConciergeTimelineEventType.ASSIGNED,
              ConciergeTimelineEventType.REASSIGNED,
            ],
          },
        },
        take: 1,
        select: { id: true },
      },
    },
    take: 100,
  });

  let followUps = 0;
  let escalations = 0;

  for (const lead of candidates) {
    // "Untouched" = no meaningful timeline activity beyond create/assign
    if (lead.timeline.length > 0) continue;

    const ageMs = now - lead.createdAt.getTime();
    const minutesWaiting = Math.floor(ageMs / 60_000);
    const openUrl = leadPortalUrl(lead.id, true);
    const payload = {
      customerName: lead.customerName,
      leadNumber: lead.leadNumber,
      leadId: lead.id,
      minutesWaiting,
      openUrl,
      assigneeName: lead.currentAssignee
        ? `${lead.currentAssignee.firstName} ${lead.currentAssignee.lastName}`.trim()
        : 'Unassigned',
    };

    if (ageMs >= followUpMs && ageMs < slaMs) {
      const recipients =
        lead.currentAssignee?.phone
          ? [lead.currentAssignee]
          : await activeLeadExecutives();

      for (const recipient of recipients) {
        if (!recipient.phone) continue;
        const result = await outboundNotificationService.send({
          event: NotificationEvent.LEAD_FOLLOWUP,
          channel: 'whatsapp',
          recipient: {
            phone: recipient.phone,
            userId: recipient.id,
            name:
              'firstName' in recipient
                ? `${recipient.firstName} ${recipient.lastName}`.trim()
                : undefined,
          },
          payload,
          conciergeLeadId: lead.id,
          dedupeKey: `lead-followup-${lead.id}-${recipient.id}`,
        });
        if (result.accepted) followUps += 1;
      }
    }

    if (ageMs >= slaMs) {
      const managers = await activeAdmins();
      for (const admin of managers) {
        if (!admin.phone) continue;
        const result = await outboundNotificationService.send({
          event: NotificationEvent.LEAD_ESCALATED,
          channel: 'whatsapp',
          recipient: {
            phone: admin.phone,
            userId: admin.id,
            name: `${admin.firstName} ${admin.lastName}`.trim(),
          },
          payload: {
            ...payload,
            openUrl: leadPortalUrl(lead.id, false),
          },
          conciergeLeadId: lead.id,
          dedupeKey: `lead-escalate-${lead.id}-${admin.id}`,
        });
        if (result.accepted) escalations += 1;
      }
    }
  }

  return { followUps, escalations, scanned: candidates.length };
}

export async function runLeadSlaTracked(source = 'manual') {
  if (running) {
    logger.warn(`Lead SLA skipped — already running (source=${source})`);
    return null;
  }
  running = true;
  const started = Date.now();
  recordCronStart(PLATFORM_CRON_IDS.LEAD_SLA_ESCALATION);
  try {
    const result = await runLeadSlaSweep();
    const durationMs = Date.now() - started;
    recordCronSuccess(PLATFORM_CRON_IDS.LEAD_SLA_ESCALATION, durationMs);
    logger.info(
      `Lead SLA sweep (${source}): followUps=${result.followUps} escalations=${result.escalations} scanned=${result.scanned ?? 0}`,
    );
    return result;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'unknown';
    recordCronFailure(PLATFORM_CRON_IDS.LEAD_SLA_ESCALATION, message, Date.now() - started);
    logger.error(`Lead SLA sweep error (${source}): ${message}`);
    return null;
  } finally {
    running = false;
  }
}

export function startLeadSlaCron() {
  registerCron({
    id: PLATFORM_CRON_IDS.LEAD_SLA_ESCALATION,
    name: 'Lead SLA Escalation',
    description: 'WhatsApp follow-up and escalation for untouched concierge leads',
    schedule: LEAD_SLA_SCHEDULE,
    timezone: 'UTC',
    enabled: config.notifications.enabled && config.notifications.baileysEnabled,
  });

  if (!config.notifications.enabled) {
    logger.info('Lead SLA WhatsApp cron disabled (NOTIFICATION_ENABLED=false)');
    return;
  }
  if (!config.notifications.baileysEnabled) {
    logger.info('Lead SLA WhatsApp cron disabled (WHATSAPP_BAILEYS_ENABLED≠true)');
    return;
  }
  if (task) return;

  task = cron.schedule(
    LEAD_SLA_SCHEDULE,
    () => {
      void runLeadSlaTracked('cron');
    },
    { timezone: 'UTC' },
  );

  logger.info(`Lead SLA WhatsApp cron started (${LEAD_SLA_SCHEDULE} UTC)`);
}

export function stopLeadSlaCron() {
  if (task) {
    task.stop();
    task = null;
    logger.info('Lead SLA WhatsApp cron stopped');
  }
}

export function isLeadSlaCronRunning() {
  return Boolean(task);
}
