import { z } from 'zod';
import {
  emptyMatchingProfile,
  type MatchingProfileState,
} from '@/components/venue-matching-profile-fields';

const optionalPositiveInt = z.preprocess(
  (v) => {
    if (v === '' || v === null || v === undefined) return undefined;
    const n = Number(v);
    return Number.isFinite(n) ? n : v;
  },
  z
    .number({ invalid_type_error: 'Must be a whole number' })
    .int('Must be a whole number')
    .positive('Must be greater than 0')
    .optional(),
);

const optionalPositive = z.preprocess(
  (v) => {
    if (v === '' || v === null || v === undefined) return undefined;
    const n = Number(v);
    return Number.isFinite(n) ? n : v;
  },
  z
    .number({ invalid_type_error: 'Must be a number' })
    .positive('Must be greater than 0')
    .optional(),
);

const optionalPhone = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? undefined : String(v).trim()),
  z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile').optional(),
);

const optionalGst = z.preprocess(
  (v) => {
    if (v === '' || v === null || v === undefined) return undefined;
    const s = String(v).trim().toUpperCase();
    return s === '' ? undefined : s;
  },
  z
    .string()
    .regex(
      /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/,
      'Enter a valid 15-character GSTIN',
    )
    .optional(),
);

const optionalPan = z.preprocess(
  (v) => {
    if (v === '' || v === null || v === undefined) return undefined;
    const s = String(v).trim().toUpperCase();
    return s === '' ? undefined : s;
  },
  z
    .string()
    .regex(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/, 'Enter a valid 10-character PAN')
    .optional(),
);

export const onboardingFormSchema = z
  .object({
    type: z.enum([
      'VENUE',
      'CATERER',
      'DECORATOR',
      'DJ',
      'PHOTOGRAPHER',
      'MAKEUP_ARTIST',
      'MEHENDI_ARTIST',
      'BAND',
      'EVENT_PLANNER',
      'OTHER',
    ]),
    businessName: z.string().trim().min(2, 'Business name must be at least 2 characters'),
    ownerName: z.string().trim().min(2, 'Owner name must be at least 2 characters'),
    ownerEmail: z.string().trim().email('Enter a valid email address'),
    ownerPhone: z
      .string()
      .trim()
      .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile'),
    address: z.string().trim().min(5, 'Address must be at least 5 characters'),
    city: z.string().trim().min(2, 'City is required'),
    state: z.string().min(2, 'State is required'),
    pincode: z.string().trim().regex(/^\d{6}$/, 'Pincode must be 6 digits'),
    description: z.string().optional(),
    shortDescription: z.string().optional(),
    capacityMin: optionalPositiveInt,
    capacityMax: optionalPositiveInt,
    basePrice: optionalPositive,
    venueType: z
      .enum([
        'BANQUET_HALL',
        'CONVENTION_CENTER',
        'LAWN',
        'HOTEL',
        'RESORT',
        'RESTAURANT',
        'AUDITORIUM',
      ])
      .optional(),
    gstNumber: optionalGst,
    panNumber: optionalPan,
    primaryContactName: z.string().optional(),
    primaryContactPhone: optionalPhone,
  })
  .superRefine((data, ctx) => {
    if (data.type === 'VENUE' && !data.venueType) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Venue type is required for venues',
        path: ['venueType'],
      });
    }
    if (
      data.capacityMin != null &&
      data.capacityMax != null &&
      data.capacityMin > data.capacityMax
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Maximum capacity must be ≥ minimum capacity',
        path: ['capacityMax'],
      });
    }
  });

export type OnboardingFormValues = z.infer<typeof onboardingFormSchema>;

export const ONBOARDING_STEPS = [
  {
    id: 'business',
    label: 'Business details',
    title: '1. BUSINESS',
    hint: 'Tell us about the venue or vendor you are onboarding.',
    fields: ['type', 'businessName', 'venueType', 'shortDescription', 'description'] as const,
  },
  {
    id: 'owner',
    label: 'Owner & contact',
    title: '2. OWNER',
    hint: 'Owner contact details — used for the CRM login after approval.',
    fields: [
      'ownerName',
      'ownerEmail',
      'ownerPhone',
      'primaryContactName',
      'primaryContactPhone',
    ] as const,
  },
  {
    id: 'location',
    label: 'Location',
    title: '3. LOCATION',
    hint: 'Where is this venue? Sales teams usually fill this on-site.',
    fields: ['address', 'city', 'state', 'pincode'] as const,
  },
  {
    id: 'pricing',
    label: 'Pricing & tax',
    title: '4. PRICING',
    hint: 'Optional for now — capacity, pricing, and tax IDs if you have them.',
    fields: ['basePrice', 'capacityMin', 'capacityMax', 'gstNumber', 'panNumber'] as const,
  },
  {
    id: 'matching',
    label: 'Matching profile',
    title: '5. MATCHING',
    hint: 'Tags help Booking Concierge recommend this venue to the right leads.',
    fields: [] as const,
  },
  {
    id: 'photos',
    label: 'Photos',
    title: '6. PHOTOS',
    hint: 'Photos are optional but speed up verification and make listings stronger.',
    fields: [] as const,
  },
  {
    id: 'review',
    label: 'Review & submit',
    title: '7. REVIEW',
    hint: 'Quick check before sending this to Super Admin for verification.',
    fields: [] as const,
  },
] as const;

export type OnboardingStepId = (typeof ONBOARDING_STEPS)[number]['id'];

export const FORM_FIELD_KEYS = new Set([
  'type',
  'businessName',
  'ownerName',
  'ownerEmail',
  'ownerPhone',
  'address',
  'city',
  'state',
  'pincode',
  'description',
  'shortDescription',
  'capacityMin',
  'capacityMax',
  'basePrice',
  'venueType',
  'gstNumber',
  'panNumber',
  'primaryContactName',
  'primaryContactPhone',
]);

export const defaultOnboardingValues = (): OnboardingFormValues =>
  ({
    type: 'VENUE',
    state: 'Karnataka',
    city: 'Bangalore',
    venueType: 'BANQUET_HALL',
    businessName: '',
    ownerName: '',
    ownerEmail: '',
    ownerPhone: '',
    address: '',
    pincode: '',
    description: '',
    shortDescription: '',
    gstNumber: '',
    panNumber: '',
    primaryContactName: '',
    primaryContactPhone: '',
  }) as OnboardingFormValues;

const stepSchemas: Record<number, z.ZodTypeAny> = {
  0: z
    .object({
      type: z.enum([
        'VENUE',
        'CATERER',
        'DECORATOR',
        'DJ',
        'PHOTOGRAPHER',
        'MAKEUP_ARTIST',
        'MEHENDI_ARTIST',
        'BAND',
        'EVENT_PLANNER',
        'OTHER',
      ]),
      businessName: z.string().trim().min(2, 'Business name must be at least 2 characters'),
      venueType: z
        .enum([
          'BANQUET_HALL',
          'CONVENTION_CENTER',
          'LAWN',
          'HOTEL',
          'RESORT',
          'RESTAURANT',
          'AUDITORIUM',
        ])
        .optional(),
      shortDescription: z.string().optional(),
      description: z.string().optional(),
    })
    .superRefine((data, ctx) => {
      if (data.type === 'VENUE' && !data.venueType) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Venue type is required for venues',
          path: ['venueType'],
        });
      }
    }),
  1: z.object({
    ownerName: z.string().trim().min(2, 'Owner name must be at least 2 characters'),
    ownerEmail: z.string().trim().email('Enter a valid email address'),
    ownerPhone: z
      .string()
      .trim()
      .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile'),
    primaryContactName: z.string().optional(),
    primaryContactPhone: optionalPhone,
  }),
  2: z.object({
    address: z.string().trim().min(5, 'Address must be at least 5 characters'),
    city: z.string().trim().min(2, 'City is required'),
    state: z.string().min(2, 'State is required'),
    pincode: z.string().trim().regex(/^\d{6}$/, 'Pincode must be 6 digits'),
  }),
  3: z
    .object({
      basePrice: optionalPositive,
      capacityMin: optionalPositiveInt,
      capacityMax: optionalPositiveInt,
      gstNumber: optionalGst,
      panNumber: optionalPan,
    })
    .superRefine((data, ctx) => {
      if (
        data.capacityMin != null &&
        data.capacityMax != null &&
        data.capacityMin > data.capacityMax
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Maximum capacity must be ≥ minimum capacity',
          path: ['capacityMax'],
        });
      }
    }),
};

export function validateStep(
  stepIndex: number,
  values: OnboardingFormValues,
): { success: true } | { success: false; fieldErrors: Record<string, string> } {
  if (stepIndex === 4 || stepIndex === 5) return { success: true };

  const toFieldErrors = (issues: z.ZodIssue[]) => {
    const fieldErrors: Record<string, string> = {};
    for (const issue of issues) {
      const key = issue.path.length ? String(issue.path[0]) : 'form';
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return fieldErrors;
  };

  if (stepIndex === 6) {
    const parsed = onboardingFormSchema.safeParse(values);
    if (parsed.success) return { success: true };
    return { success: false, fieldErrors: toFieldErrors(parsed.error.issues) };
  }

  const schema = stepSchemas[stepIndex];
  if (!schema) return { success: true };

  // Only validate fields for this step (avoid unrelated form noise).
  const stepFields = ONBOARDING_STEPS[stepIndex]?.fields ?? [];
  const slice: Record<string, unknown> = {};
  for (const key of stepFields) {
    slice[key] = (values as Record<string, unknown>)[key];
  }
  // Step 0 refine needs type even when checking venueType.
  if (stepIndex === 0) slice.type = values.type;

  const parsed = schema.safeParse(slice);
  if (parsed.success) return { success: true };
  return { success: false, fieldErrors: toFieldErrors(parsed.error.issues) };
}

export function validateMatchingProfile(
  profile: MatchingProfileState,
): Partial<Record<'parkingCapacity' | 'roomsCount', string>> {
  const errors: Partial<Record<'parkingCapacity' | 'roomsCount', string>> = {};
  const check = (raw: string, key: 'parkingCapacity' | 'roomsCount') => {
    if (!raw.trim()) return;
    const n = Number(raw);
    if (!Number.isFinite(n) || !Number.isInteger(n) || n < 0) {
      errors[key] = 'Enter a whole number (0 or more)';
    }
  };
  check(profile.parkingCapacity, 'parkingCapacity');
  check(profile.roomsCount, 'roomsCount');
  return errors;
}

export function isDraftPlaceholder(business: {
  ownerEmail?: string | null;
  ownerPhone?: string | null;
  address?: string | null;
  pincode?: string | null;
}) {
  return (
    business.ownerEmail === 'draft@pending.local' ||
    business.ownerPhone === '6000000000' ||
    business.address === 'Pending' ||
    business.pincode === '000000'
  );
}

export function businessToFormValues(business: Record<string, unknown>): OnboardingFormValues {
  const base = defaultOnboardingValues();
  const pick = (key: keyof OnboardingFormValues, fallback: unknown) => {
    const v = business[key];
    return v == null || v === '' ? fallback : v;
  };

  const ownerEmail = String(pick('ownerEmail', ''));
  const ownerPhone = String(pick('ownerPhone', ''));
  const address = String(pick('address', ''));
  const city = String(pick('city', ''));
  const state = String(pick('state', base.state));
  const pincode = String(pick('pincode', ''));
  const ownerName = String(pick('ownerName', ''));

  return {
    ...base,
    type: (pick('type', 'VENUE') as OnboardingFormValues['type']) || 'VENUE',
    businessName: String(pick('businessName', '')),
    ownerName: ownerName === 'Pending' ? '' : ownerName,
    ownerEmail: ownerEmail === 'draft@pending.local' ? '' : ownerEmail,
    ownerPhone: ownerPhone === '6000000000' ? '' : ownerPhone,
    address: address === 'Pending' ? '' : address,
    city: city === 'Pending' ? base.city : city,
    state: state === 'Pending' ? base.state : state,
    pincode: pincode === '000000' ? '' : pincode,
    description: String(pick('description', '') || ''),
    shortDescription: String(pick('shortDescription', '') || ''),
    capacityMin: (business.capacityMin as number | undefined) ?? undefined,
    capacityMax: (business.capacityMax as number | undefined) ?? undefined,
    basePrice:
      business.basePrice != null && business.basePrice !== ''
        ? Number(business.basePrice)
        : undefined,
    venueType: (pick('venueType', 'BANQUET_HALL') as OnboardingFormValues['venueType']) || undefined,
    gstNumber: String(pick('gstNumber', '') || ''),
    panNumber: String(pick('panNumber', '') || ''),
    primaryContactName: String(pick('primaryContactName', '') || ''),
    primaryContactPhone: String(pick('primaryContactPhone', '') || ''),
  };
}

export function businessToMatchingProfile(business: Record<string, unknown>): MatchingProfileState {
  const empty = emptyMatchingProfile();
  return {
    amenities: Array.isArray(business.amenities) ? (business.amenities as string[]) : [],
    indoorOutdoor: (business.indoorOutdoor as MatchingProfileState['indoorOutdoor']) || '',
    foodOptions: Array.isArray(business.foodOptions) ? (business.foodOptions as string[]) : [],
    parkingAvailable: Boolean(business.parkingAvailable),
    parkingCapacity:
      business.parkingCapacity != null ? String(business.parkingCapacity) : '',
    roomsAvailable: Boolean(business.roomsAvailable),
    roomsCount: business.roomsCount != null ? String(business.roomsCount) : '',
    avFeatures: Array.isArray(business.avFeatures) ? (business.avFeatures as string[]) : [],
    styleTags: Array.isArray(business.styleTags) ? (business.styleTags as string[]) : [],
  };
}

export { emptyMatchingProfile };
