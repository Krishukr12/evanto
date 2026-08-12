import { config } from '../../../config';

/**
 * Normalize phone to WhatsApp digits (country code + national number, no +).
 * Returns null when the input cannot form a valid international number.
 */
export function normalizePhone(
  raw: string | null | undefined,
  defaultCountryCode = config.notifications.defaultCountryCode,
): string | null {
  if (!raw) return null;
  let digits = String(raw).replace(/\D/g, '');
  if (!digits) return null;

  // Strip leading 00
  if (digits.startsWith('00')) digits = digits.slice(2);

  // Indian local 10-digit → prepend country code
  if (digits.length === 10 && defaultCountryCode) {
    digits = `${defaultCountryCode}${digits}`;
  }

  // Drop a single leading 0 before applying country code (e.g. 0987…)
  if (digits.length === 11 && digits.startsWith('0') && defaultCountryCode) {
    digits = `${defaultCountryCode}${digits.slice(1)}`;
  }

  if (digits.length < 10 || digits.length > 15) return null;
  return digits;
}

export function formatInr(amount: number | string | null | undefined): string {
  if (amount == null || amount === '') return '—';
  const n = typeof amount === 'string' ? Number(amount) : amount;
  if (!Number.isFinite(n)) return '—';
  return `₹${n.toLocaleString('en-IN')}`;
}

export function formatEventLabel(eventType: string | null | undefined): string {
  if (!eventType) return 'Event';
  return eventType
    .split('_')
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(' ');
}
