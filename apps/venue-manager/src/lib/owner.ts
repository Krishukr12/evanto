import { api } from './api';

export interface OwnerDashboardData {
  attention: {
    pendingRequests: number;
    todayBookings: number;
    unreadNotifications: number;
  };
  kpis: {
    revenue: number;
    monthRevenue: number;
    totalBookings: number;
    confirmedBookings: number;
    occupancyRate: number;
    businessCount: number;
    approvedCount: number;
  };
  pendingRequests: OwnerBooking[];
  upcomingEvents: OwnerBooking[];
  recentBookings: OwnerBooking[];
  businesses: OwnerBusinessListItem[];
  revenueChart: Array<{ date: string; value: number }>;
  charts?: {
    revenue: Array<{ date: string; value: number }>;
    bookings: Array<{ date: string; value: number }>;
    statusBreakdown: Array<{ key: string; label: string; count: number }>;
  };
  notifications: Array<{
    id: string;
    title: string;
    message: string;
    isRead: boolean;
    createdAt: string;
  }>;
}

export interface OwnerBooking {
  id: string;
  bookingNumber: string;
  status: string;
  eventDate: string;
  eventType: string;
  guestCount: number;
  totalAmount: string | number;
  paidAmount?: string | number;
  specialRequests?: string | null;
  internalNotes?: string | null;
  createdAt?: string;
  updatedAt?: string;
  business?: { businessName: string; slug: string } | null;
  customer?: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string | null;
  } | null;
}

export interface OwnerBusinessListItem {
  id: string;
  businessName: string;
  slug: string;
  type: string;
  status: string;
  city: string;
  state: string;
  basePrice?: string | number | null;
  capacityMax?: number | null;
  images?: Array<{ url: string; isPrimary?: boolean }>;
}

export interface OwnerBusinessDetail extends OwnerBusinessListItem {
  description?: string | null;
  shortDescription?: string | null;
  address: string;
  pincode: string;
  capacityMin?: number | null;
  venueType?: string | null;
  packages?: Array<{
    id: string;
    name: string;
    description?: string | null;
    price: string | number;
    minGuests?: number | null;
    maxGuests?: number | null;
  }>;
  availability?: Array<{
    id: string;
    date: string;
    isAvailable: boolean;
    price?: string | number | null;
  }>;
  images?: Array<{
    id: string;
    url: string;
    caption?: string | null;
    isPrimary: boolean;
    sortOrder?: number;
  }>;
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

export async function fetchOwnerDashboard(businessId?: string) {
  const qs = businessId ? `?businessId=${encodeURIComponent(businessId)}` : '';
  return api.requestData<OwnerDashboardData>(`/owner/dashboard${qs}`);
}

export async function fetchOwnerBookings(businessId?: string) {
  const qs = businessId ? `?businessId=${encodeURIComponent(businessId)}` : '';
  return api.requestData<OwnerBooking[]>(`/owner/bookings${qs}`);
}

export async function createOwnerBooking(payload: {
  businessId: string;
  eventType: string;
  eventDate: string;
  guestCount: number;
  customerFirstName: string;
  customerLastName?: string;
  customerPhone: string;
  customerEmail?: string;
  specialRequests?: string;
  internalNotes?: string;
  quotedAmount?: number;
  status?: 'INQUIRY' | 'CONFIRMED' | 'PENDING_OWNER_APPROVAL';
  eventStartTime?: string;
  eventEndTime?: string;
}) {
  return api.requestData<OwnerBooking>('/owner/bookings', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateOwnerBooking(
  id: string,
  payload: {
    status?: string;
    guestCount?: number;
    eventDate?: string;
    specialRequests?: string;
    internalNotes?: string;
    cancelReason?: string;
    totalAmount?: number;
  },
) {
  return api.requestData<OwnerBooking>(`/owner/bookings/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function ownerBookingAction(
  id: string,
  action: 'APPROVE' | 'REJECT' | 'COUNTER_OFFER' | 'REQUEST_INFO',
  payload?: { reason?: string; counterAmount?: number; message?: string },
) {
  return api.requestData<OwnerBooking>(`/owner/bookings/${id}/action`, {
    method: 'POST',
    body: JSON.stringify({ action, ...payload }),
  });
}

export async function fetchOwnerBusinesses() {
  return api.requestData<OwnerBusinessListItem[]>('/owner/businesses');
}

export async function createOwnerBusiness(payload: Record<string, unknown>) {
  return api.requestData<OwnerBusinessDetail>('/owner/businesses', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchOwnerBusiness(id: string) {
  return api.requestData<OwnerBusinessDetail>(`/owner/businesses/${id}`);
}

export const BUSINESS_TYPES = [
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
] as const;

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

export async function updateOwnerBusiness(id: string, payload: Record<string, unknown>) {
  return api.requestData<OwnerBusinessDetail>(`/owner/businesses/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function addBusinessPackage(
  businessId: string,
  payload: {
    name: string;
    description?: string;
    price: number;
    minGuests?: number;
    maxGuests?: number;
  },
) {
  return api.requestData(`/owner/businesses/${businessId}/packages`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function setBusinessAvailability(
  businessId: string,
  payload: { date: string; isAvailable: boolean; price?: number },
) {
  return api.requestData(`/owner/businesses/${businessId}/availability`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function addBusinessImage(businessId: string, file: File, opts?: { isPrimary?: boolean }) {
  const uploaded = await api.uploadFile(file, {
    entityType: 'business',
    entityId: businessId,
    category: 'gallery',
  });
  return api.requestData(`/owner/businesses/${businessId}/images`, {
    method: 'POST',
    body: JSON.stringify({
      url: uploaded.secureUrl || uploaded.url,
      publicId: uploaded.publicId,
      mediaAssetId: uploaded.id,
      isPrimary: opts?.isPrimary ?? false,
    }),
  });
}

export type OwnerBusinessImage = {
  id: string;
  url: string;
  caption?: string | null;
  isPrimary: boolean;
  sortOrder: number;
};

export async function setBusinessImagePrimary(businessId: string, imageId: string) {
  return api.requestData<OwnerBusinessImage[]>(`/owner/businesses/${businessId}/images/${imageId}`, {
    method: 'PATCH',
    body: JSON.stringify({ isPrimary: true }),
  });
}

export async function reorderBusinessImages(businessId: string, imageIds: string[]) {
  return api.requestData<OwnerBusinessImage[]>(`/owner/businesses/${businessId}/images/reorder`, {
    method: 'PUT',
    body: JSON.stringify({ imageIds }),
  });
}

export async function deleteBusinessImage(businessId: string, imageId: string) {
  return api.requestData<OwnerBusinessImage[]>(`/owner/businesses/${businessId}/images/${imageId}`, {
    method: 'DELETE',
  });
}

export async function fetchOwnerLeads(params?: {
  status?: string;
  q?: string;
  businessId?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.status) qs.set('status', params.status);
  if (params?.q) qs.set('q', params.q);
  if (params?.businessId) qs.set('businessId', params.businessId);
  const suffix = qs.toString() ? `?${qs}` : '';
  return api.requestData<Array<Record<string, unknown>>>(`/owner/leads${suffix}`);
}

export async function createOwnerLead(payload: Record<string, unknown>) {
  return api.requestData('/owner/leads', { method: 'POST', body: JSON.stringify(payload) });
}

export async function updateOwnerLead(id: string, payload: Record<string, unknown>) {
  return api.requestData(`/owner/leads/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
}

export async function fetchOwnerLead(id: string) {
  return api.requestData<Record<string, unknown>>(`/owner/leads/${id}`);
}

export async function convertOwnerLead(
  id: string,
  payload: {
    businessId?: string;
    venueId?: string;
    eventType?: string;
    eventDate: string;
    guestCount?: number;
    quotedAmount?: number;
    specialRequests?: string;
  },
) {
  return api.requestData<Record<string, unknown>>(`/owner/leads/${id}/convert`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchOwnerCustomers(q?: string, businessId?: string) {
  const qs = new URLSearchParams();
  if (q) qs.set('q', q);
  if (businessId) qs.set('businessId', businessId);
  const suffix = qs.toString() ? `?${qs}` : '';
  return api.requestData<
    Array<{
      id: string;
      firstName: string;
      lastName: string;
      email: string;
      phone: string | null;
      bookingCount: number;
      totalSpent: number;
      lastEventDate: string | null;
    }>
  >(`/owner/customers${suffix}`);
}

export async function fetchOwnerCalendar(from: string, to: string, businessId?: string) {
  const qs = new URLSearchParams({ from, to });
  if (businessId) qs.set('businessId', businessId);
  return api.requestData<{
    businesses: Array<{ id: string; businessName: string }>;
    bookings: Array<Record<string, unknown>>;
    availability: Array<Record<string, unknown>>;
  }>(`/owner/calendar?${qs}`);
}

export async function fetchOwnerInvoices(status?: string, businessId?: string) {
  const qs = new URLSearchParams();
  if (status) qs.set('status', status);
  if (businessId) qs.set('businessId', businessId);
  const suffix = qs.toString() ? `?${qs}` : '';
  return api.requestData<Array<Record<string, unknown>>>(`/owner/invoices${suffix}`);
}

export async function fetchOwnerPayments(status?: string, businessId?: string) {
  const qs = new URLSearchParams();
  if (status) qs.set('status', status);
  if (businessId) qs.set('businessId', businessId);
  const suffix = qs.toString() ? `?${qs}` : '';
  return api.requestData<Array<Record<string, unknown>>>(`/owner/payments${suffix}`);
}

export async function fetchOwnerTasks(status?: string, businessId?: string) {
  const qs = new URLSearchParams();
  if (status) qs.set('status', status);
  if (businessId) qs.set('businessId', businessId);
  const suffix = qs.toString() ? `?${qs}` : '';
  return api.requestData<Array<Record<string, unknown>>>(`/owner/tasks${suffix}`);
}

export async function createOwnerTask(payload: Record<string, unknown>) {
  return api.requestData('/owner/tasks', { method: 'POST', body: JSON.stringify(payload) });
}

export async function updateOwnerTask(id: string, payload: Record<string, unknown>) {
  return api.requestData(`/owner/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
}

export async function fetchOwnerStaff(businessId?: string) {
  const qs = businessId ? `?businessId=${encodeURIComponent(businessId)}` : '';
  return api.requestData<Array<Record<string, unknown>>>(`/owner/staff${qs}`);
}

export async function createOwnerStaff(payload: Record<string, unknown>) {
  return api.requestData('/owner/staff', { method: 'POST', body: JSON.stringify(payload) });
}

export async function updateOwnerStaff(id: string, payload: Record<string, unknown>) {
  return api.requestData(`/owner/staff/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
}

export async function fetchOwnerInventory(businessId?: string) {
  const qs = businessId ? `?businessId=${encodeURIComponent(businessId)}` : '';
  return api.requestData<Array<Record<string, unknown>>>(`/owner/inventory${qs}`);
}

export async function createOwnerInventory(payload: Record<string, unknown>) {
  return api.requestData('/owner/inventory', { method: 'POST', body: JSON.stringify(payload) });
}

export async function updateOwnerInventory(id: string, payload: Record<string, unknown>) {
  return api.requestData(`/owner/inventory/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function fetchOwnerReports(days = 30, businessId?: string) {
  const qs = new URLSearchParams({ days: String(days) });
  if (businessId) qs.set('businessId', businessId);
  return api.requestData<{
    days: number;
    kpis: {
      gmv: number;
      bookingCount: number;
      confirmedBookings: number;
      leadCount: number;
      conversionRate: number;
    };
    revenueSeries: Array<{ date: string; value: number }>;
    byBusiness: Array<{ name: string; revenue: number; bookings: number }>;
  }>(`/owner/reports?${qs}`);
}

export async function fetchOwnerSettingsBusinesses() {
  return api.requestData<Array<Record<string, unknown>>>('/owner/settings/businesses');
}
