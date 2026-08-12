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

export function formatDate(value?: string | null) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/** Soft status copy for subscription banners (not hard locks — Phase 6). */
export function subscriptionStatusMessage(status?: string | null): {
  tone: 'ok' | 'warn' | 'danger' | 'info';
  title: string;
  body: string;
} | null {
  switch (status) {
    case 'TRIALING':
      return {
        tone: 'info',
        title: 'Trial in progress',
        body: 'You’re on a trial. Upgrade before it ends to keep premium features.',
      };
    case 'GRACE_PERIOD':
      return {
        tone: 'warn',
        title: 'Grace period',
        body: 'Payment is overdue but access continues briefly. Contact Evanto to renew.',
      };
    case 'PAST_DUE':
      return {
        tone: 'danger',
        title: 'Payment past due',
        body: 'Some features may be limited until billing is resolved.',
      };
    case 'CANCELLED':
    case 'EXPIRED':
      return {
        tone: 'danger',
        title: 'Subscription inactive',
        body: 'Your plan is no longer active. Contact Evanto to restore access.',
      };
    case 'ACTIVE':
      return null;
    default:
      return status
        ? {
            tone: 'info',
            title: `Status: ${status}`,
            body: 'Choose a plan or contact Evanto support if you need help.',
          }
        : {
            tone: 'warn',
            title: 'No active subscription',
            body: 'Choose a plan to unlock CRM features. You can start a free trial when available.',
          };
  }
}

export const SUPPORT_MAILTO =
  'mailto:support@evanto.co.in?subject=Evanto%20subscription%20upgrade';

export async function fetchOwnerSaasOrganization() {
  return api.requestData<Record<string, unknown>>('/owner/saas/organization');
}

export async function fetchOwnerSaasSubscription() {
  return api.requestData<Record<string, unknown> | null>('/owner/saas/subscription');
}

export async function fetchOwnerSaasEntitlements() {
  return api.requestData<Record<string, unknown>>('/owner/saas/entitlements');
}

export async function fetchOwnerSaasUsage() {
  return api.requestData<Record<string, unknown>>('/owner/saas/usage');
}

export async function fetchOwnerSaasPlans() {
  return api.requestData<Array<Record<string, unknown>>>('/owner/saas/plans');
}

export type OwnerSubscribeResult = {
  action: 'ASSIGNED' | 'CHANGED' | 'UNCHANGED';
  subscription: Record<string, unknown>;
  invoice: Record<string, unknown> | null;
  quote: {
    planCode: string;
    planName: string;
    planVersionId: string;
    billingInterval: 'MONTHLY' | 'YEARLY';
    amount: number;
    currency: string;
    trialDays: number;
    amountDueNow: number;
  };
};

export async function subscribeOwnerSaasPlan(body: {
  planVersionId: string;
  billingInterval: 'MONTHLY' | 'YEARLY';
  startTrial?: boolean;
}) {
  return api.requestData<OwnerSubscribeResult>('/owner/saas/subscribe', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function fetchOwnerSaasInvoices(params?: { page?: number; status?: string }) {
  const res = await api.get<Array<Record<string, unknown>>>('/owner/saas/invoices', {
    page: params?.page || 1,
    limit: 40,
    status: params?.status,
  });
  return { data: res.data || [], meta: (res as { meta?: Record<string, number> }).meta };
}

export async function startOwnerSaasInvoicePayment(invoiceId: string) {
  return api.requestData<{
    payment: Record<string, unknown>;
    razorpayOrderId: string;
    amount: number;
    currency: string;
    keyId: string | null;
    mockMode: boolean;
    invoiceNumber: string;
  }>(`/owner/saas/invoices/${invoiceId}/pay`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function confirmOwnerSaasPayment(body: {
  paymentId: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
}) {
  return api.requestData('/owner/saas/payments/confirm', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}
