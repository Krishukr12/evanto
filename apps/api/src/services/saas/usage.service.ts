import { prisma } from '@venue-manager/database';
import { AppError } from '../../lib/errors';
import {
  computePeriodBounds,
  evaluateLimit,
  serializeSaas,
} from '../../lib/saas';
import { usageRepository } from '../../repositories/usage.repository';
import { entitlementService } from './entitlement.service';
import { countResourceUsage, isLiveResourceLimit } from './resource-usage';

export class UsageService {
  async getCurrentCounter(organizationId: string, featureKey: string) {
    const feature = await prisma.feature.findUnique({ where: { key: featureKey } });
    if (!feature) throw AppError.notFound(`Feature not found: ${featureKey}`);

    const { periodStart } = computePeriodBounds(feature.resetPeriod);
    return usageRepository.findCounter(organizationId, feature.id, periodStart);
  }

  async getSummary(organizationId: string) {
    const entitlements = await entitlementService.getEntitlements(organizationId);
    const rows = [];

    for (const ent of entitlements.entitlements) {
      if (ent.type === 'BOOLEAN') {
        rows.push({
          featureKey: ent.featureKey,
          featureName: ent.featureName,
          type: ent.type,
          enabled: ent.enabled,
          used: null,
          limit: null,
          remaining: null,
          unlimited: true,
          periodStart: null,
          periodEnd: null,
        });
        continue;
      }

      const feature = await prisma.feature.findUnique({ where: { key: ent.featureKey } });
      if (!feature) continue;
      const limitValue = ent.limitValue === null ? null : BigInt(ent.limitValue);

      if (isLiveResourceLimit(ent.featureKey)) {
        const used = (await countResourceUsage(organizationId, ent.featureKey)) ?? 0n;
        const evalResult = evaluateLimit({
          enabled: ent.enabled,
          limitValue,
          used,
        });
        rows.push({
          featureKey: ent.featureKey,
          featureName: ent.featureName,
          type: ent.type,
          enabled: ent.enabled,
          used: evalResult.used,
          limit: evalResult.limit,
          remaining: evalResult.remaining,
          unlimited: evalResult.unlimited,
          periodStart: null,
          periodEnd: null,
          metering: 'resource',
        });
        continue;
      }

      const bounds = computePeriodBounds(feature.resetPeriod);
      const counter = await usageRepository.findCounter(
        organizationId,
        feature.id,
        bounds.periodStart,
      );
      const used = counter?.used ?? 0n;
      const evalResult = evaluateLimit({
        enabled: ent.enabled,
        limitValue,
        used,
      });

      rows.push({
        featureKey: ent.featureKey,
        featureName: ent.featureName,
        type: ent.type,
        enabled: ent.enabled,
        used: evalResult.used,
        limit: evalResult.limit,
        remaining: evalResult.remaining,
        unlimited: evalResult.unlimited,
        periodStart: bounds.periodStart,
        periodEnd: bounds.periodEnd,
        metering: 'quota',
      });
    }

    return serializeSaas({
      organizationId,
      subscriptionId: entitlements.subscriptionId,
      planCode: entitlements.planCode,
      items: rows,
    });
  }

  /**
   * Increment usage for a feature. Safe for Phase 3 enforcement hooks.
   * Throws CONFLICT when limit would be exceeded (unless skipLimitCheck).
   */
  async increment(
    organizationId: string,
    featureKey: string,
    amount = 1n,
    opts?: { skipLimitCheck?: boolean; actorId?: string },
  ) {
    const feature = await prisma.feature.findUnique({ where: { key: featureKey } });
    if (!feature || !feature.isActive) {
      throw AppError.notFound(`Feature not found: ${featureKey}`);
    }
    if (feature.type === 'BOOLEAN') {
      throw AppError.badRequest('Cannot increment usage for BOOLEAN features');
    }

    if (!opts?.skipLimitCheck) {
      const check = await entitlementService.checkLimit(organizationId, featureKey, amount);
      if (!check.allowed) {
        const meta = {
          organizationId,
          featureKey,
          used: check.used,
          limit: check.limit,
          remaining: check.remaining,
          upgradeRequired: true,
        };
        if (check.reason === 'FEATURE_DISABLED' || check.reason === 'FEATURE_NOT_ON_PLAN') {
          throw AppError.featureLocked(
            `Your plan does not allow "${featureKey}". Upgrade to unlock this capability.`,
            meta,
          );
        }
        throw AppError.limitExceeded(
          `Usage limit reached for ${featureKey}. Upgrade your plan or wait for the next reset period.`,
          meta,
        );
      }
    }

    const pf = await entitlementService.getPlanFeature(organizationId, featureKey);
    const bounds = computePeriodBounds(feature.resetPeriod);

    const counter = await prisma.$transaction(async (tx) => {
      return usageRepository.increment(
        organizationId,
        feature.id,
        bounds.periodStart,
        amount,
        bounds.periodEnd,
        pf?.limitValue ?? null,
        tx,
      );
    });

    return serializeSaas(counter);
  }

  async listRaw(organizationId: string) {
    const rows = await usageRepository.listForOrganization(organizationId);
    return serializeSaas(rows);
  }
}

export const usageService = new UsageService();
