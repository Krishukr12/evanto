import { describe, expect, it } from 'vitest';
import {
  addDays,
  daysUntil,
  isWithinReminderWindow,
  periodEndForInterval,
  resolvePeriodBoundary,
} from './saas';

describe('saas lifecycle helpers', () => {
  const now = new Date('2026-07-25T12:00:00.000Z');

  it('computes daysUntil', () => {
    expect(daysUntil(addDays(now, 3), now)).toBe(3);
    expect(daysUntil(addDays(now, 0), now)).toBe(0);
  });

  it('detects reminder window', () => {
    expect(isWithinReminderWindow(addDays(now, 2), now, 3)).toBe(true);
    expect(isWithinReminderWindow(addDays(now, 5), now, 3)).toBe(false);
    expect(isWithinReminderWindow(addDays(now, -1), now, 3)).toBe(false);
  });

  it('resolves period boundary for trial vs active', () => {
    const trialEnd = new Date('2026-08-01T00:00:00.000Z');
    const periodEnd = new Date('2026-08-15T00:00:00.000Z');
    expect(
      resolvePeriodBoundary({
        status: 'TRIALING',
        trialEndsAt: trialEnd,
        currentPeriodEnd: periodEnd,
      }),
    ).toEqual(trialEnd);
    expect(
      resolvePeriodBoundary({
        status: 'ACTIVE',
        trialEndsAt: trialEnd,
        currentPeriodEnd: periodEnd,
      }),
    ).toEqual(periodEnd);
  });

  it('extends monthly/yearly periods', () => {
    const start = new Date('2026-01-15T00:00:00.000Z');
    const monthly = periodEndForInterval(start, 'MONTHLY');
    expect(monthly?.toISOString()).toBe('2026-02-15T00:00:00.000Z');
    const yearly = periodEndForInterval(start, 'YEARLY');
    expect(yearly?.toISOString()).toBe('2027-01-15T00:00:00.000Z');
    expect(periodEndForInterval(start, 'LIFETIME')).toBeNull();
  });
});
