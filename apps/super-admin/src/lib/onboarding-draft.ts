import {
  matchingProfileToPayload,
  type MatchingProfileState,
} from '@/components/venue-matching-profile-fields';
import {
  createSalesDraft,
  submitSalesDraft,
  updateSalesDraft,
  type BusinessDetail,
} from '@/lib/business';
import {
  defaultOnboardingValues,
  type OnboardingFormValues,
} from '@/lib/onboarding-schema';

const STORAGE_KEY = 'vm_sales_onboarding_draft_v1';

export type LocalOnboardingDraft = {
  serverId: string | null;
  stepIndex: number;
  values: OnboardingFormValues;
  matchingProfile: MatchingProfileState;
  images: Array<{ url: string; caption?: string; isPrimary?: boolean }>;
  updatedAt: string;
};

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'offline' | 'error';

export function readLocalDraft(): LocalOnboardingDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as LocalOnboardingDraft;
  } catch {
    return null;
  }
}

export function writeLocalDraft(draft: LocalOnboardingDraft) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ ...draft, updatedAt: new Date().toISOString() }),
  );
}

export function clearLocalDraft() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STORAGE_KEY);
}

export function buildApiPayload(
  values: OnboardingFormValues,
  matchingProfile: MatchingProfileState,
  images: Array<{ url: string; caption?: string; isPrimary?: boolean }>,
  opts?: { draft?: boolean },
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    type: values.type,
    businessName: values.businessName.trim(),
  };

  const trimOrEmpty = (v?: string | null) => (v?.trim() ? v.trim() : '');

  if (opts?.draft) {
    // Always send clearable fields so emptied inputs wipe previous draft values on the server.
    payload.ownerName = trimOrEmpty(values.ownerName) || undefined;
    payload.ownerEmail = trimOrEmpty(values.ownerEmail).toLowerCase() || undefined;
    payload.ownerPhone = trimOrEmpty(values.ownerPhone) || undefined;
    payload.address = trimOrEmpty(values.address) || undefined;
    payload.city = trimOrEmpty(values.city) || undefined;
    payload.state = trimOrEmpty(values.state) || undefined;
    payload.pincode = trimOrEmpty(values.pincode) || undefined;
    payload.description = trimOrEmpty(values.description);
    payload.shortDescription = trimOrEmpty(values.shortDescription);
    payload.gstNumber = values.gstNumber ? String(values.gstNumber).trim().toUpperCase() : '';
    payload.panNumber = values.panNumber ? String(values.panNumber).trim().toUpperCase() : '';
    payload.primaryContactName = trimOrEmpty(values.primaryContactName);
    payload.primaryContactPhone = values.primaryContactPhone || '';
    payload.capacityMin = values.capacityMin ?? null;
    payload.capacityMax = values.capacityMax ?? null;
    payload.basePrice = values.basePrice ?? null;
    if (values.type === 'VENUE' && values.venueType) payload.venueType = values.venueType;
    payload.images = images;
    Object.assign(payload, matchingProfileToPayload(matchingProfile));
    return payload;
  }

  if (values.ownerName?.trim()) payload.ownerName = values.ownerName.trim();
  if (values.ownerEmail?.trim()) payload.ownerEmail = values.ownerEmail.trim().toLowerCase();
  if (values.ownerPhone?.trim()) payload.ownerPhone = values.ownerPhone.trim();
  if (values.address?.trim()) payload.address = values.address.trim();
  if (values.city?.trim()) payload.city = values.city.trim();
  if (values.state?.trim()) payload.state = values.state.trim();
  if (values.pincode?.trim()) payload.pincode = values.pincode.trim();
  if (values.description?.trim()) payload.description = values.description.trim();
  if (values.shortDescription?.trim()) payload.shortDescription = values.shortDescription.trim();
  if (values.gstNumber) payload.gstNumber = values.gstNumber;
  if (values.panNumber) payload.panNumber = values.panNumber;
  if (values.primaryContactName?.trim()) {
    payload.primaryContactName = values.primaryContactName.trim();
  }
  if (values.primaryContactPhone) payload.primaryContactPhone = values.primaryContactPhone;
  if (values.capacityMin != null) payload.capacityMin = values.capacityMin;
  if (values.capacityMax != null) payload.capacityMax = values.capacityMax;
  if (values.basePrice != null) payload.basePrice = values.basePrice;
  if (values.type === 'VENUE' && values.venueType) payload.venueType = values.venueType;
  if (images.length) payload.images = images;
  Object.assign(payload, matchingProfileToPayload(matchingProfile));

  payload.ownerName = values.ownerName.trim();
  payload.ownerEmail = values.ownerEmail.trim().toLowerCase();
  payload.ownerPhone = values.ownerPhone.trim();
  payload.address = values.address.trim();
  payload.city = values.city.trim();
  payload.state = values.state.trim();
  payload.pincode = values.pincode.trim();

  return payload;
}

export async function upsertServerDraft(args: {
  serverId: string | null;
  values: OnboardingFormValues;
  matchingProfile: MatchingProfileState;
  images: Array<{ url: string; caption?: string; isPrimary?: boolean }>;
}): Promise<BusinessDetail> {
  const payload = buildApiPayload(args.values, args.matchingProfile, args.images, {
    draft: true,
  });
  if (!args.values.businessName.trim() || args.values.businessName.trim().length < 2) {
    throw new Error('Business name is required to save a draft');
  }
  if (args.serverId) {
    return updateSalesDraft(args.serverId, payload);
  }
  return createSalesDraft(payload);
}

export async function submitOnboarding(args: {
  serverId: string | null;
  values: OnboardingFormValues;
  matchingProfile: MatchingProfileState;
  images: Array<{ url: string; caption?: string; isPrimary?: boolean }>;
}): Promise<BusinessDetail> {
  const payload = buildApiPayload(args.values, args.matchingProfile, args.images, {
    draft: false,
  });
  if (args.serverId) {
    return submitSalesDraft(args.serverId, payload);
  }
  // No draft yet — create then submit
  const draft = await createSalesDraft(
    buildApiPayload(args.values, args.matchingProfile, args.images, { draft: true }),
  );
  return submitSalesDraft(draft.id, payload);
}

export function emptyLocalDraft(partial?: Partial<LocalOnboardingDraft>): LocalOnboardingDraft {
  return {
    serverId: null,
    stepIndex: 0,
    values: defaultOnboardingValues(),
    matchingProfile: {
      amenities: [],
      indoorOutdoor: '',
      foodOptions: [],
      parkingAvailable: false,
      parkingCapacity: '',
      roomsAvailable: false,
      roomsCount: '',
      avFeatures: [],
      styleTags: [],
    },
    images: [],
    updatedAt: new Date().toISOString(),
    ...partial,
  };
}
