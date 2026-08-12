import { prisma } from '@venue-manager/database';
import { AppError } from '../../lib/errors';
import {
  computePeriodBounds,
  evaluateLimit,
  isSubscriptionUsable,
  serializeSaas,
} from '../../lib/saas';
import { subscriptionRepository } from '../../repositories/subscription.repository';
import { usageRepository } from '../../repositories/usage.repository';
import { countResourceUsage, isLiveResourceLimit } from './resource-usage';

export type EffectiveEntitlement = {
  featureKey: string;
  featureName: string;
  type: string;
  enabled: boolean;
  limitValue: string | null;
  overageAllowed: boolean;
  resetPeriod: string;
  category: string;
};

export class EntitlementService {
  async getActiveSubscription(organizationId: string) {
    const sub = await subscriptionRepository.findNonTerminalForOrg(organizationId);
    if (!sub || !isSubscriptionUsable(sub.status)) return null;
    return sub;
  }

  /** Latest subscription row regardless of terminal status (for error meta). */
  async getAnySubscription(organizationId: string) {
    return prisma.subscription.findFirst({
      where: { organizationId },
      include: {
        planVersion: { include: { plan: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getEntitlements(organizationId: string): Promise<{
    organizationId: string;
    subscriptionId: string | null;
    status: string | null;
    planCode: string | null;
    planName: string | null;
    entitlements: EffectiveEntitlement[];
  }> {
    const sub = await this.getActiveSubscription(organizationId);
    if (!sub) {
      return {
        organizationId,
        subscriptionId: null,
        status: null,
        planCode: null,
        planName: null,
        entitlements: [],
      };
    }

    const entitlements: EffectiveEntitlement[] = sub.planVersion.features.map((pf) => ({
      featureKey: pf.feature.key,
      featureName: pf.feature.name,
      type: pf.feature.type,
      enabled: pf.enabled,
      limitValue: pf.limitValue?.toString() ?? null,
      overageAllowed: pf.overageAllowed,
      resetPeriod: pf.feature.resetPeriod,
      category: pf.feature.category,
    }));

    return serializeSaas({
      organizationId,
      subscriptionId: sub.id,
      status: sub.status,
      planCode: sub.planVersion.plan.code,
      planName: sub.planVersion.plan.name,
      entitlements,
    });
  }

  async getPlanFeature(organizationId: string, featureKey: string) {
    const sub = await this.getActiveSubscription(organizationId);
    if (!sub) return null;

    const pf = sub.planVersion.features.find((f) => f.feature.key === featureKey);
    if (!pf) return null;
    return pf;
  }

  async isFeatureEnabled(organizationId: string, featureKey: string): Promise<boolean> {
    const pf = await this.getPlanFeature(organizationId, featureKey);
    return Boolean(pf?.enabled);
  }

  async getLimit(organizationId: string, featureKey: string): Promise<bigint | null | undefined> {
    const pf = await this.getPlanFeature(organizationId, featureKey);
    if (!pf) return undefined; // feature not on plan
    if (!pf.enabled) return 0n;
    return pf.limitValue; // null = unlimited
  }

  /**
   * Evaluate whether an organization may consume `increment` units of a feature.
   * Does not mutate usage. Phase 3 middleware will call this + usageService.increment.
   */
  async checkLimit(
    organizationId: string,
    featureKey: string,
    increment = 1n,
  ) {
    const feature = await prisma.feature.findUnique({ where: { key: featureKey } });
    if (!feature || !feature.isActive) {
      throw AppError.notFound(`Feature not found: ${featureKey}`);
    }

    const pf = await this.getPlanFeature(organizationId, featureKey);
    if (!pf) {
      return {
        allowed: false,
        reason: 'FEATURE_NOT_ON_PLAN' as const,
        enabled: false,
        unlimited: false,
        used: '0',
        limit: null,
        remaining: '0',
        featureKey,
      };
    }

    if (feature.type === 'BOOLEAN') {
      return {
        allowed: pf.enabled,
        reason: pf.enabled ? ('OK' as const) : ('FEATURE_DISABLED' as const),
        enabled: pf.enabled,
        unlimited: true,
        used: '0',
        limit: null,
        remaining: null,
        featureKey,
        metering: 'boolean' as const,
      };
    }

    // LIMIT features like venues.max / staff.max use live resource counts
    if (feature.type === 'LIMIT' && isLiveResourceLimit(featureKey)) {
      const used = (await countResourceUsage(organizationId, featureKey)) ?? 0n;
      const result = evaluateLimit({
        enabled: pf.enabled,
        limitValue: pf.limitValue,
        used,
        increment,
      });
      return {
        ...result,
        reason: result.allowed
          ? ('OK' as const)
          : !result.enabled
            ? ('FEATURE_DISABLED' as const)
            : ('LIMIT_EXCEEDED' as const),
        featureKey,
        metering: 'resource' as const,
      };
    }

    const bounds = computePeriodBounds(feature.resetPeriod);
    const counter = await usageRepository.findCounter(
      organizationId,
      feature.id,
      bounds.periodStart,
    );
    const used = counter?.used ?? 0n;
    const result = evaluateLimit({
      enabled: pf.enabled,
      limitValue: pf.limitValue,
      used,
      increment,
    });

    return {
      ...result,
      reason: result.allowed
        ? ('OK' as const)
        : !result.enabled
          ? ('FEATURE_DISABLED' as const)
          : ('LIMIT_EXCEEDED' as const),
      featureKey,
      metering: 'quota' as const,
    };
  }
}

export const entitlementService = new EntitlementService();
