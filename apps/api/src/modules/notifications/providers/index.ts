import fs from 'fs';
import { config } from '../../../config';
import type {
  ProviderConnectionStatus,
  WhatsAppProviderName,
} from '../types/notification.types';
import type { WhatsAppProvider } from './WhatsAppProvider';
import { DisabledBaileysProvider } from './DisabledBaileysProvider';
import { MetaProvider } from './MetaProvider';

let providerInstance: WhatsAppProvider | null = null;

export function getWhatsAppProviderName(): WhatsAppProviderName {
  return config.notifications.whatsappProvider === 'meta' ? 'meta' : 'baileys';
}

function isBaileysSelected(): boolean {
  return getWhatsAppProviderName() === 'baileys';
}

/** True only when Baileys is the configured provider and the feature flag is on. */
export function isBaileysRuntimeEnabled(): boolean {
  return isBaileysSelected() && config.notifications.baileysEnabled;
}

/**
 * Singleton factory — swap providers with WHATSAPP_PROVIDER env only.
 * All outbound WhatsApp notifications use this single linked session.
 * When Baileys is selected but WHATSAPP_BAILEYS_ENABLED≠true, returns a no-op stub
 * (never constructs BaileysProvider / never touches session files).
 */
export function getWhatsAppProvider(): WhatsAppProvider {
  if (providerInstance) return providerInstance;

  if (isBaileysSelected() && !config.notifications.baileysEnabled) {
    providerInstance = new DisabledBaileysProvider();
    return providerInstance;
  }

  if (isBaileysSelected()) {
    // Lazy-load so disabled mode never evaluates BaileysProvider module side effects.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { BaileysProvider } = require('./BaileysProvider') as typeof import('./BaileysProvider');
    providerInstance = new BaileysProvider();
    return providerInstance;
  }

  providerInstance = new MetaProvider();
  return providerInstance;
}

export async function initWhatsAppProvider(): Promise<WhatsAppProvider | null> {
  if (!config.notifications.enabled) return null;

  if (isBaileysSelected() && !config.notifications.baileysEnabled) {
    return null;
  }

  const provider = getWhatsAppProvider();
  await provider.connect();
  return provider;
}

export async function shutdownWhatsAppProvider(): Promise<void> {
  if (!providerInstance) return;
  await providerInstance.disconnect();
  providerInstance = null;
}

/** Clear session and start a fresh QR cycle (Baileys). */
export async function logoutWhatsAppProvider(): Promise<ProviderConnectionStatus> {
  if (!isBaileysRuntimeEnabled()) {
    return getWhatsAppStatusWithQr();
  }
  const provider = getWhatsAppProvider();
  if (provider.logout) await provider.logout();
  else await provider.disconnect();
  providerInstance = null;
  const next = getWhatsAppProvider();
  await next.connect();
  return next.getStatus();
}

/** Force reconnect without wiping session (refresh QR if needed). */
export async function reconnectWhatsAppProvider(): Promise<ProviderConnectionStatus> {
  if (!isBaileysRuntimeEnabled()) {
    return getWhatsAppStatusWithQr();
  }
  const provider = getWhatsAppProvider();
  if (provider.reconnect) await provider.reconnect();
  else {
    await provider.disconnect();
    await provider.connect();
  }
  return provider.getStatus();
}

export function getWhatsAppStatusWithQr(): ProviderConnectionStatus & {
  qrPngBase64: string | null;
  enabled: boolean;
  baileysEnabled: boolean;
} {
  const status = getWhatsAppProvider().getStatus();
  let qrPngBase64: string | null = null;
  if (
    isBaileysRuntimeEnabled() &&
    status.qrImagePath &&
    fs.existsSync(status.qrImagePath)
  ) {
    qrPngBase64 = fs.readFileSync(status.qrImagePath).toString('base64');
  }
  return {
    ...status,
    qrPngBase64,
    enabled: config.notifications.enabled && isBaileysRuntimeEnabled(),
    baileysEnabled: config.notifications.baileysEnabled,
  };
}

export { BaileysProvider } from './BaileysProvider';
export { MetaProvider } from './MetaProvider';
export { DisabledBaileysProvider } from './DisabledBaileysProvider';
export type { WhatsAppProvider } from './WhatsAppProvider';
