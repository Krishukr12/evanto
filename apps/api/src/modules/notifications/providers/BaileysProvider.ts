import fs from 'fs';
import path from 'path';
import QRCode from 'qrcode';
import pino from 'pino';
import { Boom } from '@hapi/boom';
import { config } from '../../../config';
import { logger } from '../../../lib/logger';
import type {
  ProviderConnectionStatus,
  ProviderSendResult,
  RenderedNotification,
} from '../types/notification.types';
import type { WhatsAppProvider } from './WhatsAppProvider';

type BaileysModule = typeof import('@whiskeysockets/baileys');
type WASocket = ReturnType<BaileysModule['makeWASocket']>;

/**
 * Temporary local/dev WhatsApp Web provider via Baileys.
 * Session files live under WHATSAPP_SESSION_PATH and must survive restarts.
 * Do not import this class from business modules — use the provider factory.
 */
export class BaileysProvider implements WhatsAppProvider {
  readonly name = 'baileys' as const;

  private sock: WASocket | null = null;
  private baileys: BaileysModule | null = null;
  private status: ProviderConnectionStatus['status'] = 'disconnected';
  private qr: string | null = null;
  private qrImagePath: string | null = null;
  private phoneNumber: string | null = null;
  private lastError: string | null = null;
  private connecting = false;
  private shouldReconnect = true;
  private connectWatchdog: ReturnType<typeof setTimeout> | null = null;
  private readonly sessionPath: string;

  constructor(sessionPath?: string) {
    this.sessionPath = sessionPath || config.notifications.whatsappSessionPath;
  }

  private async loadBaileys(): Promise<BaileysModule> {
    if (!this.baileys) {
      // Baileys is ESM-only; dynamic import works from CJS/tsx.
      this.baileys = await import('@whiskeysockets/baileys');
    }
    return this.baileys;
  }

  private async persistQr(qr: string) {
    this.qr = qr;
    this.status = 'qr';
    const pngPath = path.join(this.sessionPath, 'qr.png');
    try {
      await QRCode.toFile(pngPath, qr, { width: 420, margin: 2 });
      this.qrImagePath = pngPath;
    } catch (err) {
      this.qrImagePath = null;
      logger.warn(
        `[WhatsApp:baileys] Could not write qr.png: ${
          err instanceof Error ? err.message : 'unknown'
        }`,
      );
    }

    try {
      const ascii = await QRCode.toString(qr, { type: 'terminal', small: true });
      // eslint-disable-next-line no-console
      console.log('\n========== Evanto WhatsApp — scan QR ==========\n');
      // eslint-disable-next-line no-console
      console.log(ascii);
      // eslint-disable-next-line no-console
      console.log('================================================\n');
    } catch (err) {
      logger.warn(
        `[WhatsApp:baileys] QR terminal render failed: ${
          err instanceof Error ? err.message : 'unknown'
        }`,
      );
    }

    logger.info(
      `[WhatsApp:baileys] QR ready — scan with WhatsApp → Linked Devices`,
    );
    if (this.qrImagePath) {
      logger.info(`[WhatsApp:baileys] QR image file: ${this.qrImagePath}`);
    }
    logger.info('[WhatsApp:baileys] Or open http://localhost:4000/api/v1/health/whatsapp/qr.png');
  }

  private clearConnectWatchdog() {
    if (this.connectWatchdog) {
      clearTimeout(this.connectWatchdog);
      this.connectWatchdog = null;
    }
  }

  private armConnectWatchdog() {
    this.clearConnectWatchdog();
    this.connectWatchdog = setTimeout(() => {
      if (this.status === 'connecting' && !this.qr) {
        this.lastError =
          'WhatsApp stuck connecting — check network, then click Refresh QR in Super Admin Settings';
        this.status = 'error';
        logger.warn(`[WhatsApp:baileys] ${this.lastError}`);
      }
    }, 25_000);
  }

  async connect(): Promise<void> {
    if (this.connecting || this.status === 'connected') return;
    this.connecting = true;
    this.shouldReconnect = true;

    try {
      fs.mkdirSync(this.sessionPath, { recursive: true });
      logger.info(`[WhatsApp:baileys] Starting… session=${this.sessionPath}`);
      const baileys = await this.loadBaileys();
      const { state, saveCreds } = await baileys.useMultiFileAuthState(this.sessionPath);

      this.status = 'connecting';
      this.lastError = null;
      this.armConnectWatchdog();

      let version: [number, number, number] | undefined;
      try {
        const latest = await baileys.fetchLatestBaileysVersion();
        version = latest.version;
        logger.info(
          `[WhatsApp:baileys] Using WA Web version ${version.join('.')}${
            latest.isLatest ? ' (latest)' : ''
          }`,
        );
      } catch (err) {
        logger.warn(
          `[WhatsApp:baileys] Could not fetch latest WA version: ${
            err instanceof Error ? err.message : 'unknown'
          }`,
        );
      }

      const sock = baileys.makeWASocket({
        auth: state,
        ...(version ? { version } : {}),
        logger: pino({ level: 'silent' }) as never,
        browser: baileys.Browsers.ubuntu('Evanto'),
        syncFullHistory: false,
        markOnlineOnConnect: false,
      });

      this.sock = sock;

      sock.ev.on('creds.update', saveCreds);

      sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
          this.clearConnectWatchdog();
          void this.persistQr(qr);
        }

        if (connection === 'open') {
          this.clearConnectWatchdog();
          this.status = 'connected';
          this.qr = null;
          this.qrImagePath = null;
          this.lastError = null;
          try {
            fs.unlinkSync(path.join(this.sessionPath, 'qr.png'));
          } catch {
            // ignore
          }
          const id = sock.user?.id || '';
          this.phoneNumber = id.split(':')[0]?.split('@')[0] || null;
          logger.info(
            `[WhatsApp:baileys] Connected${this.phoneNumber ? ` as ${this.phoneNumber}` : ''}`,
          );
        }

        if (connection === 'close') {
          this.clearConnectWatchdog();
          const statusCode =
            (lastDisconnect?.error as Boom | undefined)?.output?.statusCode ??
            (lastDisconnect?.error as { output?: { statusCode?: number } } | undefined)?.output
              ?.statusCode;
          const loggedOut = statusCode === baileys.DisconnectReason.loggedOut;
          this.status = 'disconnected';
          this.sock = null;

          if (loggedOut) {
            this.shouldReconnect = false;
            this.lastError = 'Logged out — delete session and re-scan QR';
            logger.warn('[WhatsApp:baileys] Logged out. Clear session folder to re-authenticate.');
            return;
          }

          if (this.shouldReconnect) {
            logger.warn(
              `[WhatsApp:baileys] Connection closed (code=${statusCode ?? 'n/a'}) — reconnecting…`,
            );
            this.connecting = false;
            setTimeout(() => {
              void this.connect().catch((err) => {
                logger.error(
                  `[WhatsApp:baileys] Reconnect failed: ${
                    err instanceof Error ? err.message : 'unknown'
                  }`,
                );
              });
            }, 3000);
          }
        }
      });

      logger.info('[WhatsApp:baileys] Socket created — waiting for QR or session restore');
    } catch (err) {
      this.clearConnectWatchdog();
      this.status = 'error';
      this.lastError = err instanceof Error ? err.message : 'Failed to connect';
      logger.error(`[WhatsApp:baileys] ${this.lastError}`);
      if (err instanceof Error && err.stack) logger.error(err.stack);
      throw err;
    } finally {
      this.connecting = false;
    }
  }

  async disconnect(): Promise<void> {
    this.shouldReconnect = false;
    this.clearConnectWatchdog();
    try {
      await this.sock?.end(undefined);
    } catch {
      // ignore
    }
    this.sock = null;
    this.status = 'disconnected';
  }

  /** Wipe session files and disconnect so a new QR can be generated. */
  async logout(): Promise<void> {
    this.shouldReconnect = false;
    try {
      await this.sock?.logout();
    } catch {
      // ignore — may already be disconnected
    }
    try {
      await this.sock?.end(undefined);
    } catch {
      // ignore
    }
    this.sock = null;
    this.qr = null;
    this.qrImagePath = null;
    this.phoneNumber = null;
    this.status = 'disconnected';
    this.lastError = null;

    // Clear auth files except .gitkeep / qr.png (qr regenerated on reconnect)
    try {
      if (fs.existsSync(this.sessionPath)) {
        for (const name of fs.readdirSync(this.sessionPath)) {
          if (name === '.gitkeep') continue;
          fs.rmSync(path.join(this.sessionPath, name), { recursive: true, force: true });
        }
      }
    } catch (err) {
      logger.warn(
        `[WhatsApp:baileys] Failed clearing session: ${
          err instanceof Error ? err.message : 'unknown'
        }`,
      );
    }
    logger.info('[WhatsApp:baileys] Logged out — session cleared');
  }

  async reconnect(): Promise<void> {
    await this.disconnect();
    this.connecting = false;
    this.shouldReconnect = true;
    await this.connect();
  }

  getStatus(): ProviderConnectionStatus {
    return {
      provider: 'baileys',
      connected: this.status === 'connected',
      status: config.notifications.enabled ? this.status : 'disabled',
      qr: this.qr,
      qrImagePath: this.qrImagePath,
      phoneNumber: this.phoneNumber,
      lastError: this.lastError,
      sessionPath: path.resolve(this.sessionPath),
    };
  }

  async sendMessage(
    toPhone: string,
    message: RenderedNotification,
  ): Promise<ProviderSendResult> {
    if (!this.sock || this.status !== 'connected') {
      return {
        success: false,
        error: `WhatsApp not connected (status=${this.status}). Scan QR if needed.`,
      };
    }

    const jid = `${toPhone.replace(/\D/g, '')}@s.whatsapp.net`;
    let text = message.body;
    if (message.buttons?.length) {
      const links = message.buttons
        .filter((b) => b.url)
        .map((b) => `${b.label}: ${b.url}`)
        .join('\n');
      if (links) text = `${text}\n\n${links}`;
    }

    try {
      const result = await this.sock.sendMessage(jid, { text });
      const providerMessageId = result?.key?.id || undefined;
      return { success: true, providerMessageId, raw: result };
    } catch (err) {
      const error = err instanceof Error ? err.message : 'Send failed';
      this.lastError = error;
      return { success: false, error };
    }
  }
}
