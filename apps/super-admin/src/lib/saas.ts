import { api } from './api';

export function formatInr(value?: string | number | null) {
  if (value == null || value === '') return '—';
  const n = typeof value === 'string' ? Number(value) : value;
  if (Number.isNaN(n)) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(n);
}

export type SaasOverview = {
  organizations: number;
  activeSubscriptions: number;
  trialing: number;
  grace: number;
  pastDue: number;
  cancelled: number;
  expired: number;
  plans: number;
  features: number;
  openInvoices: number;
  payingSubscriptions: number;
  mrr: number;
  arr: number;
  billedRevenue: number;
  distribution: Array<{
    planVersionId: string;
    planCode: string | null;
    planName: string | null;
    isLegacy?: boolean;
    count: number;
  }>;
  recentTrials: Array<Record<string, unknown>>;
  recentGrace: Array<Record<string, unknown>>;
};

export async function fetchSaasOverview() {
  return api.requestData<SaasOverview>('/admin/saas/overview');
}

export type SaasAnalytics = {
  range: { from: string; to: string; days: number; bucket: 'day' | 'week' };
  snapshot: {
    mrr: number;
    arr: number;
    payingSubscriptions: number;
    trialing: number;
    grace: number;
    pastDue: number;
    openInvoices: number;
    activeSubscriptions: number;
  };
  summary: {
    billedRevenue: number;
    paidInvoiceCount: number;
    paymentsCollected: number;
    paymentCount: number;
    trialsStarted: number;
    activated: number;
    renewed: number;
    cancelled: number;
    expired: number;
    reactivated: number;
    graceStarted: number;
    pastDueEvents: number;
    trialToPaidRate: number | null;
    logoChurnRate: number | null;
  };
  funnel: {
    trialsStarted: number;
    activated: number;
    cancelled: number;
    expired: number;
    reactivated: number;
    trialToPaidRate: number | null;
    logoChurnRate: number | null;
  };
  revenueSeries: Array<{
    date: string;
    billedRevenue: number;
    paymentsCollected: number;
    invoiceCount: number;
  }>;
  lifecycleSeries: Array<{
    date: string;
    trialsStarted: number;
    activated: number;
    renewed: number;
    cancelled: number;
    expired: number;
    reactivated: number;
  }>;
  distribution: SaasOverview['distribution'];
};

export async function fetchSaasAnalytics(opts?: {
  days?: number;
  from?: string;
  to?: string;
  bucket?: 'day' | 'week';
}) {
  const params = new URLSearchParams();
  if (opts?.days != null) params.set('days', String(opts.days));
  if (opts?.from) params.set('from', opts.from);
  if (opts?.to) params.set('to', opts.to);
  if (opts?.bucket) params.set('bucket', opts.bucket);
  const qs = params.toString();
  return api.requestData<SaasAnalytics>(`/admin/saas/analytics${qs ? `?${qs}` : ''}`);
}

export async function fetchSaasFeatures() {
  return api.requestData<Array<Record<string, unknown>>>('/admin/saas/features');
}

export async function createSaasFeature(body: Record<string, unknown>) {
  return api.requestData('/admin/saas/features', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function updateSaasFeature(id: string, body: Record<string, unknown>) {
  return api.requestData(`/admin/saas/features/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export async function fetchSaasPlans(includeInactive = true) {
  const res = await api.get<Array<Record<string, unknown>>>('/admin/saas/plans', {
    includeInactive: includeInactive ? 'true' : undefined,
  });
  return res.data || [];
}

export async function fetchSaasPlan(id: string) {
  return api.requestData<Record<string, unknown>>(`/admin/saas/plans/${id}`);
}

export async function createSaasPlan(body: Record<string, unknown>) {
  return api.requestData<Record<string, unknown>>('/admin/saas/plans', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function updateSaasPlan(id: string, body: Record<string, unknown>) {
  return api.requestData(`/admin/saas/plans/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export async function createSaasPlanVersion(planId: string, body: Record<string, unknown>) {
  return api.requestData(`/admin/saas/plans/${planId}/versions`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function fetchSaasPlanVersion(id: string) {
  return api.requestData<Record<string, unknown>>(`/admin/saas/plan-versions/${id}`);
}

export async function setSaasPlanVersionFeatures(
  versionId: string,
  features: Array<Record<string, unknown>>,
) {
  return api.requestData(`/admin/saas/plan-versions/${versionId}/features`, {
    method: 'PUT',
    body: JSON.stringify({ features }),
  });
}

export async function activateSaasPlanVersion(versionId: string) {
  return api.requestData(`/admin/saas/plan-versions/${versionId}/activate`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function retireSaasPlanVersion(versionId: string) {
  return api.requestData(`/admin/saas/plan-versions/${versionId}/retire`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function fetchSaasOrganizations(params?: {
  page?: number;
  q?: string;
  status?: string;
}) {
  const res = await api.get<Array<Record<string, unknown>>>('/admin/saas/organizations', {
    page: params?.page || 1,
    limit: 40,
    q: params?.q,
    status: params?.status,
  });
  return { data: res.data || [], meta: (res as { meta?: Record<string, number> }).meta };
}

export async function fetchSaasOrganization(id: string) {
  return api.requestData<Record<string, unknown>>(`/admin/saas/organizations/${id}`);
}

export async function fetchSaasUsage(organizationId: string) {
  return api.requestData<Record<string, unknown>>(`/admin/saas/usage/${organizationId}`);
}

export async function fetchSaasSubscriptions(params?: {
  page?: number;
  status?: string;
  q?: string;
  organizationId?: string;
}) {
  const res = await api.get<Array<Record<string, unknown>>>('/admin/saas/subscriptions', {
    page: params?.page || 1,
    limit: 40,
    status: params?.status,
    q: params?.q,
    organizationId: params?.organizationId,
  });
  return { data: res.data || [], meta: (res as { meta?: Record<string, number> }).meta };
}

export async function assignSaasSubscription(body: {
  organizationId: string;
  planVersionId: string;
  billingInterval?: string;
  startTrial?: boolean;
  reason?: string;
}) {
  return api.requestData('/admin/saas/subscriptions', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function changeSaasSubscriptionPlan(
  id: string,
  body: { planVersionId: string; billingInterval?: string; reason?: string },
) {
  return api.requestData(`/admin/saas/subscriptions/${id}/change-plan`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function cancelSaasSubscription(
  id: string,
  body?: { cancelAtPeriodEnd?: boolean; reason?: string },
) {
  return api.requestData(`/admin/saas/subscriptions/${id}/cancel`, {
    method: 'POST',
    body: JSON.stringify(body || {}),
  });
}

export async function reactivateSaasSubscription(id: string) {
  return api.requestData(`/admin/saas/subscriptions/${id}/reactivate`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function fetchSaasBillingInvoices(params?: {
  page?: number;
  status?: string;
  organizationId?: string;
}) {
  const res = await api.get<Array<Record<string, unknown>>>('/admin/saas/billing/invoices', {
    page: params?.page || 1,
    limit: 40,
    status: params?.status,
    organizationId: params?.organizationId,
  });
  return { data: res.data || [], meta: (res as { meta?: Record<string, number> }).meta };
}

export async function createSaasBillingInvoice(body: Record<string, unknown>) {
  return api.requestData('/admin/saas/billing/invoices', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function openSaasBillingInvoice(id: string) {
  return api.requestData(`/admin/saas/billing/invoices/${id}/open`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function voidSaasBillingInvoice(id: string, reason?: string) {
  return api.requestData(`/admin/saas/billing/invoices/${id}/void`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export async function recordSaasBillingPayment(
  id: string,
  body: { amount?: number; method?: string; reference?: string; notes?: string },
) {
  return api.requestData(`/admin/saas/billing/invoices/${id}/record-payment`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function markSaasBillingInvoicePaid(id: string) {
  return api.requestData(`/admin/saas/billing/invoices/${id}/mark-paid`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function fetchSaasBillingCoupons() {
  return api.requestData<Array<Record<string, unknown>>>('/admin/saas/billing/coupons');
}

export async function createSaasBillingCoupon(body: Record<string, unknown>) {
  return api.requestData('/admin/saas/billing/coupons', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function updateSaasBillingCoupon(id: string, body: Record<string, unknown>) {
  return api.requestData(`/admin/saas/billing/coupons/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export async function fetchSaasAuditLogs(params?: { page?: number; q?: string }) {
  const res = await api.get<Array<Record<string, unknown>>>('/admin/saas/audit-logs', {
    page: params?.page || 1,
    limit: 50,
    q: params?.q,
  });
  return { data: res.data || [], meta: (res as { meta?: Record<string, number> }).meta };
}

export async function fetchAllocationRule() {
  return api.requestData<Record<string, unknown>>('/admin/saas/allocation/rules');
}

export async function updateAllocationRule(key: string, body: Record<string, unknown>) {
  return api.requestData(`/admin/saas/allocation/rules/${key}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export async function fetchAllocationEnquiries(params?: {
  page?: number;
  status?: string;
  q?: string;
}) {
  const res = await api.get<Array<Record<string, unknown>>>('/admin/saas/allocation/enquiries', {
    page: params?.page || 1,
    limit: 40,
    status: params?.status,
    q: params?.q,
  });
  return { data: res.data || [], meta: (res as { meta?: Record<string, number> }).meta };
}

export async function createAllocationEnquiry(body: Record<string, unknown>) {
  return api.requestData('/admin/saas/allocation/enquiries', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function allocateEnquiry(id: string) {
  return api.requestData(`/admin/saas/allocation/enquiries/${id}/allocate`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function assignEnquiry(id: string, body: { businessId: string; reason?: string }) {
  return api.requestData(`/admin/saas/allocation/enquiries/${id}/assign`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function previewEnquiryAllocation(id: string) {
  return api.requestData<Record<string, unknown>>(`/admin/saas/allocation/enquiries/${id}/preview`);
}

/** Active plan versions flattened for assign/change dropdowns. */
export async function fetchActivePlanVersions() {
  const plans = await fetchSaasPlans(false);
  const rows: Array<{ id: string; label: string; planCode: string }> = [];
  for (const plan of plans) {
    const versions = (plan.versions as Array<Record<string, unknown>>) || [];
    for (const v of versions) {
      if (v.status !== 'ACTIVE') continue;
      rows.push({
        id: String(v.id),
        planCode: String(plan.code),
        label: `${plan.name} · v${v.version} (${formatInr(v.priceMonthly as number)}/mo)`,
      });
    }
  }
  return rows;
}
