import { api, getSession } from './api';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api/v1';

export type ConciergeAnalyticsSummary = {
  totalCreated: number;
  open: number;
  won: number;
  lost: number;
  conversionRate: number;
  revenueConfirmed: number;
  pendingFollowUps: number;
  completedFollowUps: number;
  missedFollowUps: number;
  overduePendingFollowUps: number;
  followUpCompliance: number;
  siteVisitsScheduled?: number;
  siteVisitsCompleted?: number;
  negotiationLogs?: number;
  leadsInNegotiation?: number;
};

export type ConciergeAnalytics = {
  period: { days: number; since: string; until: string };
  summary: ConciergeAnalyticsSummary;
  siteVisits?: {
    scheduled: number;
    completed: number;
    cancelled: number;
    noShow: number;
    total: number;
  };
  negotiations?: {
    totalLogs: number;
    leadsInNegotiation: number;
    byEntryType: Array<{ entryType: string; count: number }>;
  };
  followUpReasons?: Array<{ reason: string; count: number }>;
  lostReasons?: Array<{ reason: string; count: number }>;
  funnel: Array<{ status: string; count: number }>;
  executives: Array<{
    id: string;
    name: string;
    email: string;
    employeeId: string | null;
    city: string | null;
    status: string;
    assignedOpen: number;
    won: number;
    lost: number;
    conversionRate: number;
    revenue: number;
  }>;
  series: Array<{ date: string; created: number; confirmed: number; lost: number }>;
};

export function formatConciergeInr(value?: number | null) {
  return `₹${Number(value || 0).toLocaleString('en-IN')}`;
}

export async function fetchAdminConciergeAnalytics(days = 30) {
  return api.requestData<ConciergeAnalytics>(
    `/admin/concierge-leads/analytics?days=${days}`,
  );
}

export async function fetchLeadPortalAnalytics(days = 30) {
  return api.requestData<ConciergeAnalytics>(`/lead-exec/analytics?days=${days}`);
}

async function downloadCsv(path: string, filename: string) {
  const token = getSession()?.accessToken;
  const res = await fetch(`${API_URL}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error?.message || body?.message || 'Export failed');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadAdminConciergeLeadsCsv(days = 90) {
  return downloadCsv(
    `/admin/concierge-leads/export?days=${days}`,
    'concierge-leads.csv',
  );
}

export function downloadAdminConciergeActivityCsv(days = 90) {
  return downloadCsv(
    `/admin/concierge-leads/export/activity?days=${days}`,
    'concierge-activity.csv',
  );
}

export function downloadLeadPortalLeadsCsv(days = 90) {
  return downloadCsv(`/lead-exec/export?days=${days}`, 'my-concierge-leads.csv');
}

export function downloadLeadPortalActivityCsv(days = 90) {
  return downloadCsv(
    `/lead-exec/export/activity?days=${days}`,
    'my-concierge-activity.csv',
  );
}
