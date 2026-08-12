import { Queue, Worker, type ConnectionOptions, type Job } from 'bullmq';
import { getRedis } from '../lib/redis';
import { logger } from '../lib/logger';
import { emailService } from '../services/email.service';
import {
  startNotificationWorker,
  stopNotificationWorker,
  closeNotificationQueue,
  getNotificationQueueStats,
  isNotificationWorkerRunning,
} from '../modules/notifications';

export const QUEUE_NAMES = {
  EMAIL: 'email',
} as const;

let emailWorkerStarted = false;
let notificationWorkerStarted = false;

export type EmailJobData = {
  to: string;
  subject: string;
  message: string;
  kind?: 'booking_update' | 'generic';
};

function connection(): ConnectionOptions {
  // BullMQ expects ioredis-compatible connection; reuse shared client
  return getRedis() as unknown as ConnectionOptions;
}

let emailQueue: Queue<EmailJobData> | null = null;
let emailWorker: Worker<EmailJobData> | null = null;

export function getEmailQueue() {
  if (!emailQueue) {
    emailQueue = new Queue<EmailJobData>(QUEUE_NAMES.EMAIL, {
      connection: connection(),
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: 100,
        removeOnFail: 200,
      },
    });
  }
  return emailQueue;
}

export async function enqueueEmail(data: EmailJobData) {
  try {
    const queue = getEmailQueue();
    await queue.add('send', data, {
      jobId: `email-${data.to}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    });
    return { queued: true as const };
  } catch (err) {
    logger.warn(
      `Email queue unavailable, sending inline: ${err instanceof Error ? err.message : 'unknown'}`,
    );
    await emailService.sendBookingUpdate(data.to, data.subject, data.message);
    return { queued: false as const, fallback: true as const };
  }
}

async function processEmailJob(job: Job<EmailJobData>) {
  const { to, subject, message } = job.data;
  logger.info(`Processing email job ${job.id} → ${to}`);
  await emailService.sendBookingUpdate(to, subject, message);
}

export function startWorkers() {
  if (emailWorker) return emailWorker;

  emailWorker = new Worker<EmailJobData>(QUEUE_NAMES.EMAIL, processEmailJob, {
    connection: connection(),
    concurrency: 5,
  });
  emailWorkerStarted = true;

  emailWorker.on('completed', (job) => {
    logger.debug(`Email job completed: ${job.id}`);
  });
  emailWorker.on('failed', (job, err) => {
    logger.error(`Email job failed: ${job?.id} — ${err.message}`);
  });

  // Outbound WhatsApp / channel notifications (provider-agnostic queue)
  try {
    startNotificationWorker();
    notificationWorkerStarted = true;
  } catch (err) {
    notificationWorkerStarted = false;
    logger.warn(
      `Notification worker not started: ${err instanceof Error ? err.message : 'unknown'}`,
    );
  }

  logger.info('BullMQ workers started (email + notifications)');
  return emailWorker;
}

export function getWorkerHealth() {
  const emailRunning = Boolean(emailWorker) && emailWorkerStarted;
  const notifRunning =
    notificationWorkerStarted && isNotificationWorkerRunning();
  return {
    workers: [
      {
        id: 'email-worker',
        name: 'Email Worker',
        status: emailRunning ? ('healthy' as const) : ('error' as const),
        currentJob: null as string | null,
        restartCount: 0,
        lastHeartbeat: emailRunning ? new Date().toISOString() : null,
        message: emailRunning ? 'Running in-process' : 'Not started',
      },
      {
        id: 'notification-worker',
        name: 'Notification Worker',
        status: notifRunning ? ('healthy' as const) : ('error' as const),
        currentJob: null as string | null,
        restartCount: 0,
        lastHeartbeat: notifRunning ? new Date().toISOString() : null,
        message: notifRunning ? 'Running in-process' : 'Not started',
      },
    ],
    allHealthy: emailRunning && notifRunning,
  };
}

export async function getQueueStats() {
  let email: {
    waiting: number;
    active: number;
    completed: number;
    failed: number;
    delayed: number;
  } | null = null;
  let emailError: string | null = null;

  try {
    const queue = getEmailQueue();
    const [waiting, active, completed, failed, delayed] = await Promise.all([
      queue.getWaitingCount(),
      queue.getActiveCount(),
      queue.getCompletedCount(),
      queue.getFailedCount(),
      queue.getDelayedCount(),
    ]);
    email = { waiting, active, completed, failed, delayed };
  } catch (err) {
    emailError = err instanceof Error ? err.message : 'Queue unavailable';
  }

  const notifications = await getNotificationQueueStats();

  return {
    email,
    notifications:
      'error' in notifications && notifications.error
        ? null
        : (notifications as {
            waiting: number;
            active: number;
            completed: number;
            failed: number;
            delayed: number;
          }),
    error: emailError,
  };
}

export async function listFailedEmailJobs(limit = 20) {
  try {
    const queue = getEmailQueue();
    const jobs = await queue.getFailed(0, Math.max(0, limit - 1));
    return jobs.map((job) => ({
      id: job.id,
      name: job.name,
      failedReason: job.failedReason,
      attemptsMade: job.attemptsMade,
      timestamp: job.timestamp,
      data: job.data,
    }));
  } catch (err) {
    logger.warn(
      `listFailedEmailJobs failed: ${err instanceof Error ? err.message : 'unknown'}`,
    );
    return [];
  }
}

export async function retryFailedEmailJob(jobId: string) {
  const queue = getEmailQueue();
  const job = await queue.getJob(jobId);
  if (!job) {
    const { AppError } = await import('../lib/errors');
    throw AppError.notFound('Job not found');
  }
  await job.retry();
  return { id: job.id, retried: true as const };
}

export async function drainFailedJobs(): Promise<{ email: number; notifications: number }> {
  let emailDrained = 0;
  let notifDrained = 0;

  try {
    const queue = getEmailQueue();
    const failedJobs = await queue.getFailed(0, 999);
    await Promise.all(failedJobs.map((j) => j.remove()));
    emailDrained = failedJobs.length;
  } catch {
    // ignore
  }

  try {
    const { drainFailedNotificationJobs } = await import('../modules/notifications');
    notifDrained = await drainFailedNotificationJobs();
  } catch {
    // ignore
  }

  return { email: emailDrained, notifications: notifDrained };
}

export async function stopWorkers() {
  try {
    await stopNotificationWorker();
    await closeNotificationQueue();
  } catch {
    // ignore
  }
  notificationWorkerStarted = false;
  if (emailWorker) {
    await emailWorker.close();
    emailWorker = null;
  }
  emailWorkerStarted = false;
  if (emailQueue) {
    await emailQueue.close();
    emailQueue = null;
  }
}
