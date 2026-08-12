import { describe, expect, it } from 'vitest';
import {
  cityMatches,
  pickWinner,
  planScore,
  rankCandidates,
  withinBudgetBand,
  type AllocationCandidate,
} from './lead-allocation-ranking';

const base = (over: Partial<AllocationCandidate> = {}): AllocationCandidate => ({
  businessId: 'b1',
  businessName: 'Alpha Banquets',
  organizationId: 'o1',
  ownerId: 'u1',
  city: 'Jaipur',
  basePrice: 100000,
  capacityMin: 50,
  capacityMax: 500,
  planCode: 'professional',
  isLegacy: false,
  lastLeadAllocatedAt: null,
  leadsRemaining: 10,
  crmEnabled: true,
  ...over,
});

const rule = {
  strategies: ['CITY', 'BUDGET_BAND', 'PLAN_PRIORITY', 'ROUND_ROBIN'],
  planPriority: { enterprise: 100, professional: 80, starter: 50, legacy_unlimited: 10 },
  budgetTolerancePercent: 25,
  requireCrmModule: true,
  requireLeadQuota: true,
  excludeLegacyUnlimited: true,
};

describe('lead-allocation-ranking', () => {
  it('matches cities case-insensitively', () => {
    expect(cityMatches('Jaipur', 'jaipur')).toBe(true);
    expect(cityMatches('Delhi', 'Jaipur')).toBe(false);
  });

  it('applies budget band tolerance', () => {
    expect(withinBudgetBand(100000, 100000, 25)).toBe(true);
    expect(withinBudgetBand(130000, 100000, 25)).toBe(false);
    expect(withinBudgetBand(null, 100000, 25)).toBe(true);
  });

  it('scores plans from config', () => {
    expect(planScore('enterprise', rule.planPriority)).toBe(100);
    expect(planScore('unknown', rule.planPriority)).toBe(0);
  });

  it('prefers higher plan priority then round-robin', () => {
    const ranked = rankCandidates({
      candidates: [
        base({
          businessId: 'starter',
          businessName: 'Starter Hall',
          planCode: 'starter',
          lastLeadAllocatedAt: null,
        }),
        base({
          businessId: 'ent',
          businessName: 'Enterprise Palace',
          planCode: 'enterprise',
          lastLeadAllocatedAt: new Date('2026-01-01'),
        }),
        base({
          businessId: 'pro-old',
          businessName: 'Pro Old',
          planCode: 'professional',
          lastLeadAllocatedAt: new Date('2026-01-01'),
        }),
        base({
          businessId: 'pro-new',
          businessName: 'Pro Fresh',
          planCode: 'professional',
          lastLeadAllocatedAt: null,
        }),
      ],
      rule,
      enquiry: { city: 'Jaipur', budget: 100000 },
    });

    expect(pickWinner(ranked)?.businessId).toBe('ent');
    const pros = ranked.filter((r) => r.planCode === 'professional');
    expect(pros[0]?.businessId).toBe('pro-new');
  });

  it('excludes legacy, exhausted quota, and crm-disabled', () => {
    const ranked = rankCandidates({
      candidates: [
        base({ businessId: 'legacy', planCode: 'legacy_unlimited', isLegacy: true }),
        base({ businessId: 'no-crm', crmEnabled: false }),
        base({ businessId: 'full', leadsRemaining: 0 }),
        base({ businessId: 'ok', planCode: 'starter' }),
      ],
      rule,
      enquiry: { city: 'Jaipur' },
    });
    expect(ranked.map((r) => r.businessId)).toEqual(['ok']);
  });
});
