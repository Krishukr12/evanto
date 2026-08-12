import {
  NotificationEvent,
  type NotificationPayload,
  type NotificationRecipient,
  type RenderedNotification,
  type TemplateDefinition,
} from '../types/notification.types';
import { formatInr } from '../services/phone.util';
import { resolveOpenUrl } from '../services/links';

function str(v: unknown, fallback = '—'): string {
  if (v == null || v === '') return fallback;
  return String(v);
}

export const bookingConfirmedTemplate: TemplateDefinition = {
  event: NotificationEvent.BOOKING_CONFIRMED,
  name: 'Booking Confirmed',
  description: 'Customer booking confirmation',
  variables: ['bookingNumber', 'venueName', 'eventDate', 'amountPaid', 'openUrl'],
  render(payload, recipient): RenderedNotification {
    const openUrl = resolveOpenUrl(payload);
    const name = recipient.name || str(payload.customerName, 'there');
    return {
      event: NotificationEvent.BOOKING_CONFIRMED,
      subject: 'Booking Confirmation',
      body: [
        `Hello ${name},`,
        '',
        'Your booking is confirmed.',
        '',
        `Booking ID:\n${str(payload.bookingNumber)}`,
        '',
        `Venue:\n${str(payload.venueName)}`,
        '',
        `Date:\n${str(payload.eventDate)}`,
        '',
        `Amount Paid:\n${formatInr(payload.amountPaid as number | string | null | undefined)}`,
      ].join('\n'),
      buttons: openUrl
        ? [{ id: 'view_booking', label: 'View Booking', url: openUrl }]
        : undefined,
    };
  },
};

export const bookingCreatedTemplate: TemplateDefinition = {
  event: NotificationEvent.BOOKING_CREATED,
  name: 'Booking Created',
  description: 'Notify stakeholders when a booking is created',
  variables: ['bookingNumber', 'venueName', 'eventDate', 'customerName', 'openUrl'],
  render(payload): RenderedNotification {
    const openUrl = resolveOpenUrl(payload);
    return {
      event: NotificationEvent.BOOKING_CREATED,
      subject: 'Booking Created',
      body: [
        'Booking Created',
        '',
        `Booking ID:\n${str(payload.bookingNumber)}`,
        '',
        `Customer:\n${str(payload.customerName)}`,
        '',
        `Venue:\n${str(payload.venueName)}`,
        '',
        `Date:\n${str(payload.eventDate)}`,
      ].join('\n'),
      buttons: openUrl
        ? [{ id: 'view_booking', label: 'View Booking', url: openUrl }]
        : undefined,
    };
  },
};

export const bookingCancelledTemplate: TemplateDefinition = {
  event: NotificationEvent.BOOKING_CANCELLED,
  name: 'Booking Cancelled',
  description: 'Notify when a booking is cancelled',
  variables: ['bookingNumber', 'venueName', 'eventDate', 'reason', 'openUrl'],
  render(payload): RenderedNotification {
    const openUrl = resolveOpenUrl(payload);
    return {
      event: NotificationEvent.BOOKING_CANCELLED,
      subject: 'Booking Cancelled',
      body: [
        'Booking Cancelled',
        '',
        `Booking ID:\n${str(payload.bookingNumber)}`,
        '',
        `Venue:\n${str(payload.venueName)}`,
        '',
        `Date:\n${str(payload.eventDate)}`,
        '',
        `Reason:\n${str(payload.reason, 'Not specified')}`,
      ].join('\n'),
      buttons: openUrl
        ? [{ id: 'view_booking', label: 'View Booking', url: openUrl }]
        : undefined,
    };
  },
};

export function renderBookingConfirmed(
  payload: NotificationPayload,
  recipient: NotificationRecipient,
): RenderedNotification {
  return bookingConfirmedTemplate.render(payload, recipient);
}
