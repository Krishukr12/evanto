import {
  NotificationEvent,
  type NotificationPayload,
  type NotificationRecipient,
  type RenderedNotification,
  type TemplateDefinition,
} from '../types/notification.types';
import { formatEventLabel, formatInr } from '../services/phone.util';
import { resolveOpenUrl } from '../services/links';

function str(v: unknown, fallback = '—'): string {
  if (v == null || v === '') return fallback;
  return String(v);
}

export const leadCreatedTemplate: TemplateDefinition = {
  event: NotificationEvent.LEAD_CREATED,
  name: 'Lead Created',
  description: 'Notify all active lead executives of a new concierge lead',
  variables: [
    'customerName',
    'customerPhone',
    'city',
    'budget',
    'guests',
    'eventType',
    'eventDate',
    'venueName',
    'phoneVerified',
    'leadNumber',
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
      '✨ *New Lead — Evanto*',
      '',
      `📌 *Lead:* ${str(payload.leadNumber)}`,
      `👤 *Customer:* ${str(payload.customerName)}`,
    ];
    if (payload.customerPhone) {
      lines.push(`📱 *Phone:* +91 ${str(payload.customerPhone)}`);
    }
    if (verified) lines.push(`🔐 *Phone status:* ${verified}`);
    lines.push(
      `🏙 *City:* ${str(payload.city)}`,
      `🎉 *Event:* ${formatEventLabel(str(payload.eventType, ''))}`,
    );
    if (payload.eventDate) lines.push(`📅 *Date:* ${str(payload.eventDate)}`);
    lines.push(
      `👥 *Guests:* ${str(payload.guests)}`,
      `💰 *Budget:* ${formatInr(payload.budget as number | string | null | undefined)}`,
    );
    if (payload.venueName) lines.push(`🏛 *Venue:* ${str(payload.venueName)}`);
    lines.push('', 'Open the lead in Lead Portal to claim & follow up.');
    return {
      event: NotificationEvent.LEAD_CREATED,
      subject: 'New Lead Received',
      body: lines.join('\n'),
      buttons: openUrl ? [{ id: 'open_lead', label: 'Open Lead', url: openUrl }] : undefined,
    };
  },
};

export function renderLeadCreated(
  payload: NotificationPayload,
  recipient: NotificationRecipient,
): RenderedNotification {
  return leadCreatedTemplate.render(payload, recipient);
}
