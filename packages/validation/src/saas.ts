import { z } from 'zod';

export const featureTypeSchema = z.enum(['BOOLEAN', 'LIMIT', 'QUOTA']);
export const featureResetPeriodSchema = z.enum(['NEVER', 'MONTHLY', 'QUARTERLY', 'YEARLY']);
export const planVersionStatusSchema = z.enum(['DRAFT', 'ACTIVE', 'RETIRED']);
export const billingIntervalSchema = z.enum(['MONTHLY', 'YEARLY', 'LIFETIME']);
export const subscriptionStatusSchema = z.enum([
  'TRIALING',
  'ACTIVE',
  'PAST_DUE',
  'GRACE_PERIOD',
  'CANCELLED',
  'EXPIRED',
  'SUSPENDED',
]);
export const billingCouponTypeSchema = z.enum(['PERCENTAGE', 'FIXED']);
export const billingInvoiceStatusSchema = z.enum([
  'DRAFT',
  'OPEN',
  'PAID',
  'VOID',
  'UNCOLLECTIBLE',
]);

export const createFeatureSchema = z.object({
  key: z
    .string()
    .min(2)
    .max(80)
    .regex(/^[a-z][a-z0-9_.]*$/, 'Feature key must be lowercase dotted (e.g. venues.max)'),
  name: z.string().min(2).max(120),
  description: z.string().max(2000).optional(),
  type: featureTypeSchema,
  unit: z.string().max(40).optional(),
  resetPeriod: featureResetPeriodSchema.default('NEVER'),
  category: z.string().min(1).max(60).default('general'),
  sortOrder: z.number().int().default(0),
  isActive: z.boolean().default(true),
  metadata: z.record(z.unknown()).optional(),
});

export const updateFeatureSchema = createFeatureSchema.partial().omit({ key: true });

export const createPlanSchema = z.object({
  code: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z][a-z0-9_]*$/, 'Plan code must be snake_case'),
  name: z.string().min(2).max(120),
  description: z.string().max(5000).optional(),
  isActive: z.boolean().default(true),
  isPublic: z.boolean().default(true),
  isLegacy: z.boolean().default(false),
  sortOrder: z.number().int().default(0),
  trialDaysDefault: z.number().int().min(0).max(365).default(0),
  graceDaysDefault: z.number().int().min(0).max(90).default(0),
  metadata: z.record(z.unknown()).optional(),
});

export const updatePlanSchema = createPlanSchema.partial().omit({ code: true });

export const createPlanVersionSchema = z.object({
  priceMonthly: z.number().min(0).default(0),
  priceYearly: z.number().min(0).default(0),
  currency: z.string().length(3).default('INR'),
  trialDays: z.number().int().min(0).max(365).optional(),
  graceDays: z.number().int().min(0).max(90).optional(),
  notes: z.string().max(2000).optional(),
  copyFromVersionId: z.string().cuid().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const planFeatureEntitlementSchema = z.object({
  featureId: z.string().cuid().optional(),
  featureKey: z.string().optional(),
  enabled: z.boolean().default(true),
  limitValue: z.union([z.number().int().nonnegative(), z.null()]).optional(),
  overageAllowed: z.boolean().default(false),
}).refine((d) => d.featureId || d.featureKey, {
  message: 'featureId or featureKey required',
});

export const setPlanVersionFeaturesSchema = z.object({
  features: z.array(planFeatureEntitlementSchema).min(1),
});

export const createOrganizationSchema = z.object({
  name: z.string().min(2).max(200),
  ownerId: z.string().cuid(),
  billingEmail: z.string().email().optional(),
  slug: z
    .string()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const linkBusinessSchema = z.object({
  businessId: z.string().cuid(),
});

export const assignSubscriptionSchema = z.object({
  organizationId: z.string().cuid(),
  planVersionId: z.string().cuid(),
  billingInterval: billingIntervalSchema.default('MONTHLY'),
  startTrial: z.boolean().default(false),
  autoRenew: z.boolean().default(true),
  reason: z.string().max(1000).optional(),
});

export const changePlanSchema = z.object({
  planVersionId: z.string().cuid(),
  billingInterval: billingIntervalSchema.optional(),
  reason: z.string().max(1000).optional(),
});

/** Owner self-serve subscribe / change plan (no payment gateway yet). */
export const ownerSubscribeSchema = z.object({
  planVersionId: z.string().cuid(),
  billingInterval: z.enum(['MONTHLY', 'YEARLY']).default('MONTHLY'),
  /** When true and the plan has trial days, new subscriptions start as TRIALING. */
  startTrial: z.boolean().default(true),
});

export const cancelSubscriptionSchema = z.object({
  cancelAtPeriodEnd: z.boolean().default(false),
  reason: z.string().max(1000).optional(),
});

export const createBillingInvoiceSchema = z.object({
  organizationId: z.string().cuid(),
  subscriptionId: z.string().cuid().optional(),
  subtotal: z.number().min(0),
  taxAmount: z.number().min(0).default(0),
  discountAmount: z.number().min(0).default(0),
  currency: z.string().length(3).default('INR'),
  periodStart: z.string().datetime().optional(),
  periodEnd: z.string().datetime().optional(),
  dueDate: z.string().datetime().optional(),
  billingName: z.string().optional(),
  billingEmail: z.string().email().optional(),
  billingAddress: z.string().optional(),
  notes: z.string().optional(),
  couponCode: z.string().optional(),
  lines: z
    .array(
      z.object({
        description: z.string().min(1),
        quantity: z.number().int().positive().default(1),
        unitAmount: z.number(),
      }),
    )
    .default([]),
});

export const createBillingCouponSchema = z.object({
  code: z.string().min(2).max(40).transform((c) => c.toUpperCase()),
  description: z.string().max(500).optional(),
  discountType: billingCouponTypeSchema.default('PERCENTAGE'),
  discountValue: z.number().positive(),
  maxRedemptions: z.number().int().positive().optional(),
  validFrom: z.string().datetime(),
  validUntil: z.string().datetime().optional(),
  isActive: z.boolean().default(true),
  metadata: z.record(z.unknown()).optional(),
});

export const updateBillingCouponSchema = createBillingCouponSchema.partial().omit({ code: true });

export const saasPaginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(30),
  q: z.string().optional(),
  status: z.string().optional(),
});

export const incrementUsageSchema = z.object({
  featureKey: z.string().min(1),
  amount: z.number().int().positive().default(1),
});

export const updateLeadAllocationRuleSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  isActive: z.boolean().optional(),
  strategies: z.array(z.string().min(1)).min(1).optional(),
  planPriority: z.record(z.number()).optional(),
  budgetTolerancePercent: z.number().int().min(0).max(100).optional(),
  requireCrmModule: z.boolean().optional(),
  requireLeadQuota: z.boolean().optional(),
  excludeLegacyUnlimited: z.boolean().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const createPlatformEnquirySchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().optional(),
  email: z.string().email().optional(),
  phone: z.string().min(8),
  city: z.string().min(1),
  area: z.string().optional(),
  eventType: z.string().optional(),
  eventDate: z.string().optional(),
  guestCount: z.number().int().positive().optional(),
  budget: z.number().positive().optional(),
  notes: z.string().max(2000).optional(),
  customerId: z.string().cuid().optional(),
  autoAllocate: z.boolean().default(true),
});

export const manualAssignEnquirySchema = z.object({
  businessId: z.string().cuid(),
  reason: z.string().max(500).optional(),
});

export const recordBillingPaymentSchema = z.object({
  amount: z.number().positive().optional(),
  method: z.string().max(40).default('MANUAL'),
  reference: z.string().max(120).optional(),
  notes: z.string().max(500).optional(),
  paidAt: z.string().datetime().optional(),
});

export const confirmBillingPaymentSchema = z.object({
  paymentId: z.string().cuid(),
  razorpayPaymentId: z.string().optional(),
  razorpaySignature: z.string().optional(),
});

export const saasAnalyticsQuerySchema = z.object({
  /** ISO datetime or YYYY-MM-DD */
  from: z.string().min(8).max(40).optional(),
  to: z.string().min(8).max(40).optional(),
  /** Convenience: last N days ending now (used when from is omitted). */
  days: z.coerce.number().int().min(7).max(180).optional(),
  bucket: z.enum(['day', 'week']).default('day'),
});
