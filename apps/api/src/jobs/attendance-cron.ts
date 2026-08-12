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
import { runAttendanceMidnightCheckoutSafely } from '../services/attendance-midnight-sweep.service';

let task: ScheduledTask | null = null;
let running = false;

export function startAttendanceCron() {
  registerCron({
    id: PLATFORM_CRON_IDS.ATTENDANCE_MIDNIGHT,
    name: 'Attendance Midnight Checkout',
    description: 'Auto clock-out open attendance sessions after IST midnight',
    schedule: config.attendance.cronExpression,
    timezone: 'Asia/Kolkata',
    enabled: config.attendance.cronEnabled,
  });

  if (!config.attendance.cronEnabled) {
    logger.info('Attendance midnight cron disabled (ATTENDANCE_CRON=false)');
    return;
  }
  if (task) return;

  const expr = config.attendance.cronExpression;
  if (!cron.validate(expr)) {
    logger.error(`Invalid ATTENDANCE_CRON_EXPR: ${expr}`);
    return;
  }

  task = cron.schedule(
    expr,
    () => {
      void runAttendanceMidnightTracked('cron');
    },
    { timezone: 'Asia/Kolkata' },
  );

  logger.info(`Attendance midnight cron started (${expr} Asia/Kolkata)`);
}

export async function runAttendanceMidnightTracked(source: string) {
  if (running) {
    logger.warn(`Attendance midnight skipped — already running (source=${source})`);
    return null;
  }
  running = true;
  const started = Date.now();
  recordCronStart(PLATFORM_CRON_IDS.ATTENDANCE_MIDNIGHT);
  try {
    const result = await runAttendanceMidnightCheckoutSafely(source);
    const durationMs = Date.now() - started;
    if (result == null) {
      recordCronFailure(PLATFORM_CRON_IDS.ATTENDANCE_MIDNIGHT, 'Sweep returned null', durationMs);
    } else {
      recordCronSuccess(PLATFORM_CRON_IDS.ATTENDANCE_MIDNIGHT, durationMs);
    }
    return result;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'unknown';
    recordCronFailure(PLATFORM_CRON_IDS.ATTENDANCE_MIDNIGHT, message, Date.now() - started);
    return null;
  } finally {
    running = false;
  }
}

export function stopAttendanceCron() {
  if (task) {
    task.stop();
    task = null;
    logger.info('Attendance midnight cron stopped');
  }
}

export function isAttendanceCronRunning() {
  return Boolean(task);
}
