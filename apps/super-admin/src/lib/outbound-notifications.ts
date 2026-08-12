import { api } from '@/lib/api';

export type OutboundTemplate = {
  event: string;
  name: string;
  description: string;
  variables: string[];
};

export type OutboundPreview = {
  event: string;
  subject?: string;
  body: string;
  buttons?: Array<{ id: string; label: string; url?: string }>;
};

export async function fetchOutboundTemplates() {
  return api.requestData<OutboundTemplate[]>('/outbound-notifications/templates');
}

export async function previewOutboundNotification(payload: {
  event: string;
  name?: string;
  phone?: string;
  payload?: Record<string, unknown>;
  messageOverride?: string;
}) {
  return api.requestData<OutboundPreview>('/outbound-notifications/preview', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function sendLeadWhatsApp(
  leadId: string,
  payload: {
    event?: string;
    phone?: string;
    messageOverride?: string;
    payload?: Record<string, unknown>;
  },
) {
  return api.requestData<{ accepted: boolean; jobId?: string; queued?: boolean }>(
    `/outbound-notifications/leads/${leadId}/send`,
    { method: 'POST', body: JSON.stringify(payload) },
  );
}

export async function sendLeadRecommendationWhatsApp(
  leadId: string,
  payload: {
    phone?: string;
    recommendationIds?: string[];
    optionalMessage?: string;
  },
) {
  return api.requestData<{ accepted: boolean; jobId?: string; queued?: boolean }>(
    `/outbound-notifications/leads/${leadId}/recommendation`,
    { method: 'POST', body: JSON.stringify(payload) },
  );
}
