import cron, { type ScheduledTask } from 'node-cron';
import { config } from '../config';
import { logger } from '../lib/logger';
import {
  PLATFORM_CRON_IDS,
  recordCronFailure,
  recordCronStart,
  recordCronSuccess,
  registerCron,
} from '../lib/cron-run-tracker';
import { saasLifecycleService } from '../services/saas/saas-lifecycle.service';

let task: ScheduledTask | null = null;
let running = false;

export function startSaasLifecycleCron() {
  registerCron({
    id: PLATFORM_CRON_IDS.SAAS_LIFECYCLE,
    name: 'SaaS Lifecycle',
    description: 'Trial/grace reminders, renewals, and subscription expiry',
    schedule: config.saas.lifecycleCronExpression,
    timezone: 'UTC',
    enabled: config.saas.lifecycleCronEnabled,
  });

  if (!config.saas.lifecycleCronEnabled) {
    logger.info('SaaS lifecycle cron disabled (SAAS_LIFECYCLE_CRON=false)');
    return;
  }
  if (task) return;

  const expr = config.saas.lifecycleCronExpression;
  if (!cron.validate(expr)) {
    logger.error(`Invalid SAAS_LIFECYCLE_CRON_EXPR: ${expr}`);
    return;
  }

  task = cron.schedule(
    expr,
    () => {
      void runLifecycleSafely('cron');
    },
    { timezone: 'UTC' },
  );

  logger.info(`SaaS lifecycle cron started (${expr} UTC)`);
}

export async function runLifecycleSafely(source: string) {
  if (running) {
    logger.warn(`SaaS lifecycle skipped — already running (source=${source})`);
    return null;
  }
  running = true;
  const started = Date.now();
  recordCronStart(PLATFORM_CRON_IDS.SAAS_LIFECYCLE);
  try {
    const summary = await saasLifecycleService.runOnce();
    const durationMs = Date.now() - started;
    if (summary.errors > 0) {
      recordCronFailure(
        PLATFORM_CRON_IDS.SAAS_LIFECYCLE,
        `Completed with ${summary.errors} error(s)`,
        durationMs,
      );
    } else {
      recordCronSuccess(PLATFORM_CRON_IDS.SAAS_LIFECYCLE, durationMs);
    }
    return summary;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'unknown';
    recordCronFailure(PLATFORM_CRON_IDS.SAAS_LIFECYCLE, message, Date.now() - started);
    logger.error(`SaaS lifecycle error (${source}): ${message}`);
    return null;
  } finally {
    running = false;
  }
}

export function stopSaasLifecycleCron() {
  if (task) {
    task.stop();
    task = null;
    logger.info('SaaS lifecycle cron stopped');
  }
}

export function isSaasLifecycleCronRunning() {
  return Boolean(task);
}
