import { z } from 'zod';

export const emailSchema = z.string().email('Invalid email address');
export const phoneSchema = z.string().regex(/^[6-9]\d{9}$/, 'Invalid Indian phone number');
export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Password must contain an uppercase letter')
  .regex(/[0-9]/, 'Password must contain a number');

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: passwordSchema,
});

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  firstName: z.string().min(2, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  phone: phoneSchema,
});

export const otpRequestSchema = z.object({
  phone: phoneSchema,
});

export const otpVerifySchema = z.object({
  phone: phoneSchema,
  otp: z.string().regex(/^\d{4,6}$/, 'OTP must be 4–6 digits'),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

export const logoutSchema = z.object({
  refreshToken: z.string().min(1).optional(),
});

export const venueSearchSchema = z.object({
  city: z.string().optional(),
  query: z.string().optional(),
  type: z.string().optional(),
  minCapacity: z.coerce.number().optional(),
  maxCapacity: z.coerce.number().optional(),
  minPrice: z.coerce.number().optional(),
  maxPrice: z.coerce.number().optional(),
  eventDate: z.string().optional(),
  amenities: z.string().optional(),
  rating: z.coerce.number().min(1).max(5).optional(),
  isFeatured: z.coerce.boolean().optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

export const createReviewSchema = z.object({
  venueId: z.string().cuid().optional(),
  businessId: z.string().cuid().optional(),
  bookingId: z.string().cuid().optional(),
  rating: z.number().min(1).max(5),
  title: z.string().optional(),
  comment: z.string().min(10, 'Review must be at least 10 characters'),
  pros: z.string().optional(),
  cons: z.string().optional(),
}).refine((d) => d.venueId || d.businessId, { message: 'venueId or businessId required' });

export const createSalesExecutiveSchema = z.object({
  email: emailSchema,
  /** Optional — when omitted, API generates a temporary password and emails it. */
  password: passwordSchema.optional(),
  firstName: z.string().min(2),
  lastName: z.string().min(1),
  phone: phoneSchema,
  assignedArea: z.string().optional(),
  assignedCity: z.string().optional(),
  joiningDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional(),
  avatar: z.string().url().optional(),
  notes: z.string().max(5000).optional(),
});

export const updateSalesExecutiveStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED', 'INACTIVE']),
});

export const createLeadExecutiveSchema = z.object({
  email: emailSchema,
  /** Optional — when omitted, API generates a temporary password and emails it. */
  password: passwordSchema.optional(),
  firstName: z.string().min(2),
  lastName: z.string().min(1),
  phone: phoneSchema,
  department: z.string().max(120).optional(),
  joiningDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional(),
  city: z.string().max(100).optional(),
  state: z.string().max(100).optional(),
  languagesKnown: z.array(z.string().min(1).max(60)).max(20).optional(),
  shiftTiming: z.string().max(120).optional(),
  notes: z.string().max(5000).optional(),
  teamId: z.string().cuid().optional(),
  managerId: z.string().cuid().optional(),
  avatar: z.string().url().optional(),
});

export const updateLeadExecutiveSchema = z.object({
  firstName: z.string().min(2).optional(),
  lastName: z.string().min(1).optional(),
  phone: phoneSchema.optional(),
  department: z.string().max(120).nullable().optional(),
  joiningDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).nullable().optional(),
  city: z.string().max(100).nullable().optional(),
  state: z.string().max(100).nullable().optional(),
  languagesKnown: z.array(z.string().min(1).max(60)).max(20).nullable().optional(),
  shiftTiming: z.string().max(120).nullable().optional(),
  notes: z.string().max(5000).nullable().optional(),
  teamId: z.string().cuid().nullable().optional(),
  managerId: z.string().cuid().nullable().optional(),
  avatar: z.string().url().nullable().optional(),
});

export const updateLeadExecutiveStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED', 'INACTIVE']),
});

export const employeeListQuerySchema = z.object({
  q: z.string().max(120).optional(),
  role: z.enum(['SALES_EXECUTIVE', 'LEAD_EXECUTIVE', 'ALL']).optional(),
  status: z.enum(['ACTIVE', 'SUSPENDED', 'INACTIVE', 'ALL']).optional(),
  attendance: z.enum(['CHECKED_IN', 'CHECKED_OUT', 'ALL']).optional(),
  joiningFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  joiningTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export const employeeStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED', 'INACTIVE']),
});

export const attendanceRangeQuerySchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export const attendanceMonthQuerySchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/, 'Use YYYY-MM'),
});

export const importMonthlyAttendanceSchema = z.object({
  csv: z.string().min(10).max(2_000_000),
  /** When true, replaces existing sessions on the same date for matched employees. Default true. */
  replaceExisting: z.boolean().optional().default(true),
});

export const createEmployeeUnifiedSchema = z.discriminatedUnion('role', [
  z.object({
    role: z.literal('SALES_EXECUTIVE'),
    email: emailSchema,
    password: passwordSchema.optional(),
    firstName: z.string().min(2),
    lastName: z.string().min(1),
    phone: phoneSchema,
    assignedArea: z.string().optional(),
    assignedCity: z.string().optional(),
    joiningDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional(),
    avatar: z.string().url().optional(),
    notes: z.string().max(5000).optional(),
  }),
  z.object({
    role: z.literal('LEAD_EXECUTIVE'),
    email: emailSchema,
    password: passwordSchema.optional(),
    firstName: z.string().min(2),
    lastName: z.string().min(1),
    phone: phoneSchema,
    department: z.string().max(120).optional(),
    joiningDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional(),
    city: z.string().max(100).optional(),
    state: z.string().max(100).optional(),
    languagesKnown: z.array(z.string().min(1).max(60)).max(20).optional(),
    shiftTiming: z.string().max(120).optional(),
    notes: z.string().max(5000).optional(),
    avatar: z.string().url().optional(),
  }),
]);

export const businessTypeSchema = z.enum([
  'VENUE', 'CATERER', 'DECORATOR', 'DJ', 'PHOTOGRAPHER',
  'MAKEUP_ARTIST', 'MEHENDI_ARTIST', 'BAND', 'EVENT_PLANNER', 'OTHER',
]);

export const venueTypeSchema = z.enum([
  'BANQUET_HALL', 'CONVENTION_CENTER', 'LAWN', 'HOTEL', 'RESORT', 'RESTAURANT', 'AUDITORIUM',
]);

/** Empty / blank → undefined; otherwise trim + uppercase for GSTIN checks. */
export const gstNumberSchema = z.preprocess(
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

/** Empty / blank → undefined; otherwise trim + uppercase for PAN checks. */
export const panNumberSchema = z.preprocess(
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

const optionalPhoneField = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? undefined : v),
  phoneSchema.optional(),
);

const createBusinessBaseSchema = z.object({
  type: businessTypeSchema,
  businessName: z.string().min(2, 'Business name must be at least 2 characters'),
  ownerName: z.string().min(2, 'Owner name must be at least 2 characters'),
  ownerEmail: emailSchema,
  ownerPhone: phoneSchema,
  gstNumber: gstNumberSchema,
  panNumber: panNumberSchema,
  registrationNumber: z.string().optional(),
  description: z.string().optional(),
  shortDescription: z.string().optional(),
  address: z.string().min(5, 'Address must be at least 5 characters'),
  city: z.string().min(2, 'City is required'),
  state: z.string().min(2, 'State is required'),
  pincode: z.string().regex(/^\d{6}$/, 'Pincode must be 6 digits'),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  capacityMin: z
    .number({ invalid_type_error: 'Minimum capacity must be a number' })
    .int('Minimum capacity must be a whole number')
    .positive('Minimum capacity must be greater than 0')
    .optional(),
  capacityMax: z
    .number({ invalid_type_error: 'Maximum capacity must be a number' })
    .int('Maximum capacity must be a whole number')
    .positive('Maximum capacity must be greater than 0')
    .optional(),
  basePrice: z
    .number({ invalid_type_error: 'Base price must be a number' })
    .positive('Base price must be greater than 0')
    .optional(),
  amenities: z.array(z.string()).optional(),
  indoorOutdoor: z.enum(['INDOOR', 'OUTDOOR', 'EITHER']).optional(),
  foodOptions: z.array(z.string()).optional(),
  parkingAvailable: z.boolean().optional(),
  parkingCapacity: z
    .number({ invalid_type_error: 'Parking capacity must be a number' })
    .int('Parking capacity must be a whole number')
    .nonnegative('Parking capacity cannot be negative')
    .optional(),
  roomsAvailable: z.boolean().optional(),
  roomsCount: z
    .number({ invalid_type_error: 'Rooms count must be a number' })
    .int('Rooms count must be a whole number')
    .nonnegative('Rooms count cannot be negative')
    .optional(),
  avFeatures: z.array(z.string()).optional(),
  styleTags: z.array(z.string()).optional(),
  operatingHours: z.record(z.string()).optional(),
  cancellationPolicy: z.string().optional(),
  terms: z.string().optional(),
  primaryContactName: z.string().optional(),
  primaryContactPhone: optionalPhoneField,
  secondaryContactName: z.string().optional(),
  secondaryContactPhone: optionalPhoneField,
  bankAccountName: z.string().optional(),
  bankAccountNumber: z.string().optional(),
  bankIfsc: z.string().optional(),
  venueType: venueTypeSchema.optional(),
  images: z
    .array(
      z.object({
        url: z.string().url('Image URL is invalid'),
        caption: z.string().optional(),
        isPrimary: z.boolean().optional(),
      }),
    )
    .optional(),
  documents: z
    .array(
      z.object({
        type: z.string(),
        name: z.string(),
        url: z.string().url('Document URL is invalid'),
      }),
    )
    .optional(),
});

function refineBusinessFields(
  data: {
    type?: z.infer<typeof businessTypeSchema>;
    venueType?: z.infer<typeof venueTypeSchema>;
    capacityMin?: number | null;
    capacityMax?: number | null;
  },
  ctx: z.RefinementCtx,
  opts: { requireVenueType: boolean },
) {
  if (opts.requireVenueType && data.type === 'VENUE' && !data.venueType) {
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
      message: 'Maximum capacity must be greater than or equal to minimum',
      path: ['capacityMax'],
    });
  }
}

export const createBusinessSchema = createBusinessBaseSchema.superRefine((data, ctx) =>
  refineBusinessFields(data, ctx, { requireVenueType: true }),
);

export const updateBusinessSchema = createBusinessBaseSchema.partial().superRefine((data, ctx) =>
  refineBusinessFields(data, ctx, { requireVenueType: false }),
);

/** Sales onboarding draft — only type + name required; other fields validated when present. */
const clearableGstSchema = z.preprocess(
  (v) => {
    if (v === '' || v === null || v === undefined) return null;
    const s = String(v).trim().toUpperCase();
    return s === '' ? null : s;
  },
  z
    .string()
    .regex(
      /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/,
      'Enter a valid 15-character GSTIN',
    )
    .nullable(),
);

const clearablePanSchema = z.preprocess(
  (v) => {
    if (v === '' || v === null || v === undefined) return null;
    const s = String(v).trim().toUpperCase();
    return s === '' ? null : s;
  },
  z
    .string()
    .regex(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/, 'Enter a valid 10-character PAN')
    .nullable(),
);

const clearablePhoneField = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? null : v),
  phoneSchema.nullable(),
);

const salesDraftBaseSchema = z.object({
  type: businessTypeSchema,
  businessName: z.string().min(2, 'Business name must be at least 2 characters'),
  ownerName: z.string().min(2).optional(),
  ownerEmail: emailSchema.optional(),
  ownerPhone: phoneSchema.optional(),
  gstNumber: clearableGstSchema.optional(),
  panNumber: clearablePanSchema.optional(),
  registrationNumber: z.string().nullish(),
  description: z.string().nullish(),
  shortDescription: z.string().nullish(),
  address: z.string().min(5).optional(),
  city: z.string().min(2).optional(),
  state: z.string().min(2).optional(),
  pincode: z.string().regex(/^\d{6}$/).optional(),
  latitude: z.number().nullish(),
  longitude: z.number().nullish(),
  capacityMin: z.number().int().positive().nullish(),
  capacityMax: z.number().int().positive().nullish(),
  basePrice: z.number().positive().nullish(),
  amenities: z.array(z.string()).optional(),
  indoorOutdoor: z.enum(['INDOOR', 'OUTDOOR', 'EITHER']).nullish(),
  foodOptions: z.array(z.string()).optional(),
  parkingAvailable: z.boolean().optional(),
  parkingCapacity: z.number().int().nonnegative().nullish(),
  roomsAvailable: z.boolean().optional(),
  roomsCount: z.number().int().nonnegative().nullish(),
  avFeatures: z.array(z.string()).optional(),
  styleTags: z.array(z.string()).optional(),
  operatingHours: z.record(z.string()).optional(),
  cancellationPolicy: z.string().nullish(),
  terms: z.string().nullish(),
  primaryContactName: z.string().nullish(),
  primaryContactPhone: clearablePhoneField.optional(),
  secondaryContactName: z.string().nullish(),
  secondaryContactPhone: clearablePhoneField.optional(),
  bankAccountName: z.string().nullish(),
  bankAccountNumber: z.string().nullish(),
  bankIfsc: z.string().nullish(),
  venueType: venueTypeSchema.optional(),
  images: z
    .array(
      z.object({
        url: z.string().url(),
        caption: z.string().optional(),
        isPrimary: z.boolean().optional(),
      }),
    )
    .optional(),
});

export const createSalesDraftSchema = salesDraftBaseSchema.superRefine((data, ctx) =>
  refineBusinessFields(data, ctx, { requireVenueType: false }),
);

export const updateSalesDraftSchema = salesDraftBaseSchema.partial().superRefine((data, ctx) =>
  refineBusinessFields(data, ctx, { requireVenueType: false }),
);

export type CreateSalesDraftInput = z.infer<typeof createSalesDraftSchema>;
export type UpdateSalesDraftInput = z.infer<typeof updateSalesDraftSchema>;

export const businessVerificationSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT', 'REQUEST_CHANGES', 'SUSPEND', 'RESTORE']),
  notes: z.string().optional(),
});

export const createBookingSchema = z.object({
  businessId: z.string().cuid(),
  eventType: z.enum([
    'WEDDING', 'RECEPTION', 'BIRTHDAY', 'CORPORATE',
    'CONFERENCE', 'ENGAGEMENT', 'ANNIVERSARY', 'OTHER',
  ]),
  eventDate: z.string(),
  eventStartTime: z.string().optional(),
  eventEndTime: z.string().optional(),
  guestCount: z.number().min(1).max(10000),
  packageIds: z.array(z.string()).optional(),
  specialRequests: z.string().optional(),
});

export const bookingStatusSchema = z.enum([
  'INQUIRY',
  'PENDING_OWNER_APPROVAL',
  'CONFIRMED',
  'PARTIALLY_PAID',
  'FULLY_PAID',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
  'REFUNDED',
]);

export const ownerBookingActionSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT', 'COUNTER_OFFER', 'REQUEST_INFO']),
  reason: z.string().optional(),
  counterAmount: z.number().positive().optional(),
  message: z.string().optional(),
});

export const ownerCreateBookingSchema = z.object({
  businessId: z.string().cuid(),
  eventType: z.enum([
    'WEDDING',
    'RECEPTION',
    'BIRTHDAY',
    'CORPORATE',
    'CONFERENCE',
    'ENGAGEMENT',
    'ANNIVERSARY',
    'OTHER',
  ]),
  eventDate: z.string(),
  eventStartTime: z.string().optional(),
  eventEndTime: z.string().optional(),
  guestCount: z.number().min(1).max(10000),
  packageIds: z.array(z.string()).optional(),
  specialRequests: z.string().optional(),
  internalNotes: z.string().optional(),
  /** Walk-in customer details */
  customerFirstName: z.string().min(1),
  customerLastName: z.string().optional(),
  customerPhone: z.string().min(8),
  customerEmail: z.string().email().optional(),
  /** Owner-created bookings default to CONFIRMED */
  status: z.enum(['INQUIRY', 'CONFIRMED', 'PENDING_OWNER_APPROVAL']).optional(),
  /** Optional override of computed total (before tax if using base pricing path) */
  quotedAmount: z.number().positive().optional(),
});

export const ownerUpdateBookingSchema = z.object({
  status: z
    .enum([
      'INQUIRY',
      'PENDING_OWNER_APPROVAL',
      'CONFIRMED',
      'PARTIALLY_PAID',
      'FULLY_PAID',
      'IN_PROGRESS',
      'COMPLETED',
      'CANCELLED',
    ])
    .optional(),
  guestCount: z.number().min(1).max(10000).optional(),
  eventDate: z.string().optional(),
  eventStartTime: z.string().optional(),
  eventEndTime: z.string().optional(),
  specialRequests: z.string().optional(),
  internalNotes: z.string().optional(),
  cancelReason: z.string().optional(),
  totalAmount: z.number().positive().optional(),
});

export type OwnerCreateBookingInput = z.infer<typeof ownerCreateBookingSchema>;
export type OwnerUpdateBookingInput = z.infer<typeof ownerUpdateBookingSchema>;

export const businessSearchSchema = z.object({
  city: z.string().optional(),
  query: z.string().optional(),
  type: businessTypeSchema.optional(),
  minCapacity: z.coerce.number().optional(),
  maxCapacity: z.coerce.number().optional(),
  minPrice: z.coerce.number().optional(),
  maxPrice: z.coerce.number().optional(),
  rating: z.coerce.number().min(1).max(5).optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

export const createLeadSchema = z.object({
  firstName: z.string().min(2),
  lastName: z.string().optional(),
  email: emailSchema.optional(),
  phone: phoneSchema,
  venueId: z.string().optional(),
  eventType: z.string().optional(),
  eventDate: z.string().optional(),
  guestCount: z.number().optional(),
  budget: z.number().optional(),
  notes: z.string().optional(),
  source: z.enum([
    'WEBSITE', 'PHONE', 'REFERRAL', 'WALK_IN', 'SOCIAL_MEDIA', 'ADVERTISEMENT',
  ]).optional(),
});

export const paginationSchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type VenueSearchInput = z.infer<typeof venueSearchSchema>;
export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type BookingStatusInput = z.infer<typeof bookingStatusSchema>;
export type OwnerBookingActionInput = z.infer<typeof ownerBookingActionSchema>;
export type CreateLeadInput = z.infer<typeof createLeadSchema>;
export type CreateReviewInput = z.infer<typeof createReviewSchema>;
export type CreateBusinessInput = z.infer<typeof createBusinessSchema>;
export type BusinessVerificationInput = z.infer<typeof businessVerificationSchema>;

export const guestSideSchema = z.enum(['BRIDE', 'GROOM', 'BOTH', 'OTHER']);
export const guestCategorySchema = z.enum(['FAMILY', 'FRIENDS', 'VIP', 'KIDS', 'VENDOR', 'OTHERS']);
export const rsvpStatusSchema = z.enum(['PENDING', 'ACCEPTED', 'DECLINED', 'MAYBE']);
export const mealPreferenceSchema = z.enum(['VEG', 'NON_VEG', 'VEGAN', 'JAIN', 'KIDS_MEAL', 'NONE']);

export const sendInvitationSchema = z.object({
  guestIds: z.array(z.string()).min(1),
  templateId: z.string().min(1),
  channel: z.enum(['WHATSAPP', 'EMAIL', 'SMS']).default('WHATSAPP'),
  personalMessage: z.string().optional(),
});

export const workspaceRoleSchema = z.enum([
  'EVENT_OWNER',
  'CO_OWNER',
  'FAMILY_MEMBER',
  'WEDDING_PLANNER',
  'VIEWER',
]);

export const guestOwnerTypeSchema = z.enum([
  'BRIDE_SIDE',
  'GROOM_SIDE',
  'BOTH_FAMILIES',
  'VIP',
  'VENDOR',
  'INTERNAL',
]);

export const createGuestSchema = z.object({
  fullName: z.string().min(2, 'Full name is required'),
  phone: z.string().optional(),
  email: z.string().email().optional().or(z.literal('')),
  side: guestSideSchema.default('BRIDE'),
  category: guestCategorySchema.default('FRIENDS'),
  guestOwnerType: guestOwnerTypeSchema.optional(),
  familyGroup: z.string().optional(),
  relationship: z.string().optional(),
  familyMembers: z.coerce.number().int().min(1).max(20).default(1),
  mealPreference: mealPreferenceSchema.default('VEG'),
  parkingRequired: z.boolean().default(false),
  roomRequired: z.boolean().default(false),
  notes: z.string().optional(),
});

export const updateGuestSchema = createGuestSchema.partial().extend({
  rsvpStatus: rsvpStatusSchema.optional(),
  invitationStatus: z.enum(['NOT_SENT', 'SENT', 'DELIVERED', 'OPENED', 'FAILED']).optional(),
  checkedIn: z.boolean().optional(),
});

export const guestListQuerySchema = z.object({
  search: z.string().optional(),
  side: guestSideSchema.optional(),
  category: guestCategorySchema.optional(),
  rsvpStatus: rsvpStatusSchema.optional(),
  invitationStatus: z.string().optional(),
  guestOwnerType: guestOwnerTypeSchema.optional(),
  sortBy: z.enum(['fullName', 'createdAt', 'rsvpStatus', 'category']).default('fullName'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const inviteCollaboratorSchema = z
  .object({
    email: z.string().email().optional(),
    phone: z.string().min(10).optional(),
    role: workspaceRoleSchema.refine((r) => r !== 'EVENT_OWNER', 'Cannot invite as Event Owner'),
    message: z.string().max(500).optional(),
  })
  .refine((d) => d.email || d.phone, 'Email or phone is required');

export const updateMemberRoleSchema = z.object({
  role: workspaceRoleSchema.refine((r) => r !== 'EVENT_OWNER', 'Use transfer ownership for owner changes'),
});

export const workspaceNoteSchema = z.object({
  content: z.string().min(1).max(5000),
  mentions: z.array(z.string()).optional(),
});

export const workspaceSettingsSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  imageUrl: z.string().url().optional().nullable(),
  privacy: z.enum(['PRIVATE', 'INVITE_ONLY']).optional(),
  notificationPreferences: z
    .object({
      guestAdded: z.boolean().optional(),
      invitationAccepted: z.boolean().optional(),
      taskCompleted: z.boolean().optional(),
      timelineUpdated: z.boolean().optional(),
      paymentCompleted: z.boolean().optional(),
      documentUploaded: z.boolean().optional(),
    })
    .optional(),
});

export const uploadDocumentSchema = z.object({
  fileName: z.string().min(1),
  fileUrl: z.string().url(),
  mimeType: z.string().min(1),
  fileSize: z.coerce.number().int().positive(),
  category: z.string().optional(),
});

export type CreateGuestInput = z.infer<typeof createGuestSchema>;
export type UpdateGuestInput = z.infer<typeof updateGuestSchema>;
export type GuestListQuery = z.infer<typeof guestListQuerySchema>;
export type InviteCollaboratorInput = z.infer<typeof inviteCollaboratorSchema>;
export type WorkspaceNoteInput = z.infer<typeof workspaceNoteSchema>;
export type WorkspaceSettingsInput = z.infer<typeof workspaceSettingsSchema>;
export type UploadDocumentInput = z.infer<typeof uploadDocumentSchema>;
