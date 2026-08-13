import dotenv from 'dotenv';
import path from 'path';

// Single source of truth: monorepo root `.env`
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '4000', 10),
  apiUrl: process.env.API_URL || 'http://localhost:4000',
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:3000,http://localhost:3001,http://localhost:3002').split(',').map((o) => o.trim()),
  urls: {
    customerApp: process.env.CUSTOMER_APP_URL || process.env.CUSTOMER_WEB_URL || 'http://localhost:3000',
    venueManager: process.env.VENUE_MANAGER_URL || process.env.OWNER_PORTAL_URL || 'http://localhost:3001',
    superAdmin: process.env.SUPER_ADMIN_URL || process.env.ADMIN_PORTAL_URL || 'http://localhost:3002',
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'dev-secret-change-in-production',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret',
    expiresIn: process.env.JWT_EXPIRES_IN || '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  },
  redis: {
    url:
      process.env.REDIS_URL ||
      (process.env.REDIS_HOST
        ? `redis://${process.env.REDIS_HOST}:${process.env.REDIS_PORT || '6379'}`
        : 'redis://localhost:6380'),
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6380', 10),
  },
  notifications: {
    enabled: process.env.NOTIFICATION_ENABLED !== 'false',
    /**
     * Temporary production kill-switch for Baileys / WhatsApp Web.
     * Must be explicitly `true` to init sessions, QR, or outbound Baileys sends.
     * Missing / any other value → disabled (safe default).
     */
    baileysEnabled: process.env.WHATSAPP_BAILEYS_ENABLED === 'true',
    whatsappProvider: (process.env.WHATSAPP_PROVIDER || 'baileys') as
      | 'baileys'
      | 'meta',
    whatsappSessionPath: (() => {
      const monorepoRoot = path.resolve(__dirname, '../../../../');
      const configured = process.env.WHATSAPP_SESSION_PATH || 'storage/whatsapp';
      return path.isAbsolute(configured)
        ? configured
        : path.resolve(monorepoRoot, configured);
    })(),
    defaultCountryCode: process.env.DEFAULT_COUNTRY_CODE || '91',
    /** Minutes before untouched NEW leads get a follow-up WhatsApp reminder. */
    leadFollowUpMinutes: parseInt(process.env.LEAD_FOLLOWUP_MINUTES || '30', 10),
    /** Minutes before untouched leads escalate to managers/admins. */
    leadSlaMinutes: parseInt(process.env.LEAD_SLA_MINUTES || '120', 10),
    /** Booking amount (INR) that triggers admin high-value alerts. */
    highValueBookingAmount: parseFloat(
      process.env.HIGH_VALUE_BOOKING_AMOUNT || '500000',
    ),
    /** Refund amount (INR) that triggers admin large-refund alerts. */
    largeRefundAmount: parseFloat(process.env.LARGE_REFUND_AMOUNT || '100000'),
  },
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || '',
    keySecret: process.env.RAZORPAY_KEY_SECRET || '',
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  },
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
  upload: {
    maxImageBytes: parseInt(process.env.UPLOAD_MAX_IMAGE_BYTES || String(50 * 1024 * 1024), 10),
    maxPdfBytes: parseInt(process.env.UPLOAD_MAX_PDF_BYTES || String(50 * 1024 * 1024), 10),
    localDir: process.env.UPLOAD_LOCAL_DIR || path.resolve(__dirname, '../../uploads'),
    publicPath: '/uploads',
  },
  openai: {
    apiKey: process.env.OPENAI_API_KEY || '',
  },
  smtp: {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.EMAIL_FROM || 'Evanto <noreply@evanto.co.in>',
  },
  demo: {
    enabled: process.env.DEMO_MODE === 'true',
    eventIntervalMs: parseInt(process.env.DEMO_EVENT_INTERVAL_MS || '30000', 10),
  },
  platform: {
    commissionPercent: parseFloat(process.env.PLATFORM_COMMISSION_PERCENT || '12'),
    gstPercent: parseFloat(process.env.GST_PERCENT || '18'),
  },
  saas: {
    /** Kill switch — set SAAS_ENFORCEMENT=false to bypass Phase 3 gates. */
    enforcement: process.env.SAAS_ENFORCEMENT !== 'false',
    /** Phase 10 lifecycle cron (trial/grace/expiry/renewal invoices). */
    lifecycleCronEnabled: process.env.SAAS_LIFECYCLE_CRON !== 'false',
    /** node-cron expression (UTC). Default: every hour. */
    lifecycleCronExpression: process.env.SAAS_LIFECYCLE_CRON_EXPR || '0 * * * *',
    trialReminderDays: parseInt(process.env.SAAS_TRIAL_REMINDER_DAYS || '3', 10),
    graceReminderDays: parseInt(process.env.SAAS_GRACE_REMINDER_DAYS || '2', 10),
    /** Expire PAST_DUE (no grace) after N days past period end. */
    pastDueExpireDays: parseInt(process.env.SAAS_PAST_DUE_EXPIRE_DAYS || '7', 10),
  },
  concierge: {
    /** Follow-up due/missed sweep for Booking Concierge. */
    followUpCronEnabled: process.env.CONCIERGE_FOLLOWUP_CRON !== 'false',
    /** Default: every 15 minutes. */
    followUpCronExpression: process.env.CONCIERGE_FOLLOWUP_CRON_EXPR || '*/15 * * * *',
  },
  attendance: {
    /** Auto clock-out open sessions after IST midnight. */
    cronEnabled: process.env.ATTENDANCE_CRON !== 'false',
    /** Every 5 minutes in Asia/Kolkata — closes yesterday’s open punches. */
    cronExpression: process.env.ATTENDANCE_CRON_EXPR || '*/5 * * * *',
  },
} as const;
