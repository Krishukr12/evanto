import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  type ReactNode,
} from 'react';
import { useQuery } from '@tanstack/react-query';
import type { WorkspaceNavGroup } from '@venue-manager/ui';
import { useAuth } from '@/lib/auth';
import {
  fetchOwnerSaasEntitlements,
  fetchOwnerSaasUsage,
  subscriptionStatusMessage,
} from '@/lib/saas';

const USABLE_STATUSES = new Set(['TRIALING', 'ACTIVE', 'PAST_DUE', 'GRACE_PERIOD']);

export type EntitlementRow = {
  featureKey: string;
  featureName: string;
  type: string;
  enabled: boolean;
  limitValue: string | null;
  overageAllowed: boolean;
  resetPeriod: string;
  category: string;
};

export type UsageRow = {
  featureKey: string;
  featureName: string;
  type: string;
  enabled: boolean;
  used: string | null;
  limit: string | null;
  remaining: string | null;
  unlimited: boolean;
  periodStart?: string | null;
  periodEnd?: string | null;
  metering?: string;
};

type EntitlementContextValue = {
  loading: boolean;
  status: string | null;
  planCode: string | null;
  planName: string | null;
  organizationId: string | null;
  isUsableSubscription: boolean;
  hasFeature: (featureKey: string) => boolean;
  getEntitlement: (featureKey: string) => EntitlementRow | undefined;
  getUsage: (featureKey: string) => UsageRow | undefined;
  /** False when feature off, sub unusable, or remaining quota is 0. */
  canConsume: (featureKey: string) => boolean;
  applyNavLocks: (groups: WorkspaceNavGroup[]) => WorkspaceNavGroup[];
  statusBanner: ReturnType<typeof subscriptionStatusMessage>;
  refresh: () => Promise<void>;
};

const EntitlementContext = createContext<EntitlementContextValue | null>(null);

export function EntitlementProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();

  const canLoadSaas = Boolean(user) && !user?.mustChangePassword;

  const entitlementsQuery = useQuery({
    queryKey: ['owner-saas-entitlements'],
    queryFn: fetchOwnerSaasEntitlements,
    enabled: canLoadSaas,
    staleTime: 30_000,
  });

  const usageQuery = useQuery({
    queryKey: ['owner-saas-usage'],
    queryFn: fetchOwnerSaasUsage,
    enabled: canLoadSaas,
    staleTime: 30_000,
  });

  const data = entitlementsQuery.data;
  const status = data?.status != null ? String(data.status) : null;
  const isUsableSubscription = Boolean(status && USABLE_STATUSES.has(status));

  const entitlementMap = useMemo(() => {
    const map = new Map<string, EntitlementRow>();
    const rows = (data?.entitlements as EntitlementRow[] | undefined) || [];
    for (const row of rows) map.set(row.featureKey, row);
    return map;
  }, [data]);

  const usageMap = useMemo(() => {
    const map = new Map<string, UsageRow>();
    const rows = (usageQuery.data?.items as UsageRow[] | undefined) || [];
    for (const row of rows) map.set(row.featureKey, row);
    return map;
  }, [usageQuery.data]);

  const getEntitlement = useCallback(
    (featureKey: string) => entitlementMap.get(featureKey),
    [entitlementMap],
  );

  const getUsage = useCallback(
    (featureKey: string) => usageMap.get(featureKey),
    [usageMap],
  );

  const hasFeature = useCallback(
    (featureKey: string) => {
      if (!isUsableSubscription) return false;
      const row = entitlementMap.get(featureKey);
      if (!row) return false;
      return Boolean(row.enabled);
    },
    [entitlementMap, isUsableSubscription],
  );

  const canConsume = useCallback(
    (featureKey: string) => {
      if (!isUsableSubscription) return false;
      const ent = entitlementMap.get(featureKey);
      if (ent && !ent.enabled) return false;

      const usage = usageMap.get(featureKey);
      if (!usage) {
        // No usage row yet — allow if entitlement exists and is enabled (or LIMIT with null = unlimited)
        if (!ent) return false;
        return Boolean(ent.enabled);
      }
      if (!usage.enabled) return false;
      if (usage.unlimited) return true;
      if (usage.remaining == null) return true;
      return Number(usage.remaining) > 0;
    },
    [entitlementMap, isUsableSubscription, usageMap],
  );

  const applyNavLocks = useCallback(
    (groups: WorkspaceNavGroup[]) =>
      groups.map((group) => ({
        ...group,
        items: group.items.map((item) => {
          if (!item.featureKey) return { ...item, locked: false };
          // While loading, don't flash locks
          if (entitlementsQuery.isLoading) return { ...item, locked: false };
          return { ...item, locked: !hasFeature(item.featureKey) };
        }),
      })),
    [entitlementsQuery.isLoading, hasFeature],
  );

  const refresh = useCallback(async () => {
    await Promise.all([entitlementsQuery.refetch(), usageQuery.refetch()]);
  }, [entitlementsQuery, usageQuery]);

  const value = useMemo<EntitlementContextValue>(
    () => ({
      loading: entitlementsQuery.isLoading || usageQuery.isLoading,
      status,
      planCode: data?.planCode != null ? String(data.planCode) : null,
      planName: data?.planName != null ? String(data.planName) : null,
      organizationId: data?.organizationId != null ? String(data.organizationId) : null,
      isUsableSubscription,
      hasFeature,
      getEntitlement,
      getUsage,
      canConsume,
      applyNavLocks,
      statusBanner: subscriptionStatusMessage(status),
      refresh,
    }),
    [
      applyNavLocks,
      canConsume,
      data,
      entitlementsQuery.isLoading,
      getEntitlement,
      getUsage,
      hasFeature,
      isUsableSubscription,
      refresh,
      status,
      usageQuery.isLoading,
    ],
  );

  return (
    <EntitlementContext.Provider value={value}>{children}</EntitlementContext.Provider>
  );
}

export function useEntitlements() {
  const ctx = useContext(EntitlementContext);
  if (!ctx) {
    throw new Error('useEntitlements must be used within EntitlementProvider');
  }
  return ctx;
}

/** Safe for shells that may render before provider (returns pass-through locks). */
export function useEntitlementsOptional() {
  return useContext(EntitlementContext);
}
