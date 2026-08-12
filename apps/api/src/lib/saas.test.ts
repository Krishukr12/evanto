import { describe, expect, it } from 'vitest';
import {
  addDays,
  computePeriodBounds,
  evaluateLimit,
  isSubscriptionUsable,
  serializeSaas,
} from './saas';

describe('saas helpers', () => {
  describe('isSubscriptionUsable', () => {
    it('allows active-like statuses', () => {
      expect(isSubscriptionUsable('ACTIVE')).toBe(true);
      expect(isSubscriptionUsable('TRIALING')).toBe(true);
      expect(isSubscriptionUsable('GRACE_PERIOD')).toBe(true);
      expect(isSubscriptionUsable('PAST_DUE')).toBe(true);
    });

    it('rejects terminal statuses', () => {
      expect(isSubscriptionUsable('CANCELLED')).toBe(false);
      expect(isSubscriptionUsable('EXPIRED')).toBe(false);
      expect(isSubscriptionUsable('SUSPENDED')).toBe(false);
    });
  });

  describe('evaluateLimit', () => {
    it('allows unlimited when limitValue is null', () => {
      const result = evaluateLimit({
        enabled: true,
        limitValue: null,
        used: 100n,
        increment: 50n,
      });
      expect(result.allowed).toBe(true);
      expect(result.unlimited).toBe(true);
      expect(result.limit).toBeNull();
    });

    it('blocks when disabled', () => {
      const result = evaluateLimit({
        enabled: false,
        limitValue: 10n,
        used: 0n,
        increment: 1n,
      });
      expect(result.allowed).toBe(false);
      expect(result.enabled).toBe(false);
    });

    it('blocks when increment would exceed limit', () => {
      const result = evaluateLimit({
        enabled: true,
        limitValue: 5n,
        used: 5n,
        increment: 1n,
      });
      expect(result.allowed).toBe(false);
      expect(result.remaining).toBe('0');
    });

    it('allows when within limit', () => {
      const result = evaluateLimit({
        enabled: true,
        limitValue: 10n,
        used: 3n,
        increment: 2n,
      });
      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe('7');
    });
  });

  describe('computePeriodBounds', () => {
    it('uses epoch start for NEVER', () => {
      const bounds = computePeriodBounds('NEVER', new Date('2026-07-15T12:00:00Z'));
      expect(bounds.periodStart.toISOString()).toBe('1970-01-01T00:00:00.000Z');
      expect(bounds.periodEnd).toBeNull();
    });

    it('computes monthly UTC window', () => {
      const bounds = computePeriodBounds('MONTHLY', new Date('2026-07-15T12:00:00Z'));
      expect(bounds.periodStart.toISOString()).toBe('2026-07-01T00:00:00.000Z');
      expect(bounds.periodEnd?.toISOString()).toBe('2026-08-01T00:00:00.000Z');
    });

    it('computes quarterly UTC window', () => {
      const bounds = computePeriodBounds('QUARTERLY', new Date('2026-07-15T12:00:00Z'));
      expect(bounds.periodStart.toISOString()).toBe('2026-07-01T00:00:00.000Z');
      expect(bounds.periodEnd?.toISOString()).toBe('2026-10-01T00:00:00.000Z');
    });

    it('computes yearly UTC window', () => {
      const bounds = computePeriodBounds('YEARLY', new Date('2026-07-15T12:00:00Z'));
      expect(bounds.periodStart.toISOString()).toBe('2026-01-01T00:00:00.000Z');
      expect(bounds.periodEnd?.toISOString()).toBe('2027-01-01T00:00:00.000Z');
    });
  });

  describe('addDays / serializeSaas', () => {
    it('adds days in UTC', () => {
      const result = addDays(new Date('2026-07-01T00:00:00Z'), 14);
      expect(result.toISOString()).toBe('2026-07-15T00:00:00.000Z');
    });

    it('serializes bigint to string', () => {
      const result = serializeSaas({ used: 5368709120n, nested: { limit: 10n } });
      expect(result).toEqual({ used: '5368709120', nested: { limit: '10' } });
    });
  });
});
