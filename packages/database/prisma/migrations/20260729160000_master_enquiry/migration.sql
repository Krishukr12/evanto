-- Master Enquiry foundation: unified status, venue assignments, note visibility, BABY_SHOWER

-- AlterEnum EventType
DO $$ BEGIN
  ALTER TYPE "EventType" ADD VALUE 'BABY_SHOWER';
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- AlterEnum ConciergeLeadStatus
DO $$ BEGIN
  ALTER TYPE "ConciergeLeadStatus" ADD VALUE 'QUOTATION_SENT';
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- CreateEnum EnquiryNoteVisibility
DO $$ BEGIN
  CREATE TYPE "EnquiryNoteVisibility" AS ENUM ('INTERNAL_EXEC', 'SHARED', 'OWNER_VISIBLE');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- CreateEnum EnquiryVenueAssignmentRole
DO $$ BEGIN
  CREATE TYPE "EnquiryVenueAssignmentRole" AS ENUM ('PRIMARY', 'SHORTLISTED', 'ALLOCATED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- ConciergeLead (MasterEnquiry) owner CRM fields
ALTER TABLE "concierge_leads" ADD COLUMN IF NOT EXISTS "quotationAmount" DECIMAL(12,2);
ALTER TABLE "concierge_leads" ADD COLUMN IF NOT EXISTS "followUpAt" TIMESTAMP(3);

-- Note visibility
ALTER TABLE "concierge_lead_notes" ADD COLUMN IF NOT EXISTS "visibility" "EnquiryNoteVisibility" NOT NULL DEFAULT 'SHARED';
CREATE INDEX IF NOT EXISTS "concierge_lead_notes_visibility_idx" ON "concierge_lead_notes"("visibility");

-- CRM Lead bridge to MasterEnquiry
ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "masterEnquiryId" TEXT;
CREATE INDEX IF NOT EXISTS "leads_masterEnquiryId_idx" ON "leads"("masterEnquiryId");

-- PlatformEnquiry → MasterEnquiry
ALTER TABLE "platform_enquiries" ADD COLUMN IF NOT EXISTS "allocatedEnquiryId" TEXT;
CREATE INDEX IF NOT EXISTS "platform_enquiries_allocatedEnquiryId_idx" ON "platform_enquiries"("allocatedEnquiryId");

-- EnquiryAssignment (venue/business participation; no independent status)
CREATE TABLE IF NOT EXISTS "enquiry_assignments" (
    "id" TEXT NOT NULL,
    "enquiryId" TEXT NOT NULL,
    "businessId" TEXT,
    "venueId" TEXT,
    "role" "EnquiryVenueAssignmentRole" NOT NULL DEFAULT 'PRIMARY',
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "assignedById" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "enquiry_assignments_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "enquiry_assignments_enquiryId_businessId_key" ON "enquiry_assignments"("enquiryId", "businessId");
CREATE INDEX IF NOT EXISTS "enquiry_assignments_enquiryId_idx" ON "enquiry_assignments"("enquiryId");
CREATE INDEX IF NOT EXISTS "enquiry_assignments_businessId_idx" ON "enquiry_assignments"("businessId");
CREATE INDEX IF NOT EXISTS "enquiry_assignments_venueId_idx" ON "enquiry_assignments"("venueId");
CREATE INDEX IF NOT EXISTS "enquiry_assignments_businessId_role_idx" ON "enquiry_assignments"("businessId", "role");

DO $$ BEGIN
  ALTER TABLE "enquiry_assignments" ADD CONSTRAINT "enquiry_assignments_enquiryId_fkey"
    FOREIGN KEY ("enquiryId") REFERENCES "concierge_leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  ALTER TABLE "enquiry_assignments" ADD CONSTRAINT "enquiry_assignments_businessId_fkey"
    FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  ALTER TABLE "enquiry_assignments" ADD CONSTRAINT "enquiry_assignments_venueId_fkey"
    FOREIGN KEY ("venueId") REFERENCES "venues"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  ALTER TABLE "enquiry_assignments" ADD CONSTRAINT "enquiry_assignments_assignedById_fkey"
    FOREIGN KEY ("assignedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  ALTER TABLE "leads" ADD CONSTRAINT "leads_masterEnquiryId_fkey"
    FOREIGN KEY ("masterEnquiryId") REFERENCES "concierge_leads"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  ALTER TABLE "platform_enquiries" ADD CONSTRAINT "platform_enquiries_allocatedEnquiryId_fkey"
    FOREIGN KEY ("allocatedEnquiryId") REFERENCES "concierge_leads"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- Backfill CRM Leads into MasterEnquiry + EnquiryAssignment
INSERT INTO "concierge_leads" (
  "id", "leadNumber", "status", "source", "customerId", "customerName", "phone", "email",
  "eventType", "budget", "guestCount", "preferredDate",
  "specialRequirements", "lostReason", "quotationAmount", "followUpAt",
  "createdAt", "updatedAt", "deletedAt"
)
SELECT
  'me_' || substr(md5(l."id" || 'master'), 1, 22),
  'ME-' || l."leadNumber",
  CASE l."status"::text
    WHEN 'NEW' THEN 'NEW'::"ConciergeLeadStatus"
    WHEN 'CONTACTED' THEN 'CONTACTED'::"ConciergeLeadStatus"
    WHEN 'NEGOTIATION' THEN 'NEGOTIATION'::"ConciergeLeadStatus"
    WHEN 'QUOTATION_SENT' THEN 'NEGOTIATION'::"ConciergeLeadStatus"
    WHEN 'WON' THEN 'BOOKING_CONFIRMED'::"ConciergeLeadStatus"
    WHEN 'LOST' THEN 'LOST'::"ConciergeLeadStatus"
    ELSE 'NEW'::"ConciergeLeadStatus"
  END,
  CASE l."source"::text
    WHEN 'PHONE' THEN 'PHONE'::"ConciergeLeadSource"
    WHEN 'MARKETPLACE' THEN 'CONTACT_VENUE'::"ConciergeLeadSource"
    ELSE 'OTHER'::"ConciergeLeadSource"
  END,
  l."customerId",
  TRIM(CONCAT(l."firstName", ' ', COALESCE(l."lastName", ''))),
  l."phone",
  l."email",
  l."eventType",
  l."budget",
  l."guestCount",
  l."eventDate",
  l."notes",
  l."lostReason",
  l."quotationAmount",
  l."followUpAt",
  l."createdAt",
  l."updatedAt",
  l."deletedAt"
FROM "leads" l
WHERE l."masterEnquiryId" IS NULL
  AND l."deletedAt" IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM "concierge_leads" c WHERE c."leadNumber" = 'ME-' || l."leadNumber"
  );

UPDATE "leads" l
SET "masterEnquiryId" = c."id"
FROM "concierge_leads" c
WHERE l."masterEnquiryId" IS NULL
  AND c."leadNumber" = 'ME-' || l."leadNumber";

INSERT INTO "enquiry_assignments" (
  "id", "enquiryId", "businessId", "venueId", "role", "assignedAt", "assignedById", "notes", "createdAt", "updatedAt"
)
SELECT
  'ea_' || substr(md5(l."id" || 'assign'), 1, 22),
  l."masterEnquiryId",
  l."businessId",
  l."venueId",
  CASE WHEN l."source"::text = 'MARKETPLACE' THEN 'ALLOCATED'::"EnquiryVenueAssignmentRole" ELSE 'PRIMARY'::"EnquiryVenueAssignmentRole" END,
  l."createdAt",
  l."assigneeId",
  'Migrated from CRM lead ' || l."leadNumber",
  NOW(),
  NOW()
FROM "leads" l
WHERE l."masterEnquiryId" IS NOT NULL
  AND (l."businessId" IS NOT NULL OR l."venueId" IS NOT NULL)
  AND NOT EXISTS (
    SELECT 1 FROM "enquiry_assignments" ea
    WHERE ea."enquiryId" = l."masterEnquiryId"
      AND (ea."businessId" IS NOT DISTINCT FROM l."businessId")
  );

INSERT INTO "concierge_lead_timeline" (
  "id", "leadId", "actorId", "eventType", "title", "body", "createdAt"
)
SELECT
  'tl_' || substr(md5(l."id" || 'timeline'), 1, 22),
  l."masterEnquiryId",
  NULL,
  'OTHER'::"ConciergeTimelineEventType",
  'Migrated from CRM Lead',
  'Legacy CRM lead ' || l."leadNumber" || ' linked as Master Enquiry participant.',
  NOW()
FROM "leads" l
WHERE l."masterEnquiryId" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "concierge_lead_timeline" t
    WHERE t."leadId" = l."masterEnquiryId"
      AND t."title" = 'Migrated from CRM Lead'
  );
