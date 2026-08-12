export type CronRunStatus = 'idle' | 'running' | 'healthy' | 'failed' | 'disabled' | 'never_run';

export type CronDefinition = {
  id: string;
  name: string;
  description: string;
  schedule: string;
  timezone: string;
  enabled: boolean;
};

export type CronRunState = CronDefinition & {
  status: CronRunStatus;
  lastRun: string | null;
  nextRun: string | null;
  durationMs: number | null;
  lastError: string | null;
  isRunning: boolean;
};

type InternalState = CronDefinition & {
  status: CronRunStatus;
  lastRun: string | null;
  durationMs: number | null;
  lastError: string | null;
  isRunning: boolean;
  startedAtMs: number | null;
};

const registry = new Map<string, InternalState>();

function estimateNextRun(schedule: string, from = new Date()): string | null {
  // Lightweight next-run estimate for common node-cron expressions.
  // Falls back to null for exotic patterns.
  const parts = schedule.trim().split(/\s+/);
  if (parts.length < 5) return null;

  const minute = parts[0] ?? '';
  const hour = parts[1] ?? '';
  const next = new Date(from.getTime());

  // */N * * * *
  const everyMin = minute.match(/^\*\/(\d+)$/);
  if (everyMin && hour === '*') {
    const n = parseInt(everyMin[1] ?? '0', 10);
    if (n > 0) {
      const m = next.getUTCMinutes();
      const add = n - (m % n || n);
      next.setUTCSeconds(0, 0);
      next.setUTCMinutes(m + add);
      return next.toISOString();
    }
  }

  // 0 * * * * (hourly at minute 0)
  if (minute === '0' && hour === '*') {
    next.setUTCSeconds(0, 0);
    next.setUTCMinutes(0);
    next.setUTCHours(next.getUTCHours() + 1);
    return next.toISOString();
  }

  // M H * * *
  if (/^\d+$/.test(minute) && /^\d+$/.test(hour)) {
    next.setUTCSeconds(0, 0);
    next.setUTCMinutes(parseInt(minute, 10));
    next.setUTCHours(parseInt(hour, 10));
    if (next.getTime() <= from.getTime()) {
      next.setUTCDate(next.getUTCDate() + 1);
    }
    return next.toISOString();
  }

  return null;
}

export function registerCron(def: CronDefinition) {
  const existing = registry.get(def.id);
  registry.set(def.id, {
    ...def,
    status: def.enabled
      ? existing?.status && existing.status !== 'disabled'
        ? existing.status
        : 'never_run'
      : 'disabled',
    lastRun: existing?.lastRun ?? null,
    durationMs: existing?.durationMs ?? null,
    lastError: existing?.lastError ?? null,
    isRunning: existing?.isRunning ?? false,
    startedAtMs: existing?.startedAtMs ?? null,
  });
}

export function recordCronStart(id: string) {
  const row = registry.get(id);
  if (!row) return;
  row.isRunning = true;
  row.status = 'running';
  row.startedAtMs = Date.now();
}

export function recordCronSuccess(id: string, durationMs?: number) {
  const row = registry.get(id);
  if (!row) return;
  const elapsed =
    durationMs ??
    (row.startedAtMs != null ? Date.now() - row.startedAtMs : null);
  row.isRunning = false;
  row.status = 'healthy';
  row.lastRun = new Date().toISOString();
  row.durationMs = elapsed;
  row.lastError = null;
  row.startedAtMs = null;
}

export function recordCronFailure(id: string, error: string, durationMs?: number) {
  const row = registry.get(id);
  if (!row) return;
  const elapsed =
    durationMs ??
    (row.startedAtMs != null ? Date.now() - row.startedAtMs : null);
  row.isRunning = false;
  row.status = 'failed';
  row.lastRun = new Date().toISOString();
  row.durationMs = elapsed;
  row.lastError = error;
  row.startedAtMs = null;
}

export function getCronRun(id: string): CronRunState | null {
  const row = registry.get(id);
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    schedule: row.schedule,
    timezone: row.timezone,
    enabled: row.enabled,
    status: row.enabled ? row.status : 'disabled',
    lastRun: row.lastRun,
    nextRun: row.enabled ? estimateNextRun(row.schedule) : null,
    durationMs: row.durationMs,
    lastError: row.lastError,
    isRunning: row.isRunning,
  };
}

export function listCronRuns(): CronRunState[] {
  return Array.from(registry.keys())
    .map((id) => getCronRun(id)!)
    .filter(Boolean);
}

export const PLATFORM_CRON_IDS = {
  SAAS_LIFECYCLE: 'saas-lifecycle',
  CONCIERGE_FOLLOWUP: 'concierge-followup',
  ATTENDANCE_MIDNIGHT: 'attendance-midnight',
  LEAD_SLA_ESCALATION: 'lead-sla-escalation',
} as const;
