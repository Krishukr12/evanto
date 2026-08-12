import { Worker, type ConnectionOptions, type Job } from 'bullmq';
import {
  ConciergeCommChannel,
  ConciergeCommDirection,
  ConciergeTimelineEventType,
  prisma,
} from '@venue-manager/database';
import { getRedis } from '../../../lib/redis';
import { logger } from '../../../lib/logger';
import { getWhatsAppProvider } from '../providers';
import type { NotificationJobData, NotificationLogEntry } from '../types/notification.types';
import { NOTIFICATION_QUEUE_NAME } from './notification.queue';

function connection(): ConnectionOptions {
  return getRedis() as unknown as ConnectionOptions;
}

let worker: Worker<NotificationJobData> | null = null;

function logDelivery(entry: NotificationLogEntry) {
  const line = [
    `[notifications]`,
    `status=${entry.status}`,
    `event=${entry.event}`,
    `provider=${entry.provider}`,
    `recipient=${entry.recipient}`,
    `channel=${entry.channel}`,
    `ts=${entry.timestamp}`,
    entry.providerMessageId ? `msgId=${entry.providerMessageId}` : null,
    entry.error ? `error=${entry.error}` : null,
  ]
    .filter(Boolean)
    .join(' ');

  if (entry.status === 'failed') logger.error(line);
  else logger.info(line);
}

async function persistLeadCommunication(job: NotificationJobData, status: 'sent' | 'failed', error?: string) {
  if (!job.conciergeLeadId) return;
  try {
    await prisma.conciergeLeadCommunication.create({
      data: {
        leadId: job.conciergeLeadId,
        actorId: job.actorId || null,
        channel: ConciergeCommChannel.WHATSAPP,
        direction: ConciergeCommDirection.OUTBOUND,
        subject: job.rendered.subject || String(job.event),
        body: job.rendered.body,
        metadata: {
          event: job.event,
          provider: job.provider,
          toPhone: job.toPhone,
          status,
          error: error || null,
        },
      },
    });

    if (status === 'sent') {
      await prisma.conciergeLeadTimeline.create({
        data: {
          leadId: job.conciergeLeadId,
          actorId: job.actorId || null,
          eventType: ConciergeTimelineEventType.WHATSAPP_SENT,
          title: `WhatsApp: ${job.rendered.subject || job.event}`,
          body: `Sent to +${job.toPhone}`,
          metadata: {
            event: job.event,
            provider: job.provider,
            toPhone: job.toPhone,
          },
        },
      });
    }
  } catch (err) {
    logger.warn(
      `[notifications] failed to persist lead communication: ${
        err instanceof Error ? err.message : 'unknown'
      }`,
    );
  }
}

export async function processNotificationJob(job: Job<NotificationJobData>) {
  const data = job.data;
  const provider = getWhatsAppProvider();

  if (data.channel !== 'whatsapp') {
    throw new Error(`Unsupported channel in worker: ${data.channel}`);
  }

  const result = await provider.sendMessage(data.toPhone, data.rendered);
  const timestamp = new Date().toISOString();

  if (!result.success) {
    logDelivery({
      id: data.id,
      recipient: data.toPhone,
      event: String(data.event),
      provider: data.provider,
      channel: data.channel,
      status: 'failed',
      timestamp,
      error: result.error,
      conciergeLeadId: data.conciergeLeadId,
    });
    await persistLeadCommunication(data, 'failed', result.error);
    throw new Error(result.error || 'WhatsApp send failed');
  }

  logDelivery({
    id: data.id,
    recipient: data.toPhone,
    event: String(data.event),
    provider: data.provider,
    channel: data.channel,
    status: 'sent',
    timestamp,
    providerMessageId: result.providerMessageId,
    conciergeLeadId: data.conciergeLeadId,
  });
  await persistLeadCommunication(data, 'sent');
  return result;
}

export function startNotificationWorker() {
  if (worker) return worker;

  worker = new Worker<NotificationJobData>(
    NOTIFICATION_QUEUE_NAME,
    processNotificationJob,
    {
      connection: connection(),
      concurrency: 3,
    },
  );

  worker.on('completed', (job) => {
    logger.debug(`[notifications] job completed: ${job.id}`);
  });
  worker.on('failed', (job, err) => {
    logger.error(`[notifications] job failed: ${job?.id} — ${err.message}`);
  });

  logger.info('BullMQ notification worker started');
  return worker;
}

export function isNotificationWorkerRunning() {
  return Boolean(worker);
}

export async function stopNotificationWorker() {
  if (worker) {
    await worker.close();
    worker = null;
  }
}
