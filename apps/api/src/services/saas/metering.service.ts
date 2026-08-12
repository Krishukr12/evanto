import { config } from '../../config';
import { AppError } from '../../lib/errors';
import { prisma } from '@venue-manager/database';
import { entitlementService } from './entitlement.service';
import { tenantService } from './tenant.service';
import { usageService } from './usage.service';

function enforcementEnabled() {
  return config.saas.enforcement;
}

/**
 * Resolve SaaS organization for a business (preferred organizationId, else owner org).
 */
export async function resolveOrganizationIdForBusiness(
  businessId: string,
): Promise<string | null> {
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: { organizationId: true, ownerId: true },
  });
  if (!business) return null;
  if (business.organizationId) return business.organizationId;
  if (!business.ownerId) return null;
  const org = await tenantService.getByOwnerId(business.ownerId);
  return org?.id ?? null;
}

/**
 * Resolve SaaS organization for a venue owner / vendor user.
 */
export async function resolveOrganizationIdForOwner(
  ownerId: string,
): Promise<string | null> {
  const org = await tenantService.getByOwnerId(ownerId);
  return org?.id ?? null;
}

/**
 * Check (+ optionally meter) a LIMIT/QUOTA feature for an organization.
 * No-ops when enforcement is off or organizationId is missing (legacy / ungated paths).
 *
 * Use from services where middleware cannot know the amount or create site
 * (booking invoices, uploads with dynamic byte sizes).
 */
export async function consumeQuota(opts: {
  organizationId: string | null | undefined;
  featureKey: string;
  amount?: number | bigint;
  /** Default true — increment UsageCounter after a successful check. */
  meter?: boolean;
  actorId?: string;
  /** When true, missing org throws SUBSCRIPTION_REQUIRED instead of skipping. */
  requireOrganization?: boolean;
}) {
  if (!enforcementEnabled()) return { skipped: true as const };

  const amount = BigInt(opts.amount ?? 1);
  const meter = opts.meter !== false;

  if (!opts.organizationId) {
    if (opts.requireOrganization) {
      throw AppError.subscriptionRequired(
        'No SaaS organization is linked to this account. Contact support or complete onboarding.',
        { featureKey: opts.featureKey },
      );
    }
    return { skipped: true as const };
  }

  const check = await entitlementService.checkLimit(
    opts.organizationId,
    opts.featureKey,
    amount,
  );

  if (!check.allowed) {
    const meta = {
      organizationId: opts.organizationId,
      featureKey: opts.featureKey,
      used: check.used,
      limit: check.limit,
      remaining: check.remaining,
      upgradeRequired: true,
    };

    if (check.reason === 'FEATURE_DISABLED' || check.reason === 'FEATURE_NOT_ON_PLAN') {
      throw AppError.featureLocked(
        `Your plan does not allow "${opts.featureKey}". Upgrade to unlock this capability.`,
        meta,
      );
    }

    throw AppError.limitExceeded(
      `Usage limit reached for ${opts.featureKey}. Upgrade your plan or wait for the next reset period.`,
      meta,
    );
  }

  if (meter && check.metering === 'quota') {
    await usageService.increment(opts.organizationId, opts.featureKey, amount, {
      skipLimitCheck: true,
      actorId: opts.actorId,
    });
  }

  return { skipped: false as const, check };
}

/** Check quota without writing a counter (call before side effects). */
export async function assertQuota(opts: {
  organizationId: string | null | undefined;
  featureKey: string;
  amount?: number | bigint;
  requireOrganization?: boolean;
}) {
  return consumeQuota({ ...opts, meter: false });
}

/** Increment counter after a successful side effect (skips re-check when used after assertQuota). */
export async function recordQuota(opts: {
  organizationId: string | null | undefined;
  featureKey: string;
  amount?: number | bigint;
  actorId?: string;
}) {
  if (!enforcementEnabled() || !opts.organizationId) {
    return { skipped: true as const };
  }
  const amount = BigInt(opts.amount ?? 1);
  await usageService.increment(opts.organizationId, opts.featureKey, amount, {
    skipLimitCheck: true,
    actorId: opts.actorId,
  });
  return { skipped: false as const };
}

/** Assert + record one booking invoice for a business org. Split across tx with phase. */
export async function meterBookingInvoice(opts: {
  businessId: string;
  actorId?: string;
  phase: 'assert' | 'record';
}) {
  const organizationId = await resolveOrganizationIdForBusiness(opts.businessId);
  if (opts.phase === 'assert') {
    return assertQuota({
      organizationId,
      featureKey: 'invoices.monthly',
      amount: 1n,
      requireOrganization: true,
    });
  }
  return recordQuota({
    organizationId,
    featureKey: 'invoices.monthly',
    amount: 1n,
    actorId: opts.actorId,
  });
}

/** Assert storage.bytes for an owner upload (use file.size before upload). */
export async function assertStorageUpload(opts: { ownerId: string; bytes: number }) {
  if (!opts.bytes || opts.bytes <= 0) return { skipped: true as const };
  const organizationId = await resolveOrganizationIdForOwner(opts.ownerId);
  return assertQuota({
    organizationId,
    featureKey: 'storage.bytes',
    amount: BigInt(opts.bytes),
    requireOrganization: true,
  });
}

/** Record storage.bytes after a successful upload. */
export async function recordStorageUpload(opts: { ownerId: string; bytes: number }) {
  if (!opts.bytes || opts.bytes <= 0) return { skipped: true as const };
  const organizationId = await resolveOrganizationIdForOwner(opts.ownerId);
  return recordQuota({
    organizationId,
    featureKey: 'storage.bytes',
    amount: BigInt(opts.bytes),
    actorId: opts.ownerId,
  });
}

export const meteringService = {
  resolveOrganizationIdForBusiness,
  resolveOrganizationIdForOwner,
  consumeQuota,
  assertQuota,
  recordQuota,
  meterBookingInvoice,
  assertStorageUpload,
  recordStorageUpload,
};
