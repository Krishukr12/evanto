import { describe, expect, it } from 'vitest';
import { AppError } from './errors';
import {
  bucketKey,
  enumerateBuckets,
  resolveAnalyticsRange,
} from './saas-analytics';

describe('saas analytics helpers', () => {
  it('buckets by UTC day and week (Monday)', () => {
    expect(bucketKey(new Date('2026-07-25T15:30:00.000Z'), 'day')).toBe('2026-07-25');
    expect(bucketKey(new Date('2026-07-24T12:00:00.000Z'), 'week')).toBe('2026-07-20');
    expect(bucketKey(new Date('2026-07-26T12:00:00.000Z'), 'week')).toBe('2026-07-20');
  });

  it('enumerates daily buckets inclusively', () => {
    const keys = enumerateBuckets(
      new Date('2026-07-01T00:00:00.000Z'),
      new Date('2026-07-03T23:59:59.999Z'),
      'day',
    );
    expect(keys).toEqual(['2026-07-01', '2026-07-02', '2026-07-03']);
  });

  it('resolves default 30-day range', () => {
    const { spanDays } = resolveAnalyticsRange({ days: 30 });
    expect(spanDays).toBe(30);
  });

  it('rejects from after to', () => {
    expect(() =>
      resolveAnalyticsRange({
        from: '2026-07-20T00:00:00.000Z',
        to: '2026-07-10T00:00:00.000Z',
      }),
    ).toThrow(AppError);
  });

  it('rejects ranges over 180 days', () => {
    expect(() =>
      resolveAnalyticsRange({
        from: '2026-01-01T00:00:00.000Z',
        to: '2026-12-31T00:00:00.000Z',
      }),
    ).toThrow(/180/);
  });

  it('rejects invalid dates', () => {
    expect(() => resolveAnalyticsRange({ from: 'not-a-date' })).toThrow(/Invalid/);
  });
});
