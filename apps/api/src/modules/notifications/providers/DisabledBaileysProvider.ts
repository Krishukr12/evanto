import type {
  ProviderConnectionStatus,
  ProviderSendResult,
  RenderedNotification,
} from '../types/notification.types';
import type { WhatsAppProvider } from './WhatsAppProvider';

/**
 * No-op stand-in when WHATSAPP_BAILEYS_ENABLED is not true.
 * Never touches Baileys SDK, session files, or WhatsApp Web.
 */
export class DisabledBaileysProvider implements WhatsAppProvider {
  readonly name = 'baileys' as const;

  async connect(): Promise<void> {
    /* no-op */
  }

  async disconnect(): Promise<void> {
    /* no-op */
  }

  async logout(): Promise<void> {
    /* no-op */
  }

  async reconnect(): Promise<void> {
    /* no-op */
  }

  getStatus(): ProviderConnectionStatus {
    return {
      provider: 'baileys',
      connected: false,
      status: 'disabled',
      qr: null,
      qrImagePath: null,
      phoneNumber: null,
      lastError: 'WHATSAPP_BAILEYS_ENABLED=false',
    };
  }

  async sendMessage(
    _toPhone: string,
    _message: RenderedNotification,
  ): Promise<ProviderSendResult> {
    return {
      success: false,
      error: 'Baileys WhatsApp integration is disabled (WHATSAPP_BAILEYS_ENABLED=false)',
    };
  }
}
