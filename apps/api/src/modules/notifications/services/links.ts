import { config } from '../../../config';
import type { NotificationPayload } from '../types/notification.types';

export function absoluteUrl(appBase: string, pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const base = appBase.replace(/\/$/, '');
  const path = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${base}${path}`;
}

export function leadPortalUrl(leadId: string, forExecutive = true): string {
  const path = forExecutive
    ? `/lead-portal/leads/${leadId}`
    : `/concierge-leads/${leadId}`;
  return absoluteUrl(config.urls.superAdmin, path);
}

export function ownerLeadUrl(leadId: string): string {
  return absoluteUrl(config.urls.venueManager, `/leads?focus=${encodeURIComponent(leadId)}`);
}

export function ownerBookingUrl(bookingId: string): string {
  return absoluteUrl(
    config.urls.venueManager,
    `/bookings?focus=${encodeURIComponent(bookingId)}`,
  );
}

export function customerBookingUrl(bookingId: string): string {
  return absoluteUrl(config.urls.customerApp, `/app/events/${bookingId}`);
}

export function venuePublicUrl(slugOrId: string): string {
  // Prefer slug when available; id works for admin deep-links as fallback.
  return absoluteUrl(config.urls.customerApp, `/venues/${slugOrId}`);
}

export function businessPublicUrl(slug: string): string {
  return absoluteUrl(config.urls.customerApp, `/businesses/${slug}`);
}

export function resolveOpenUrl(
  payload: NotificationPayload,
  fallback?: string,
): string | undefined {
  if (payload.openUrl) return payload.openUrl;
  if (payload.leadId) return leadPortalUrl(String(payload.leadId));
  if (payload.bookingId) return customerBookingUrl(String(payload.bookingId));
  if (payload.venueId) return venuePublicUrl(String(payload.venueId));
  return fallback;
}
