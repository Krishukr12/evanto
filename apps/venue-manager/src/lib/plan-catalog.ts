export type PlanFeatureRow = {
  key: string;
  name: string;
  description: string;
  type: string;
  category: string;
  unit?: string | null;
  sortOrder: number;
  enabled: boolean;
  limitValue: string | number | null;
};

export type CatalogPlan = {
  id: string;
  code: string;
  name: string;
  description: string;
  sortOrder: number;
  trialDaysDefault: number;
  planVersionId: string;
  priceMonthly: number;
  priceYearly: number;
  trialDays: number;
  currency: string;
  features: PlanFeatureRow[];
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
}

export function formatStorageBytes(value: number): string {
  if (value >= 1024 ** 3) return `${(value / 1024 ** 3).toFixed(value % 1024 ** 3 === 0 ? 0 : 1)} GB`;
  if (value >= 1024 ** 2) return `${Math.round(value / 1024 ** 2)} MB`;
  if (value >= 1024) return `${Math.round(value / 1024)} KB`;
  return `${value} B`;
}

/** Human label for a plan entitlement cell. */
export function formatFeatureValue(row: PlanFeatureRow): string {
  if (!row.enabled) return '—';
  if (row.type === 'BOOLEAN') return 'Included';
  if (row.limitValue == null || row.limitValue === '') return 'Unlimited';
  const n = typeof row.limitValue === 'string' ? Number(row.limitValue) : row.limitValue;
  if (Number.isNaN(n)) return String(row.limitValue);
  if (row.key === 'storage.bytes' || row.unit === 'bytes') return formatStorageBytes(n);
  return new Intl.NumberFormat('en-IN').format(n);
}

export function featureIncluded(row: PlanFeatureRow | undefined): boolean {
  return Boolean(row?.enabled);
}

export function normalizeCatalogPlans(raw: Array<Record<string, unknown>>): CatalogPlan[] {
  return raw
    .map((plan) => {
      const versions = (plan.versions as Array<Record<string, unknown>>) || [];
      const active = versions.find((v) => v.status === 'ACTIVE') || versions[0];
      if (!active) return null;

      const featureRows = ((active.features as Array<Record<string, unknown>>) || [])
        .map((pf) => {
          const feature = asRecord(pf.feature);
          if (!feature) return null;
          return {
            key: String(feature.key),
            name: String(feature.name || feature.key),
            description: String(feature.description || ''),
            type: String(feature.type || 'BOOLEAN'),
            category: String(feature.category || 'other'),
            unit: feature.unit != null ? String(feature.unit) : null,
            sortOrder: Number(feature.sortOrder ?? 0),
            enabled: Boolean(pf.enabled),
            limitValue:
              pf.limitValue == null || pf.limitValue === undefined
                ? null
                : (pf.limitValue as string | number),
          } satisfies PlanFeatureRow;
        })
        .filter((f): f is PlanFeatureRow => Boolean(f))
        .sort((a, b) => a.sortOrder - b.sortOrder);

      return {
        id: String(plan.id),
        code: String(plan.code),
        name: String(plan.name),
        description: String(plan.description || ''),
        sortOrder: Number(plan.sortOrder ?? 0),
        trialDaysDefault: Number(plan.trialDaysDefault ?? 0),
        planVersionId: String(active.id),
        priceMonthly: Number(active.priceMonthly ?? 0),
        priceYearly: Number(active.priceYearly ?? 0),
        trialDays: Number(active.trialDays ?? plan.trialDaysDefault ?? 0),
        currency: String(active.currency || 'INR'),
        features: featureRows,
      } satisfies CatalogPlan;
    })
    .filter((p): p is CatalogPlan => Boolean(p))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export function highlightFeatures(plan: CatalogPlan, limit = 8): PlanFeatureRow[] {
  const included = plan.features.filter((f) => f.enabled);
  const modules = included.filter((f) => f.category === 'modules');
  const limits = included.filter((f) => f.category !== 'modules');
  return [...limits, ...modules].slice(0, limit);
}

export type CompareFeatureRow = {
  key: string;
  name: string;
  description: string;
  type: string;
  category: string;
  sortOrder: number;
  values: Record<string, PlanFeatureRow | undefined>;
};

/** Build a union feature matrix across all plans (dynamic — follows catalog). */
export function buildCompareMatrix(plans: CatalogPlan[]): CompareFeatureRow[] {
  const byKey = new Map<string, CompareFeatureRow>();

  for (const plan of plans) {
    for (const feature of plan.features) {
      const existing = byKey.get(feature.key);
      if (!existing) {
        byKey.set(feature.key, {
          key: feature.key,
          name: feature.name,
          description: feature.description,
          type: feature.type,
          category: feature.category,
          sortOrder: feature.sortOrder,
          values: { [plan.code]: feature },
        });
      } else {
        existing.values[plan.code] = feature;
      }
    }
  }

  return [...byKey.values()].sort((a, b) => {
    if (a.category !== b.category) {
      if (a.category === 'limits') return -1;
      if (b.category === 'limits') return 1;
      return a.category.localeCompare(b.category);
    }
    return a.sortOrder - b.sortOrder;
  });
}

export function categoryLabel(category: string): string {
  switch (category) {
    case 'limits':
      return 'Limits & quotas';
    case 'modules':
      return 'Modules';
    default:
      return category.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  }
}
