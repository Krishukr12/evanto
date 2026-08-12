import { ApiError } from '@/lib/api';

const SAAS_CODES = new Set([
  'FEATURE_LOCKED',
  'LIMIT_EXCEEDED',
  'SUBSCRIPTION_REQUIRED',
  'SUBSCRIPTION_INACTIVE',
  'UPGRADE_REQUIRED',
]);

export function isSaasApiError(err: unknown): err is ApiError {
  return err instanceof ApiError && Boolean(err.code && SAAS_CODES.has(err.code));
}

/** Human-readable message including quota meta when present. */
export function formatSaasApiError(err: unknown, fallback = 'Request failed'): string {
  if (!(err instanceof Error)) return fallback;
  if (!(err instanceof ApiError)) return err.message || fallback;

  const meta = err.meta || {};
  const featureKey = meta.featureKey != null ? String(meta.featureKey) : null;
  const used = meta.used != null ? String(meta.used) : null;
  const limit = meta.limit != null ? String(meta.limit) : null;

  if (err.code === 'LIMIT_EXCEEDED') {
    if (used != null && limit != null) {
      return `${err.message} (${used} of ${limit} used${featureKey ? ` · ${featureKey}` : ''}). Upgrade your plan or wait for the next period.`;
    }
    return `${err.message} Upgrade your plan to continue.`;
  }
  if (err.code === 'FEATURE_LOCKED') {
    return `${err.message}${featureKey ? ` (${featureKey})` : ''}. This module is not on your plan.`;
  }
  if (err.code === 'SUBSCRIPTION_REQUIRED' || err.code === 'SUBSCRIPTION_INACTIVE') {
    return `${err.message} Open Subscription to renew or contact Evanto.`;
  }
  return err.message || fallback;
}

export function saasUpgradeHref() {
  return '/subscription/plans';
}
