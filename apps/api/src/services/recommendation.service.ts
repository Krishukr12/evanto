import { prisma } from '@venue-manager/database';
import {
  scoreBusinessAgainstLead,
  type BusinessCandidate,
  type LeadRequirementInput,
  type ScoredSuggestion,
} from './concierge-recommendation.engine';

export type RecommendationRequest = LeadRequirementInput & {
  city?: string | null;
  locality?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  radiusKm?: number | null;
  q?: string | null;
  mode?: 'recommend' | 'nearby' | 'similar' | 'trending' | 'popular';
  venueSlug?: string | null;
  limit?: number;
};

export type RecommendationCard = {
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
};

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function matchLabel(percent: number): string {
  if (percent >= 90) return 'Perfect for your event';
  if (percent >= 75) return 'Great match';
  if (percent >= 60) return 'Good match';
  return 'Possible match';
}

function toCard(
  scored: ScoredSuggestion & {
    distanceKm?: number | null;
    venue?: VenueRow | null;
    businessImages?: Array<{ url: string }>;
  },
): RecommendationCard {
  const b = scored.business;
  const venue = scored.venue;
  const matchPercent = Math.max(0, Math.min(100, Math.round(scored.score)));
  const hero = venue?.images?.[0]?.url || scored.businessImages?.[0]?.url || null;
  return {
    id: venue?.id || b.id,
    businessId: b.id,
    slug: venue?.slug || b.slug,
    name: venue?.name || b.businessName,
    location: venue?.address || b.address,
    city: venue?.city?.name || b.city,
    startingPrice: b.basePrice != null ? Number(b.basePrice) : venue?.basePrice != null ? Number(venue.basePrice) : null,
    capacityMin: venue?.capacityMin ?? b.capacityMin ?? null,
    capacityMax: venue?.capacityMax ?? b.capacityMax ?? null,
    rating: venue?.rating ?? b.rating ?? 0,
    reviewCount: venue?.reviewCount ?? 0,
    distanceKm: scored.distanceKm ?? null,
    matchPercent,
    matchLabel: matchLabel(matchPercent),
    heroImage: hero,
    isFeatured: Boolean(venue?.isFeatured || b.isFeatured),
    isTrending: Boolean(venue?.isTrending),
    reasons: scored.reasons,
    latitude: venue?.latitude ?? (b as BusinessCandidate & { latitude?: number | null }).latitude ?? null,
    longitude: venue?.longitude ?? (b as BusinessCandidate & { longitude?: number | null }).longitude ?? null,
  };
}

type VenueRow = {
  id: string;
  slug: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  capacityMin: number;
  capacityMax: number;
  basePrice: unknown;
  rating: number;
  reviewCount: number;
  isFeatured: boolean;
  isTrending: boolean;
  viewCount: number;
  bookingCount: number;
  city?: { name: string } | null;
  images?: Array<{ url: string; isPrimary: boolean }>;
  businessId?: string | null;
};

export class RecommendationService {
  /**
   * Reusable scoring across homepage, venue detail, similar, nearby, search.
   */
  async recommend(req: RecommendationRequest): Promise<RecommendationCard[]> {
    const limit = req.limit ?? 12;
    const mode = req.mode ?? 'recommend';

    let referenceVenue: VenueRow | null = null;
    if (req.venueSlug) {
      referenceVenue = (await prisma.venue.findFirst({
        where: { slug: req.venueSlug, deletedAt: null, status: 'APPROVED' },
        include: {
          city: { select: { name: true } },
          images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], take: 1 },
        },
      })) as VenueRow | null;
    }

    const lead: LeadRequirementInput = {
      preferredCity: req.preferredCity || referenceVenue?.city?.name || req.city || null,
      preferredLocality: req.preferredLocality || req.locality || null,
      guestCount: req.guestCount ?? referenceVenue?.capacityMax ?? null,
      budget: req.budget ?? null,
      budgetMin: req.budgetMin ?? null,
      budgetMax: req.budgetMax ?? null,
      eventType: req.eventType ?? null,
      preferredDate: req.preferredDate ?? null,
      indoorOutdoor: req.indoorOutdoor ?? null,
      venueTypePreference: null,
      foodPreference: null,
    };

    const lat = req.latitude ?? referenceVenue?.latitude ?? null;
    const lng = req.longitude ?? referenceVenue?.longitude ?? null;
    const radiusKm = req.radiusKm ?? 40;

    const businesses = await prisma.business.findMany({
      where: {
        deletedAt: null,
        status: 'APPROVED',
        type: 'VENUE',
        ...(req.q
          ? {
              OR: [
                { businessName: { contains: req.q, mode: 'insensitive' } },
                { city: { contains: req.q, mode: 'insensitive' } },
                { address: { contains: req.q, mode: 'insensitive' } },
                { shortDescription: { contains: req.q, mode: 'insensitive' } },
              ],
            }
          : {}),
        ...(mode === 'trending' || mode === 'popular'
          ? {}
          : lead.preferredCity
            ? {
                OR: [
                  { city: { contains: lead.preferredCity, mode: 'insensitive' } },
                  { cityRef: { name: { contains: lead.preferredCity, mode: 'insensitive' } } },
                ],
              }
            : {}),
      },
      include: {
        images: {
          where: { deletedAt: null },
          orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
          take: 1,
        },
        venue: {
          where: { deletedAt: null, status: 'APPROVED' },
          include: {
            city: { select: { name: true } },
            images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], take: 1 },
          },
        },
      },
      take: 120,
      orderBy:
        mode === 'trending'
          ? [{ bookingCount: 'desc' }, { rating: 'desc' }]
          : mode === 'popular'
            ? [{ isFeatured: 'desc' }, { viewCount: 'desc' }, { rating: 'desc' }]
            : [{ isFeatured: 'desc' }, { rating: 'desc' }],
    });

    const scored: Array<
      ScoredSuggestion & {
        distanceKm: number | null;
        venue: VenueRow | null;
        businessImages: Array<{ url: string }>;
      }
    > = [];

    for (const biz of businesses) {
      if (referenceVenue && biz.venue?.id === referenceVenue.id) continue;

      const candidate: BusinessCandidate & { latitude?: number | null; longitude?: number | null } = {
        id: biz.id,
        businessName: biz.businessName,
        slug: biz.slug,
        city: biz.city,
        address: biz.address,
        description: biz.description,
        shortDescription: biz.shortDescription,
        capacityMin: biz.capacityMin,
        capacityMax: biz.capacityMax,
        basePrice: biz.basePrice,
        rating: biz.rating,
        isFeatured: biz.isFeatured,
        venueType: biz.venueType,
        amenities: biz.amenities,
        indoorOutdoor: biz.indoorOutdoor,
        foodOptions: biz.foodOptions,
        parkingAvailable: biz.parkingAvailable,
        parkingCapacity: biz.parkingCapacity,
        roomsAvailable: biz.roomsAvailable,
        roomsCount: biz.roomsCount,
        avFeatures: biz.avFeatures,
        styleTags: biz.styleTags,
        type: biz.type,
        latitude: biz.latitude ?? biz.venue?.latitude ?? null,
        longitude: biz.longitude ?? biz.venue?.longitude ?? null,
      };

      let result = scoreBusinessAgainstLead(lead, candidate);
      let distanceKm: number | null = null;

      const vLat = candidate.latitude;
      const vLng = candidate.longitude;
      if (lat != null && lng != null && vLat != null && vLng != null) {
        distanceKm = haversineKm(lat, lng, vLat, vLng);
        if (mode === 'nearby' || (req.latitude != null && req.longitude != null)) {
          if (distanceKm > radiusKm) continue;
          // Distance boost (0–15)
          const distScore = Math.max(0, 15 - distanceKm / 2);
          result = {
            ...result,
            score: result.score + distScore,
            reasons: [
              ...result.reasons,
              distanceKm < 5 ? 'Very close to you' : `${distanceKm.toFixed(1)} km away`,
            ],
          };
        }
      }

      // Popularity / conversion signals
      const popularity =
        Math.min(8, (biz.bookingCount || 0) / 10) +
        Math.min(5, (biz.viewCount || 0) / 100) +
        (biz.isFeatured ? 4 : 0) +
        (biz.venue?.isTrending ? 3 : 0) +
        Math.min(5, (biz.rating || 0));
      result = {
        ...result,
        score: result.score + popularity,
        reasons: biz.isFeatured ? [...result.reasons, 'Promoted venue'] : result.reasons,
      };

      if (mode === 'similar' && referenceVenue) {
        const capDiff = Math.abs(
          (biz.capacityMax ?? 0) - (referenceVenue.capacityMax ?? 0),
        );
        if (capDiff < 200) {
          result = {
            ...result,
            score: result.score + 8,
            reasons: [...result.reasons, 'Similar capacity'],
          };
        }
      }

      scored.push({
        ...result,
        distanceKm,
        venue: (biz.venue as VenueRow | null) ?? null,
        businessImages: biz.images || [],
      });
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit).map(toCard);
  }

  async autocomplete(q: string, limit = 8) {
    const query = q.trim();
    if (query.length < 2) return { cities: [], venues: [], localities: [] };

    const [cities, venues] = await Promise.all([
      prisma.city.findMany({
        where: {
          OR: [
            { name: { contains: query, mode: 'insensitive' } },
            { state: { contains: query, mode: 'insensitive' } },
          ],
        },
        take: limit,
        orderBy: [{ isPopular: 'desc' }, { name: 'asc' }],
        select: { id: true, name: true, slug: true, state: true },
      }),
      prisma.venue.findMany({
        where: {
          deletedAt: null,
          status: 'APPROVED',
          OR: [
            { name: { contains: query, mode: 'insensitive' } },
            { address: { contains: query, mode: 'insensitive' } },
            { shortDescription: { contains: query, mode: 'insensitive' } },
            { city: { name: { contains: query, mode: 'insensitive' } } },
          ],
        },
        take: limit,
        orderBy: [{ isFeatured: 'desc' }, { rating: 'desc' }],
        select: {
          id: true,
          name: true,
          slug: true,
          address: true,
          city: { select: { name: true } },
          images: { where: { isPrimary: true }, take: 1, select: { url: true } },
          business: {
            select: {
              images: {
                where: { deletedAt: null, isPrimary: true },
                take: 1,
                select: { url: true },
              },
            },
          },
        },
      }),
    ]);

    const localities = await prisma.area.findMany({
      where: { name: { contains: query, mode: 'insensitive' } },
      take: limit,
      select: { id: true, name: true, city: { select: { name: true, slug: true } } },
    }).catch(() => []);

    return { cities, venues, localities };
  }
}

export const recommendationService = new RecommendationService();
