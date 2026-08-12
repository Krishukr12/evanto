import {
  NotificationEvent,
  type NotificationPayload,
  type NotificationRecipient,
  type RenderedNotification,
  type TemplateDefinition,
} from '../types/notification.types';

function str(v: unknown, fallback = '—'): string {
  if (v == null || v === '') return fallback;
  return String(v);
}

export const recommendationTemplate: TemplateDefinition = {
  event: NotificationEvent.VENUE_RECOMMENDED,
  name: 'Venue Recommendation',
  description: 'Send recommended venues to the customer via WhatsApp',
  variables: ['customerName', 'venues', 'optionalMessage', 'openUrl'],
  render(payload, recipient): RenderedNotification {
    const name = recipient.name || str(payload.customerName, 'there');
    const venues = Array.isArray(payload.venueUrls)
      ? (payload.venueUrls as Array<{ name: string; url: string }>)
      : [];

    const venueLines =
      venues.length > 0
        ? venues.flatMap((v, i) => [`Venue ${i + 1}: ${v.name}`, v.url, ''])
        : [str(payload.venuesList, 'No venues listed.'), ''];

    const optional =
      typeof payload.optionalMessage === 'string' && payload.optionalMessage.trim()
        ? ['', payload.optionalMessage.trim(), '']
        : [];

    return {
      event: NotificationEvent.VENUE_RECOMMENDED,
      subject: 'Venue Recommendations',
      body: [
        `Hello ${name},`,
        '',
        'Based on your requirements, here are our recommended venues.',
        '',
        ...venueLines,
        ...optional,
        'Click below to view complete details.',
      ]
        .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
        .join('\n')
        .trim(),
      buttons: venues.slice(0, 3).map((v, i) => ({
        id: `venue_${i}`,
        label: v.name.slice(0, 20),
        url: v.url,
      })),
    };
  },
};

export function renderRecommendation(
  payload: NotificationPayload,
  recipient: NotificationRecipient,
): RenderedNotification {
  return recommendationTemplate.render(payload, recipient);
}
