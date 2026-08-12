/** Lightweight User-Agent parsing (no heavy dependency). */

export type ParsedUserAgent = {
  browser: string | null;
  os: string | null;
  device: string | null;
};

export function parseUserAgent(ua?: string | null): ParsedUserAgent {
  if (!ua?.trim()) {
    return { browser: null, os: null, device: null };
  }

  const value = ua.trim();
  let browser: string | null = null;
  let os: string | null = null;
  let device: string | null = 'Desktop';

  if (/edg\//i.test(value)) browser = 'Edge';
  else if (/opr\//i.test(value) || /opera/i.test(value)) browser = 'Opera';
  else if (/chrome\//i.test(value) && !/edg\//i.test(value)) browser = 'Chrome';
  else if (/safari\//i.test(value) && !/chrome\//i.test(value)) browser = 'Safari';
  else if (/firefox\//i.test(value)) browser = 'Firefox';
  else if (/msie|trident/i.test(value)) browser = 'IE';

  if (/windows nt/i.test(value)) os = 'Windows';
  else if (/android/i.test(value)) os = 'Android';
  else if (/iphone|ipad|ipod/i.test(value)) os = 'iOS';
  else if (/mac os x/i.test(value)) os = 'macOS';
  else if (/linux/i.test(value)) os = 'Linux';
  else if (/cros/i.test(value)) os = 'ChromeOS';

  if (/mobile|iphone|android(?!.*tablet)/i.test(value)) device = 'Mobile';
  else if (/ipad|tablet|kindle/i.test(value)) device = 'Tablet';

  return { browser, os, device };
}
