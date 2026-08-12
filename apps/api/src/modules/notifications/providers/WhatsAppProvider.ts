import type {
  ProviderConnectionStatus,
  ProviderSendResult,
  RenderedNotification,
  WhatsAppProviderName,
} from '../types/notification.types';

/**
 * Provider-agnostic WhatsApp transport contract.
 * Business logic must never import Baileys or Meta SDKs — only this interface.
 */
export interface WhatsAppProvider {
  readonly name: WhatsAppProviderName;

  /** Establish session / start listening. Idempotent. */
  connect(): Promise<void>;

  /** Graceful shutdown — must persist session credentials. */
  disconnect(): Promise<void>;

  /**
   * Log out and wipe local session so a new QR can be scanned.
   * Optional for providers that manage auth externally (e.g. Meta).
   */
  logout?(): Promise<void>;

  /** Force a fresh connection cycle (useful to regenerate QR). */
  reconnect?(): Promise<void>;

  getStatus(): ProviderConnectionStatus;

  /**
   * Send a rendered message to a phone number.
   * @param toPhone Digits only with country code (no +), e.g. 9198xxxxxxxx
   */
  sendMessage(toPhone: string, message: RenderedNotification): Promise<ProviderSendResult>;
}
