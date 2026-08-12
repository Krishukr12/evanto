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

export const paymentReceivedTemplate: TemplateDefinition = {
  event: NotificationEvent.PAYMENT_RECEIVED,
  name: 'Payment Success',
  description: 'Notify customer of successful payment',
  variables: ['amount', 'bookingNumber', 'openUrl'],
  render(payload, recipient): RenderedNotification {
    const openUrl = resolveOpenUrl(payload);
    const name = recipient.name || str(payload.customerName, 'there');
    return {
      event: NotificationEvent.PAYMENT_RECEIVED,
      subject: 'Payment Successful',
      body: [
        `Hello ${name},`,
        '',
        'Payment successful.',
        '',
        `Amount:\n${formatInr(payload.amount as number | string | null | undefined)}`,
        '',
        `Booking:\n${str(payload.bookingNumber)}`,
      ].join('\n'),
      buttons: openUrl
        ? [{ id: 'view_booking', label: 'View Booking', url: openUrl }]
        : undefined,
    };
  },
};

export const paymentFailedTemplate: TemplateDefinition = {
  event: NotificationEvent.PAYMENT_FAILED,
  name: 'Payment Failed',
  description: 'Notify of failed payment',
  variables: ['amount', 'bookingNumber', 'reason', 'openUrl'],
  render(payload): RenderedNotification {
    const openUrl = resolveOpenUrl(payload);
    return {
      event: NotificationEvent.PAYMENT_FAILED,
      subject: 'Payment Failed',
      body: [
        'Payment Failed',
        '',
        `Amount:\n${formatInr(payload.amount as number | string | null | undefined)}`,
        '',
        `Booking:\n${str(payload.bookingNumber)}`,
        '',
        `Reason:\n${str(payload.reason, 'Unknown')}`,
      ].join('\n'),
      buttons: openUrl
        ? [{ id: 'view_booking', label: 'View Booking', url: openUrl }]
        : undefined,
    };
  },
};

export const refundInitiatedTemplate: TemplateDefinition = {
  event: NotificationEvent.REFUND_INITIATED,
  name: 'Refund Initiated',
  description: 'Notify when a refund is initiated',
  variables: ['amount', 'bookingNumber', 'openUrl'],
  render(payload, recipient): RenderedNotification {
    const openUrl = resolveOpenUrl(payload);
    const name = recipient.name || str(payload.customerName, 'there');
    return {
      event: NotificationEvent.REFUND_INITIATED,
      subject: 'Refund Initiated',
      body: [
        `Hello ${name},`,
        '',
        'Your refund has been initiated.',
        '',
        `Amount:\n${formatInr(payload.amount as number | string | null | undefined)}`,
        '',
        `Booking:\n${str(payload.bookingNumber)}`,
        '',
        'It may take a few business days to reflect in your account.',
      ].join('\n'),
      buttons: openUrl
        ? [{ id: 'view_booking', label: 'View Booking', url: openUrl }]
        : undefined,
    };
  },
};

export const refundCompletedTemplate: TemplateDefinition = {
  event: NotificationEvent.REFUND_COMPLETED,
  name: 'Refund Completed',
  description: 'Notify when a refund is completed',
  variables: ['amount', 'bookingNumber', 'openUrl'],
  render(payload, recipient): RenderedNotification {
    const openUrl = resolveOpenUrl(payload);
    const name = recipient.name || str(payload.customerName, 'there');
    return {
      event: NotificationEvent.REFUND_COMPLETED,
      subject: 'Refund Completed',
      body: [
        `Hello ${name},`,
        '',
        'Your refund has been completed.',
        '',
        `Amount:\n${formatInr(payload.amount as number | string | null | undefined)}`,
        '',
        `Booking:\n${str(payload.bookingNumber)}`,
      ].join('\n'),
      buttons: openUrl
        ? [{ id: 'view_booking', label: 'View Booking', url: openUrl }]
        : undefined,
    };
  },
};

export const adminHighValueBookingTemplate: TemplateDefinition = {
  event: NotificationEvent.ADMIN_HIGH_VALUE_BOOKING,
  name: 'Admin — High Value Booking',
  description: 'Alert admins for high-value bookings',
  variables: ['bookingNumber', 'amount', 'venueName', 'customerName', 'openUrl'],
  render(payload): RenderedNotification {
    const openUrl = resolveOpenUrl(payload);
    return {
      event: NotificationEvent.ADMIN_HIGH_VALUE_BOOKING,
      subject: 'High Value Booking',
      body: [
        '🏆 High Value Booking',
        '',
        `Booking:\n${str(payload.bookingNumber)}`,
        '',
        `Venue:\n${str(payload.venueName)}`,
        '',
        `Customer:\n${str(payload.customerName)}`,
        '',
        `Amount:\n${formatInr(payload.amount as number | string | null | undefined)}`,
      ].join('\n'),
      buttons: openUrl ? [{ id: 'open', label: 'Open', url: openUrl }] : undefined,
    };
  },
};

export const adminPaymentFailureTemplate: TemplateDefinition = {
  event: NotificationEvent.ADMIN_PAYMENT_FAILURE,
  name: 'Admin — Payment Failure',
  description: 'Alert admins of payment failures',
  variables: ['bookingNumber', 'amount', 'reason', 'openUrl'],
  render(payload): RenderedNotification {
    const openUrl = resolveOpenUrl(payload);
    return {
      event: NotificationEvent.ADMIN_PAYMENT_FAILURE,
      subject: 'Payment Failure',
      body: [
        '⚠️ Payment Failure',
        '',
        `Booking:\n${str(payload.bookingNumber)}`,
        '',
        `Amount:\n${formatInr(payload.amount as number | string | null | undefined)}`,
        '',
        `Reason:\n${str(payload.reason, 'Unknown')}`,
      ].join('\n'),
      buttons: openUrl ? [{ id: 'open', label: 'Open', url: openUrl }] : undefined,
    };
  },
};

export const adminLargeRefundTemplate: TemplateDefinition = {
  event: NotificationEvent.ADMIN_LARGE_REFUND,
  name: 'Admin — Large Refund',
  description: 'Alert admins of large refunds',
  variables: ['bookingNumber', 'amount', 'openUrl'],
  render(payload): RenderedNotification {
    const openUrl = resolveOpenUrl(payload);
    return {
      event: NotificationEvent.ADMIN_LARGE_REFUND,
      subject: 'Large Refund',
      body: [
        '💸 Large Refund',
        '',
        `Booking:\n${str(payload.bookingNumber)}`,
        '',
        `Amount:\n${formatInr(payload.amount as number | string | null | undefined)}`,
      ].join('\n'),
      buttons: openUrl ? [{ id: 'open', label: 'Open', url: openUrl }] : undefined,
    };
  },
};

export const adminOwnerVerificationTemplate: TemplateDefinition = {
  event: NotificationEvent.ADMIN_OWNER_VERIFICATION_PENDING,
  name: 'Admin — Owner Verification Pending',
  description: 'Alert admins when owner verification is pending',
  variables: ['businessName', 'ownerName', 'openUrl'],
  render(payload): RenderedNotification {
    const openUrl = resolveOpenUrl(payload);
    return {
      event: NotificationEvent.ADMIN_OWNER_VERIFICATION_PENDING,
      subject: 'Owner Verification Pending',
      body: [
        '🔎 Owner Verification Pending',
        '',
        `Business:\n${str(payload.businessName)}`,
        '',
        `Owner:\n${str(payload.ownerName)}`,
      ].join('\n'),
      buttons: openUrl ? [{ id: 'open', label: 'Review', url: openUrl }] : undefined,
    };
  },
};

export const adminNewOwnerTemplate: TemplateDefinition = {
  event: NotificationEvent.ADMIN_NEW_OWNER,
  name: 'Admin — New Owner',
  description: 'Alert admins when a new owner registers',
  variables: ['ownerName', 'businessName', 'openUrl'],
  render(payload): RenderedNotification {
    const openUrl = resolveOpenUrl(payload);
    return {
      event: NotificationEvent.ADMIN_NEW_OWNER,
      subject: 'New Owner Registered',
      body: [
        '👤 New Owner Registered',
        '',
        `Owner:\n${str(payload.ownerName)}`,
        '',
        `Business:\n${str(payload.businessName)}`,
      ].join('\n'),
      buttons: openUrl ? [{ id: 'open', label: 'Open', url: openUrl }] : undefined,
    };
  },
};

export function renderPaymentReceived(
  payload: NotificationPayload,
  recipient: NotificationRecipient,
): RenderedNotification {
  return paymentReceivedTemplate.render(payload, recipient);
}
