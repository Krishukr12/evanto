import { fetchApi, setSession, type AuthSession } from '@/lib/api';

export interface RecommendationCardData {
  id: string;
  businessId: string | null;
  slug: string;
  name: string;
  location: string;
  city: string;
  startingPrice: number | null;
  capacityMin: number | null;
  capacityMax: number | null;
  rating: number;
  reviewCount: number;
  distanceKm: number | null;
  matchPercent: number;
  matchLabel: string;
  heroImage: string | null;
  isFeatured: boolean;
  isTrending: boolean;
  reasons: string[];
  latitude: number | null;
  longitude: number | null;
}

export type RecommendationParams = {
  city?: string;
  locality?: string;
  eventType?: string;
  guestCount?: number;
  budget?: number;
  budgetMin?: number;
  budgetMax?: number;
  indoorOutdoor?: string;
  preferredDate?: string;
  latitude?: number;
  longitude?: number;
  radiusKm?: number;
  venueSlug?: string;
  mode?: 'recommend' | 'nearby' | 'similar' | 'trending' | 'popular';
  limit?: number;
  q?: string;
};

export async function fetchRecommendations(params: RecommendationParams) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v != null && v !== '') qs.set(k, String(v));
  });
  return fetchApi<RecommendationCardData[]>(`/public/recommendations?${qs}`);
}

export async function fetchAutocomplete(q: string, limit = 8) {
  const qs = new URLSearchParams({ q, limit: String(limit) });
  return fetchApi<{
    cities: Array<{ id: string; name: string; slug: string; state: string }>;
    venues: Array<{
      id: string;
      name: string;
      slug: string;
      address: string;
      city?: { name: string };
      images?: Array<{ url: string }>;
    }>;
    localities: Array<{ id: string; name: string; city?: { name: string; slug: string } }>;
  }>(`/public/search/autocomplete?${qs}`);
}

export async function requestPublicOtp(phone: string) {
  return fetchApi<{ message: string; expiresIn: number; hint?: string }>('/public/otp/request', {
    method: 'POST',
    body: JSON.stringify({ phone }),
  });
}

export async function verifyPublicOtp(phone: string, otp: string) {
  const data = await fetchApi<{
    verified: boolean;
    user: AuthSession['user'];
    accessToken: string;
    refreshToken: string;
  }>('/public/otp/verify', {
    method: 'POST',
    body: JSON.stringify({ phone, otp }),
  });
  if (data.accessToken && data.user) {
    setSession({
      user: data.user,
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
    });
  }
  return data;
}

export async function createPublicEnquiry(payload: {
  customerName?: string;
  phone: string;
  email?: string;
  eventType?: string;
  eventDate?: string;
  guestCount?: number;
  budget?: number;
  specialRequirements?: string;
  indoorOutdoor?: string;
  preferredCity?: string;
  venueId?: string;
  venueSlug?: string;
  businessId?: string;
  customerId?: string;
  phoneVerified?: boolean;
}) {
  return fetchApi<Record<string, unknown>>('/public/enquiries', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function verifyPublicEnquiry(enquiryId: string, phone: string, otp: string) {
  return fetchApi<{
    enquiry: Record<string, unknown>;
    verified: boolean;
    user: AuthSession['user'];
    accessToken: string;
    refreshToken: string;
  }>(`/public/enquiries/${enquiryId}/verify`, {
    method: 'POST',
    body: JSON.stringify({ phone, otp }),
  });
}
