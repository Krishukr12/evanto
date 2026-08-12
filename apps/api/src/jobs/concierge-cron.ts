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
import { runConciergeFollowUpSafely } from '../services/concierge-followup-sweep.service';

let task: ScheduledTask | null = null;
let running = false;

export function startConciergeFollowUpCron() {
  registerCron({
    id: PLATFORM_CRON_IDS.CONCIERGE_FOLLOWUP,
    name: 'Concierge Follow-up',
    description: 'Remind / mark missed Booking Concierge follow-ups',
    schedule: config.concierge.followUpCronExpression,
    timezone: 'UTC',
    enabled: config.concierge.followUpCronEnabled,
  });

  if (!config.concierge.followUpCronEnabled) {
    logger.info('Concierge follow-up cron disabled (CONCIERGE_FOLLOWUP_CRON=false)');
    return;
  }
  if (task) return;

  const expr = config.concierge.followUpCronExpression;
  if (!cron.validate(expr)) {
    logger.error(`Invalid CONCIERGE_FOLLOWUP_CRON_EXPR: ${expr}`);
    return;
  }

  task = cron.schedule(
    expr,
    () => {
      void runConciergeFollowUpTracked('cron');
    },
    { timezone: 'UTC' },
  );

  logger.info(`Concierge follow-up cron started (${expr} UTC)`);
}

export async function runConciergeFollowUpTracked(source: string) {
  if (running) {
    logger.warn(`Concierge follow-up skipped — already running (source=${source})`);
    return null;
  }
  running = true;
  const started = Date.now();
  recordCronStart(PLATFORM_CRON_IDS.CONCIERGE_FOLLOWUP);
  try {
    const result = await runConciergeFollowUpSafely(source);
    const durationMs = Date.now() - started;
    if (result == null) {
      recordCronFailure(PLATFORM_CRON_IDS.CONCIERGE_FOLLOWUP, 'Sweep returned null', durationMs);
    } else {
      recordCronSuccess(PLATFORM_CRON_IDS.CONCIERGE_FOLLOWUP, durationMs);
    }
    return result;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'unknown';
    recordCronFailure(PLATFORM_CRON_IDS.CONCIERGE_FOLLOWUP, message, Date.now() - started);
    return null;
  } finally {
    running = false;
  }
}

export function stopConciergeFollowUpCron() {
  if (task) {
    task.stop();
    task = null;
    logger.info('Concierge follow-up cron stopped');
  }
}

export function isConciergeFollowUpCronRunning() {
  return Boolean(task);
}
