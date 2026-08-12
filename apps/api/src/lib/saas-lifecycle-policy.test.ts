import { describe, expect, it } from 'vitest';
import {
  decidePeriodEndAction,
  shouldExpireGrace,
  shouldExpirePastDue,
} from './saas-lifecycle-policy';

describe('saas lifecycle policy', () => {
  it('cancels at period end when flagged', () => {
    expect(
      decidePeriodEndAction({
        cancelAtPeriodEnd: true,
        autoRenew: true,
        billingInterval: 'MONTHLY',
        graceDays: 7,
      }),
    ).toEqual({ action: 'cancel' });
  });

  it('expires when auto-renew is off or lifetime', () => {
    expect(
      decidePeriodEndAction({
        cancelAtPeriodEnd: false,
        autoRenew: false,
        billingInterval: 'MONTHLY',
        graceDays: 7,
      }),
    ).toMatchObject({ action: 'expire' });
    expect(
      decidePeriodEndAction({
        cancelAtPeriodEnd: false,
        autoRenew: true,
        billingInterval: 'LIFETIME',
        graceDays: 7,
      }),
    ).toMatchObject({ action: 'expire' });
  });

  it('enters grace or past due based on graceDays', () => {
    expect(
      decidePeriodEndAction({
        cancelAtPeriodEnd: false,
        autoRenew: true,
        billingInterval: 'MONTHLY',
        graceDays: 14,
      }),
    ).toEqual({ action: 'grace', graceDays: 14 });
    expect(
      decidePeriodEndAction({
        cancelAtPeriodEnd: false,
        autoRenew: true,
        billingInterval: 'MONTHLY',
        graceDays: 0,
      }),
    ).toEqual({ action: 'past_due' });
  });

  it('expires grace and past-due windows', () => {
    const now = new Date('2026-07-25T00:00:00.000Z');
    expect(
      shouldExpireGrace({
        status: 'GRACE_PERIOD',
        graceEndsAt: new Date('2026-07-24T00:00:00.000Z'),
        now,
      }),
    ).toBe(true);
    expect(
      shouldExpireGrace({
        status: 'GRACE_PERIOD',
        graceEndsAt: new Date('2026-07-26T00:00:00.000Z'),
        now,
      }),
    ).toBe(false);
    expect(
      shouldExpirePastDue({
        status: 'PAST_DUE',
        currentPeriodEnd: new Date('2026-07-10T00:00:00.000Z'),
        now,
        pastDueExpireDays: 7,
      }),
    ).toBe(true);
    expect(
      shouldExpirePastDue({
        status: 'PAST_DUE',
        currentPeriodEnd: new Date('2026-07-20T00:00:00.000Z'),
        now,
        pastDueExpireDays: 7,
      }),
    ).toBe(false);
  });
});
