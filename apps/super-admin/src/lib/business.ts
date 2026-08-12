import { api } from './api';

export type BusinessStatus =
  | 'DRAFT'
  | 'PENDING_VERIFICATION'
  | 'CHANGES_REQUESTED'
  | 'APPROVED'
  | 'REJECTED'
  | 'SUSPENDED';

export type BusinessType =
  | 'VENUE'
  | 'CATERER'
  | 'DECORATOR'
  | 'DJ'
  | 'PHOTOGRAPHER'
  | 'MAKEUP_ARTIST'
  | 'MEHENDI_ARTIST'
  | 'BAND'
  | 'EVENT_PLANNER'
  | 'OTHER';

export interface BusinessImage {
  id?: string;
  url: string;
  caption?: string | null;
  isPrimary?: boolean;
  publicId?: string | null;
}

export interface BusinessListItem {
  id: string;
  businessName: string;
  type: BusinessType | string;
  status: BusinessStatus | string;
  city: string;
  state: string;
  slug: string;
  basePrice?: string | number | null;
  capacityMax?: number | null;
  createdAt: string;
  changeRequestNotes?: string | null;
  rejectionReason?: string | null;
  images?: BusinessImage[];
  onboardedBy?: { firstName: string; lastName: string; email?: string };
}

export interface OwnerPortalAccess {
  loginUrl: string;
  email: string;
  accountCreated: boolean;
  emailSent: boolean;
  emailStubbed: boolean;
}

export interface BusinessDetail extends BusinessListItem {
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  address: string;
  pincode: string;
  description?: string | null;
  shortDescription?: string | null;
  capacityMin?: number | null;
  venueType?: string | null;
  gstNumber?: string | null;
  panNumber?: string | null;
  documents?: Array<{ id: string; type: string; name: string; url: string }>;
  verifications?: Array<{
    id: string;
    action: string;
    toStatus: string;
    notes?: string | null;
    createdAt: string;
    actor?: { firstName: string; lastName: string };
  }>;
  owner?: { id: string; email: string; firstName: string; lastName: string } | null;
  /** Present on APPROVE verify response — one-time CRM login details for the admin. */
  access?: OwnerPortalAccess;
}

export interface SalesDashboardData {
  attention: {
    pendingVerifications: number;
    todayOnboarded: number;
    followUps: number;
  };
  kpis: {
    onboarded: number;
    pending: number;
    approved: number;
    rejected: number;
    approvalRate: number;
    performanceScore: number;
    monthOnboarded: number;
    monthlyTarget: number;
    monthlyProgress: number;
  };
  charts: {
    submissionsTrend: Array<{
      month: string;
      label: string;
      submitted: number;
      approved: number;
    }>;
    statusBreakdown: Array<{
      key: string;
      label: string;
      count: number;
    }>;
    typeBreakdown: Array<{
      type: string;
      count: number;
    }>;
  };
  recent: BusinessListItem[];
  myBusinesses: Array<{
    id: string;
    businessName: string;
    type: string;
    status: string;
    city: string;
    createdAt: string;
  }>;
  activity: Array<{
    id: string;
    action: string;
    createdAt: string;
    business?: { businessName: string };
    actor?: { firstName: string; lastName: string };
  }>;
  cityBreakdown: Array<{ city: string; count: number }>;
}

export const BUSINESS_TYPES: BusinessType[] = [
  'VENUE',
  'CATERER',
  'DECORATOR',
  'DJ',
  'PHOTOGRAPHER',
  'MAKEUP_ARTIST',
  'MEHENDI_ARTIST',
  'BAND',
  'EVENT_PLANNER',
  'OTHER',
];

export const VENUE_TYPES = [
  'BANQUET_HALL',
  'CONVENTION_CENTER',
  'LAWN',
  'HOTEL',
  'RESORT',
  'RESTAURANT',
  'AUDITORIUM',
] as const;

export const INDIAN_STATES = [
  'Karnataka',
  'Telangana',
  'Maharashtra',
  'Delhi',
  'Tamil Nadu',
  'Gujarat',
  'Rajasthan',
  'Uttar Pradesh',
  'West Bengal',
];

export function formatBusinessType(type: string) {
  return type.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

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

export async function fetchSalesDashboard() {
  return api.requestData<SalesDashboardData>('/sales/dashboard');
}

export async function fetchSalesBusinesses(status?: string) {
  const qs = status ? `?status=${encodeURIComponent(status)}` : '';
  return api.requestData<BusinessListItem[]>(`/sales/businesses${qs}`);
}

export async function fetchSalesBusiness(id: string) {
  return api.requestData<BusinessDetail>(`/sales/businesses/${id}`);
}

export async function createSalesBusiness(payload: Record<string, unknown>) {
  return api.requestData<BusinessDetail>('/sales/businesses', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function createSalesDraft(payload: Record<string, unknown>) {
  return api.requestData<BusinessDetail>('/sales/businesses/drafts', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateSalesDraft(id: string, payload: Record<string, unknown>) {
  return api.requestData<BusinessDetail>(`/sales/businesses/${id}/draft`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function submitSalesDraft(id: string, payload?: Record<string, unknown>) {
  return api.requestData<BusinessDetail>(`/sales/businesses/${id}/submit`, {
    method: 'POST',
    body: JSON.stringify(payload ?? {}),
  });
}

export async function fetchVerificationQueue(status?: string) {
  const qs = status ? `?status=${encodeURIComponent(status)}` : '';
  return api.requestData<BusinessListItem[]>(`/admin/verification-queue${qs}`);
}

export async function fetchAdminBusiness(id: string) {
  return api.requestData<BusinessDetail>(`/admin/businesses/${id}`);
}

export async function verifyBusiness(
  id: string,
  action: 'APPROVE' | 'REJECT' | 'REQUEST_CHANGES' | 'SUSPEND' | 'RESTORE',
  notes?: string,
) {
  return api.requestData<BusinessDetail & { access?: OwnerPortalAccess }>(
    `/admin/businesses/${id}/verify`,
    {
      method: 'POST',
      body: JSON.stringify({ action, notes }),
    },
  );
}
