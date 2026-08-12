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

export const leadAssignedTemplate: TemplateDefinition = {
  event: NotificationEvent.LEAD_ASSIGNED,
  name: 'Lead Assigned',
  description: 'Notify the assigned executive',
  variables: ['customerName', 'priority', 'budget', 'eventDate', 'leadNumber', 'openUrl'],
  render(payload): RenderedNotification {
    const openUrl = resolveOpenUrl(payload);
    return {
      event: NotificationEvent.LEAD_ASSIGNED,
      subject: 'New Lead Assigned',
      body: [
        'New Lead Assigned',
        '',
        `Priority:\n${str(payload.priority, 'Normal')}`,
        '',
        `Budget:\n${formatInr(payload.budget as number | string | null | undefined)}`,
        '',
        `Customer Name:\n${str(payload.customerName)}`,
        '',
        `Event Date:\n${str(payload.eventDate)}`,
      ].join('\n'),
      buttons: openUrl ? [{ id: 'open_lead', label: 'Open Lead', url: openUrl }] : undefined,
    };
  },
};

export const leadReassignedTemplate: TemplateDefinition = {
  event: NotificationEvent.LEAD_REASSIGNED,
  name: 'Lead Reassigned',
  description: 'Notify the new assignee after reassignment',
  variables: ['customerName', 'leadNumber', 'openUrl'],
  render(payload): RenderedNotification {
    const openUrl = resolveOpenUrl(payload);
    return {
      event: NotificationEvent.LEAD_REASSIGNED,
      subject: 'Lead Reassigned',
      body: [
        'Lead Reassigned to You',
        '',
        `Customer:\n${str(payload.customerName)}`,
        '',
        `Lead:\n${str(payload.leadNumber)}`,
      ].join('\n'),
      buttons: openUrl ? [{ id: 'open_lead', label: 'Open Lead', url: openUrl }] : undefined,
    };
  },
};

export const leadFollowUpTemplate: TemplateDefinition = {
  event: NotificationEvent.LEAD_FOLLOWUP,
  name: 'Lead Follow-up Reminder',
  description: 'Reminder when no action taken within SLA window',
  variables: ['customerName', 'leadNumber', 'minutesWaiting', 'openUrl'],
  render(payload): RenderedNotification {
    const openUrl = resolveOpenUrl(payload);
    return {
      event: NotificationEvent.LEAD_FOLLOWUP,
      subject: 'Lead Follow-up Reminder',
      body: [
        '⏰ Lead Follow-up Reminder',
        '',
        `Lead ${str(payload.leadNumber)} for ${str(payload.customerName)} has had no action for ${str(payload.minutesWaiting)} minutes.`,
        '',
        'Please contact the customer or update the lead status.',
      ].join('\n'),
      buttons: openUrl ? [{ id: 'open_lead', label: 'Open Lead', url: openUrl }] : undefined,
    };
  },
};

export const leadEscalatedTemplate: TemplateDefinition = {
  event: NotificationEvent.LEAD_ESCALATED,
  name: 'Lead Escalated',
  description: 'Escalate untouched lead to sales manager / admin',
  variables: ['customerName', 'leadNumber', 'assigneeName', 'minutesWaiting', 'openUrl'],
  render(payload): RenderedNotification {
    const openUrl = resolveOpenUrl(payload);
    return {
      event: NotificationEvent.LEAD_ESCALATED,
      subject: 'Lead Escalation',
      body: [
        '🚨 Lead Escalation',
        '',
        `Lead ${str(payload.leadNumber)} (${str(payload.customerName)}) is untouched after ${str(payload.minutesWaiting)} minutes.`,
        '',
        `Assignee:\n${str(payload.assigneeName, 'Unassigned')}`,
        '',
        'Please intervene.',
      ].join('\n'),
      buttons: openUrl ? [{ id: 'open_lead', label: 'Open Lead', url: openUrl }] : undefined,
    };
  },
};

export function renderLeadAssigned(
  payload: NotificationPayload,
  recipient: NotificationRecipient,
): RenderedNotification {
  return leadAssignedTemplate.render(payload, recipient);
}
