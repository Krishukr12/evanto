import type {
  BillingInterval,
  FeatureResetPeriod,
  Prisma,
  SubscriptionStatus,
} from '@venue-manager/database';

/** Narrow unknown JSON bags for Prisma Json columns. */
export function asJson(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined) return undefined;
  return value as Prisma.InputJsonValue;
}

export const NON_TERMINAL_SUBSCRIPTION_STATUSES: SubscriptionStatus[] = [
  'TRIALING',
  'ACTIVE',
  'PAST_DUE',
  'GRACE_PERIOD',
];

export const USABLE_SUBSCRIPTION_STATUSES: SubscriptionStatus[] = [
  'TRIALING',
  'ACTIVE',
  'PAST_DUE',
  'GRACE_PERIOD',
];

export function isSubscriptionUsable(status: SubscriptionStatus): boolean {
  return USABLE_SUBSCRIPTION_STATUSES.includes(status);
}

/** Recursively convert BigInt to string for JSON-safe API payloads. */
export function serializeSaas<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value, (_key, v) => (typeof v === 'bigint' ? v.toString() : v)),
  ) as T;
}

export function toBigIntOrNull(value: number | null | undefined): bigint | null {
  if (value === null || value === undefined) return null;
  return BigInt(value);
}

export type PeriodBounds = {
  periodStart: Date;
  periodEnd: Date | null;
};

/**
 * Compute usage period window for a feature reset cadence.
 * MONTHLY/QUARTERLY/YEARLY use UTC calendar boundaries.
 */
export function computePeriodBounds(
  resetPeriod: FeatureResetPeriod,
  now: Date = new Date(),
): PeriodBounds {
  if (resetPeriod === 'NEVER') {
    return { periodStart: new Date(0), periodEnd: null };
  }

  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();

  if (resetPeriod === 'MONTHLY') {
    const periodStart = new Date(Date.UTC(year, month, 1, 0, 0, 0, 0));
    const periodEnd = new Date(Date.UTC(year, month + 1, 1, 0, 0, 0, 0));
    return { periodStart, periodEnd };
  }

  if (resetPeriod === 'QUARTERLY') {
    const qStartMonth = Math.floor(month / 3) * 3;
    const periodStart = new Date(Date.UTC(year, qStartMonth, 1, 0, 0, 0, 0));
    const periodEnd = new Date(Date.UTC(year, qStartMonth + 3, 1, 0, 0, 0, 0));
    return { periodStart, periodEnd };
  }

  // YEARLY
  const periodStart = new Date(Date.UTC(year, 0, 1, 0, 0, 0, 0));
  const periodEnd = new Date(Date.UTC(year + 1, 0, 1, 0, 0, 0, 0));
  return { periodStart, periodEnd };
}

export function addDays(from: Date, days: number): Date {
  const d = new Date(from.getTime());
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

export function periodEndForInterval(start: Date, interval: BillingInterval): Date | null {
  if (interval === 'LIFETIME') return null;
  if (interval === 'YEARLY') {
    const end = new Date(start.getTime());
    end.setUTCFullYear(end.getUTCFullYear() + 1);
    return end;
  }
  const end = new Date(start.getTime());
  end.setUTCMonth(end.getUTCMonth() + 1);
  return end;
}

/** Reminder / transition helpers used by the lifecycle cron (unit-tested). */
export function daysUntil(target: Date, now: Date): number {
  const ms = target.getTime() - now.getTime();
  return Math.ceil(ms / (24 * 60 * 60 * 1000));
}

export function isWithinReminderWindow(
  target: Date,
  now: Date,
  maxDaysAhead: number,
): boolean {
  const days = daysUntil(target, now);
  return days >= 0 && days <= maxDaysAhead;
}

export function resolvePeriodBoundary(sub: {
  status: SubscriptionStatus;
  trialEndsAt: Date | null;
  currentPeriodEnd: Date | null;
}): Date | null {
  if (sub.status === 'TRIALING') {
    return sub.trialEndsAt ?? sub.currentPeriodEnd;
  }
  return sub.currentPeriodEnd;
}

export function evaluateLimit(opts: {
  enabled: boolean;
  limitValue: bigint | null;
  used: bigint;
  increment?: bigint;
}): {
  allowed: boolean;
  enabled: boolean;
  unlimited: boolean;
  used: string;
  limit: string | null;
  remaining: string | null;
} {
  const increment = opts.increment ?? 0n;
  const usedAfter = opts.used + increment;
  const unlimited = opts.limitValue === null;

  if (!opts.enabled) {
    return {
      allowed: false,
      enabled: false,
      unlimited: false,
      used: opts.used.toString(),
      limit: opts.limitValue?.toString() ?? null,
      remaining: '0',
    };
  }

  if (unlimited) {
    return {
      allowed: true,
      enabled: true,
      unlimited: true,
      used: opts.used.toString(),
      limit: null,
      remaining: null,
    };
  }

  const limit = opts.limitValue!;
  const remaining = limit - opts.used;
  return {
    allowed: usedAfter <= limit,
    enabled: true,
    unlimited: false,
    used: opts.used.toString(),
    limit: limit.toString(),
    remaining: (remaining < 0n ? 0n : remaining).toString(),
  };
}

export function generateBillingInvoiceNumber(now = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `SINV-${y}${m}${d}-${rand}`;
}
