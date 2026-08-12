import { prisma } from '@venue-manager/database';
import { emailService } from './email.service';
import { logger } from '../lib/logger';
import { config } from '../config';
import type { PlatformHealthSnapshot, AttentionItem } from './platform-health.service';

const SETTINGS_KEY_EMAIL = 'platform_alert_email';
const SETTINGS_KEY_ENABLED = 'platform_alert_enabled';

// Cooldown: don't re-alert for the same service within this window
const ALERT_COOLDOWN_MS = 15 * 60 * 1000; // 15 minutes

// In-memory: tracks last alert time per attention item id
const lastAlertedAt = new Map<string, number>();

/** Prevent concurrent health polls from sending duplicate emails. */
let sendInFlight = false;

export type PlatformAlertSettings = {
  email: string;
  enabled: boolean;
};

function parseEnabled(value: string | undefined): boolean {
  // Only the exact string "true" enables alerts — anything else is OFF
  return (value ?? '').trim().toLowerCase() === 'true';
}

export async function getPlatformAlertSettings(): Promise<PlatformAlertSettings> {
  const rows = await prisma.systemConfig.findMany({
    where: { key: { in: [SETTINGS_KEY_EMAIL, SETTINGS_KEY_ENABLED] } },
  });
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    email: (map[SETTINGS_KEY_EMAIL] ?? '').trim(),
    enabled: parseEnabled(map[SETTINGS_KEY_ENABLED]),
  };
}

export async function savePlatformAlertSettings(settings: PlatformAlertSettings) {
  const enabled = Boolean(settings.enabled);
  const email = settings.email.trim();

  await Promise.all([
    prisma.systemConfig.upsert({
      where: { key: SETTINGS_KEY_EMAIL },
      create: { key: SETTINGS_KEY_EMAIL, value: email, type: 'string' },
      update: { value: email },
    }),
    prisma.systemConfig.upsert({
      where: { key: SETTINGS_KEY_ENABLED },
      create: { key: SETTINGS_KEY_ENABLED, value: enabled ? 'true' : 'false', type: 'boolean' },
      update: { value: enabled ? 'true' : 'false' },
    }),
  ]);

  // Turning alerts off must stop any further sends immediately
  if (!enabled) {
    lastAlertedAt.clear();
    logger.info('[platform-alert] Alerts disabled — cleared cooldown state');
  }
}

function buildAlertHtml(items: AttentionItem[], snapshot: PlatformHealthSnapshot): string {
  const criticals = items.filter((i) => i.severity === 'critical');

  const rowHtml = (item: AttentionItem) => {
    const color = item.severity === 'critical' ? '#dc2626' : '#d97706';
    const bg = item.severity === 'critical' ? '#fef2f2' : '#fffbeb';
    const label = item.severity === 'critical' ? 'CRITICAL' : 'WARNING';
    return `
      <tr>
        <td style="padding:10px 14px;border-bottom:1px solid #f0f0f0;background:${bg}">
          <span style="display:inline-block;padding:2px 8px;border-radius:9999px;background:${color};color:#fff;font-size:11px;font-weight:700;letter-spacing:0.05em">${label}</span>
          &nbsp;
          <strong style="color:#111">${item.serviceName}</strong>
          <br/>
          <span style="color:#555;font-size:13px">${item.message}</span>
        </td>
      </tr>`;
  };

  const adminUrl = config.urls.superAdmin || 'http://localhost:3002';

  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"/></head>
<body style="margin:0;padding:0;background:#f6f8fa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 0">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;border:1px solid #e5e7eb;overflow:hidden">

        <tr>
          <td style="background:#dc2626;padding:20px 28px">
            <p style="margin:0;color:#fff;font-size:11px;font-weight:600;letter-spacing:0.1em;text-transform:uppercase">Evanto Platform Alert</p>
            <h1 style="margin:4px 0 0;color:#fff;font-size:22px;font-weight:700">
              ${criticals.length} Critical Issue${criticals.length > 1 ? 's' : ''} Detected
            </h1>
          </td>
        </tr>

        <tr>
          <td style="padding:16px 28px 0;border-bottom:1px solid #f3f4f6">
            <table cellpadding="0" cellspacing="0">
              <tr>
                <td style="padding-right:12px;padding-bottom:16px">
                  <span style="display:inline-block;padding:6px 14px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:8px;font-size:13px;font-weight:600;color:#065f46">
                    ✓ ${snapshot.counts.healthy} Healthy
                  </span>
                </td>
                <td style="padding-right:12px;padding-bottom:16px">
                  <span style="display:inline-block;padding:6px 14px;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;font-size:13px;font-weight:600;color:#92400e">
                    ⚠ ${snapshot.counts.warning} Warning${snapshot.counts.warning !== 1 ? 's' : ''}
                  </span>
                </td>
                <td style="padding-bottom:16px">
                  <span style="display:inline-block;padding:6px 14px;background:#fef2f2;border:1px solid #fca5a5;border-radius:8px;font-size:13px;font-weight:600;color:#991b1b">
                    ✗ ${snapshot.counts.critical} Critical
                  </span>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <tr>
          <td style="padding:20px 28px 8px">
            <p style="margin:0 0 12px;font-size:13px;font-weight:600;color:#374151;text-transform:uppercase;letter-spacing:0.06em">Issues Requiring Attention</p>
            <table width="100%" cellpadding="0" cellspacing="0" style="border-radius:8px;overflow:hidden;border:1px solid #e5e7eb">
              ${items.map(rowHtml).join('')}
            </table>
          </td>
        </tr>

        <tr>
          <td style="padding:16px 28px 28px">
            <a href="${adminUrl}/settings/platform"
               style="display:inline-block;padding:12px 24px;background:#1d4ed8;color:#fff;font-size:14px;font-weight:600;border-radius:8px;text-decoration:none">
              Open Platform Dashboard →
            </a>
            <p style="margin:12px 0 0;font-size:12px;color:#9ca3af">
              Detected at ${new Date(snapshot.checkedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST.
              You are receiving this because platform alerts are enabled.
            </p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export async function maybeFirePlatformAlert(snapshot: PlatformHealthSnapshot): Promise<void> {
  if (sendInFlight) return;

  try {
    // Only email on real failures (critical) — warnings like missing Razorpay keys are ignored
    const criticalItems = snapshot.attention.filter((item) => item.severity === 'critical');
    if (criticalItems.length === 0) return;

    const settings = await getPlatformAlertSettings();
    if (!settings.enabled || !settings.email) {
      logger.debug('[platform-alert] Skipping — alerts disabled or no email configured');
      return;
    }

    const now = Date.now();
    const newItems = criticalItems.filter((item) => {
      const last = lastAlertedAt.get(item.id) ?? 0;
      return now - last > ALERT_COOLDOWN_MS;
    });

    if (newItems.length === 0) return;

    sendInFlight = true;

    try {
      // Re-read immediately before send — catches toggle-off during this request
      const fresh = await getPlatformAlertSettings();
      if (!fresh.enabled || !fresh.email) {
        logger.info('[platform-alert] Aborted send — alerts were turned off');
        return;
      }

      const subject = `🚨 [Evanto] ${newItems.length} Critical Platform Issue${newItems.length > 1 ? 's' : ''} Detected`;
      const html = buildAlertHtml(newItems, snapshot);

      const recipients = fresh.email
        .split(',')
        .map((e) => e.trim())
        .filter(Boolean);

      for (const to of recipients) {
        // Final gate before each SMTP call
        const stillOn = await getPlatformAlertSettings();
        if (!stillOn.enabled) {
          logger.info('[platform-alert] Aborted mid-send — alerts were turned off');
          return;
        }
        await emailService.send(to, subject, html);
      }

      for (const item of newItems) {
        lastAlertedAt.set(item.id, now);
      }

      logger.info(
        `[platform-alert] Sent alert to ${recipients.join(', ')} — ${newItems.length} critical item(s)`,
      );
    } finally {
      sendInFlight = false;
    }
  } catch (err) {
    sendInFlight = false;
    logger.warn(
      `[platform-alert] Failed to send alert: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}
