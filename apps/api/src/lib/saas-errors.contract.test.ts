import { describe, expect, it } from 'vitest';
import { saasAnalyticsQuerySchema } from '@venue-manager/validation';
import { AppError } from './errors';

/**
 * Contract tests for SaaS error codes + analytics query validation (Phase 12).
 * Owner UI `formatSaasApiError` depends on these codes/meta staying stable.
 */
describe('SaaS error contracts', () => {
  it('exposes stable SaaS AppError codes', () => {
    expect(AppError.featureLocked('x', { featureKey: 'module.crm' })).toMatchObject({
      statusCode: 403,
      code: 'FEATURE_LOCKED',
      meta: { featureKey: 'module.crm' },
    });
    expect(AppError.limitExceeded('x', { used: '1', limit: '1' })).toMatchObject({
      code: 'LIMIT_EXCEEDED',
    });
    expect(AppError.subscriptionRequired('x')).toMatchObject({ code: 'SUBSCRIPTION_REQUIRED' });
    expect(AppError.subscriptionInactive('x', { reason: 'EXPIRED' })).toMatchObject({
      code: 'SUBSCRIPTION_INACTIVE',
    });
    expect(AppError.upgradeRequired('x')).toMatchObject({ code: 'UPGRADE_REQUIRED' });
  });
});

describe('saasAnalyticsQuerySchema', () => {
  it('defaults bucket to day', () => {
    const parsed = saasAnalyticsQuerySchema.parse({ days: 30 });
    expect(parsed.bucket).toBe('day');
    expect(parsed.days).toBe(30);
  });

  it('rejects days outside 7–180', () => {
    expect(saasAnalyticsQuerySchema.safeParse({ days: 3 }).success).toBe(false);
    expect(saasAnalyticsQuerySchema.safeParse({ days: 200 }).success).toBe(false);
  });

  it('accepts week bucket', () => {
    const parsed = saasAnalyticsQuerySchema.parse({ days: 90, bucket: 'week' });
    expect(parsed.bucket).toBe('week');
  });
});
