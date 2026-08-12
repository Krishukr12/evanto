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

export const ownerNewLeadTemplate: TemplateDefinition = {
  event: NotificationEvent.OWNER_NEW_LEAD,
  name: 'Owner — New Lead',
  description: 'Notify venue owner when a customer enquires / shortlists their venue',
  variables: [
    'customerName',
    'customerPhone',
    'eventType',
    'eventDate',
    'guests',
    'budget',
    'venueName',
    'leadNumber',
    'phoneVerified',
    'openUrl',
  ],
  render(payload): RenderedNotification {
    const openUrl = resolveOpenUrl(payload);
    const verified =
      payload.phoneVerified === true || payload.phoneVerified === 'true'
        ? '✅ Verified'
        : payload.phoneVerified === false || payload.phoneVerified === 'false'
          ? '⚠️ Not verified yet'
          : null;
    const lines = [
      '📍 *New Enquiry for Your Venue*',
      '',
      `📌 *Enquiry:* ${str(payload.leadNumber, 'New')}`,
    ];
    if (payload.venueName) lines.push(`🏛 *Venue:* ${str(payload.venueName)}`);
    lines.push(`👤 *Customer:* ${str(payload.customerName)}`);
    if (payload.customerPhone) {
      lines.push(`📱 *Phone:* +91 ${str(payload.customerPhone)}`);
    }
    if (verified) lines.push(`🔐 *Phone status:* ${verified}`);
    lines.push(
      `🎉 *Event:* ${str(payload.eventType)}`,
      `📅 *Date:* ${str(payload.eventDate)}`,
      `👥 *Guests:* ${str(payload.guests)}`,
    );
    if (payload.budget != null && payload.budget !== '') {
      lines.push(`💰 *Budget:* ${formatInr(payload.budget as number | string | null | undefined)}`);
    }
    lines.push('', 'Open CRM to respond quickly — first reply wins trust.');
    return {
      event: NotificationEvent.OWNER_NEW_LEAD,
      subject: 'New Lead for Your Venue',
      body: lines.join('\n'),
      buttons: openUrl ? [{ id: 'open_lead', label: 'Open Enquiry', url: openUrl }] : undefined,
    };
  },
};

export const ownerBookingConfirmedTemplate: TemplateDefinition = {
  event: NotificationEvent.OWNER_BOOKING_CONFIRMED,
  name: 'Owner — Booking Confirmed',
  description: 'Notify owner when a booking is confirmed at their venue',
  variables: ['customerName', 'bookingNumber', 'eventDate', 'amount', 'openUrl'],
  render(payload): RenderedNotification {
    const openUrl = resolveOpenUrl(payload);
    return {
      event: NotificationEvent.OWNER_BOOKING_CONFIRMED,
      subject: 'Booking Confirmed',
      body: [
        '✅ Booking Confirmed at Your Venue',
        '',
        `Customer:\n${str(payload.customerName)}`,
        '',
        `Booking ID:\n${str(payload.bookingNumber)}`,
        '',
        `Date:\n${str(payload.eventDate)}`,
        '',
        `Amount:\n${formatInr(payload.amount as number | string | null | undefined)}`,
      ].join('\n'),
      buttons: openUrl
        ? [{ id: 'view_booking', label: 'View Booking', url: openUrl }]
        : undefined,
    };
  },
};

export const ownerPaymentReceivedTemplate: TemplateDefinition = {
  event: NotificationEvent.OWNER_PAYMENT_RECEIVED,
  name: 'Owner — Payment Received',
  description: 'Notify owner when payment is received',
  variables: ['bookingNumber', 'amount', 'customerName', 'openUrl'],
  render(payload): RenderedNotification {
    const openUrl = resolveOpenUrl(payload);
    return {
      event: NotificationEvent.OWNER_PAYMENT_RECEIVED,
      subject: 'Payment Received',
      body: [
        '💰 Payment Received',
        '',
        `Booking:\n${str(payload.bookingNumber)}`,
        '',
        `Customer:\n${str(payload.customerName)}`,
        '',
        `Amount:\n${formatInr(payload.amount as number | string | null | undefined)}`,
      ].join('\n'),
      buttons: openUrl
        ? [{ id: 'view_booking', label: 'View Booking', url: openUrl }]
        : undefined,
    };
  },
};

export const ownerDocumentExpiringTemplate: TemplateDefinition = {
  event: NotificationEvent.OWNER_DOCUMENT_EXPIRING,
  name: 'Owner — Document Expiring',
  description: 'Remind owner about expiring documents',
  variables: ['documentName', 'expiresOn', 'openUrl'],
  render(payload): RenderedNotification {
    const openUrl = resolveOpenUrl(payload);
    return {
      event: NotificationEvent.OWNER_DOCUMENT_EXPIRING,
      subject: 'Document Expiring',
      body: [
        '📄 Document Expiring Soon',
        '',
        `Document:\n${str(payload.documentName)}`,
        '',
        `Expires on:\n${str(payload.expiresOn)}`,
        '',
        'Please renew to keep your venue active.',
      ].join('\n'),
      buttons: openUrl ? [{ id: 'open', label: 'Open', url: openUrl }] : undefined,
    };
  },
};

export const ownerCancellationTemplate: TemplateDefinition = {
  event: NotificationEvent.BOOKING_CANCELLED,
  name: 'Owner — Booking Cancelled',
  description: 'Notify owner of cancellation',
  variables: ['bookingNumber', 'customerName', 'eventDate', 'reason', 'openUrl'],
  render(payload): RenderedNotification {
    const openUrl = resolveOpenUrl(payload);
    return {
      event: NotificationEvent.BOOKING_CANCELLED,
      subject: 'Booking Cancelled',
      body: [
        '❌ Booking Cancelled',
        '',
        `Booking:\n${str(payload.bookingNumber)}`,
        '',
        `Customer:\n${str(payload.customerName)}`,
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

export function renderOwnerNewLead(
  payload: NotificationPayload,
  recipient: NotificationRecipient,
): RenderedNotification {
  return ownerNewLeadTemplate.render(payload, recipient);
}
