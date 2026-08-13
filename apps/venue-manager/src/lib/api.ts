import {
  ApiError,
  createApiClient,
  createLocalStorageTokenStore,
  MAX_IMAGE_UPLOAD_MB,
  type AuthSession,
  type AuthUser,
} from '@venue-manager/api-client';
import { isVenueStaff } from '@venue-manager/utils';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api/v1';
const STORAGE_KEY = 'vm_venue_manager_auth';

export const tokenStore = createLocalStorageTokenStore(STORAGE_KEY);
export const api = createApiClient(API_URL, tokenStore);

export { ApiError, MAX_IMAGE_UPLOAD_MB };
export type { AuthSession, AuthUser };

export function getSession() {
  return tokenStore.getSession();
}

export function setSession(session: AuthSession) {
  tokenStore.setSession(session);
  api.setAccessToken(session.accessToken);
}

export function clearSession() {
  tokenStore.clear();
  api.setAccessToken(null);
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  return api.requestData<T>(path, options);
}

export async function login(email: string, password: string) {
  const session = await api.login(email, password);
  if (!isVenueStaff(String(session.user.role))) {
    clearSession();
    throw new ApiError('Evanto access only', 403);
  }
  return session;
}

export async function logout() {
  await api.logout();
}
