import { api } from './api';

export function formatMoney(value?: string | number | null) {
  if (value == null || value === '') return '—';
  const n = typeof value === 'string' ? Number(value) : value;
  if (Number.isNaN(n)) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(n);
}

export interface AdminDashboardData {
  kpis: {
    totalBusinesses: number;
    pendingApprovals: number;
    approvedBusinesses: number;
    todayBookings: number;
    revenue: number;
    platformCommission: number;
    revenueGrowth: number;
    bookingGrowth: number;
    totalUsers: number;
    customers: number;
    owners: number;
    salesExecs: number;
    monthBookings: number;
  };
  liveActivity: {
    recentPayments: Array<{
      id: string;
      amount: string | number;
      paidAt?: string | null;
      booking?: { bookingNumber: string; business?: { businessName: string } | null };
      user?: { firstName: string; lastName: string };
    }>;
    recentBookings: Array<{
      id: string;
      bookingNumber: string;
      status: string;
      totalAmount: string | number;
      business?: { businessName: string } | null;
      customer?: { firstName: string; lastName: string };
    }>;
  };
  verificationQueue: Array<{
    id: string;
    businessName: string;
    city: string;
    status: string;
    createdAt: string;
  }>;
  charts: {
    revenue: Array<{ date: string; value: number }>;
    bookings: Array<{ date: string; value: number }>;
    userGrowth?: Array<{ date: string; value: number }>;
    businessGrowth?: Array<{ date: string; value: number }>;
  };
  rankings: {
    topCities: Array<{ name: string; count: number }>;
    topCategories: Array<{ name: string; count: number }>;
    topSalesExecutives?: Array<{
      user?: { id: string; firstName: string; lastName: string; email: string } | null;
      count: number;
    }>;
  };
}

export async function fetchAdminDashboard() {
  return api.requestData<AdminDashboardData>('/admin/dashboard');
}

export async function fetchAdminPayments(params?: {
  status?: string;
  page?: number;
  limit?: number;
}) {
  const res = await api.get<Array<Record<string, unknown>>>('/admin/payments', {
    status: params?.status,
    page: params?.page || 1,
    limit: params?.limit || 20,
  });
  return {
    data: res.data || [],
    meta: (res as { meta?: { total: number; page?: number; limit?: number } }).meta,
  };
}

export async function fetchAdminRefunds(params?: { page?: number; limit?: number }) {
  const res = await api.get<Array<Record<string, unknown>>>('/admin/refunds', {
    page: params?.page || 1,
    limit: params?.limit || 20,
  });
  return {
    data: res.data || [],
    meta: (res as { meta?: { total: number; page?: number; limit?: number } }).meta,
  };
}

export async function createAdminRefund(paymentId: string, amount: number, reason?: string) {
  return api.requestData(`/admin/payments/${paymentId}/refund`, {
    method: 'POST',
    body: JSON.stringify({ amount, reason }),
  });
}

export async function fetchAdminReports(days = 30) {
  return api.requestData<{
    rangeDays: number;
    summary: {
      gmv: number;
      commission: number;
      paymentCount: number;
      refunds: number;
      refundCount: number;
      bookings: number;
    };
    series: Array<{
      date: string;
      revenue: number;
      bookings: number;
      commission: number;
      refunds: number;
      newCustomers: number;
    }>;
  }>(`/admin/reports?days=${days}`);
}

export async function fetchAdminCustomers(params?: {
  q?: string;
  page?: number;
  limit?: number;
}) {
  const res = await api.get<Array<Record<string, unknown>>>('/admin/customers', {
    page: params?.page || 1,
    limit: params?.limit || 20,
    q: params?.q,
  });
  return {
    data: res.data || [],
    meta: (res as { meta?: { total: number; page?: number; limit?: number } }).meta,
  };
}

export async function fetchAdminVenues(params?: { q?: string; page?: number; limit?: number }) {
  const res = await api.get<Array<Record<string, unknown>>>('/admin/venues', {
    page: params?.page || 1,
    limit: params?.limit || 20,
    q: params?.q,
  });
  return {
    data: res.data || [],
    meta: (res as { meta?: { total: number; page?: number; limit?: number } }).meta,
  };
}

export async function fetchAdminCities() {
  return api.requestData<Array<Record<string, unknown>>>('/admin/cities');
}

export async function createAdminCity(payload: {
  name: string;
  state: string;
  isPopular?: boolean;
}) {
  return api.requestData('/admin/cities', { method: 'POST', body: JSON.stringify(payload) });
}

export async function fetchAdminAmenities() {
  return api.requestData<Array<Record<string, unknown>>>('/admin/amenities');
}

export async function createAdminAmenity(payload: { name: string; icon?: string }) {
  return api.requestData('/admin/amenities', { method: 'POST', body: JSON.stringify(payload) });
}

export async function fetchAdminCoupons() {
  return api.requestData<Array<Record<string, unknown>>>('/admin/coupons');
}

export async function createAdminCoupon(payload: Record<string, unknown>) {
  return api.requestData('/admin/coupons', { method: 'POST', body: JSON.stringify(payload) });
}

export async function updateAdminCoupon(id: string, payload: Record<string, unknown>) {
  return api.requestData(`/admin/coupons/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function fetchAdminSettings() {
  return api.requestData<Array<{ id: string; key: string; value: string; type: string }>>(
    '/admin/settings',
  );
}

export async function updateAdminSetting(key: string, value: string, type = 'string') {
  return api.requestData(`/admin/settings/${encodeURIComponent(key)}`, {
    method: 'PUT',
    body: JSON.stringify({ value, type }),
  });
}

export type WhatsAppLinkStatus = {
  enabled: boolean;
  provider: string;
  connected: boolean;
  status: 'disabled' | 'connecting' | 'qr' | 'connected' | 'disconnected' | 'error';
  qr?: string | null;
  qrImagePath?: string | null;
  qrPngBase64?: string | null;
  phoneNumber?: string | null;
  lastError?: string | null;
  sessionPath?: string;
};

export async function fetchWhatsAppStatus() {
  return api.requestData<WhatsAppLinkStatus>('/admin/whatsapp/status');
}

export async function reconnectWhatsApp() {
  return api.requestData<WhatsAppLinkStatus>('/admin/whatsapp/reconnect', {
    method: 'POST',
  });
}

export async function logoutWhatsApp() {
  return api.requestData<WhatsAppLinkStatus>('/admin/whatsapp/logout', {
    method: 'POST',
  });
}

export type HealthLevel = 'healthy' | 'warning' | 'error';

export type PlatformServiceHealth = {
  id: string;
  name: string;
  status: HealthLevel;
  message: string;
  lastChecked: string;
  lastSuccess: string | null;
  details?: Record<string, unknown>;
};

export type PlatformAttentionItem = {
  id: string;
  serviceName: string;
  severity: 'critical' | 'warning';
  message: string;
  detectedAt: string;
  sectionId: string;
};

export type PlatformCronRow = {
  id: string;
  name: string;
  description: string;
  schedule: string;
  timezone: string;
  enabled: boolean;
  status: string;
  health?: HealthLevel;
  lastRun: string | null;
  nextRun: string | null;
  durationMs: number | null;
  lastError: string | null;
  isRunning: boolean;
};

export type PlatformQueueRow = {
  id: string;
  name: string;
  waiting: number;
  active: number;
  failed: number;
  delayed: number;
  completed: number;
  status: HealthLevel;
  message: string;
};

export type PlatformHealthSnapshot = {
  overall: HealthLevel;
  overallLabel: string;
  counts: { healthy: number; warning: number; critical: number };
  checkedAt: string;
  attention: PlatformAttentionItem[];
  services: PlatformServiceHealth[];
  crons: PlatformCronRow[];
  queues: PlatformQueueRow[];
  sections: {
    email: Record<string, unknown>;
    whatsapp: Record<string, unknown>;
    payment: Record<string, unknown>;
    workers: Record<string, unknown>;
    database: Record<string, unknown>;
    redis: Record<string, unknown>;
    storage: Record<string, unknown>;
    notifications: Record<string, unknown>;
  };
};

export async function fetchPlatformHealth() {
  return api.requestData<PlatformHealthSnapshot>('/admin/platform/health');
}

export async function runPlatformCron(id: string) {
  return api.requestData<{ id: string; result: unknown }>(
    `/admin/platform/crons/${encodeURIComponent(id)}/run`,
    { method: 'POST' },
  );
}

export async function drainFailedQueueJobs() {
  return api.requestData<{ email: number; notifications: number }>(
    '/admin/jobs/drain-failed',
    { method: 'POST' },
  );
}

export type PlatformAlertSettings = {
  email: string;
  enabled: boolean;
};

export async function fetchPlatformAlertSettings() {
  return api.requestData<PlatformAlertSettings>('/admin/platform/alert-settings');
}

export async function savePlatformAlertSettings(settings: PlatformAlertSettings) {
  return api.requestData<PlatformAlertSettings>('/admin/platform/alert-settings', {
    method: 'PUT',
    body: JSON.stringify(settings),
  });
}

export async function fetchAdminAreas(cityId?: string) {
  const qs = cityId ? `?cityId=${encodeURIComponent(cityId)}` : '';
  return api.requestData<Array<Record<string, unknown>>>(`/admin/areas${qs}`);
}

export async function createAdminArea(payload: {
  name: string;
  cityId: string;
  isPopular?: boolean;
}) {
  return api.requestData('/admin/areas', { method: 'POST', body: JSON.stringify(payload) });
}

export async function updateAdminArea(id: string, payload: Record<string, unknown>) {
  return api.requestData(`/admin/areas/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function fetchAdminPackages(q?: string) {
  const qs = q ? `?q=${encodeURIComponent(q)}` : '';
  return api.requestData<Array<Record<string, unknown>>>(`/admin/packages${qs}`);
}

export async function createAdminPackage(payload: Record<string, unknown>) {
  return api.requestData('/admin/packages', { method: 'POST', body: JSON.stringify(payload) });
}

export async function updateAdminPackage(id: string, payload: Record<string, unknown>) {
  return api.requestData(`/admin/packages/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function fetchAdminDisputes(status?: string) {
  const res = await api.get<Array<Record<string, unknown>>>('/admin/disputes', {
    ...(status ? { status } : {}),
    limit: 40,
  });
  return {
    data: res.data || [],
    meta: (res as { meta?: { total: number } }).meta,
  };
}

export async function createAdminDispute(payload: {
  reason: string;
  description?: string;
  bookingId?: string;
}) {
  return api.requestData('/admin/disputes', { method: 'POST', body: JSON.stringify(payload) });
}

export async function updateAdminDispute(
  id: string,
  payload: { status?: string; resolution?: string },
) {
  return api.requestData(`/admin/disputes/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function fetchAdminJobs() {
  return api.requestData<{
    redis: boolean;
    stats: { email: Record<string, number> | null; error?: string };
    failed: Array<{
      id?: string;
      name?: string;
      failedReason?: string;
      attemptsMade?: number;
      timestamp?: number;
      data?: { to?: string; subject?: string };
    }>;
  }>('/admin/jobs');
}

export async function retryAdminEmailJob(id: string) {
  return api.requestData(`/admin/jobs/email/${encodeURIComponent(id)}/retry`, {
    method: 'POST',
  });
}
