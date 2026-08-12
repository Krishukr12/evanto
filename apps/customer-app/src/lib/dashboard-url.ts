export const DASHBOARD_URL = '/app';

interface HandoffUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role?: string;
}

interface HandoffTokens {
  accessToken: string;
  refreshToken: string;
}

/** In-app dashboard path (Customer web + dashboard are one app). */
export function buildDashboardHandoffUrl(
  redirectPath: string,
  _user: HandoffUser,
  _tokens: HandoffTokens,
) {
  const path = redirectPath.startsWith('/') ? redirectPath : `/${redirectPath}`;
  // Map legacy dashboard paths under /app
  if (path.startsWith('/app')) return path;
  return `/app${path === '/' ? '' : path}`;
}

export function parseHandoffPayload(_hash: string): {
  user: HandoffUser;
  tokens: HandoffTokens;
  redirect: string;
} | null {
  return null;
}
