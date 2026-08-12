import { describe, expect, it } from 'vitest';
import {
  computeCouponDiscount,
  computeRenewalPeriod,
  renewalEventType,
  shouldRenewSubscriptionOnPay,
} from './saas-billing';

describe('saas billing helpers', () => {
  it('computes percentage and fixed coupon discounts', () => {
    expect(
      computeCouponDiscount(1000, { discountType: 'PERCENTAGE', discountValue: 10 }),
    ).toBe(100);
    expect(computeCouponDiscount(1000, { discountType: 'FIXED', discountValue: 250 })).toBe(
      250,
    );
    expect(computeCouponDiscount(100, { discountType: 'FIXED', discountValue: 250 })).toBe(100);
  });

  it('extends period from invoice bounds', () => {
    const { periodStart, periodEnd } = computeRenewalPeriod({
      invoicePeriodStart: new Date('2026-08-01T00:00:00.000Z'),
      invoicePeriodEnd: new Date('2026-09-01T00:00:00.000Z'),
      currentPeriodEnd: new Date('2026-07-01T00:00:00.000Z'),
      billingInterval: 'MONTHLY',
    });
    expect(periodStart.toISOString()).toBe('2026-08-01T00:00:00.000Z');
    expect(periodEnd?.toISOString()).toBe('2026-09-01T00:00:00.000Z');
  });

  it('falls back to monthly interval from now when past due', () => {
    const now = new Date('2026-07-25T12:00:00.000Z');
    const { periodStart, periodEnd } = computeRenewalPeriod({
      invoicePeriodStart: null,
      invoicePeriodEnd: null,
      currentPeriodEnd: new Date('2026-07-01T00:00:00.000Z'),
      billingInterval: 'MONTHLY',
      now,
    });
    expect(periodStart.toISOString()).toBe(now.toISOString());
    expect(periodEnd?.toISOString()).toBe('2026-08-25T12:00:00.000Z');
  });

  it('maps renewal event types', () => {
    expect(shouldRenewSubscriptionOnPay('PAST_DUE')).toBe(true);
    expect(shouldRenewSubscriptionOnPay('EXPIRED')).toBe(false);
    expect(renewalEventType('GRACE_PERIOD')).toBe('ACTIVATED');
    expect(renewalEventType('ACTIVE')).toBe('RENEWED');
  });
});
