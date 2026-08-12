import type {
  ProviderConnectionStatus,
  ProviderSendResult,
  RenderedNotification,
} from '../types/notification.types';
import type { WhatsAppProvider } from './WhatsAppProvider';
import { logger } from '../../../lib/logger';

/**
 * Stub for Meta Cloud API.
 * Switch via WHATSAPP_PROVIDER=meta once credentials + templates are configured.
 * Business modules must not change when this is implemented.
 */
export class MetaProvider implements WhatsAppProvider {
  readonly name = 'meta' as const;
  private lastError: string | null =
    'Meta Cloud API provider is not configured. Set WHATSAPP_PROVIDER=baileys for local testing.';

  async connect(): Promise<void> {
    logger.warn(
      '[WhatsApp:meta] MetaProvider is a stub — implement Graph API send + webhooks before production use',
    );
  }

  async disconnect(): Promise<void> {
    // no-op
  }

  async logout(): Promise<void> {
    this.lastError =
      'Meta Cloud API provider is not configured. Set WHATSAPP_PROVIDER=baileys for local testing.';
  }

  async reconnect(): Promise<void> {
    await this.connect();
  }

  getStatus(): ProviderConnectionStatus {
    return {
      provider: 'meta',
      connected: false,
      status: 'error',
      lastError: this.lastError,
    };
  }

  async sendMessage(
    toPhone: string,
    message: RenderedNotification,
  ): Promise<ProviderSendResult> {
    void toPhone;
    void message;
    const error =
      'MetaProvider not implemented. Use WHATSAPP_PROVIDER=baileys for development.';
    logger.error(`[WhatsApp:meta] ${error}`);
    return { success: false, error };
  }
}
