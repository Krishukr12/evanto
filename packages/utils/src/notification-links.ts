export type NotificationApp = 'venue-manager' | 'super-admin' | 'customer';

export type NotificationLinkInput = {
  type?: string | null;
  data?: Record<string, unknown> | null;
};

export type NotificationLinkOptions = {
  /** When set in the Super Admin app, routes concierge links to the correct portal. */
  role?: string | null;
};

function asId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function dataOf(input: NotificationLinkInput): Record<string, unknown> {
  return input.data && typeof input.data === 'object' ? input.data : {};
}

/**
 * Map a notification type + payload to an in-app route.
 * Returns null when there is no reliable destination.
 */
export function resolveNotificationHref(
  app: NotificationApp,
  input: NotificationLinkInput,
  opts?: NotificationLinkOptions,
): string | null {
  const type = String(input.type || '');
  const data = dataOf(input);
  const businessId = asId(data.businessId);
  const bookingId = asId(data.bookingId);
  const leadId = asId(data.leadId);
  const organizationId = asId(data.organizationId);
  const invoiceId = asId(data.invoiceId);
  const subscriptionId = asId(data.subscriptionId);

  if (app === 'venue-manager') {
    if (
      type.startsWith('BOOKING_') ||
      type === 'PAYMENT_RECEIVED' ||
      type === 'REFUND_PROCESSED'
    ) {
      return bookingId ? `/bookings?focus=${encodeURIComponent(bookingId)}` : '/bookings';
    }
    if (type === 'NEW_LEAD' || (type === 'SYSTEM' && leadId)) {
      return leadId ? `/leads?focus=${encodeURIComponent(leadId)}` : '/leads';
    }
    if (
      type.startsWith('BUSINESS_') ||
      type === 'OWNER_ACCOUNT_CREATED' ||
      type === 'VENUE_APPROVED' ||
      type === 'VENUE_REJECTED'
    ) {
      return businessId ? `/businesses/${businessId}` : '/businesses';
    }
    if (type.startsWith('SUBSCRIPTION_')) {
      if (invoiceId) return '/subscription/invoices';
      return '/subscription';
    }
    if (type === 'TASK_REMINDER' || type === 'WORKSPACE_TASK') return '/tasks';
    if (type === 'NEW_REVIEW') return '/reports';
    return null;
  }

  if (app === 'super-admin') {
    // Sales owns change follow-ups; Super Admin owns the verification queue.
    if (type === 'BUSINESS_CHANGES_REQUESTED' && opts?.role === 'SALES_EXECUTIVE') {
      return businessId ? `/sales/venues/${businessId}/edit` : '/sales/drafts';
    }
    if (
      type === 'BUSINESS_SUBMITTED' ||
      type === 'BUSINESS_CHANGES_REQUESTED' ||
      type === 'VENUE_APPROVED' ||
      type === 'VENUE_REJECTED'
    ) {
      return businessId ? `/venue-approval/${businessId}` : '/venue-approval';
    }
    if (
      type === 'BUSINESS_APPROVED' ||
      type === 'BUSINESS_REJECTED' ||
      type === 'BUSINESS_SUSPENDED' ||
      type === 'OWNER_ACCOUNT_CREATED'
    ) {
      return businessId ? `/sales/businesses/${businessId}` : '/sales';
    }
    if (type.startsWith('SUBSCRIPTION_')) {
      if (organizationId) return `/saas/organizations/${organizationId}`;
      if (subscriptionId) return '/saas/subscriptions';
      return '/saas/subscriptions';
    }
    if (type === 'PAYMENT_RECEIVED') return '/payments';
    if (type === 'REFUND_PROCESSED') return '/refunds';

    const conciergeLeadId =
      asId(data.conciergeLeadId) || asId(data.masterEnquiryId) || asId(data.enquiryId);
    const isConcierge =
      data.portal === 'concierge' || Boolean(conciergeLeadId) || Boolean(asId(data.leadId) && data.portal === 'concierge');
    if (isConcierge || (type === 'NEW_LEAD' && opts?.role === 'LEAD_EXECUTIVE' && (conciergeLeadId || asId(data.leadId)))) {
      const isLeadExec = opts?.role === 'LEAD_EXECUTIVE';
      const id = conciergeLeadId || asId(data.leadId);
      if (isLeadExec) {
        return id ? `/lead-portal/leads/${id}` : '/lead-portal/leads';
      }
      // Super Admin (and other roles) — manage outside /lead-portal
      return id ? `/concierge-leads/${id}` : '/concierge-leads';
    }
    if (type === 'NEW_LEAD' || (type === 'SYSTEM' && (leadId || data.enquiryId))) {
      return '/saas/allocation';
    }
    if (type.startsWith('BOOKING_')) return '/payments';
    if (type === 'TASK_REMINDER') {
      return opts?.role === 'LEAD_EXECUTIVE' ? '/lead-portal' : '/concierge-leads';
    }
    return null;
  }

  // customer-app
  if (
    type.startsWith('BOOKING_') ||
    type === 'PAYMENT_RECEIVED' ||
    type === 'REFUND_PROCESSED' ||
    type.startsWith('GUEST_') ||
    type.startsWith('WORKSPACE_') ||
    type === 'INVITATION_SENT' ||
    type === 'RSVP_RECEIVED'
  ) {
    return bookingId ? `/app/events/${bookingId}` : '/app';
  }

  return null;
}
