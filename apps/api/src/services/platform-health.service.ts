import fs from 'fs';
import { prisma } from '@venue-manager/database';
import { config } from '../config';
import { listCronRuns, registerCron, PLATFORM_CRON_IDS } from '../lib/cron-run-tracker';
import { getRedisHealth, isRedisReady } from '../lib/redis';
import { getRazorpayConfigHealth } from '../lib/razorpay';
import { getQueueStats, getWorkerHealth } from '../jobs/queues';
import { emailService } from './email.service';
import { mediaService } from './media';
import {
  getWhatsAppProvider,
  outboundNotificationService,
} from '../modules/notifications';

export type HealthLevel = 'healthy' | 'warning' | 'error';

export type ServiceHealth = {
  id: string;
  name: string;
  status: HealthLevel;
  message: string;
  lastChecked: string;
  lastSuccess: string | null;
  details?: Record<string, unknown>;
};

export type AttentionItem = {
  id: string;
  serviceName: string;
  severity: 'critical' | 'warning';
  message: string;
  detectedAt: string;
  sectionId: string;
};

export type PlatformHealthSnapshot = {
  overall: HealthLevel;
  overallLabel: string;
  counts: {
    healthy: number;
    warning: number;
    critical: number;
  };
  checkedAt: string;
  attention: AttentionItem[];
  services: ServiceHealth[];
  crons: ReturnType<typeof listCronRuns>;
  queues: Array<{
    id: string;
    name: string;
    waiting: number;
    active: number;
    failed: number;
    delayed: number;
    completed: number;
    status: HealthLevel;
    message: string;
  }>;
  sections: {
    email: Record<string, unknown>;
    whatsapp: Record<string, unknown>;
    payment: Record<string, unknown>;
    workers: Record<string, unknown>;
    database: Record<string, unknown>;
    redis: Record<string, unknown>;
    storage: Record<string, unknown>;
    notifications: Record<string, unknown>;
  };
};

function nowIso() {
  return new Date().toISOString();
}

function ensureCronsRegistered() {
  registerCron({
    id: PLATFORM_CRON_IDS.SAAS_LIFECYCLE,
    name: 'SaaS Lifecycle',
    description: 'Trial/grace reminders, renewals, and subscription expiry',
    schedule: config.saas.lifecycleCronExpression,
    timezone: 'UTC',
    enabled: config.saas.lifecycleCronEnabled,
  });
  registerCron({
    id: PLATFORM_CRON_IDS.CONCIERGE_FOLLOWUP,
    name: 'Concierge Follow-up',
    description: 'Remind / mark missed Booking Concierge follow-ups',
    schedule: config.concierge.followUpCronExpression,
    timezone: 'UTC',
    enabled: config.concierge.followUpCronEnabled,
  });
  registerCron({
    id: PLATFORM_CRON_IDS.ATTENDANCE_MIDNIGHT,
    name: 'Attendance Midnight Checkout',
    description: 'Auto clock-out open attendance sessions after IST midnight',
    schedule: config.attendance.cronExpression,
    timezone: 'Asia/Kolkata',
    enabled: config.attendance.cronEnabled,
  });
  registerCron({
    id: PLATFORM_CRON_IDS.LEAD_SLA_ESCALATION,
    name: 'Lead SLA Escalation',
    description: 'WhatsApp follow-up and escalation for untouched concierge leads',
    schedule: '*/10 * * * *',
    timezone: 'UTC',
    enabled: config.notifications.enabled,
  });
}

function overallLabel(level: HealthLevel) {
  if (level === 'healthy') return 'Platform Healthy';
  if (level === 'warning') return 'Platform Healthy with Warnings';
  return 'Platform Requires Attention';
}

function cronToHealthLevel(status: string): HealthLevel {
  if (status === 'failed') return 'error';
  if (status === 'disabled') return 'warning';
  // never_run just means the cron is waiting for its first scheduled fire — not a problem
  if (status === 'never_run' || status === 'running' || status === 'healthy' || status === 'idle') return 'healthy';
  return 'warning';
}

class PlatformHealthService {
  async getSnapshot(): Promise<PlatformHealthSnapshot> {
    ensureCronsRegistered();
    const checkedAt = nowIso();

    const [
      database,
      redis,
      emailSmtp,
      storage,
      queueStats,
      paymentRow,
      failedPayment,
    ] = await Promise.all([
      this.probeDatabase(),
      getRedisHealth(),
      emailService.verifySmtp(),
      mediaService.getHealth(),
      getQueueStats(),
      prisma.payment
        .findFirst({
          where: { status: 'COMPLETED', deletedAt: null },
          orderBy: { paidAt: 'desc' },
          select: {
            id: true,
            paymentNumber: true,
            amount: true,
            paidAt: true,
            status: true,
          },
        })
        .catch(() => null),
      prisma.payment
        .findFirst({
          where: { status: 'FAILED', deletedAt: null },
          orderBy: { failedAt: 'desc' },
          select: {
            id: true,
            paymentNumber: true,
            failureReason: true,
            failedAt: true,
          },
        })
        .catch(() => null),
    ]);

    const emailStamps = emailService.getOperationStamps();
    const workers = getWorkerHealth();
    const crons = listCronRuns();
    const razorpay = getRazorpayConfigHealth();

    let whatsappStatus: ReturnType<ReturnType<typeof getWhatsAppProvider>['getStatus']> | null =
      null;
    try {
      if (config.notifications.enabled) {
        whatsappStatus = getWhatsAppProvider().getStatus();
      }
    } catch {
      whatsappStatus = null;
    }

    const recentLogs = outboundNotificationService.getRecentLogs(50);
    const lastNotifSent = recentLogs.find((l) => l.status === 'sent') ?? null;
    const lastNotifFailed = recentLogs.find((l) => l.status === 'failed') ?? null;
    const notifQueue = queueStats.notifications;
    const emailQueue = queueStats.email;

    const queues = [
      {
        id: 'email',
        name: 'Email Queue',
        waiting: emailQueue?.waiting ?? 0,
        active: emailQueue?.active ?? 0,
        failed: emailQueue?.failed ?? 0,
        delayed: emailQueue?.delayed ?? 0,
        completed: emailQueue?.completed ?? 0,
        status: (!emailQueue
          ? 'error'
          : emailQueue.failed > 0
            ? 'error'
            : 'healthy') as HealthLevel,
        message: !emailQueue
          ? queueStats.error || 'Email queue unavailable'
          : emailQueue.failed > 0
            ? `${emailQueue.failed} failed job(s)`
            : 'Processing normally',
      },
      {
        id: 'outbound-notifications',
        name: 'Notification Queue',
        waiting: notifQueue?.waiting ?? 0,
        active: notifQueue?.active ?? 0,
        failed: notifQueue?.failed ?? 0,
        delayed: notifQueue?.delayed ?? 0,
        completed: notifQueue?.completed ?? 0,
        status: (!notifQueue
          ? 'error'
          : notifQueue.failed > 0
            ? 'error'
            : 'healthy') as HealthLevel,
        message: !notifQueue
          ? 'Notification queue unavailable'
          : notifQueue.failed > 0
            ? `${notifQueue.failed} failed job(s)`
            : 'Processing normally',
      },
    ];

    const services: ServiceHealth[] = [];

    // API Server
    services.push({
      id: 'api',
      name: 'API Server',
      status: 'healthy',
      message: `Online · uptime ${Math.floor(process.uptime())}s`,
      lastChecked: checkedAt,
      lastSuccess: checkedAt,
      details: {
        uptimeSeconds: Math.floor(process.uptime()),
        memoryRssMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
        env: config.env,
      },
    });

    // Database
    services.push({
      id: 'database',
      name: 'Database',
      status: database.status,
      message: database.message,
      lastChecked: checkedAt,
      lastSuccess: database.status !== 'error' ? checkedAt : null,
      details: {
        responseTimeMs: database.responseTimeMs,
        connected: database.connected,
      },
    });

    // Redis
    const redisStatus: HealthLevel = redis.connected
      ? redis.latencyMs > 200
        ? 'warning'
        : 'healthy'
      : 'error';
    services.push({
      id: 'redis',
      name: 'Redis',
      status: redisStatus,
      message: redis.message,
      lastChecked: checkedAt,
      lastSuccess: redis.connected ? checkedAt : null,
      details: {
        connected: redis.connected,
        latencyMs: redis.latencyMs,
        memoryUsed: redis.memoryUsed,
        memoryPeak: redis.memoryPeak,
        queueConnection: isRedisReady(),
      },
    });

    // Workers
    services.push({
      id: 'workers',
      name: 'Background Workers',
      status: workers.allHealthy ? 'healthy' : 'error',
      message: workers.allHealthy
        ? 'All in-process workers running'
        : 'One or more workers are not running',
      lastChecked: checkedAt,
      lastSuccess: workers.allHealthy ? checkedAt : null,
      details: { workers: workers.workers },
    });

    // BullMQ overall
    const anyQueueError = queues.some((q) => q.status === 'error');
    services.push({
      id: 'queues',
      name: 'BullMQ Queue',
      status: anyQueueError ? 'error' : 'healthy',
      message: anyQueueError
        ? 'One or more queues need attention'
        : 'All queues healthy',
      lastChecked: checkedAt,
      lastSuccess: anyQueueError ? null : checkedAt,
      details: { queues },
    });

    // Cron scheduler
    const failedCrons = crons.filter((c) => c.status === 'failed');
    const disabledCrons = crons.filter((c) => c.status === 'disabled');
    const cronStatus: HealthLevel =
      failedCrons.length > 0
        ? 'error'
        : disabledCrons.length === crons.length
          ? 'warning'
          : 'healthy';
    services.push({
      id: 'crons',
      name: 'Cron Scheduler',
      status: cronStatus,
      message:
        failedCrons.length > 0
          ? `${failedCrons.length} cron(s) failed`
          : disabledCrons.length === crons.length
            ? 'All crons disabled'
            : `${crons.filter((c) => c.enabled).length} cron(s) enabled`,
      lastChecked: checkedAt,
      lastSuccess:
        crons.find((c) => c.status === 'healthy')?.lastRun ?? null,
      details: { crons },
    });

    // Email
    const emailStatus: HealthLevel = !emailSmtp.ok
      ? 'error'
      : emailSmtp.stub
        ? 'warning'
        : 'healthy';
    services.push({
      id: 'email',
      name: 'Email Service',
      status: emailStatus,
      message: emailSmtp.message,
      lastChecked: emailSmtp.checkedAt,
      lastSuccess: emailStamps.lastSuccessAt,
      details: {
        stub: emailSmtp.stub,
        configured: emailService.isConfigured(),
        lastFailureAt: emailStamps.lastFailureAt,
        lastFailureReason: emailStamps.lastFailureReason,
        pending: emailQueue?.waiting ?? 0,
        failed: emailQueue?.failed ?? 0,
      },
    });

    // Detect if a Baileys session already exists on disk (meaning WA was previously paired)
    const sessionPath = config.notifications.whatsappSessionPath ?? './storage/whatsapp';
    const hasSessionFiles = (() => {
      try {
        const files = fs.readdirSync(sessionPath);
        return files.some((f) => f !== '.gitkeep' && f !== 'qr.png');
      } catch {
        return false;
      }
    })();

    // WhatsApp
    let waStatus: HealthLevel = 'warning';
    let waMessage = 'Notifications disabled';
    if (!config.notifications.enabled) {
      waStatus = 'warning';
      waMessage = 'NOTIFICATION_ENABLED=false';
    } else if (!whatsappStatus) {
      waStatus = 'error';
      waMessage = 'Unable to read WhatsApp provider status';
    } else if (whatsappStatus.status === 'connected') {
      waStatus = 'healthy';
      waMessage = whatsappStatus.phoneNumber
        ? `Connected (${whatsappStatus.phoneNumber})`
        : 'Connected';
    } else if (whatsappStatus.status === 'connecting') {
      // If session files exist, Baileys is just restoring — treat as healthy (transient)
      waStatus = hasSessionFiles ? 'healthy' : 'warning';
      waMessage = hasSessionFiles ? 'Restoring session…' : 'Connecting — scan QR to pair';
    } else if (whatsappStatus.status === 'qr') {
      waStatus = 'warning';
      waMessage = 'Waiting for QR scan — open WhatsApp → Linked Devices';
    } else if (whatsappStatus.status === 'disconnected') {
      // Session exists → just a temporary reconnect blip; no need to alarm
      waStatus = hasSessionFiles ? 'healthy' : 'warning';
      waMessage = hasSessionFiles
        ? 'Reconnecting… (session saved)'
        : whatsappStatus.lastError
          ? `Disconnected — ${whatsappStatus.lastError}`
          : 'Not connected — scan QR to pair';
    } else {
      waStatus = 'error';
      waMessage = whatsappStatus.lastError || `WhatsApp ${whatsappStatus.status}`;
    }
    services.push({
      id: 'whatsapp',
      name: 'WhatsApp Service',
      status: waStatus,
      message: waMessage,
      lastChecked: checkedAt,
      lastSuccess: lastNotifSent?.timestamp ?? null,
      details: {
        provider: whatsappStatus?.provider ?? config.notifications.whatsappProvider,
        phoneStatus: whatsappStatus?.status ?? 'disabled',
        phoneNumber: whatsappStatus?.phoneNumber ?? null,
        lastError: whatsappStatus?.lastError ?? null,
        lastFailedAt: lastNotifFailed?.timestamp ?? null,
        lastFailedReason: lastNotifFailed?.error ?? null,
        pending: notifQueue?.waiting ?? 0,
        failed: notifQueue?.failed ?? 0,
      },
    });

    // Razorpay
    services.push({
      id: 'razorpay',
      name: 'Razorpay',
      status: razorpay.status,
      message: razorpay.message,
      lastChecked: checkedAt,
      lastSuccess: paymentRow?.paidAt?.toISOString() ?? null,
      details: {
        configured: razorpay.configured,
        webhookConfigured: razorpay.webhookConfigured,
        lastPayment: paymentRow,
        lastFailedPayment: failedPayment,
      },
    });

    // Storage
    services.push({
      id: 'storage',
      name: 'File Storage',
      status: storage.status,
      message: storage.message,
      lastChecked: checkedAt,
      lastSuccess: storage.lastUploadSuccessAt,
      details: {
        mode: storage.mode,
        availableSpace: storage.availableSpace,
        lastUploadFailureAt: storage.lastUploadFailureAt,
        lastUploadFailureReason: storage.lastUploadFailureReason,
      },
    });

    // Notifications — only flag when there are actual queue failures.
    // WhatsApp connection state is already reported by the WhatsApp service card;
    // duplicating it here creates confusing double-warnings.
    const failedNotifJobs = notifQueue?.failed ?? 0;
    const notifStatus: HealthLevel = !config.notifications.enabled
      ? 'warning'
      : failedNotifJobs > 0
        ? 'error'
        : 'healthy';
    const notifMessage = !config.notifications.enabled
      ? 'Notification service disabled'
      : failedNotifJobs > 0
        ? `${failedNotifJobs} failed notification job(s)`
        : lastNotifSent
          ? `Last sent ${new Date(lastNotifSent.timestamp).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}`
          : 'Queue healthy — no messages sent yet';
    services.push({
      id: 'notifications',
      name: 'Notification Service',
      status: notifStatus,
      message: notifMessage,
      lastChecked: checkedAt,
      lastSuccess: lastNotifSent?.timestamp ?? null,
      details: {
        enabled: config.notifications.enabled,
        pending: notifQueue?.waiting ?? 0,
        failed: failedNotifJobs,
        lastNotification: lastNotifSent,
        lastFailed: lastNotifFailed,
      },
    });

    const attention: AttentionItem[] = [];
    for (const s of services) {
      if (s.status === 'healthy') continue;
      attention.push({
        id: `service-${s.id}`,
        serviceName: s.name,
        severity: s.status === 'error' ? 'critical' : 'warning',
        message: s.message,
        detectedAt: checkedAt,
        sectionId: s.id,
      });
    }
    for (const c of crons) {
      if (c.status !== 'failed') continue;
      attention.push({
        id: `cron-${c.id}`,
        serviceName: c.name,
        severity: 'critical',
        message: c.lastError || 'Cron failed',
        detectedAt: c.lastRun || checkedAt,
        sectionId: 'crons',
      });
    }
    for (const q of queues) {
      if (q.status === 'healthy') continue;
      attention.push({
        id: `queue-${q.id}`,
        serviceName: q.name,
        severity: 'critical',
        message: q.message,
        detectedAt: checkedAt,
        sectionId: 'queues',
      });
    }

    const critical = services.filter((s) => s.status === 'error').length;
    const warning = services.filter((s) => s.status === 'warning').length;
    const healthy = services.filter((s) => s.status === 'healthy').length;
    const overall: HealthLevel =
      critical > 0 ? 'error' : warning > 0 ? 'warning' : 'healthy';

    return {
      overall,
      overallLabel: overallLabel(overall),
      counts: { healthy, warning, critical },
      checkedAt,
      attention,
      services,
      crons: crons.map((c) => ({
        ...c,
        health: cronToHealthLevel(c.status),
      })),
      queues,
      sections: {
        email: {
          smtpStatus: emailStatus,
          smtpMessage: emailSmtp.message,
          stub: emailSmtp.stub,
          lastEmailSent: emailStamps.lastSuccessAt,
          lastFailedEmail: emailStamps.lastFailureAt,
          lastFailureReason: emailStamps.lastFailureReason,
          pendingEmails: emailQueue?.waiting ?? 0,
          failedEmails: emailQueue?.failed ?? 0,
        },
        whatsapp: {
          apiStatus: waStatus,
          apiMessage: waMessage,
          phoneStatus: whatsappStatus?.status ?? 'disabled',
          phoneNumber: whatsappStatus?.phoneNumber ?? null,
          lastMessageSent: lastNotifSent?.timestamp ?? null,
          lastFailedMessage: lastNotifFailed?.timestamp ?? null,
          lastFailedReason: lastNotifFailed?.error ?? null,
          pendingMessages: notifQueue?.waiting ?? 0,
          failedMessages: notifQueue?.failed ?? 0,
          provider: whatsappStatus?.provider ?? config.notifications.whatsappProvider,
        },
        payment: {
          connection: razorpay.status,
          connectionMessage: razorpay.message,
          webhookStatus: razorpay.webhookConfigured ? 'configured' : 'missing',
          lastPaymentReceived: paymentRow?.paidAt?.toISOString() ?? null,
          lastPaymentNumber: paymentRow?.paymentNumber ?? null,
          lastFailedPayment: failedPayment?.failedAt?.toISOString() ?? null,
          lastFailedReason: failedPayment?.failureReason ?? null,
          lastWebhookEvent: null,
        },
        workers: {
          workers: workers.workers,
          allHealthy: workers.allHealthy,
        },
        database: {
          status: database.status,
          connected: database.connected,
          responseTimeMs: database.responseTimeMs,
          message: database.message,
          currentConnections: null,
        },
        redis: {
          status: redisStatus,
          connected: redis.connected,
          memoryUsed: redis.memoryUsed,
          memoryPeak: redis.memoryPeak,
          latencyMs: redis.latencyMs,
          queueConnection: isRedisReady(),
          message: redis.message,
        },
        storage: {
          status: storage.status,
          mode: storage.mode,
          availableSpace: storage.availableSpace,
          uploadStatus: storage.status,
          lastUpload: storage.lastUploadSuccessAt,
          lastFailedUpload: storage.lastUploadFailureAt,
          lastFailedReason: storage.lastUploadFailureReason,
          message: storage.message,
        },
        notifications: {
          status: notifStatus,
          pending: notifQueue?.waiting ?? 0,
          failed: notifQueue?.failed ?? 0,
          lastNotificationSent: lastNotifSent?.timestamp ?? null,
          message:
            services.find((s) => s.id === 'notifications')?.message ?? '',
        },
      },
    };
  }

  private async probeDatabase() {
    const started = Date.now();
    try {
      await prisma.$queryRaw`SELECT 1`;
      const responseTimeMs = Date.now() - started;
      return {
        connected: true,
        responseTimeMs,
        status: (responseTimeMs > 1000 ? 'warning' : 'healthy') as HealthLevel,
        message:
          responseTimeMs > 1000
            ? `Slow response (${responseTimeMs}ms)`
            : `Connected (${responseTimeMs}ms)`,
      };
    } catch (err) {
      return {
        connected: false,
        responseTimeMs: Date.now() - started,
        status: 'error' as HealthLevel,
        message: err instanceof Error ? err.message : 'Database unreachable',
      };
    }
  }
}

export const platformHealthService = new PlatformHealthService();
