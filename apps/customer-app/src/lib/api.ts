import {
  ApiError,
  createApiClient,
  createLocalStorageTokenStore,
  type AuthSession,
  type AuthUser,
} from '@venue-manager/api-client';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api/v1';
export const STORAGE_KEY = 'vm_auth';

export const tokenStore = createLocalStorageTokenStore(STORAGE_KEY);
export const api = createApiClient(API_URL, tokenStore);

export { ApiError };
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

/** Public fetch (no auth / no refresh). Returns response `data`. */
export async function fetchApi<T>(path: string, options?: RequestInit): Promise<T> {
  try {
    const res = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...options?.headers },
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new ApiError(json?.error || json?.message || `Request failed (${res.status})`, res.status);
    }
    return json.data as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError('Unable to reach server. Is the backend running on port 4000?');
  }
}

export async function fetchApiOptional<T>(path: string, options?: RequestInit): Promise<T | null> {
  try {
    return await fetchApi<T>(path, options);
  } catch {
    return null;
  }
}

/** Authenticated client fetch with single-flight refresh on 401. */
export async function fetchApiClient<T>(path: string, options?: RequestInit): Promise<T> {
  return api.requestData<T>(path, options);
}

export interface BusinessListItem {
  id: string;
  businessName: string;
  slug: string;
  type: string;
  basePrice?: string | number;
  rating: number;
  reviewCount: number;
  capacityMax?: number;
  city: string;
  images?: { url: string; isPrimary: boolean }[];
}

export async function searchBusinesses(params: Record<string, string>) {
  const qs = new URLSearchParams(params).toString();
  const url = `${API_URL}/businesses/search?${qs}`;
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' } });
  const json = await res.json();
  if (!res.ok) throw new ApiError(json?.error || 'Search failed', res.status);
  return { businesses: json.data as BusinessListItem[], meta: json.meta };
}

export async function getBusiness(slug: string) {
  return fetchApi<Record<string, unknown>>(`/businesses/${slug}`);
}

export interface PaginatedVenues<T> {
  data: T[];
  meta?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface VenueListItem {
  id: string;
  name: string;
  slug: string;
  type: string;
  basePrice: string | number;
  rating: number;
  reviewCount: number;
  capacityMax: number;
  isFeatured?: boolean;
  isTrending?: boolean;
  city?: { name: string; slug: string };
  images?: { url: string; isPrimary: boolean }[];
}

export async function searchVenues(params: Record<string, string>) {
  const qs = new URLSearchParams(params).toString();
  const url = `${API_URL}/venues/search?${qs}`;

  try {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
    });
    const json = await res.json();
    if (!res.ok) throw new ApiError(json?.error || 'Search failed', res.status);
    return {
      venues: json.data as VenueListItem[],
      meta: json.meta as PaginatedVenues<VenueListItem>['meta'],
      error: null as string | null,
    };
  } catch (err) {
    const message = err instanceof ApiError ? err.message : 'Backend unavailable';
    return { venues: [] as VenueListItem[], meta: undefined, error: message };
  }
}

export { API_URL };
