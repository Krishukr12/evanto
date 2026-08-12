/**
 * Provider-agnostic notification types.
 * Business modules must only depend on these — never on Baileys/Meta SDKs.
 */

export enum NotificationEvent {
  LEAD_CREATED = 'LEAD_CREATED',
  LEAD_ASSIGNED = 'LEAD_ASSIGNED',
  LEAD_REASSIGNED = 'LEAD_REASSIGNED',
  LEAD_ESCALATED = 'LEAD_ESCALATED',
  LEAD_FOLLOWUP = 'LEAD_FOLLOWUP',
  BOOKING_CREATED = 'BOOKING_CREATED',
  BOOKING_CONFIRMED = 'BOOKING_CONFIRMED',
  BOOKING_CANCELLED = 'BOOKING_CANCELLED',
  PAYMENT_RECEIVED = 'PAYMENT_RECEIVED',
  PAYMENT_FAILED = 'PAYMENT_FAILED',
  REFUND_INITIATED = 'REFUND_INITIATED',
  REFUND_COMPLETED = 'REFUND_COMPLETED',
  VENUE_RECOMMENDED = 'VENUE_RECOMMENDED',
  OWNER_NEW_LEAD = 'OWNER_NEW_LEAD',
  OWNER_BOOKING_CONFIRMED = 'OWNER_BOOKING_CONFIRMED',
  OWNER_PAYMENT_RECEIVED = 'OWNER_PAYMENT_RECEIVED',
  OWNER_DOCUMENT_EXPIRING = 'OWNER_DOCUMENT_EXPIRING',
  ADMIN_NEW_OWNER = 'ADMIN_NEW_OWNER',
  ADMIN_HIGH_VALUE_BOOKING = 'ADMIN_HIGH_VALUE_BOOKING',
  ADMIN_PAYMENT_FAILURE = 'ADMIN_PAYMENT_FAILURE',
  ADMIN_LARGE_REFUND = 'ADMIN_LARGE_REFUND',
  ADMIN_OWNER_VERIFICATION_PENDING = 'ADMIN_OWNER_VERIFICATION_PENDING',
  CUSTOM = 'CUSTOM',
}

export type NotificationChannel = 'whatsapp' | 'email' | 'sms' | 'push';

export type WhatsAppProviderName = 'baileys' | 'meta';

export type NotificationRecipient = {
  /** E.164 or local number — normalized by the service. */
  phone?: string | null;
  /** Display name for templates. */
  name?: string | null;
  /** Optional user id for logging / preference lookup. */
  userId?: string | null;
  email?: string | null;
};

export type NotificationLinkRefs = {
  leadId?: string;
  bookingId?: string;
  venueId?: string;
  businessId?: string;
  customerId?: string;
  paymentId?: string;
  /** Absolute or path URLs already resolved by the caller. */
  openUrl?: string;
  venueUrls?: Array<{ name: string; url: string }>;
};

export type NotificationPayload = Record<string, unknown> & NotificationLinkRefs;

export type SendNotificationInput = {
  event: NotificationEvent | string;
  recipient: NotificationRecipient;
  payload?: NotificationPayload;
  channel?: NotificationChannel;
  /** Override rendered body (e.g. executive-edited preview). */
  messageOverride?: string;
  /** Correlate to ConciergeLead for communication logging. */
  conciergeLeadId?: string;
  /** Actor who triggered the send (manual UI). */
  actorId?: string;
  /** Idempotency / dedupe key for the queue. */
  dedupeKey?: string;
  /** Delay before processing (ms). */
  delayMs?: number;
};

export type RenderedNotification = {
  event: NotificationEvent | string;
  body: string;
  /** Optional subject for email / Meta template name. */
  subject?: string;
  /** Buttons / CTA labels (Meta interactive; Baileys embeds as URLs). */
  buttons?: Array<{ id: string; label: string; url?: string }>;
};

export type ProviderSendResult = {
  success: boolean;
  providerMessageId?: string;
  error?: string;
  raw?: unknown;
};

export type ProviderConnectionStatus = {
  provider: WhatsAppProviderName;
  connected: boolean;
  status: 'disabled' | 'connecting' | 'qr' | 'connected' | 'disconnected' | 'error';
  qr?: string | null;
  /** Absolute path to qr.png when status is qr (local/dev convenience). */
  qrImagePath?: string | null;
  phoneNumber?: string | null;
  lastError?: string | null;
  sessionPath?: string;
};

export type NotificationJobData = {
  id: string;
  event: NotificationEvent | string;
  channel: NotificationChannel;
  recipient: NotificationRecipient;
  /** Normalized phone digits for WhatsApp (country code + number, no +). */
  toPhone: string;
  rendered: RenderedNotification;
  payload?: NotificationPayload;
  conciergeLeadId?: string;
  actorId?: string;
  provider: WhatsAppProviderName;
  enqueuedAt: string;
};

export type NotificationLogEntry = {
  id: string;
  recipient: string;
  event: string;
  provider: string;
  channel: NotificationChannel;
  status: 'queued' | 'sent' | 'failed' | 'skipped';
  timestamp: string;
  error?: string;
  providerMessageId?: string;
  conciergeLeadId?: string;
};

export type TemplateDefinition = {
  event: NotificationEvent;
  name: string;
  description: string;
  /** Human-editable variables expected in payload. */
  variables: string[];
  render: (payload: NotificationPayload, recipient: NotificationRecipient) => RenderedNotification;
};
