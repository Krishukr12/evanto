import {
  NotificationEvent,
  type NotificationPayload,
  type NotificationRecipient,
  type RenderedNotification,
  type TemplateDefinition,
} from '../types/notification.types';
import { leadCreatedTemplate } from './leadCreated';
import {
  leadAssignedTemplate,
  leadEscalatedTemplate,
  leadFollowUpTemplate,
  leadReassignedTemplate,
} from './leadAssigned';
import {
  bookingCancelledTemplate,
  bookingConfirmedTemplate,
  bookingCreatedTemplate,
} from './bookingConfirmed';
import {
  ownerBookingConfirmedTemplate,
  ownerDocumentExpiringTemplate,
  ownerNewLeadTemplate,
  ownerPaymentReceivedTemplate,
} from './ownerNotification';
import { recommendationTemplate } from './recommendation';
import {
  adminHighValueBookingTemplate,
  adminLargeRefundTemplate,
  adminNewOwnerTemplate,
  adminOwnerVerificationTemplate,
  adminPaymentFailureTemplate,
  paymentFailedTemplate,
  paymentReceivedTemplate,
  refundCompletedTemplate,
  refundInitiatedTemplate,
} from './payment';

const registry: TemplateDefinition[] = [
  leadCreatedTemplate,
  leadAssignedTemplate,
  leadReassignedTemplate,
  leadFollowUpTemplate,
  leadEscalatedTemplate,
  bookingCreatedTemplate,
  bookingConfirmedTemplate,
  bookingCancelledTemplate,
  paymentReceivedTemplate,
  paymentFailedTemplate,
  refundInitiatedTemplate,
  refundCompletedTemplate,
  recommendationTemplate,
  ownerNewLeadTemplate,
  ownerBookingConfirmedTemplate,
  ownerPaymentReceivedTemplate,
  ownerDocumentExpiringTemplate,
  adminNewOwnerTemplate,
  adminHighValueBookingTemplate,
  adminPaymentFailureTemplate,
  adminLargeRefundTemplate,
  adminOwnerVerificationTemplate,
];

const byEvent = new Map<string, TemplateDefinition>(
  registry.map((t) => [t.event, t]),
);

export function listTemplates(): Array<{
  event: string;
  name: string;
  description: string;
  variables: string[];
}> {
  return registry.map((t) => ({
    event: t.event,
    name: t.name,
    description: t.description,
    variables: t.variables,
  }));
}

export function getTemplate(event: NotificationEvent | string): TemplateDefinition | null {
  return byEvent.get(String(event)) || null;
}

export function renderTemplate(
  event: NotificationEvent | string,
  payload: NotificationPayload,
  recipient: NotificationRecipient,
): RenderedNotification {
  if (event === NotificationEvent.CUSTOM || event === 'CUSTOM') {
    const body =
      typeof payload.message === 'string' && payload.message.trim()
        ? payload.message.trim()
        : '—';
    return {
      event: NotificationEvent.CUSTOM,
      subject: typeof payload.subject === 'string' ? payload.subject : 'Message',
      body,
      buttons: payload.openUrl
        ? [{ id: 'open', label: 'Open', url: String(payload.openUrl) }]
        : undefined,
    };
  }

  const template = getTemplate(event);
  if (!template) {
    const body =
      typeof payload.message === 'string'
        ? payload.message
        : `Notification: ${String(event)}`;
    return { event, body, subject: String(event) };
  }
  return template.render(payload, recipient);
}

export { recommendationTemplate };
