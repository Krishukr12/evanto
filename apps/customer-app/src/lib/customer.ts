import { api } from './api';

export interface CustomerDashboardData {
  attention: {
    upcomingCount: number;
    pendingPayment: number;
    unreadNotifications: number;
  };
  upcomingEvents: Array<{
    id: string;
    bookingNumber: string;
    status: string;
    eventDate: string;
    eventType: string;
    guestCount: number;
    totalAmount: string | number;
    business?: { businessName: string; slug: string; city: string } | null;
    venue?: { name: string; slug: string; city?: { name: string } | null } | null;
  }>;
  recentBookings: Array<{
    id: string;
    bookingNumber: string;
    status: string;
    eventDate: string;
    business?: { businessName: string } | null;
    venue?: { name: string } | null;
  }>;
  bookingTimeline: Array<{
    id: string;
    bookingNumber: string;
    status: string;
    eventDate: string;
    businessName?: string | null;
    slug?: string | null;
  }>;
  notifications: Array<{
    id: string;
    title: string;
    message: string;
    isRead: boolean;
    createdAt: string;
  }>;
}

export interface CustomerEventListItem {
  id: string;
  bookingNumber: string;
  eventName: string;
  eventType: string;
  eventTypeLabel: string;
  eventDate: string;
  eventStatus: string;
  bookingStatus: string;
  venueName: string;
  hallName: string;
  guestCount: number;
  packageName: string;
  imageUrl: string | null;
  daysRemaining: number;
  totalAmount: number;
  paidAmount: number;
}

export interface EventCommandCenter {
  id: string;
  hero: {
    eventName: string;
    eventType: string;
    eventTypeLabel: string;
    eventDate: string;
    daysRemaining: number;
    eventStatus: string;
    bookingStatus: string;
    venueName: string;
    hallName: string;
    guestCount: number;
    packageName: string;
    imageUrl: string | null;
  };
  stats: {
    bookingStatus: string;
    paymentProgress: number;
    pendingTasks: number;
    guestsInvited: number;
    vendorsAssigned: number;
    daysRemaining: number;
  };
  countdown: { days: number; hours: number; minutes: number; totalDays: number };
  timelinePreview: Array<{
    id: string;
    title: string;
    date: string;
    time: string;
    status: string;
    responsiblePerson?: string | null;
  }>;
  timeline: Array<{
    id: string;
    title: string;
    description?: string | null;
    date: string;
    time: string;
    status: string;
    responsiblePerson?: string | null;
  }>;
  payments: {
    totalAmount: number;
    taxAmount: number;
    discountAmount: number;
    paidAmount: number;
    remainingBalance: number;
    paymentProgress: number;
    nextInstallment: { label: string; amount: number; dueDate: string } | null;
    installments: Array<{ id: string; label: string; amount: number; dueDate: string; status: string }>;
    history: Array<{
      id: string;
      date: string;
      amount: number;
      method?: string | null;
      transactionId?: string | null;
      status: string;
    }>;
  };
  tasks: Array<{
    id: string;
    title: string;
    status: string;
    dueDate: string;
    completedAt?: string | null;
  }>;
  taskCompletion: number;
  booking: {
    venueName: string;
    hallName: string;
    eventDate: string;
    eventStartTime?: string | null;
    eventEndTime?: string | null;
    guestCapacity: number;
    packageName: string;
    bookingId: string;
    bookingDate: string;
    amenities: string[];
    address?: string | null;
    city?: string | null;
    cancellationPolicy?: string | null;
    subtotal: number;
    totalAmount: number;
    taxAmount: number;
    discountAmount: number;
  };
  updates: Array<{
    id: string;
    title: string;
    description: string;
    timestamp: string;
    category: string;
    isRead: boolean;
  }>;
  support: {
    assignedManager: string;
    contactNumber: string;
    email: string;
    availability: string;
    whatsappUrl: string;
    callUrl: string;
  };
}

export function venueLabel(b: {
  business?: { businessName?: string } | null;
  venue?: { name?: string } | null;
}) {
  return b.business?.businessName || b.venue?.name || 'Venue';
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

export async function fetchCustomerDashboard() {
  return api.requestData<CustomerDashboardData>('/customer/dashboard');
}

export async function fetchCustomerEvents() {
  return api.requestData<CustomerEventListItem[]>('/customer/events');
}

export async function fetchEventCommandCenter(bookingId: string) {
  return api.requestData<EventCommandCenter>(`/customer/events/${bookingId}`);
}

export async function completeEventTask(bookingId: string, taskId: string) {
  return api.requestData<EventCommandCenter>(`/customer/events/${bookingId}/tasks/${taskId}`, {
    method: 'PATCH',
  });
}

export async function createPaymentOrder(bookingId: string) {
  return api.requestData<{
    payment: { id: string };
    amount: number;
    mockMode: boolean;
    razorpayOrderId?: string | null;
    keyId?: string | null;
  }>('/payments/orders', {
    method: 'POST',
    body: JSON.stringify({ bookingId }),
  });
}

export async function confirmPayment(paymentId: string) {
  return api.requestData<unknown>(`/payments/${paymentId}/confirm`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function createBusinessBooking(payload: {
  businessId: string;
  eventType: string;
  eventDate: string;
  guestCount: number;
  eventStartTime?: string;
  eventEndTime?: string;
  specialRequests?: string;
}) {
  return api.requestData<{ id: string; bookingNumber: string; status: string }>('/bookings', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
