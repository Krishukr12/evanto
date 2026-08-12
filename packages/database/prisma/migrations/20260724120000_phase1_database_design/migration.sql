-- Phase 1 Database Design
-- Remap ambiguous PENDING booking status before enum contraction

UPDATE "bookings"
SET "status" = 'PENDING_OWNER_APPROVAL'
WHERE "status" = 'PENDING';

UPDATE "booking_status_history"
SET "fromStatus" = 'PENDING_OWNER_APPROVAL'
WHERE "fromStatus" = 'PENDING';

UPDATE "booking_status_history"
SET "toStatus" = 'PENDING_OWNER_APPROVAL'
WHERE "toStatus" = 'PENDING';

-- AlterEnum: drop PENDING from BookingStatus
BEGIN;
CREATE TYPE "BookingStatus_new" AS ENUM (
  'INQUIRY',
  'PENDING_OWNER_APPROVAL',
  'CONFIRMED',
  'PARTIALLY_PAID',
  'FULLY_PAID',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
  'REFUNDED'
);
ALTER TABLE "public"."bookings" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "bookings" ALTER COLUMN "status" TYPE "BookingStatus_new" USING ("status"::text::"BookingStatus_new");
ALTER TABLE "booking_status_history" ALTER COLUMN "fromStatus" TYPE "BookingStatus_new" USING ("fromStatus"::text::"BookingStatus_new");
ALTER TABLE "booking_status_history" ALTER COLUMN "toStatus" TYPE "BookingStatus_new" USING ("toStatus"::text::"BookingStatus_new");
ALTER TYPE "BookingStatus" RENAME TO "BookingStatus_old";
ALTER TYPE "BookingStatus_new" RENAME TO "BookingStatus";
DROP TYPE "public"."BookingStatus_old";
ALTER TABLE "bookings" ALTER COLUMN "status" SET DEFAULT 'PENDING_OWNER_APPROVAL';
COMMIT;

-- Soft deletes
ALTER TABLE "business_documents" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);
ALTER TABLE "business_images" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);
ALTER TABLE "business_packages" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);
ALTER TABLE "coupons" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);
ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);
ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);
ALTER TABLE "refunds" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);
ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);

-- Composite indexes (IF NOT EXISTS via DO blocks for idempotency)
CREATE INDEX IF NOT EXISTS "bookings_businessId_status_deletedAt_idx" ON "bookings"("businessId", "status", "deletedAt");
CREATE INDEX IF NOT EXISTS "bookings_businessId_eventDate_deletedAt_idx" ON "bookings"("businessId", "eventDate", "deletedAt");
CREATE INDEX IF NOT EXISTS "bookings_customerId_status_deletedAt_idx" ON "bookings"("customerId", "status", "deletedAt");
CREATE INDEX IF NOT EXISTS "bookings_venueId_eventDate_deletedAt_idx" ON "bookings"("venueId", "eventDate", "deletedAt");
CREATE INDEX IF NOT EXISTS "bookings_status_eventDate_idx" ON "bookings"("status", "eventDate");
CREATE INDEX IF NOT EXISTS "business_availability_businessId_date_isAvailable_idx" ON "business_availability"("businessId", "date", "isAvailable");
CREATE INDEX IF NOT EXISTS "businesses_status_deletedAt_city_idx" ON "businesses"("status", "deletedAt", "city");
CREATE INDEX IF NOT EXISTS "businesses_ownerId_status_deletedAt_idx" ON "businesses"("ownerId", "status", "deletedAt");
CREATE INDEX IF NOT EXISTS "businesses_type_status_deletedAt_idx" ON "businesses"("type", "status", "deletedAt");
CREATE INDEX IF NOT EXISTS "leads_assigneeId_status_deletedAt_idx" ON "leads"("assigneeId", "status", "deletedAt");
CREATE INDEX IF NOT EXISTS "leads_venueId_status_deletedAt_idx" ON "leads"("venueId", "status", "deletedAt");
CREATE INDEX IF NOT EXISTS "leads_status_followUpAt_idx" ON "leads"("status", "followUpAt");
CREATE INDEX IF NOT EXISTS "payments_bookingId_status_idx" ON "payments"("bookingId", "status");
CREATE INDEX IF NOT EXISTS "payments_status_paidAt_idx" ON "payments"("status", "paidAt");
CREATE INDEX IF NOT EXISTS "payments_userId_status_idx" ON "payments"("userId", "status");
