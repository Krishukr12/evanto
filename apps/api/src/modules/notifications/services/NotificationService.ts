import { v4 as uuidv4 } from 'uuid';
import dayjs from 'dayjs';
import { config } from '../../../config';
import { logger } from '../../../lib/logger';
import {
  getWhatsAppProvider,
  getWhatsAppProviderName,
} from '../providers';
import { renderTemplate, listTemplates } from '../templates';
import { normalizePhone } from './phone.util';
import {
  enqueueNotification,
  getNotificationQueueStats,
} from '../queue/notification.queue';
import {
  NotificationEvent,
  type NotificationChannel,
  type NotificationLogEntry,
  type NotificationPayload,
  type RenderedNotification,
  type SendNotificationInput,
} from '../types/notification.types';

/**
 * Outbound multi-channel notification orchestrator.
 * Business modules call `send()` — never Baileys / Meta directly.
 */
export class NotificationService {
  private recentLogs: NotificationLogEntry[] = [];

  isEnabled(): boolean {
    return config.notifications.enabled;
  }

  getProviderStatus() {
    return getWhatsAppProvider().getStatus();
  }

  listTemplates() {
    return listTemplates();
  }

  preview(input: {
    event: NotificationEvent | string;
    recipient?: { name?: string | null; phone?: string | null };
    payload?: NotificationPayload;
    messageOverride?: string;
  }): RenderedNotification {
    const recipient = input.recipient || {};
    if (input.messageOverride?.trim()) {
      return {
        event: input.event,
        subject: String(input.payload?.subject || input.event),
        body: input.messageOverride.trim(),
        buttons: input.payload?.openUrl
          ? [{ id: 'open', label: 'Open', url: String(input.payload.openUrl) }]
          : undefined,
      };
    }
    return renderTemplate(input.event, input.payload || {}, recipient);
  }

  /**
   * Queue an outbound notification. Never blocks business flows on WhatsApp.
   */
  async send(input: SendNotificationInput): Promise<{
    accepted: boolean;
    jobId?: string;
    skipped?: boolean;
    reason?: string;
    queued?: boolean;
  }> {
    const channel: NotificationChannel = input.channel || 'whatsapp';
    const id = uuidv4();
    const timestamp = dayjs().toISOString();

    if (!this.isEnabled()) {
      this.pushLog({
        id,
        recipient: input.recipient.phone || 'n/a',
        event: String(input.event),
        provider: getWhatsAppProviderName(),
        channel,
        status: 'skipped',
        timestamp,
        error: 'NOTIFICATION_ENABLED=false',
        conciergeLeadId: input.conciergeLeadId,
      });
      return { accepted: false, skipped: true, reason: 'Notifications disabled' };
    }

    if (
      channel === 'whatsapp' &&
      getWhatsAppProviderName() === 'baileys' &&
      !config.notifications.baileysEnabled
    ) {
      this.pushLog({
        id,
        recipient: input.recipient.phone || 'n/a',
        event: String(input.event),
        provider: 'baileys',
        channel,
        status: 'skipped',
        timestamp,
        error: 'WHATSAPP_BAILEYS_ENABLED=false',
        conciergeLeadId: input.conciergeLeadId,
      });
      return {
        accepted: false,
        skipped: true,
        reason: 'Baileys WhatsApp integration disabled',
      };
    }

    if (channel !== 'whatsapp') {
      return {
        accepted: false,
        skipped: true,
        reason: `Channel "${channel}" is not implemented yet — add a provider`,
      };
    }

    const toPhone = normalizePhone(input.recipient.phone);
    if (!toPhone) {
      this.pushLog({
        id,
        recipient: String(input.recipient.phone || ''),
        event: String(input.event),
        provider: getWhatsAppProviderName(),
        channel,
        status: 'skipped',
        timestamp,
        error: 'Invalid or missing phone',
        conciergeLeadId: input.conciergeLeadId,
      });
      return { accepted: false, skipped: true, reason: 'Invalid or missing phone number' };
    }

    const rendered = this.preview({
      event: input.event,
      recipient: input.recipient,
      payload: input.payload,
      messageOverride: input.messageOverride,
    });

    const provider = getWhatsAppProviderName();
    const jobPayload = {
      id,
      event: input.event,
      channel,
      recipient: input.recipient,
      toPhone,
      rendered,
      payload: input.payload,
      conciergeLeadId: input.conciergeLeadId,
      actorId: input.actorId,
      provider,
      delayMs: input.delayMs,
      dedupeKey: input.dedupeKey,
    };

    const enqueued = await enqueueNotification(jobPayload);

    if (!enqueued.queued && enqueued.fallback) {
      // Redis down — attempt inline send so local testing still works
      try {
        const { getWhatsAppProvider } = await import('../providers');
        const result = await getWhatsAppProvider().sendMessage(toPhone, rendered);
        if (!result.success) throw new Error(result.error || 'Send failed');
        this.pushLog({
          id,
          recipient: toPhone,
          event: String(input.event),
          provider,
          channel,
          status: 'sent',
          timestamp,
          providerMessageId: result.providerMessageId,
          conciergeLeadId: input.conciergeLeadId,
        });
        return { accepted: true, jobId: id, queued: false };
      } catch (err) {
        const error = err instanceof Error ? err.message : 'Inline send failed';
        this.pushLog({
          id,
          recipient: toPhone,
          event: String(input.event),
          provider,
          channel,
          status: 'failed',
          timestamp,
          error,
          conciergeLeadId: input.conciergeLeadId,
        });
        logger.error(`[notifications] inline send failed: ${error}`);
        return { accepted: false, jobId: id, reason: error };
      }
    }

    this.pushLog({
      id,
      recipient: toPhone,
      event: String(input.event),
      provider,
      channel,
      status: 'queued',
      timestamp,
      conciergeLeadId: input.conciergeLeadId,
    });

    return { accepted: true, jobId: id, queued: true };
  }

  async sendMany(
    inputs: SendNotificationInput[],
  ): Promise<Array<Awaited<ReturnType<NotificationService['send']>>>> {
    return Promise.all(inputs.map((input) => this.send(input)));
  }

  async getQueueStats() {
    return getNotificationQueueStats();
  }

  getRecentLogs(limit = 50) {
    return this.recentLogs.slice(0, limit);
  }

  private pushLog(entry: NotificationLogEntry) {
    this.recentLogs.unshift(entry);
    if (this.recentLogs.length > 200) this.recentLogs.length = 200;
  }
}

/** Singleton used by business modules — import this, not Baileys. */
export const outboundNotificationService = new NotificationService();
