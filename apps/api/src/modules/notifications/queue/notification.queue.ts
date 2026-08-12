import { Queue, type ConnectionOptions, type JobsOptions } from 'bullmq';
import { v4 as uuidv4 } from 'uuid';
import { getRedis } from '../../../lib/redis';
import { logger } from '../../../lib/logger';
import type { NotificationJobData } from '../types/notification.types';

export const NOTIFICATION_QUEUE_NAME = 'outbound-notifications';

function connection(): ConnectionOptions {
  return getRedis() as unknown as ConnectionOptions;
}

let notificationQueue: Queue<NotificationJobData> | null = null;

export function getNotificationQueue(): Queue<NotificationJobData> {
  if (!notificationQueue) {
    notificationQueue = new Queue<NotificationJobData>(NOTIFICATION_QUEUE_NAME, {
      connection: connection(),
      defaultJobOptions: {
        attempts: 5,
        backoff: { type: 'exponential', delay: 3000 },
        removeOnComplete: 200,
        removeOnFail: 500,
      },
    });
  }
  return notificationQueue;
}

export type EnqueueNotificationInput = Omit<NotificationJobData, 'id' | 'enqueuedAt'> & {
  id?: string;
  delayMs?: number;
  dedupeKey?: string;
};

export async function enqueueNotification(
  data: EnqueueNotificationInput,
): Promise<{ queued: boolean; jobId: string; fallback?: boolean }> {
  const id = data.id || uuidv4();
  const { delayMs, dedupeKey, ...rest } = data;
  const jobData: NotificationJobData = {
    ...rest,
    id,
    enqueuedAt: new Date().toISOString(),
  };

  const opts: JobsOptions = {
    jobId: dedupeKey || `notif-${id}`,
    delay: delayMs && delayMs > 0 ? delayMs : undefined,
  };

  try {
    const queue = getNotificationQueue();
    await queue.add('send', jobData, opts);
    logger.info(
      `[notifications] queued event=${jobData.event} to=${jobData.toPhone} provider=${jobData.provider} id=${id}`,
    );
    return { queued: true, jobId: id };
  } catch (err) {
    logger.error(
      `[notifications] queue unavailable: ${err instanceof Error ? err.message : 'unknown'}`,
    );
    return { queued: false, jobId: id, fallback: true };
  }
}

export async function getNotificationQueueStats() {
  try {
    const queue = getNotificationQueue();
    const [waiting, active, completed, failed, delayed] = await Promise.all([
      queue.getWaitingCount(),
      queue.getActiveCount(),
      queue.getCompletedCount(),
      queue.getFailedCount(),
      queue.getDelayedCount(),
    ]);
    return { waiting, active, completed, failed, delayed };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : 'Queue unavailable',
    };
  }
}

export async function drainFailedNotificationJobs(): Promise<number> {
  try {
    const queue = getNotificationQueue();
    const failedJobs = await queue.getFailed(0, 999);
    await Promise.all(failedJobs.map((j) => j.remove()));
    return failedJobs.length;
  } catch {
    return 0;
  }
}

export async function closeNotificationQueue() {
  if (notificationQueue) {
    await notificationQueue.close();
    notificationQueue = null;
  }
}
