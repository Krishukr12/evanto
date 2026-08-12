import { api } from './api';

export type ConciergeLeadStatus =
  | 'NEW'
  | 'ASSIGNED'
  | 'CONTACTED'
  | 'CUSTOMER_INTERESTED'
  | 'VENUE_SHORTLISTED'
  | 'NEGOTIATION'
  | 'WAITING_FOR_CUSTOMER'
  | 'WAITING_FOR_VENUE'
  | 'BOOKING_CONFIRMED'
  | 'LOST'
  | 'CANCELLED'
  | 'SPAM';

export type ConciergeLeadSource =
  | 'REQUEST_CALLBACK'
  | 'CONTACT_VENUE'
  | 'NEED_HELP_BOOKING'
  | 'WHATSAPP'
  | 'PHONE'
  | 'CUSTOM_REQUIREMENT'
  | 'LARGE_EVENT'
  | 'WEDDING'
  | 'CORPORATE'
  | 'OTHER';

export type ConciergeTaskType =
  | 'CALL_CUSTOMER'
  | 'CALL_VENUE'
  | 'SEND_QUOTATION'
  | 'ARRANGE_SITE_VISIT'
  | 'CONFIRM_PAYMENT'
  | 'COLLECT_DOCUMENTS'
  | 'OTHER';

export type ConciergeFollowUpStatus = 'PENDING' | 'COMPLETED' | 'MISSED' | 'CANCELLED';
export type ConciergeFollowUpReason =
  | 'CALL_BACK'
  | 'AWAIT_CUSTOMER'
  | 'AWAIT_VENUE'
  | 'SITE_VISIT_FOLLOW_UP'
  | 'NEGOTIATION_FOLLOW_UP'
  | 'SHARE_SHORTLIST'
  | 'PAYMENT_CONFIRM'
  | 'DOCUMENT_COLLECTION'
  | 'OTHER';
export type ConciergeTaskStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type ConciergeTaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type ConciergeSiteVisitStatus = 'SCHEDULED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
export type ConciergeNegotiationEntryType =
  | 'OFFER'
  | 'COUNTER'
  | 'CONCESSION'
  | 'PRICE_UPDATE'
  | 'NOTE';

export type ConciergePerson = {
  id: string;
  firstName: string;
  lastName: string;
  email?: string;
};

export type ConciergeLeadNote = {
  id: string;
  body: string;
  createdAt: string;
  author?: ConciergePerson;
};

export type ConciergeLeadFollowUp = {
  id: string;
  dueAt: string;
  status: ConciergeFollowUpStatus;
  reason?: ConciergeFollowUpReason | null;
  notes?: string | null;
  completedAt?: string | null;
  createdAt: string;
  assignee?: ConciergePerson;
};

export type ConciergeLeadSiteVisit = {
  id: string;
  scheduledAt: string;
  completedAt?: string | null;
  status: ConciergeSiteVisitStatus;
  locationNotes?: string | null;
  attendeeNotes?: string | null;
  outcomeNotes?: string | null;
  createdAt: string;
  businessId?: string | null;
  venueId?: string | null;
  recommendationId?: string | null;
  business?: { id: string; businessName: string; slug: string; city?: string | null } | null;
  venue?: { id: string; name: string; slug: string } | null;
  recommendation?: {
    id: string;
    business?: { id: string; businessName: string } | null;
  } | null;
  createdBy?: ConciergePerson;
};

export type ConciergeLeadNegotiationLog = {
  id: string;
  entryType: ConciergeNegotiationEntryType;
  amount?: string | number | null;
  currency?: string | null;
  summary: string;
  details?: string | null;
  createdAt: string;
  businessId?: string | null;
  recommendationId?: string | null;
  business?: { id: string; businessName: string; slug: string } | null;
  recommendation?: {
    id: string;
    business?: { id: string; businessName: string } | null;
  } | null;
  actor?: ConciergePerson;
};

export type ConciergeLeadTask = {
  id: string;
  type: ConciergeTaskType;
  title: string;
  description?: string | null;
  status: ConciergeTaskStatus;
  priority: ConciergeTaskPriority;
  dueAt?: string | null;
  completedAt?: string | null;
  createdAt: string;
  assignee?: ConciergePerson;
};

export type ConciergeRecommendationStatus =
  | 'SUGGESTED'
  | 'SHARED'
  | 'ACCEPTED'
  | 'REJECTED';

export type ConciergeRecommendation = {
  id: string;
  rank: number;
  notes?: string | null;
  status: ConciergeRecommendationStatus;
  pricingSnapshot?: Record<string, unknown> | null;
  createdAt: string;
  businessId?: string | null;
  venueId?: string | null;
  business?: {
    id: string;
    businessName: string;
    slug: string;
    city?: string | null;
    basePrice?: string | number | null;
    capacityMin?: number | null;
    capacityMax?: number | null;
    rating?: number | null;
    type?: string | null;
  } | null;
  venue?: { id: string; name: string; slug: string } | null;
  recommendedBy?: ConciergePerson;
};

export type ConciergeVenueSearchItem = {
  id: string;
  businessName: string;
  slug: string;
  city?: string | null;
  basePrice?: string | number | null;
  capacityMin?: number | null;
  capacityMax?: number | null;
  rating?: number | null;
  type?: string | null;
};

export type ConciergeVenueSearchResponse = {
  data: ConciergeVenueSearchItem[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
};

export type ConciergeSuggestionItem = {
  score: number;
  reasons: string[];
  alreadyShortlisted: boolean;
  business: ConciergeVenueSearchItem;
};

export type ConciergeSuggestionsResponse = {
  completeness: number;
  gate: number;
  matchMode?: 'exact' | 'contains' | 'all';
  preferredCity?: string | null;
  candidateCount?: number;
  items: ConciergeSuggestionItem[];
};

export type ConciergeLeadTimelineItem = {
  id: string;
  eventType: string;
  title: string;
  body?: string | null;
  createdAt: string;
  actor?: ConciergePerson | null;
};

export type ConciergeIndoorOutdoor = 'INDOOR' | 'OUTDOOR' | 'EITHER';

export type ConciergeLead = {
  id: string;
  leadNumber: string;
  status: ConciergeLeadStatus;
  source: ConciergeLeadSource;
  customerName: string;
  phone: string;
  phoneVerified?: boolean;
  email?: string | null;
  preferredContactTime?: string | null;
  eventType?: string | null;
  budget?: string | number | null;
  budgetMin?: string | number | null;
  budgetMax?: string | number | null;
  guestCount?: number | null;
  preferredCity?: string | null;
  preferredLocality?: string | null;
  preferredDate?: string | null;
  dateFlexible?: boolean;
  indoorOutdoor?: ConciergeIndoorOutdoor | null;
  venueTypePreference?: string | null;
  foodPreference?: string | null;
  decorationRequired?: boolean | null;
  photographyRequired?: boolean | null;
  entertainmentRequired?: boolean | null;
  parkingRequired?: boolean | null;
  roomsRequired?: boolean | null;
  roomsCount?: number | null;
  accommodationRequired?: boolean | null;
  specialRequirements?: string | null;
  additionalNotes?: string | null;
  lostReason?: string | null;
  requirementsCapturedAt?: string | null;
  requirementsCompleteness?: number | null;
  currentAssigneeId?: string | null;
  customerId?: string | null;
  createdAt: string;
  updatedAt: string;
  customer?: {
    id: string;
    firstName: string;
    lastName: string;
    email?: string | null;
    phone?: string | null;
  } | null;
  currentAssignee?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    phone?: string | null;
    employee?: {
      employeeCode?: string | null;
    } | null;
    leadExecutiveProfile?: {
      city?: string | null;
      isOnline?: boolean;
    } | null;
  } | null;
  assignments?: Array<{
    id: string;
    assigneeId: string;
    assignedAt: string;
    unassignedAt?: string | null;
    isCurrent?: boolean;
    notes?: string | null;
    assignee?: ConciergePerson;
    assignedBy?: ConciergePerson;
  }>;
  timeline?: ConciergeLeadTimelineItem[];
  notes?: ConciergeLeadNote[];
  followUps?: ConciergeLeadFollowUp[];
  tasks?: ConciergeLeadTask[];
  recommendations?: ConciergeRecommendation[];
  siteVisits?: ConciergeLeadSiteVisit[];
  negotiationLogs?: ConciergeLeadNegotiationLog[];
  convertedBookingId?: string | null;
  convertedBooking?: {
    id: string;
    bookingNumber: string;
    status: string;
    totalAmount?: string | number | null;
    eventDate?: string | null;
    guestCount?: number | null;
    businessId?: string | null;
    business?: { id: string; businessName: string; slug: string } | null;
  } | null;
  statusHistory?: Array<{
    id: string;
    fromStatus?: ConciergeLeadStatus | null;
    toStatus: ConciergeLeadStatus;
    reason?: string | null;
    createdAt: string;
    changedBy?: ConciergePerson | null;
  }>;
};

export type ConciergeLeadUpdatePayload = {
  customerName?: string;
  phone?: string;
  email?: string | null;
  preferredContactTime?: string | null;
  eventType?: string | null;
  budget?: number | null;
  budgetMin?: number | null;
  budgetMax?: number | null;
  guestCount?: number | null;
  preferredCity?: string | null;
  preferredLocality?: string | null;
  preferredDate?: string | null;
  dateFlexible?: boolean;
  indoorOutdoor?: ConciergeIndoorOutdoor | null;
  venueTypePreference?: string | null;
  foodPreference?: string | null;
  decorationRequired?: boolean | null;
  photographyRequired?: boolean | null;
  entertainmentRequired?: boolean | null;
  parkingRequired?: boolean | null;
  roomsRequired?: boolean | null;
  roomsCount?: number | null;
  accommodationRequired?: boolean | null;
  specialRequirements?: string | null;
  additionalNotes?: string | null;
  source?: ConciergeLeadSource;
  lostReason?: string | null;
  markRequirementsCaptured?: boolean;
};

export type ConciergeLeadsListResponse = {
  items: ConciergeLead[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
};

export type ConciergeOwnerAbsentLead = {
  id: string;
  leadNumber: string;
  customerName: string;
  phone: string;
  status: ConciergeLeadStatus;
  preferredCity?: string | null;
  updatedAt: string;
  pendingFollowUps: number;
  openTasks: number;
  overdueFollowUp: boolean;
  nextFollowUpDueAt?: string | null;
  reasons: string[];
  assignee: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    employeeCode?: string | null;
    checkedIn: boolean;
    status: string;
  };
};

export type ConciergeAdminOverview = {
  total: number;
  unassigned: number;
  assigned: number;
  confirmed: number;
  lost: number;
  byStatus: Record<string, number>;
  ownerAbsentOpenCount?: number;
  ownerAbsentOpen?: ConciergeOwnerAbsentLead[];
};

export type ConciergeExecutiveDashboard = {
  kpis: {
    todaysLeads: number;
    pendingFollowUps: number;
    newLeads: number;
    missedFollowUps: number;
    tasksDueToday: number;
    upcomingFollowUps: number;
    confirmedBookings: number;
    lostLeads: number;
    conversionRate: number;
    revenueGenerated: number;
    totalAssigned: number;
    availablePool: number;
    openLeads: number;
    siteVisitsUpcoming?: number;
    negotiationLogsToday?: number;
  };
  charts?: {
    leadsTrend: Array<{
      date: string;
      label: string;
      created: number;
      confirmed: number;
      lost: number;
    }>;
    statusBreakdown: Array<{ key: string; label: string; count: number }>;
    sourceBreakdown: Array<{ source: string; count: number }>;
  };
  recentLeads: ConciergeLead[];
  availableLeads: ConciergeLead[];
};

export const CONCIERGE_STATUSES: ConciergeLeadStatus[] = [
  'NEW',
  'ASSIGNED',
  'CONTACTED',
  'CUSTOMER_INTERESTED',
  'VENUE_SHORTLISTED',
  'NEGOTIATION',
  'WAITING_FOR_CUSTOMER',
  'WAITING_FOR_VENUE',
  'BOOKING_CONFIRMED',
  'LOST',
  'CANCELLED',
  'SPAM',
];

export const CONCIERGE_SOURCES: ConciergeLeadSource[] = [
  'REQUEST_CALLBACK',
  'CONTACT_VENUE',
  'NEED_HELP_BOOKING',
  'WHATSAPP',
  'PHONE',
  'CUSTOM_REQUIREMENT',
  'LARGE_EVENT',
  'WEDDING',
  'CORPORATE',
  'OTHER',
];

export const CONCIERGE_EVENT_TYPES = [
  'WEDDING',
  'RECEPTION',
  'BIRTHDAY',
  'CORPORATE',
  'CONFERENCE',
  'ENGAGEMENT',
  'ANNIVERSARY',
  'COCKTAIL',
  'OTHER',
] as const;

export const CONCIERGE_INDOOR_OUTDOOR: ConciergeIndoorOutdoor[] = [
  'INDOOR',
  'OUTDOOR',
  'EITHER',
];

export const CONCIERGE_VENUE_TYPES = [
  'BANQUET',
  'RESORT',
  'FARMHOUSE',
  'HOTEL',
  'LAWN',
  'ROOFTOP',
  'CONVENTION',
  'OTHER',
] as const;

export const CONCIERGE_FOOD_PREFERENCES = [
  'VEG',
  'NON_VEG',
  'BOTH',
  'JAIN',
  'CUSTOM',
] as const;

export const CONCIERGE_TASK_TYPES: ConciergeTaskType[] = [
  'CALL_CUSTOMER',
  'CALL_VENUE',
  'SEND_QUOTATION',
  'ARRANGE_SITE_VISIT',
  'CONFIRM_PAYMENT',
  'COLLECT_DOCUMENTS',
  'OTHER',
];

export const CONCIERGE_FOLLOW_UP_STATUSES: ConciergeFollowUpStatus[] = [
  'PENDING',
  'COMPLETED',
  'MISSED',
  'CANCELLED',
];

export const CONCIERGE_FOLLOW_UP_REASONS: ConciergeFollowUpReason[] = [
  'CALL_BACK',
  'AWAIT_CUSTOMER',
  'AWAIT_VENUE',
  'SITE_VISIT_FOLLOW_UP',
  'NEGOTIATION_FOLLOW_UP',
  'SHARE_SHORTLIST',
  'PAYMENT_CONFIRM',
  'DOCUMENT_COLLECTION',
  'OTHER',
];

export const CONCIERGE_SITE_VISIT_STATUSES: ConciergeSiteVisitStatus[] = [
  'SCHEDULED',
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW',
];

export const CONCIERGE_NEGOTIATION_ENTRY_TYPES: ConciergeNegotiationEntryType[] = [
  'OFFER',
  'COUNTER',
  'CONCESSION',
  'PRICE_UPDATE',
  'NOTE',
];

export const CONCIERGE_TASK_STATUSES: ConciergeTaskStatus[] = [
  'PENDING',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
];

export function formatConciergeLabel(value: string) {
  return value
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function toQuery(params: Record<string, string | number | boolean | undefined>) {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === '' || value === false) continue;
    qs.set(key, String(value));
  }
  const s = qs.toString();
  return s ? `?${s}` : '';
}

export async function fetchConciergeOverview() {
  return api.requestData<ConciergeAdminOverview>('/admin/concierge-leads/overview');
}

export async function fetchConciergeLeads(params: {
  status?: string;
  source?: string;
  assigneeId?: string;
  city?: string;
  q?: string;
  unassigned?: boolean | string;
  page?: number;
  pageSize?: number;
} = {}) {
  return api.requestData<ConciergeLeadsListResponse>(
    `/admin/concierge-leads${toQuery(params)}`,
  );
}

export async function createConciergeLead(payload: ConciergeLeadUpdatePayload & {
  customerName: string;
  phone: string;
  source?: ConciergeLeadSource;
}) {
  return api.requestData<ConciergeLead>('/admin/concierge-leads', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchAdminConciergeLead(id: string) {
  return api.requestData<ConciergeLead>(`/admin/concierge-leads/${id}`);
}

export async function updateAdminConciergeLead(id: string, payload: ConciergeLeadUpdatePayload) {
  return api.requestData<ConciergeLead>(`/admin/concierge-leads/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function updateMyConciergeLead(id: string, payload: ConciergeLeadUpdatePayload) {
  return api.requestData<ConciergeLead>(`/lead-exec/leads/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function assignAdminConciergeLead(
  id: string,
  payload: { assigneeId: string; notes?: string },
) {
  return api.requestData<ConciergeLead>(`/admin/concierge-leads/${id}/assign`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAdminConciergeLeadStatus(
  id: string,
  payload: { status: ConciergeLeadStatus; reason?: string },
) {
  return api.requestData<ConciergeLead>(`/admin/concierge-leads/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function addAdminConciergeNote(id: string, body: string) {
  return api.requestData<ConciergeLeadNote>(`/admin/concierge-leads/${id}/notes`, {
    method: 'POST',
    body: JSON.stringify({ body }),
  });
}

export async function addAdminConciergeFollowUp(
  id: string,
  payload: {
    dueAt: string;
    notes?: string;
    reason?: ConciergeFollowUpReason;
    assigneeId?: string;
  },
) {
  return api.requestData<ConciergeLeadFollowUp>(`/admin/concierge-leads/${id}/follow-ups`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAdminConciergeFollowUp(
  id: string,
  followUpId: string,
  payload: {
    status?: ConciergeFollowUpStatus;
    dueAt?: string;
    notes?: string | null;
    reason?: ConciergeFollowUpReason | null;
  },
) {
  return api.requestData<ConciergeLeadFollowUp>(
    `/admin/concierge-leads/${id}/follow-ups/${followUpId}`,
    { method: 'PATCH', body: JSON.stringify(payload) },
  );
}

export async function addAdminConciergeTask(
  id: string,
  payload: {
    title: string;
    type?: ConciergeTaskType;
    description?: string;
    priority?: ConciergeTaskPriority;
    dueAt?: string;
    assigneeId?: string;
  },
) {
  return api.requestData<ConciergeLeadTask>(`/admin/concierge-leads/${id}/tasks`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAdminConciergeTask(
  id: string,
  taskId: string,
  payload: {
    title?: string;
    type?: ConciergeTaskType;
    description?: string | null;
    status?: ConciergeTaskStatus;
    priority?: ConciergeTaskPriority;
    dueAt?: string | null;
  },
) {
  return api.requestData<ConciergeLeadTask>(`/admin/concierge-leads/${id}/tasks/${taskId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function fetchLeadPortalDashboard() {
  return api.requestData<ConciergeExecutiveDashboard>('/lead-exec/dashboard');
}

export async function fetchMyConciergeLeads(params: {
  status?: string;
  q?: string;
  page?: number;
  pageSize?: number;
} = {}) {
  return api.requestData<ConciergeLeadsListResponse>(
    `/lead-exec/leads${toQuery(params)}`,
  );
}

export async function fetchMyConciergeLead(id: string) {
  return api.requestData<ConciergeLead>(`/lead-exec/leads/${id}`);
}

export async function claimConciergeLead(id: string) {
  return api.requestData<ConciergeLead>(`/lead-exec/leads/${id}/claim`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function updateMyConciergeLeadStatus(
  id: string,
  payload: { status: ConciergeLeadStatus; reason?: string },
) {
  return api.requestData<ConciergeLead>(`/lead-exec/leads/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function addMyConciergeNote(id: string, body: string) {
  return api.requestData<ConciergeLeadNote>(`/lead-exec/leads/${id}/notes`, {
    method: 'POST',
    body: JSON.stringify({ body }),
  });
}

export async function addMyConciergeFollowUp(
  id: string,
  payload: { dueAt: string; notes?: string; reason?: ConciergeFollowUpReason },
) {
  return api.requestData<ConciergeLeadFollowUp>(`/lead-exec/leads/${id}/follow-ups`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateMyConciergeFollowUp(
  id: string,
  followUpId: string,
  payload: {
    status?: ConciergeFollowUpStatus;
    dueAt?: string;
    notes?: string | null;
    reason?: ConciergeFollowUpReason | null;
  },
) {
  return api.requestData<ConciergeLeadFollowUp>(
    `/lead-exec/leads/${id}/follow-ups/${followUpId}`,
    { method: 'PATCH', body: JSON.stringify(payload) },
  );
}

export async function addMyConciergeTask(
  id: string,
  payload: {
    title: string;
    type?: ConciergeTaskType;
    description?: string;
    priority?: ConciergeTaskPriority;
    dueAt?: string;
  },
) {
  return api.requestData<ConciergeLeadTask>(`/lead-exec/leads/${id}/tasks`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateMyConciergeTask(
  id: string,
  taskId: string,
  payload: {
    title?: string;
    type?: ConciergeTaskType;
    description?: string | null;
    status?: ConciergeTaskStatus;
    priority?: ConciergeTaskPriority;
    dueAt?: string | null;
  },
) {
  return api.requestData<ConciergeLeadTask>(`/lead-exec/leads/${id}/tasks/${taskId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function searchMyConciergeVenues(params: {
  city?: string;
  query?: string;
  minCapacity?: number;
  maxPrice?: number;
  page?: number;
  limit?: number;
} = {}) {
  return api.requestData<ConciergeVenueSearchResponse>(
    `/lead-exec/venues/search${toQuery(params)}`,
  );
}

export async function addMyConciergeRecommendation(
  id: string,
  payload: { businessId: string; venueId?: string; rank?: number; notes?: string },
) {
  return api.requestData<ConciergeRecommendation>(
    `/lead-exec/leads/${id}/recommendations`,
    { method: 'POST', body: JSON.stringify(payload) },
  );
}

export async function fetchMyConciergeSuggestions(id: string, limit = 12) {
  return api.requestData<ConciergeSuggestionsResponse>(
    `/lead-exec/leads/${id}/suggestions${toQuery({ limit })}`,
  );
}

export async function bulkAddMyConciergeRecommendations(id: string, businessIds: string[]) {
  return api.requestData<{ added: number; skipped: number; items: ConciergeRecommendation[] }>(
    `/lead-exec/leads/${id}/recommendations/bulk`,
    { method: 'POST', body: JSON.stringify({ businessIds }) },
  );
}

export async function shareMyConciergeShortlist(
  id: string,
  payload: { recommendationIds?: string[]; message?: string } = {},
) {
  return api.requestData<ConciergeLead>(`/lead-exec/leads/${id}/shortlist/share`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateMyConciergeRecommendation(
  id: string,
  recommendationId: string,
  payload: { status?: ConciergeRecommendationStatus; rank?: number; notes?: string | null },
) {
  return api.requestData<ConciergeRecommendation>(
    `/lead-exec/leads/${id}/recommendations/${recommendationId}`,
    { method: 'PATCH', body: JSON.stringify(payload) },
  );
}

export async function convertMyConciergeLead(
  id: string,
  payload: {
    recommendationId?: string;
    businessId?: string;
    venueId?: string;
    eventType?: string;
    eventDate: string;
    eventStartTime?: string;
    eventEndTime?: string;
    guestCount: number;
    quotedAmount?: number;
    specialRequests?: string;
    internalNotes?: string;
    bookingStatus?: 'INQUIRY' | 'PENDING_OWNER_APPROVAL' | 'CONFIRMED';
  },
) {
  return api.requestData<ConciergeLead>(`/lead-exec/leads/${id}/convert`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function rebookMyConciergeLead(
  id: string,
  payload: {
    recommendationId?: string;
    businessId?: string;
    venueId?: string;
    eventType?: string;
    eventDate: string;
    eventStartTime?: string;
    eventEndTime?: string;
    guestCount: number;
    quotedAmount?: number;
    specialRequests?: string;
    internalNotes?: string;
    bookingStatus?: 'INQUIRY' | 'PENDING_OWNER_APPROVAL' | 'CONFIRMED';
  },
) {
  return api.requestData<ConciergeLead>(`/lead-exec/leads/${id}/rebook`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function searchAdminConciergeVenues(params: {
  city?: string;
  query?: string;
  minCapacity?: number;
  maxPrice?: number;
  page?: number;
  limit?: number;
} = {}) {
  return api.requestData<ConciergeVenueSearchResponse>(
    `/admin/concierge-leads/venues/search${toQuery(params)}`,
  );
}

export async function addAdminConciergeRecommendation(
  id: string,
  payload: { businessId: string; venueId?: string; rank?: number; notes?: string },
) {
  return api.requestData<ConciergeRecommendation>(
    `/admin/concierge-leads/${id}/recommendations`,
    { method: 'POST', body: JSON.stringify(payload) },
  );
}

export async function fetchAdminConciergeSuggestions(id: string, limit = 12) {
  return api.requestData<ConciergeSuggestionsResponse>(
    `/admin/concierge-leads/${id}/suggestions${toQuery({ limit })}`,
  );
}

export async function bulkAddAdminConciergeRecommendations(id: string, businessIds: string[]) {
  return api.requestData<{ added: number; skipped: number; items: ConciergeRecommendation[] }>(
    `/admin/concierge-leads/${id}/recommendations/bulk`,
    { method: 'POST', body: JSON.stringify({ businessIds }) },
  );
}

export async function shareAdminConciergeShortlist(
  id: string,
  payload: { recommendationIds?: string[]; message?: string } = {},
) {
  return api.requestData<ConciergeLead>(`/admin/concierge-leads/${id}/shortlist/share`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAdminConciergeRecommendation(
  id: string,
  recommendationId: string,
  payload: { status?: ConciergeRecommendationStatus; rank?: number; notes?: string | null },
) {
  return api.requestData<ConciergeRecommendation>(
    `/admin/concierge-leads/${id}/recommendations/${recommendationId}`,
    { method: 'PATCH', body: JSON.stringify(payload) },
  );
}

export async function convertAdminConciergeLead(
  id: string,
  payload: {
    recommendationId?: string;
    businessId?: string;
    venueId?: string;
    eventType?: string;
    eventDate: string;
    eventStartTime?: string;
    eventEndTime?: string;
    guestCount: number;
    quotedAmount?: number;
    specialRequests?: string;
    internalNotes?: string;
    bookingStatus?: 'INQUIRY' | 'PENDING_OWNER_APPROVAL' | 'CONFIRMED';
  },
) {
  return api.requestData<ConciergeLead>(`/admin/concierge-leads/${id}/convert`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function rebookAdminConciergeLead(
  id: string,
  payload: {
    recommendationId?: string;
    businessId?: string;
    venueId?: string;
    eventType?: string;
    eventDate: string;
    eventStartTime?: string;
    eventEndTime?: string;
    guestCount: number;
    quotedAmount?: number;
    specialRequests?: string;
    internalNotes?: string;
    bookingStatus?: 'INQUIRY' | 'PENDING_OWNER_APPROVAL' | 'CONFIRMED';
  },
) {
  return api.requestData<ConciergeLead>(`/admin/concierge-leads/${id}/rebook`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function addAdminConciergeSiteVisit(
  id: string,
  payload: {
    scheduledAt: string;
    recommendationId?: string;
    businessId?: string;
    venueId?: string;
    locationNotes?: string;
    attendeeNotes?: string;
  },
) {
  return api.requestData<ConciergeLeadSiteVisit>(`/admin/concierge-leads/${id}/site-visits`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAdminConciergeSiteVisit(
  id: string,
  siteVisitId: string,
  payload: {
    scheduledAt?: string;
    status?: ConciergeSiteVisitStatus;
    locationNotes?: string | null;
    attendeeNotes?: string | null;
    outcomeNotes?: string | null;
  },
) {
  return api.requestData<ConciergeLeadSiteVisit>(
    `/admin/concierge-leads/${id}/site-visits/${siteVisitId}`,
    { method: 'PATCH', body: JSON.stringify(payload) },
  );
}

export async function addAdminConciergeNegotiationLog(
  id: string,
  payload: {
    summary: string;
    entryType?: ConciergeNegotiationEntryType;
    details?: string;
    amount?: number;
    currency?: string;
    recommendationId?: string;
    businessId?: string;
    venueId?: string;
  },
) {
  return api.requestData<ConciergeLeadNegotiationLog>(
    `/admin/concierge-leads/${id}/negotiation-logs`,
    { method: 'POST', body: JSON.stringify(payload) },
  );
}

export async function addMyConciergeSiteVisit(
  id: string,
  payload: {
    scheduledAt: string;
    recommendationId?: string;
    businessId?: string;
    venueId?: string;
    locationNotes?: string;
    attendeeNotes?: string;
  },
) {
  return api.requestData<ConciergeLeadSiteVisit>(`/lead-exec/leads/${id}/site-visits`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateMyConciergeSiteVisit(
  id: string,
  siteVisitId: string,
  payload: {
    scheduledAt?: string;
    status?: ConciergeSiteVisitStatus;
    locationNotes?: string | null;
    attendeeNotes?: string | null;
    outcomeNotes?: string | null;
  },
) {
  return api.requestData<ConciergeLeadSiteVisit>(
    `/lead-exec/leads/${id}/site-visits/${siteVisitId}`,
    { method: 'PATCH', body: JSON.stringify(payload) },
  );
}

export async function addMyConciergeNegotiationLog(
  id: string,
  payload: {
    summary: string;
    entryType?: ConciergeNegotiationEntryType;
    details?: string;
    amount?: number;
    currency?: string;
    recommendationId?: string;
    businessId?: string;
    venueId?: string;
  },
) {
  return api.requestData<ConciergeLeadNegotiationLog>(
    `/lead-exec/leads/${id}/negotiation-logs`,
    { method: 'POST', body: JSON.stringify(payload) },
  );
}
