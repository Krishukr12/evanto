import { z } from 'zod';
import { emailSchema, phoneSchema } from './validators';

export const conciergeLeadStatusSchema = z.enum([
  'NEW',
  'ASSIGNED',
  'CONTACTED',
  'CUSTOMER_INTERESTED',
  'VENUE_SHORTLISTED',
  'NEGOTIATION',
  'QUOTATION_SENT',
  'WAITING_FOR_CUSTOMER',
  'WAITING_FOR_VENUE',
  'BOOKING_CONFIRMED',
  'LOST',
  'CANCELLED',
  'SPAM',
]);

export const conciergeLeadSourceSchema = z.enum([
  'REQUEST_CALLBACK',
  'CONTACT_VENUE',
  'NEED_HELP_BOOKING',
  'WHATSAPP',
  'PHONE',
  'CUSTOM_REQUIREMENT',
  'LARGE_EVENT',
  'WEDDING',
  'CORPORATE',
  'OTHER',
]);

export const conciergeEventTypeSchema = z.enum([
  'WEDDING',
  'RECEPTION',
  'BIRTHDAY',
  'CORPORATE',
  'CONFERENCE',
  'ENGAGEMENT',
  'ANNIVERSARY',
  'COCKTAIL',
  'BABY_SHOWER',
  'OTHER',
]);

export const conciergeIndoorOutdoorSchema = z.enum(['INDOOR', 'OUTDOOR', 'EITHER']);

const optionalBudget = z.number().nonnegative().max(100_000_000);
const nullableBudget = optionalBudget.nullable();

const requirementFields = {
  preferredLocality: z.string().max(120).optional(),
  dateFlexible: z.boolean().optional(),
  budgetMin: optionalBudget.optional(),
  budgetMax: optionalBudget.optional(),
  indoorOutdoor: conciergeIndoorOutdoorSchema.optional(),
  venueTypePreference: z.string().max(80).optional(),
  foodPreference: z.string().max(80).optional(),
  decorationRequired: z.boolean().optional(),
  photographyRequired: z.boolean().optional(),
  entertainmentRequired: z.boolean().optional(),
  parkingRequired: z.boolean().optional(),
  roomsRequired: z.boolean().optional(),
  roomsCount: z.number().int().positive().max(5000).optional(),
  accommodationRequired: z.boolean().optional(),
  additionalNotes: z.string().max(5000).optional(),
  markRequirementsCaptured: z.boolean().optional(),
};

export const createConciergeLeadSchema = z.object({
  customerName: z.string().min(2).max(120),
  phone: phoneSchema,
  email: emailSchema.optional(),
  preferredContactTime: z.string().max(120).optional(),
  eventType: conciergeEventTypeSchema.optional(),
  budget: optionalBudget.optional(),
  guestCount: z.number().int().positive().max(100_000).optional(),
  preferredCity: z.string().max(100).optional(),
  preferredDate: z
    .string()
    .datetime()
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
    .optional(),
  specialRequirements: z.string().max(5000).optional(),
  source: conciergeLeadSourceSchema.optional(),
  customerId: z.string().cuid().optional(),
  ...requirementFields,
});

export const updateConciergeLeadSchema = z.object({
  customerName: z.string().min(2).max(120).optional(),
  phone: phoneSchema.optional(),
  email: emailSchema.nullable().optional(),
  preferredContactTime: z.string().max(120).nullable().optional(),
  eventType: conciergeEventTypeSchema.nullable().optional(),
  budget: nullableBudget.optional(),
  guestCount: z.number().int().positive().max(100_000).nullable().optional(),
  preferredCity: z.string().max(100).nullable().optional(),
  preferredDate: z
    .string()
    .datetime()
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
    .nullable()
    .optional(),
  specialRequirements: z.string().max(5000).nullable().optional(),
  source: conciergeLeadSourceSchema.optional(),
  lostReason: z.string().max(1000).nullable().optional(),
  preferredLocality: z.string().max(120).nullable().optional(),
  dateFlexible: z.boolean().optional(),
  budgetMin: nullableBudget.optional(),
  budgetMax: nullableBudget.optional(),
  indoorOutdoor: conciergeIndoorOutdoorSchema.nullable().optional(),
  venueTypePreference: z.string().max(80).nullable().optional(),
  foodPreference: z.string().max(80).nullable().optional(),
  decorationRequired: z.boolean().nullable().optional(),
  photographyRequired: z.boolean().nullable().optional(),
  entertainmentRequired: z.boolean().nullable().optional(),
  parkingRequired: z.boolean().nullable().optional(),
  roomsRequired: z.boolean().nullable().optional(),
  roomsCount: z.number().int().positive().max(5000).nullable().optional(),
  accommodationRequired: z.boolean().nullable().optional(),
  additionalNotes: z.string().max(5000).nullable().optional(),
  markRequirementsCaptured: z.boolean().optional(),
});

export const updateConciergeLeadStatusSchema = z.object({
  status: conciergeLeadStatusSchema,
  reason: z.string().max(1000).optional(),
});

export const assignConciergeLeadSchema = z.object({
  assigneeId: z.string().cuid(),
  notes: z.string().max(1000).optional(),
});

export const bulkAssignConciergeLeadsSchema = z.object({
  leadIds: z.array(z.string().cuid()).min(1).max(100),
  assigneeId: z.string().cuid(),
  notes: z.string().max(1000).optional(),
});

export const listConciergeLeadsQuerySchema = z.object({
  status: conciergeLeadStatusSchema.optional(),
  source: conciergeLeadSourceSchema.optional(),
  assigneeId: z.string().cuid().optional(),
  city: z.string().max(100).optional(),
  q: z.string().max(200).optional(),
  unassigned: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  pageSize: z.coerce.number().int().positive().max(100).optional().default(25),
});

const optionalDateTime = z
  .string()
  .datetime()
  .or(z.string().regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:?\d{2})?)?$/));

export const conciergeTaskTypeSchema = z.enum([
  'CALL_CUSTOMER',
  'CALL_VENUE',
  'SEND_QUOTATION',
  'ARRANGE_SITE_VISIT',
  'CONFIRM_PAYMENT',
  'COLLECT_DOCUMENTS',
  'OTHER',
]);

export const conciergeFollowUpStatusSchema = z.enum([
  'PENDING',
  'COMPLETED',
  'MISSED',
  'CANCELLED',
]);

export const conciergeFollowUpReasonSchema = z.enum([
  'CALL_BACK',
  'AWAIT_CUSTOMER',
  'AWAIT_VENUE',
  'SITE_VISIT_FOLLOW_UP',
  'NEGOTIATION_FOLLOW_UP',
  'SHARE_SHORTLIST',
  'PAYMENT_CONFIRM',
  'DOCUMENT_COLLECTION',
  'OTHER',
]);

export const conciergeTaskStatusSchema = z.enum([
  'PENDING',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
]);

export const conciergeTaskPrioritySchema = z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']);

export const createConciergeNoteSchema = z.object({
  body: z.string().min(1).max(5000),
  visibility: z.enum(['INTERNAL_EXEC', 'SHARED', 'OWNER_VISIBLE']).optional(),
});

export const publicVenueEnquirySchema = z.object({
  /** Optional — defaults to Guest + last 4 of phone when omitted. */
  customerName: z.string().min(2).max(120).optional(),
  phone: phoneSchema,
  email: emailSchema.optional(),
  eventType: conciergeEventTypeSchema.optional(),
  eventDate: z
    .string()
    .datetime()
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
    .optional(),
  guestCount: z.number().int().positive().max(100_000).optional(),
  budget: optionalBudget.optional(),
  specialRequirements: z.string().max(5000).optional(),
  indoorOutdoor: conciergeIndoorOutdoorSchema.optional(),
  preferredCity: z.string().max(100).optional(),
  venueId: z.string().cuid().optional(),
  venueSlug: z.string().min(1).max(200).optional(),
  businessId: z.string().cuid().optional(),
  customerId: z.string().cuid().optional(),
  /** When false/omitted, lead is created as unverified and still appears in dashboards. */
  phoneVerified: z.boolean().optional().default(false),
});

export const publicEnquiryVerifySchema = z.object({
  phone: phoneSchema,
  otp: z.string().min(4).max(6),
});

export const publicRecommendationQuerySchema = z.object({
  city: z.string().max(100).optional(),
  locality: z.string().max(120).optional(),
  eventType: conciergeEventTypeSchema.optional(),
  guestCount: z.coerce.number().int().positive().max(100_000).optional(),
  budget: z.coerce.number().nonnegative().max(100_000_000).optional(),
  budgetMin: z.coerce.number().nonnegative().max(100_000_000).optional(),
  budgetMax: z.coerce.number().nonnegative().max(100_000_000).optional(),
  indoorOutdoor: conciergeIndoorOutdoorSchema.optional(),
  preferredDate: z
    .string()
    .datetime()
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
    .optional(),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  radiusKm: z.coerce.number().positive().max(200).optional().default(40),
  venueSlug: z.string().max(200).optional(),
  mode: z.enum(['recommend', 'nearby', 'similar', 'trending', 'popular']).optional().default('recommend'),
  limit: z.coerce.number().int().min(1).max(48).optional().default(12),
  q: z.string().max(200).optional(),
});

export const publicOtpRequestSchema = z.object({
  phone: phoneSchema,
});

export const publicOtpVerifySchema = z.object({
  phone: phoneSchema,
  otp: z.string().min(4).max(6),
});

export type PublicVenueEnquiryInput = z.infer<typeof publicVenueEnquirySchema>;
export type PublicRecommendationQuery = z.infer<typeof publicRecommendationQuerySchema>;

export const createConciergeFollowUpSchema = z.object({
  dueAt: optionalDateTime,
  reason: conciergeFollowUpReasonSchema.optional(),
  notes: z.string().max(2000).optional(),
  assigneeId: z.string().cuid().optional(),
});

export const updateConciergeFollowUpSchema = z.object({
  status: conciergeFollowUpStatusSchema.optional(),
  dueAt: optionalDateTime.optional(),
  reason: conciergeFollowUpReasonSchema.nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
});

export const createConciergeTaskSchema = z.object({
  title: z.string().min(1).max(200),
  type: conciergeTaskTypeSchema.optional(),
  description: z.string().max(2000).optional(),
  priority: conciergeTaskPrioritySchema.optional(),
  dueAt: optionalDateTime.optional(),
  assigneeId: z.string().cuid().optional(),
});

export const updateConciergeTaskSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  type: conciergeTaskTypeSchema.optional(),
  description: z.string().max(2000).nullable().optional(),
  status: conciergeTaskStatusSchema.optional(),
  priority: conciergeTaskPrioritySchema.optional(),
  dueAt: optionalDateTime.nullable().optional(),
});

export const conciergeRecommendationStatusSchema = z.enum([
  'SUGGESTED',
  'SHARED',
  'ACCEPTED',
  'REJECTED',
]);

export const conciergeSiteVisitStatusSchema = z.enum([
  'SCHEDULED',
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW',
]);

export const conciergeNegotiationEntryTypeSchema = z.enum([
  'OFFER',
  'COUNTER',
  'CONCESSION',
  'PRICE_UPDATE',
  'NOTE',
]);

export const createConciergeSiteVisitSchema = z.object({
  scheduledAt: optionalDateTime,
  recommendationId: z.string().cuid().optional(),
  businessId: z.string().cuid().optional(),
  venueId: z.string().cuid().optional(),
  locationNotes: z.string().max(500).optional(),
  attendeeNotes: z.string().max(2000).optional(),
});

export const updateConciergeSiteVisitSchema = z.object({
  scheduledAt: optionalDateTime.optional(),
  status: conciergeSiteVisitStatusSchema.optional(),
  locationNotes: z.string().max(500).nullable().optional(),
  attendeeNotes: z.string().max(2000).nullable().optional(),
  outcomeNotes: z.string().max(5000).nullable().optional(),
});

export const createConciergeNegotiationLogSchema = z.object({
  entryType: conciergeNegotiationEntryTypeSchema.optional(),
  summary: z.string().min(1).max(500),
  details: z.string().max(5000).optional(),
  amount: z.number().nonnegative().max(100_000_000).optional(),
  currency: z.string().max(8).optional(),
  recommendationId: z.string().cuid().optional(),
  businessId: z.string().cuid().optional(),
  venueId: z.string().cuid().optional(),
});

export const searchConciergeVenuesQuerySchema = z.object({
  city: z.string().max(100).optional(),
  query: z.string().max(200).optional(),
  minCapacity: z.coerce.number().int().positive().optional(),
  maxPrice: z.coerce.number().positive().optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(50).optional().default(12),
});

export const createConciergeRecommendationSchema = z.object({
  businessId: z.string().cuid(),
  venueId: z.string().cuid().optional(),
  rank: z.number().int().min(1).max(50).optional(),
  notes: z.string().max(2000).optional(),
  pricingSnapshot: z.record(z.unknown()).optional(),
});

export const bulkCreateConciergeRecommendationsSchema = z.object({
  businessIds: z.array(z.string().cuid()).min(1).max(20),
});

export const shareConciergeShortlistSchema = z.object({
  recommendationIds: z.array(z.string().cuid()).max(20).optional(),
  message: z.string().max(2000).optional(),
});

export const suggestConciergeVenuesQuerySchema = z.object({
  limit: z.coerce.number().int().positive().max(24).optional().default(12),
});

export const updateConciergeRecommendationSchema = z.object({
  status: conciergeRecommendationStatusSchema.optional(),
  rank: z.number().int().min(1).max(50).optional(),
  notes: z.string().max(2000).nullable().optional(),
});

export const convertConciergeLeadSchema = z.object({
  businessId: z.string().cuid().optional(),
  venueId: z.string().cuid().optional(),
  recommendationId: z.string().cuid().optional(),
  eventType: conciergeEventTypeSchema.optional(),
  eventDate: z
    .string()
    .datetime()
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  eventStartTime: z.string().max(20).optional(),
  eventEndTime: z.string().max(20).optional(),
  guestCount: z.number().int().positive().max(100_000),
  quotedAmount: z.number().positive().max(100_000_000).optional(),
  specialRequests: z.string().max(5000).optional(),
  internalNotes: z.string().max(5000).optional(),
  bookingStatus: z.enum(['INQUIRY', 'PENDING_OWNER_APPROVAL', 'CONFIRMED']).optional(),
});

export const rebookConciergeLeadSchema = convertConciergeLeadSchema;

export const publicVenueMatchSchema = z.object({
  customerName: z.string().min(2).max(120),
  phone: phoneSchema,
  email: emailSchema.optional(),
  preferredCity: z.string().min(2).max(100),
  preferredLocality: z.string().max(120).optional(),
  guestCount: z.number().int().positive().max(100_000).optional(),
  eventType: conciergeEventTypeSchema.optional(),
  preferredDate: z
    .string()
    .datetime()
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
    .optional(),
  budgetMin: optionalBudget.optional(),
  budgetMax: optionalBudget.optional(),
  budget: optionalBudget.optional(),
  indoorOutdoor: conciergeIndoorOutdoorSchema.optional(),
  venueTypePreference: z.string().max(80).optional(),
  foodPreference: z.string().max(80).optional(),
  decorationRequired: z.boolean().optional(),
  photographyRequired: z.boolean().optional(),
  entertainmentRequired: z.boolean().optional(),
  parkingRequired: z.boolean().optional(),
  roomsRequired: z.boolean().optional(),
  accommodationRequired: z.boolean().optional(),
  specialRequirements: z.string().max(5000).optional(),
  additionalNotes: z.string().max(5000).optional(),
  source: conciergeLeadSourceSchema.optional(),
  limit: z.coerce.number().int().min(1).max(24).optional(),
});

export type CreateConciergeLeadInput = z.infer<typeof createConciergeLeadSchema>;
export type UpdateConciergeLeadInput = z.infer<typeof updateConciergeLeadSchema>;
export type ListConciergeLeadsQuery = z.infer<typeof listConciergeLeadsQuerySchema>;
export type CreateConciergeNoteInput = z.infer<typeof createConciergeNoteSchema>;
export type CreateConciergeFollowUpInput = z.infer<typeof createConciergeFollowUpSchema>;
export type UpdateConciergeFollowUpInput = z.infer<typeof updateConciergeFollowUpSchema>;
export type CreateConciergeTaskInput = z.infer<typeof createConciergeTaskSchema>;
export type UpdateConciergeTaskInput = z.infer<typeof updateConciergeTaskSchema>;
export type CreateConciergeSiteVisitInput = z.infer<typeof createConciergeSiteVisitSchema>;
export type UpdateConciergeSiteVisitInput = z.infer<typeof updateConciergeSiteVisitSchema>;
export type CreateConciergeNegotiationLogInput = z.infer<
  typeof createConciergeNegotiationLogSchema
>;
export type SearchConciergeVenuesQuery = z.infer<typeof searchConciergeVenuesQuerySchema>;
export type CreateConciergeRecommendationInput = z.infer<
  typeof createConciergeRecommendationSchema
>;
export type BulkCreateConciergeRecommendationsInput = z.infer<
  typeof bulkCreateConciergeRecommendationsSchema
>;
export type ShareConciergeShortlistInput = z.infer<typeof shareConciergeShortlistSchema>;
export type UpdateConciergeRecommendationInput = z.infer<
  typeof updateConciergeRecommendationSchema
>;
export type ConvertConciergeLeadInput = z.infer<typeof convertConciergeLeadSchema>;
export type RebookConciergeLeadInput = z.infer<typeof rebookConciergeLeadSchema>;
export type PublicVenueMatchInput = z.infer<typeof publicVenueMatchSchema>;
