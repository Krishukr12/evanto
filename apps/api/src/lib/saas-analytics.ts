import { AppError } from './errors';
import { addDays } from './saas';

export type AnalyticsBucket = 'day' | 'week';

export function startOfUtcDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
}

export function endOfUtcDay(d: Date): Date {
  return new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 23, 59, 59, 999),
  );
}

export function mondayOfWeek(d: Date): Date {
  const day = d.getUTCDay(); // 0 Sun … 6 Sat
  const diff = day === 0 ? -6 : 1 - day;
  return startOfUtcDay(addDays(d, diff));
}

export function bucketKey(date: Date, bucket: AnalyticsBucket): string {
  const base = bucket === 'week' ? mondayOfWeek(date) : startOfUtcDay(date);
  return base.toISOString().slice(0, 10);
}

export function enumerateBuckets(from: Date, to: Date, bucket: AnalyticsBucket): string[] {
  const keys: string[] = [];
  let cursor = bucket === 'week' ? mondayOfWeek(from) : startOfUtcDay(from);
  const end = startOfUtcDay(to);
  while (cursor <= end) {
    keys.push(cursor.toISOString().slice(0, 10));
    cursor = addDays(cursor, bucket === 'week' ? 7 : 1);
  }
  return keys;
}

export function resolveAnalyticsRange(opts: { from?: string; to?: string; days?: number }) {
  const toRaw = opts.to ? new Date(opts.to) : new Date();
  if (Number.isNaN(toRaw.getTime())) throw AppError.badRequest('Invalid `to` date');
  const toDay = startOfUtcDay(toRaw);
  const to = endOfUtcDay(toRaw);

  let from: Date;
  if (opts.from) {
    from = startOfUtcDay(new Date(opts.from));
    if (Number.isNaN(from.getTime())) throw AppError.badRequest('Invalid `from` date');
  } else {
    const days = opts.days ?? 30;
    from = startOfUtcDay(addDays(toDay, -(days - 1)));
  }

  if (from > to) throw AppError.badRequest('`from` must be on or before `to`');
  const spanDays = Math.round((toDay.getTime() - from.getTime()) / 86400000) + 1;
  if (spanDays > 180) throw AppError.badRequest('Analytics range cannot exceed 180 days');

  return { from, to, spanDays };
}
