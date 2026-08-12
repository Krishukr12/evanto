import { Request, Response, NextFunction } from 'express';
import type { SubscriptionStatus } from '@venue-manager/database';
import { config } from '../config';
import { AppError } from '../lib/errors';
import { isSubscriptionUsable } from '../lib/saas';
import { asyncHandler } from './error.middleware';
import { tenantService } from '../services/saas/tenant.service';
import { entitlementService } from '../services/saas/entitlement.service';
import { usageService } from '../services/saas/usage.service';
import { subscriptionRepository } from '../repositories/subscription.repository';

export type SaasContext = {
  organizationId: string;
  organizationName: string;
  subscriptionId: string | null;
  subscriptionStatus: SubscriptionStatus | null;
  planCode: string | null;
  planName: string | null;
};

declare global {
  namespace Express {
    interface Request {
      saas?: SaasContext;
    }
  }
}

function enforcementEnabled() {
  return config.saas.enforcement;
}

function saasMeta(req: Request, extra: Record<string, unknown> = {}) {
  return {
    organizationId: req.saas?.organizationId || null,
    subscriptionId: req.saas?.subscriptionId ?? null,
    subscriptionStatus: req.saas?.subscriptionStatus ?? null,
    planCode: req.saas?.planCode ?? null,
    planName: req.saas?.planName ?? null,
    ...extra,
  };
}

async function loadOwnerSaasContext(userId: string): Promise<SaasContext> {
  const org = await tenantService.getByOwnerId(userId);
  if (!org) {
    return {
      organizationId: '',
      organizationName: '',
      subscriptionId: null,
      subscriptionStatus: null,
      planCode: null,
      planName: null,
    };
  }

  const sub = await subscriptionRepository.findNonTerminalForOrg(org.id);
  return {
    organizationId: org.id,
    organizationName: org.name,
    subscriptionId: sub?.id ?? null,
    subscriptionStatus: sub?.status ?? null,
    planCode: sub?.planVersion.plan.code ?? null,
    planName: sub?.planVersion.plan.name ?? null,
  };
}

async function assertUsableSubscription(req: Request) {
  if (!req.saas?.organizationId) {
    throw AppError.subscriptionRequired(
      'No SaaS organization is linked to this account. Contact support or complete onboarding.',
      saasMeta(req),
    );
  }

  const sub = await entitlementService.getActiveSubscription(req.saas.organizationId);
  if (sub && isSubscriptionUsable(sub.status)) {
    req.saas.subscriptionId = sub.id;
    req.saas.subscriptionStatus = sub.status;
    req.saas.planCode = sub.planVersion.plan.code;
    req.saas.planName = sub.planVersion.plan.name;
    return;
  }

  const latest = await entitlementService.getAnySubscription(req.saas.organizationId);
  const status = latest?.status ?? null;
  const planMeta = {
    subscriptionStatus: status,
    planCode: latest?.planVersion.plan.code ?? null,
    planName: latest?.planVersion.plan.name ?? null,
  };

  if (status === 'EXPIRED') {
    throw AppError.subscriptionInactive(
      'Your subscription has expired. Please renew or upgrade.',
      { ...saasMeta(req, planMeta), reason: 'EXPIRED' },
    );
  }

  if (status === 'CANCELLED' || status === 'SUSPENDED') {
    throw AppError.subscriptionInactive(
      `Your subscription is ${status.toLowerCase()}. Please reactivate or upgrade to continue.`,
      { ...saasMeta(req, planMeta), reason: status },
    );
  }

  throw AppError.subscriptionRequired(
    'An active subscription is required to use this feature.',
    saasMeta(req, planMeta),
  );
}

/**
 * Resolve the caller's SaaS organization and attach `req.saas`.
 */
export const resolveOwnerOrganization = asyncHandler(async (req, _res, next) => {
  if (!enforcementEnabled()) return next();
  if (!req.user?.id) throw AppError.unauthorized();
  req.saas = await loadOwnerSaasContext(req.user.id);
  next();
});

/**
 * Require a usable subscription for gated owner routes.
 */
export const requireActiveSubscription = asyncHandler(async (req, _res, next) => {
  if (!enforcementEnabled()) return next();
  if (!req.saas) {
    if (!req.user?.id) throw AppError.unauthorized();
    req.saas = await loadOwnerSaasContext(req.user.id);
  }
  await assertUsableSubscription(req);
  next();
});

/**
 * Require a boolean module feature to be enabled on the current plan.
 */
export function requireFeature(featureKey: string) {
  return asyncHandler(async (req, _res, next) => {
    if (!enforcementEnabled()) return next();
    if (!req.saas) {
      if (!req.user?.id) throw AppError.unauthorized();
      req.saas = await loadOwnerSaasContext(req.user.id);
    }
    await assertUsableSubscription(req);

    const enabled = await entitlementService.isFeatureEnabled(req.saas!.organizationId, featureKey);
    if (!enabled) {
      throw AppError.featureLocked(
        `Your plan does not include this module (${featureKey}). Upgrade to unlock it.`,
        {
          ...saasMeta(req),
          featureKey,
          upgradeRequired: true,
        },
      );
    }

    next();
  });
}

type QuotaOptions = {
  amount?: number | bigint;
  /** When true, increment UsageCounter after a successful (2xx) response. */
  meterOnSuccess?: boolean;
};

/**
 * Enforce a LIMIT/QUOTA before the handler runs.
 * Optionally meters quota usage after 2xx responses.
 */
export function requireQuota(featureKey: string, options: QuotaOptions = {}) {
  const amount = BigInt(options.amount ?? 1);
  const meterOnSuccess = options.meterOnSuccess ?? false;

  return asyncHandler(async (req, res, next) => {
    if (!enforcementEnabled()) return next();
    if (!req.saas) {
      if (!req.user?.id) throw AppError.unauthorized();
      req.saas = await loadOwnerSaasContext(req.user.id);
    }
    await assertUsableSubscription(req);

    const check = await entitlementService.checkLimit(
      req.saas!.organizationId,
      featureKey,
      amount,
    );

    if (!check.allowed) {
      if (check.reason === 'FEATURE_DISABLED' || check.reason === 'FEATURE_NOT_ON_PLAN') {
        throw AppError.featureLocked(
          `Your plan does not allow "${featureKey}". Upgrade to unlock this capability.`,
          {
            ...saasMeta(req),
            featureKey,
            used: check.used,
            limit: check.limit,
            remaining: check.remaining,
            upgradeRequired: true,
          },
        );
      }

      throw AppError.limitExceeded(
        `Usage limit reached for ${featureKey}. Upgrade your plan or wait for the next reset period.`,
        {
          ...saasMeta(req),
          featureKey,
          used: check.used,
          limit: check.limit,
          remaining: check.remaining,
          upgradeRequired: true,
        },
      );
    }

    if (meterOnSuccess && check.metering === 'quota') {
      const orgId = req.saas!.organizationId;
      res.on('finish', () => {
        if (res.statusCode >= 200 && res.statusCode < 400) {
          void usageService
            .increment(orgId, featureKey, amount, { skipLimitCheck: true })
            .catch(() => undefined);
        }
      });
    }

    next();
  });
}

/** subscription + module feature */
export function requireModule(featureKey: string) {
  return [resolveOwnerOrganization, requireActiveSubscription, requireFeature(featureKey)];
}

/** subscription + optional module + quota */
export function requireModuleQuota(
  moduleKey: string | null,
  quotaKey: string,
  options?: QuotaOptions,
) {
  const chain: Array<
    | typeof resolveOwnerOrganization
    | ReturnType<typeof requireFeature>
    | ReturnType<typeof requireQuota>
  > = [resolveOwnerOrganization, requireActiveSubscription];
  if (moduleKey) chain.push(requireFeature(moduleKey));
  chain.push(requireQuota(quotaKey, options));
  return chain;
}
