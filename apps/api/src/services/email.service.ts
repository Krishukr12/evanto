import nodemailer from 'nodemailer';
import { config } from '../config';
import { logger } from '../lib/logger';

const transporter =
  config.smtp.user && config.smtp.pass
    ? nodemailer.createTransport({
        host: config.smtp.host,
        port: config.smtp.port,
        secure: config.smtp.port === 465,
        auth: { user: config.smtp.user, pass: config.smtp.pass },
      })
    : null;

type SmtpProbe = {
  ok: boolean;
  stub: boolean;
  message: string;
  checkedAt: string;
};

let lastSuccessAt: string | null = null;
let lastFailureAt: string | null = null;
let lastFailureReason: string | null = null;
let cachedSmtpProbe: SmtpProbe | null = null;
let cachedSmtpProbeAt = 0;
const SMTP_PROBE_TTL_MS = 60_000;

export class EmailService {
  async send(to: string, subject: string, html: string) {
    if (!transporter) {
      logger.info(`[Email stub] To: ${to} | Subject: ${subject}`);
      lastSuccessAt = new Date().toISOString();
      return { sent: false, stub: true };
    }
    try {
      await transporter.sendMail({
        from: config.smtp.from,
        to,
        subject,
        html,
      });
      lastSuccessAt = new Date().toISOString();
      return { sent: true };
    } catch (err) {
      lastFailureAt = new Date().toISOString();
      lastFailureReason = err instanceof Error ? err.message : 'Send failed';
      throw err;
    }
  }

  /** Account is already created — SMTP failure must not 500 the API. */
  private async sendAfterProvision(to: string, subject: string, html: string) {
    try {
      return await this.send(to, subject, html);
    } catch (err) {
      logger.error(
        `Credentials email failed (${to}): ${err instanceof Error ? err.message : 'Send failed'}`,
      );
      return { sent: false, stub: false };
    }
  }

  async sendOwnerCredentials(email: string, password: string, businessName: string) {
    const html = `
      <h2>Welcome to Evanto</h2>
      <p>Your business <strong>${businessName}</strong> has been approved.</p>
      <p>Login to the Owner Portal (CRM): <a href="${config.urls.venueManager}">${config.urls.venueManager}</a></p>
      <p><strong>Email:</strong> ${email}<br/><strong>Temporary password:</strong> ${password}</p>
      <p><strong>Important:</strong> You must change this password when you sign in for the first time. Do not share this email.</p>
    `;
    return this.sendAfterProvision(email, 'Your Owner Portal Access — Evanto', html);
  }

  async sendSalesCredentials(email: string, password: string, firstName: string) {
    const html = `
      <h2>Welcome to Evanto Sales</h2>
      <p>Hi ${firstName}, your on-ground sales account is ready.</p>
      <p>Login to the Sales Portal: <a href="${config.urls.superAdmin}">${config.urls.superAdmin}</a></p>
      <p><strong>Email:</strong> ${email}<br/><strong>Temporary password:</strong> ${password}</p>
      <p><strong>Important:</strong> You must change this password when you sign in for the first time. Do not share this email.</p>
    `;
    return this.sendAfterProvision(email, 'Your Sales Portal Access — Evanto', html);
  }

  async sendLeadExecutiveCredentials(email: string, password: string, firstName: string) {
    const html = `
      <h2>Welcome to Evanto Booking Concierge</h2>
      <p>Hi ${firstName}, your Lead Executive account is ready.</p>
      <p>Login to the Lead Portal: <a href="${config.urls.superAdmin}">${config.urls.superAdmin}</a></p>
      <p><strong>Email:</strong> ${email}<br/><strong>Temporary password:</strong> ${password}</p>
      <p><strong>Important:</strong> You must change this password when you sign in for the first time. Do not share this email.</p>
    `;
    return this.sendAfterProvision(email, 'Your Lead Executive Access — Evanto', html);
  }

  /** Approval notice for an owner who already has an account (no new password). */
  async sendBusinessApproved(email: string, businessName: string) {
    const html = `
      <h2>Your business is approved</h2>
      <p><strong>${businessName}</strong> is now live on Evanto.</p>
      <p>Sign in to the Owner Portal (CRM) with your existing account:</p>
      <p><a href="${config.urls.venueManager}">${config.urls.venueManager}</a></p>
      <p><strong>Email:</strong> ${email}</p>
      <p>If you forgot your password, contact support to reset access.</p>
    `;
    return this.sendAfterProvision(email, 'Business approved — Owner Portal access — Evanto', html);
  }

  async sendBookingUpdate(email: string, subject: string, message: string) {
    const html = `<h2>${subject}</h2><p>${message}</p>`;
    return this.send(email, subject, html);
  }

  isConfigured() {
    return Boolean(transporter);
  }

  getOperationStamps() {
    return {
      lastSuccessAt,
      lastFailureAt,
      lastFailureReason,
    };
  }

  /** Cached SMTP verify — avoids hitting the mail server on every dashboard poll. */
  async verifySmtp(force = false): Promise<SmtpProbe> {
    const now = Date.now();
    if (!force && cachedSmtpProbe && now - cachedSmtpProbeAt < SMTP_PROBE_TTL_MS) {
      return cachedSmtpProbe;
    }

    if (!transporter) {
      cachedSmtpProbe = {
        ok: true,
        stub: true,
        message: 'SMTP not configured — emails are stubbed (logged only)',
        checkedAt: new Date().toISOString(),
      };
      cachedSmtpProbeAt = now;
      return cachedSmtpProbe;
    }

    try {
      await transporter.verify();
      cachedSmtpProbe = {
        ok: true,
        stub: false,
        message: `SMTP connected (${config.smtp.host}:${config.smtp.port})`,
        checkedAt: new Date().toISOString(),
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'SMTP verification failed';
      lastFailureAt = new Date().toISOString();
      lastFailureReason = message;
      cachedSmtpProbe = {
        ok: false,
        stub: false,
        message,
        checkedAt: new Date().toISOString(),
      };
    }
    cachedSmtpProbeAt = now;
    return cachedSmtpProbe;
  }
}

export const emailService = new EmailService();
