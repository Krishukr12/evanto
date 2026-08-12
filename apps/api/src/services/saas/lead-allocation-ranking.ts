/**
 * Pure ranking helpers for Phase 8 lead allocation (unit-testable, no I/O).
 */

export type AllocationCandidate = {
  businessId: string;
  businessName: string;
  organizationId: string;
  ownerId: string | null;
  city: string;
  basePrice: number | null;
  capacityMin: number | null;
  capacityMax: number | null;
  planCode: string;
  isLegacy: boolean;
  lastLeadAllocatedAt: Date | null;
  leadsRemaining: number | null; // null = unlimited
  crmEnabled: boolean;
};

export type AllocationRuleConfig = {
  strategies: string[];
  planPriority: Record<string, number>;
  budgetTolerancePercent: number;
  requireCrmModule: boolean;
  requireLeadQuota: boolean;
  excludeLegacyUnlimited: boolean;
};

export type RankedCandidate = AllocationCandidate & {
  score: number;
  skipReasons: string[];
};

export function normalizeCity(city: string) {
  return city.trim().toLowerCase();
}

export function cityMatches(businessCity: string, enquiryCity: string) {
  return normalizeCity(businessCity) === normalizeCity(enquiryCity);
}

/** Budget band: venue basePrice within ±tolerance% of enquiry budget. */
export function withinBudgetBand(
  basePrice: number | null,
  budget: number | null | undefined,
  tolerancePercent: number,
) {
  if (budget == null || budget <= 0) return true;
  if (basePrice == null || basePrice <= 0) return true;
  const tol = Math.max(0, tolerancePercent) / 100;
  const low = budget * (1 - tol);
  const high = budget * (1 + tol);
  return basePrice >= low && basePrice <= high;
}

export function planScore(planCode: string, planPriority: Record<string, number>) {
  const key = planCode.toLowerCase();
  if (planPriority[key] != null) return Number(planPriority[key]);
  if (planPriority[planCode] != null) return Number(planPriority[planCode]);
  return 0;
}

/**
 * Filter + score candidates according to configured strategies.
 * CITY is always applied when present in strategies (or by default).
 */
export function rankCandidates(opts: {
  candidates: AllocationCandidate[];
  rule: AllocationRuleConfig;
  enquiry: { city: string; budget?: number | null; guestCount?: number | null };
}): RankedCandidate[] {
  const strategies = new Set(
    (opts.rule.strategies.length ? opts.rule.strategies : ['CITY', 'PLAN_PRIORITY', 'ROUND_ROBIN']).map(
      (s) => s.toUpperCase(),
    ),
  );

  const ranked: RankedCandidate[] = [];

  for (const c of opts.candidates) {
    const skipReasons: string[] = [];

    if (strategies.has('CITY') && !cityMatches(c.city, opts.enquiry.city)) {
      skipReasons.push('CITY_MISMATCH');
    }

    if (opts.rule.excludeLegacyUnlimited && c.isLegacy) {
      skipReasons.push('LEGACY_EXCLUDED');
    }

    if (opts.rule.requireCrmModule && !c.crmEnabled) {
      skipReasons.push('CRM_MODULE_DISABLED');
    }

    if (opts.rule.requireLeadQuota && c.leadsRemaining !== null && c.leadsRemaining <= 0) {
      skipReasons.push('LEAD_QUOTA_EXHAUSTED');
    }

    if (
      strategies.has('BUDGET_BAND') &&
      !withinBudgetBand(c.basePrice, opts.enquiry.budget, opts.rule.budgetTolerancePercent)
    ) {
      skipReasons.push('BUDGET_OUT_OF_BAND');
    }

    if (opts.enquiry.guestCount != null && c.capacityMax != null) {
      if (opts.enquiry.guestCount > c.capacityMax) skipReasons.push('CAPACITY_TOO_LOW');
    }
    if (opts.enquiry.guestCount != null && c.capacityMin != null) {
      if (opts.enquiry.guestCount < c.capacityMin) skipReasons.push('CAPACITY_TOO_HIGH_MIN');
    }

    let score = 0;
    if (strategies.has('PLAN_PRIORITY')) {
      score += planScore(c.planCode, opts.rule.planPriority);
    }
    // Round-robin is applied as a secondary sort key, not score.
    // Older lastLeadAllocatedAt (or null) wins among equal scores.

    ranked.push({ ...c, score, skipReasons });
  }

  const eligible = ranked.filter((r) => r.skipReasons.length === 0);

  eligible.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (strategies.has('ROUND_ROBIN')) {
      const at = a.lastLeadAllocatedAt?.getTime() ?? 0;
      const bt = b.lastLeadAllocatedAt?.getTime() ?? 0;
      if (at !== bt) return at - bt; // least recently allocated first
    }
    return a.businessName.localeCompare(b.businessName);
  });

  return eligible;
}

export function pickWinner(ranked: RankedCandidate[]): RankedCandidate | null {
  return ranked[0] ?? null;
}
