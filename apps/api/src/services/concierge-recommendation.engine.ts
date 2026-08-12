import type { VenueType } from '@venue-manager/database';

export const REQUIREMENTS_COMPLETENESS_GATE = 70;

export type LeadRequirementInput = {
  preferredCity?: string | null;
  preferredLocality?: string | null;
  guestCount?: number | null;
  budget?: unknown;
  budgetMin?: unknown;
  budgetMax?: unknown;
  eventType?: string | null;
  preferredDate?: Date | string | null;
  venueTypePreference?: string | null;
  foodPreference?: string | null;
  indoorOutdoor?: string | null;
  decorationRequired?: boolean | null;
  photographyRequired?: boolean | null;
  entertainmentRequired?: boolean | null;
  parkingRequired?: boolean | null;
  roomsRequired?: boolean | null;
  roomsCount?: number | null;
  accommodationRequired?: boolean | null;
  specialRequirements?: string | null;
  stylePreference?: string | null;
  requirementsCompleteness?: number | null;
  requirementsCapturedAt?: Date | string | null;
};

export type BusinessCandidate = {
  id: string;
  businessName: string;
  slug: string;
  city: string;
  address: string;
  description?: string | null;
  shortDescription?: string | null;
  capacityMin?: number | null;
  capacityMax?: number | null;
  basePrice?: unknown;
  rating?: number | null;
  isFeatured?: boolean | null;
  venueType?: VenueType | string | null;
  amenities?: unknown;
  indoorOutdoor?: string | null;
  foodOptions?: unknown;
  parkingAvailable?: boolean | null;
  parkingCapacity?: number | null;
  roomsAvailable?: boolean | null;
  roomsCount?: number | null;
  avFeatures?: unknown;
  styleTags?: unknown;
  type: string;
  /** Optional: date keys that are blocked (ISO date strings) */
  unavailableDates?: string[] | null;
};

export type ScoredSuggestion = {
  business: BusinessCandidate;
  score: number;
  reasons: string[];
};

export type MatchVenuesResult = {
  matchMode: 'exact' | 'contains' | 'all';
  preferredCity: string | null;
  candidateCount: number;
  items: ScoredSuggestion[];
};

const VENUE_TYPE_MAP: Record<string, VenueType | 'SOFT'> = {
  BANQUET: 'BANQUET_HALL',
  BANQUET_HALL: 'BANQUET_HALL',
  RESORT: 'RESORT',
  FARMHOUSE: 'SOFT',
  HOTEL: 'HOTEL',
  LAWN: 'LAWN',
  ROOFTOP: 'SOFT',
  CONVENTION: 'CONVENTION_CENTER',
  CONVENTION_CENTER: 'CONVENTION_CENTER',
  RESTAURANT: 'RESTAURANT',
  AUDITORIUM: 'AUDITORIUM',
  OTHER: 'SOFT',
};

const EVENT_TYPE_HINTS: Record<string, string[]> = {
  WEDDING: ['wedding', 'banquet', 'lawn', 'resort', 'heritage'],
  RECEPTION: ['reception', 'banquet', 'hall', 'lawn'],
  BIRTHDAY: ['birthday', 'party', 'restaurant', 'banquet'],
  CORPORATE: ['corporate', 'conference', 'convention', 'meeting'],
  CONFERENCE: ['conference', 'convention', 'auditorium', 'meeting'],
  ENGAGEMENT: ['engagement', 'banquet', 'lawn'],
  ANNIVERSARY: ['anniversary', 'banquet', 'restaurant'],
  COCKTAIL: ['cocktail', 'rooftop', 'lounge', 'bar'],
  OTHER: [],
};

const AMENITY_KEYWORDS: Record<string, string[]> = {
  parking: ['parking', 'car park', 'valet'],
  rooms: ['room', 'rooms', 'guest room', 'suite', 'stay', 'bridal'],
  decoration: ['decor', 'decoration', 'floral', 'theme'],
  photography: ['photo', 'photography', 'videography', 'camera'],
  entertainment: ['dj', 'music', 'entertainment', 'sound', 'stage', 'band'],
  accommodation: ['accommodation', 'stay', 'hotel', 'overnight', 'lodging'],
  food: ['veg', 'non-veg', 'non veg', 'catering', 'jain', 'food', 'buffet'],
  indoor: ['indoor', 'banquet', 'hall', 'ac hall'],
  outdoor: ['outdoor', 'lawn', 'garden', 'open air', 'rooftop'],
};

function toNumber(value: unknown): number | null {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function asStringList(value: unknown): string[] {
  if (!value) return [];
  if (Array.isArray(value)) return value.map((v) => String(v).toLowerCase());
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed.map((v) => String(v).toLowerCase());
    } catch {
      return value
        .split(/[,|]/)
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
    }
    return [value.toLowerCase()];
  }
  try {
    const parsed = typeof value === 'object' ? value : JSON.parse(String(value));
    if (Array.isArray(parsed)) return parsed.map((v) => String(v).toLowerCase());
    if (parsed && typeof parsed === 'object') {
      return Object.entries(parsed as Record<string, unknown>)
        .filter(([, v]) => v === true || v === 'true' || v === 1)
        .map(([k]) => k.toLowerCase());
    }
  } catch {
    /* ignore */
  }
  return [];
}

function amenitiesText(amenities: unknown): string {
  if (!amenities) return '';
  if (Array.isArray(amenities)) return amenities.map(String).join(' ').toLowerCase();
  if (typeof amenities === 'string') return amenities.toLowerCase();
  try {
    return JSON.stringify(amenities).toLowerCase();
  } catch {
    return '';
  }
}

function blobFor(business: BusinessCandidate): string {
  return [
    business.businessName,
    business.description,
    business.shortDescription,
    business.address,
    business.city,
    amenitiesText(business.amenities),
    business.venueType,
    asStringList(business.foodOptions).join(' '),
    asStringList(business.avFeatures).join(' '),
    asStringList(business.styleTags).join(' '),
    business.indoorOutdoor,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

function hasKeyword(blob: string, keys: string[]): boolean {
  return keys.some((k) => blob.includes(k));
}

function dateKey(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  if (typeof value === 'string') {
    const m = value.match(/^(\d{4}-\d{2}-\d{2})/);
    if (m) return m[1]!;
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
  }
  return value.toISOString().slice(0, 10);
}

export function canGenerateSuggestions(lead: LeadRequirementInput): boolean {
  if (lead.requirementsCapturedAt) return true;
  if ((lead.requirementsCompleteness ?? 0) >= REQUIREMENTS_COMPLETENESS_GATE) return true;
  const hasCity = Boolean(lead.preferredCity?.trim());
  if (!hasCity) return false;
  const hasGuests = lead.guestCount != null && Number(lead.guestCount) > 0;
  const hasBudget =
    lead.budget != null || lead.budgetMin != null || lead.budgetMax != null;
  const hasEvent = Boolean(lead.eventType);
  return hasGuests || hasBudget || hasEvent;
}

export function meetsRequirementsGate(lead: LeadRequirementInput): boolean {
  return canGenerateSuggestions(lead);
}

export function suggestionGateMessage(lead: LeadRequirementInput): string | null {
  if (canGenerateSuggestions(lead)) return null;
  const missing: string[] = [];
  if (!lead.preferredCity?.trim()) missing.push('preferred city');
  const hasGuests = lead.guestCount != null && Number(lead.guestCount) > 0;
  const hasBudget =
    lead.budget != null || lead.budgetMin != null || lead.budgetMax != null;
  const hasEvent = Boolean(lead.eventType);
  if (!hasGuests && !hasBudget && !hasEvent) {
    missing.push('guest count, budget, or event type');
  }
  return `Add ${missing.join(' and ')} (or use “Save & mark discovery complete”) to generate venue suggestions.`;
}

export function scoreBusinessAgainstLead(
  lead: LeadRequirementInput,
  business: BusinessCandidate,
): ScoredSuggestion {
  const reasons: string[] = [];
  let score = 0;
  const blob = blobFor(business);
  const guests = lead.guestCount ?? null;
  const budgetMin = toNumber(lead.budgetMin) ?? toNumber(lead.budget);
  const budgetMax = toNumber(lead.budgetMax) ?? toNumber(lead.budget);
  const price = toNumber(business.basePrice);
  const preferredCity = lead.preferredCity?.trim().toLowerCase() || '';
  const foodOpts = asStringList(business.foodOptions);
  const av = asStringList(business.avFeatures);
  const styles = asStringList(business.styleTags);
  const amenityList = asStringList(business.amenities);

  // City match (0–20)
  if (preferredCity) {
    const bizCity = (business.city || '').trim().toLowerCase();
    if (bizCity === preferredCity) {
      score += 20;
      reasons.push(`In ${lead.preferredCity!.trim()}`);
    } else if (bizCity.includes(preferredCity) || preferredCity.includes(bizCity)) {
      score += 12;
      reasons.push('Nearby city match');
    } else {
      score += 2;
      reasons.push(`Outside ${lead.preferredCity!.trim()}`);
    }
  } else {
    score += 8;
  }

  // Capacity (0–25)
  if (guests != null && guests > 0) {
    const max = business.capacityMax ?? null;
    const min = business.capacityMin ?? null;
    if (max != null && max >= guests) {
      if (min != null && guests < min) {
        score += 12;
        reasons.push('Capacity slightly above minimum');
      } else {
        score += 25;
        reasons.push(`Fits ${guests} guests`);
      }
    } else if (max != null) {
      score += 4;
      reasons.push('Capacity may be tight');
    } else {
      score += 8;
    }
  } else {
    score += 10;
  }

  // Budget (0–20)
  if (price != null && (budgetMin != null || budgetMax != null)) {
    const low = budgetMin ?? (budgetMax != null ? budgetMax * 0.5 : null);
    const high = budgetMax ?? (budgetMin != null ? budgetMin * 1.5 : null);
    if (low != null && high != null) {
      const widenedLow = low * 0.8;
      const widenedHigh = high * 1.2;
      if (price >= low && price <= high) {
        score += 20;
        reasons.push('Within budget');
      } else if (price >= widenedLow && price <= widenedHigh) {
        score += 14;
        reasons.push('Near budget band');
      } else if (price < low) {
        score += 8;
        reasons.push('Below budget');
      } else {
        score += 3;
        reasons.push('Above budget');
      }
    }
  } else if (price == null) {
    score += 6;
  } else {
    score += 10;
  }

  // Venue type (0–15)
  const pref = (lead.venueTypePreference || '').trim().toUpperCase().replace(/\s+/g, '_');
  if (pref) {
    const mapped = VENUE_TYPE_MAP[pref] ?? 'SOFT';
    if (mapped !== 'SOFT' && business.venueType === mapped) {
      score += 15;
      reasons.push(`Matches ${pref.replace(/_/g, ' ').toLowerCase()}`);
    } else if (
      mapped === 'SOFT' ||
      hasKeyword(blob, [pref.toLowerCase().replace(/_/g, ' '), pref.toLowerCase()])
    ) {
      score += 9;
      reasons.push('Venue type soft match');
    } else {
      score += 3;
    }
  } else {
    score += 6;
  }

  // Event type (0–10) — structured + keyword
  const eventType = (lead.eventType || '').trim().toUpperCase();
  if (eventType) {
    const hints = EVENT_TYPE_HINTS[eventType] || [];
    if (hints.length && hasKeyword(blob, hints)) {
      score += 10;
      reasons.push(`Good for ${eventType.toLowerCase().replace(/_/g, ' ')}`);
    } else if (hints.length === 0) {
      score += 5;
    } else {
      score += 3;
    }
  } else {
    score += 4;
  }

  // Indoor / outdoor (0–8) — structured first
  if (lead.indoorOutdoor && lead.indoorOutdoor !== 'EITHER') {
    const bizIo = (business.indoorOutdoor || '').toUpperCase();
    if (bizIo === lead.indoorOutdoor || bizIo === 'EITHER') {
      score += 8;
      reasons.push(lead.indoorOutdoor === 'INDOOR' ? 'Indoor venue' : 'Outdoor venue');
    } else if (
      (lead.indoorOutdoor === 'INDOOR' && hasKeyword(blob, AMENITY_KEYWORDS.indoor ?? [])) ||
      (lead.indoorOutdoor === 'OUTDOOR' && hasKeyword(blob, AMENITY_KEYWORDS.outdoor ?? []))
    ) {
      score += 5;
      reasons.push(lead.indoorOutdoor === 'INDOOR' ? 'Indoor-friendly' : 'Outdoor-friendly');
    }
  } else {
    score += 3;
  }

  // Parking / rooms / accommodation — structured first (0–12)
  let serviceHits = 0;
  let serviceNeeded = 0;
  if (lead.parkingRequired) {
    serviceNeeded += 1;
    if (business.parkingAvailable || hasKeyword(blob, AMENITY_KEYWORDS.parking ?? [])) {
      serviceHits += 1;
      reasons.push('Parking');
    }
  }
  if (lead.roomsRequired || lead.accommodationRequired) {
    serviceNeeded += 1;
    const roomsOk =
      business.roomsAvailable ||
      (business.roomsCount != null && business.roomsCount > 0) ||
      hasKeyword(blob, AMENITY_KEYWORDS.rooms ?? []) ||
      hasKeyword(blob, AMENITY_KEYWORDS.accommodation ?? []);
    if (roomsOk) {
      serviceHits += 1;
      reasons.push(lead.roomsRequired ? 'Rooms' : 'Accommodation');
    }
  }
  if (serviceNeeded === 0) {
    score += 6;
  } else {
    score += Math.round((serviceHits / serviceNeeded) * 12);
  }

  // Food (0–6)
  if (lead.foodPreference?.trim()) {
    const prefFood = lead.foodPreference.trim().toLowerCase().replace(/[\s-]+/g, '_');
    const aliases = [prefFood, prefFood.replace(/_/g, ' '), prefFood.replace(/non_veg/, 'non-veg')];
    if (
      foodOpts.some((f) => aliases.some((a) => f.includes(a) || a.includes(f))) ||
      hasKeyword(blob, AMENITY_KEYWORDS.food ?? [])
    ) {
      score += 6;
      reasons.push('Food / catering');
    }
  } else {
    score += 3;
  }

  // AV / entertainment (0–6)
  if (lead.entertainmentRequired) {
    if (
      av.some((f) => ['sound', 'dj', 'stage', 'led', 'projector'].includes(f)) ||
      amenityList.some((a) => /sound|dj|stage|projector|led/.test(a)) ||
      hasKeyword(blob, AMENITY_KEYWORDS.entertainment ?? [])
    ) {
      score += 6;
      reasons.push('AV / entertainment');
    }
  } else {
    score += 2;
  }

  // Other amenity flags (0–8)
  let amenityHits = 0;
  const checks: Array<[boolean | null | undefined, string, string]> = [
    [lead.decorationRequired, 'decoration', 'Decoration'],
    [lead.photographyRequired, 'photography', 'Photography'],
  ];
  for (const [required, key, label] of checks) {
    if (required === true) {
      if (
        amenityList.some((a) => (AMENITY_KEYWORDS[key] || []).some((k) => a.includes(k))) ||
        hasKeyword(blob, AMENITY_KEYWORDS[key] || [])
      ) {
        amenityHits += 1;
        reasons.push(label);
      }
    }
  }
  const requiredCount = checks.filter(([r]) => r === true).length;
  if (requiredCount === 0) {
    score += 4;
  } else {
    score += Math.min(8, Math.round((amenityHits / Math.max(requiredCount, 1)) * 8));
  }

  // Style tags (0–5)
  const stylePref = (lead.stylePreference || lead.specialRequirements || '').toLowerCase();
  if (styles.length && stylePref) {
    if (styles.some((s) => stylePref.includes(s))) {
      score += 5;
      reasons.push('Style match');
    }
  } else if (styles.length) {
    score += 2;
  }

  // Locality (0–5)
  if (lead.preferredLocality?.trim()) {
    const loc = lead.preferredLocality.trim().toLowerCase();
    if (blob.includes(loc)) {
      score += 5;
      reasons.push(`Near ${lead.preferredLocality.trim()}`);
    }
  }

  // Soft availability (0–4) — only if unavailableDates provided
  const wantDate = dateKey(lead.preferredDate);
  if (wantDate && business.unavailableDates?.length) {
    if (business.unavailableDates.includes(wantDate)) {
      score = Math.max(0, score - 8);
      reasons.push('Date may be blocked');
    } else {
      score += 4;
    }
  }

  // Quality boost (0–5)
  const rating = business.rating ?? 0;
  if (rating >= 4.5) {
    score += 5;
    reasons.push('High rating');
  } else if (rating >= 4) {
    score += 3;
  } else if (rating >= 3.5) {
    score += 1;
  }
  if (business.isFeatured) {
    score += 2;
    if (!reasons.includes('Featured')) reasons.push('Featured');
  }

  return {
    business,
    score: Math.min(100, Math.max(0, Math.round(score))),
    reasons: reasons.slice(0, 6),
  };
}

export function rankBusinessesForLead(
  lead: LeadRequirementInput,
  businesses: BusinessCandidate[],
  limit = 12,
): ScoredSuggestion[] {
  return businesses
    .map((b) => scoreBusinessAgainstLead(lead, b))
    .sort((a, b) => b.score - a.score || (b.business.rating ?? 0) - (a.business.rating ?? 0))
    .slice(0, limit);
}

/**
 * Pure matcher: rank a pre-fetched candidate pool for requirement input.
 * Callers (staff suggest + public match) own DB pool loading / matchMode cascade.
 */
export function matchVenuesForRequirements(
  requirements: LeadRequirementInput,
  candidates: BusinessCandidate[],
  limit = 12,
): MatchVenuesResult {
  const preferredCity = requirements.preferredCity?.trim() || null;
  const items = rankBusinessesForLead(requirements, candidates, limit);
  return {
    matchMode: 'exact',
    preferredCity,
    candidateCount: candidates.length,
    items,
  };
}
