-- Phase 8: Lead Allocation Engine

-- AlterEnum LeadSource
ALTER TYPE "LeadSource" ADD VALUE IF NOT EXISTS 'MARKETPLACE';

-- AlterTable organizations
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "lastLeadAllocatedAt" TIMESTAMP(3);
CREATE INDEX IF NOT EXISTS "organizations_lastLeadAllocatedAt_idx" ON "organizations"("lastLeadAllocatedAt");

-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "PlatformEnquiryStatus" AS ENUM ('PENDING', 'ALLOCATED', 'UNALLOCATED', 'MANUALLY_ASSIGNED', 'CANCELLED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- CreateTable platform_enquiries
CREATE TABLE IF NOT EXISTS "platform_enquiries" (
    "id" TEXT NOT NULL,
    "enquiryNumber" TEXT NOT NULL,
    "status" "PlatformEnquiryStatus" NOT NULL DEFAULT 'PENDING',
    "firstName" TEXT NOT NULL,
    "lastName" TEXT,
    "email" TEXT,
    "phone" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "area" TEXT,
    "eventType" "EventType",
    "eventDate" DATE,
    "guestCount" INTEGER,
    "budget" DECIMAL(12,2),
    "notes" TEXT,
    "customerId" TEXT,
    "allocatedLeadId" TEXT,
    "allocatedBusinessId" TEXT,
    "allocatedOrganizationId" TEXT,
    "allocationReason" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "platform_enquiries_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "platform_enquiries_enquiryNumber_key" ON "platform_enquiries"("enquiryNumber");
CREATE UNIQUE INDEX IF NOT EXISTS "platform_enquiries_allocatedLeadId_key" ON "platform_enquiries"("allocatedLeadId");
CREATE INDEX IF NOT EXISTS "platform_enquiries_status_idx" ON "platform_enquiries"("status");
CREATE INDEX IF NOT EXISTS "platform_enquiries_city_idx" ON "platform_enquiries"("city");
CREATE INDEX IF NOT EXISTS "platform_enquiries_createdAt_idx" ON "platform_enquiries"("createdAt");
CREATE INDEX IF NOT EXISTS "platform_enquiries_deletedAt_idx" ON "platform_enquiries"("deletedAt");

-- CreateTable lead_allocation_rules
CREATE TABLE IF NOT EXISTS "lead_allocation_rules" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "strategies" JSONB NOT NULL,
    "planPriority" JSONB NOT NULL,
    "budgetTolerancePercent" INTEGER NOT NULL DEFAULT 25,
    "requireCrmModule" BOOLEAN NOT NULL DEFAULT true,
    "requireLeadQuota" BOOLEAN NOT NULL DEFAULT true,
    "excludeLegacyUnlimited" BOOLEAN NOT NULL DEFAULT true,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lead_allocation_rules_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "lead_allocation_rules_key_key" ON "lead_allocation_rules"("key");
CREATE INDEX IF NOT EXISTS "lead_allocation_rules_isActive_idx" ON "lead_allocation_rules"("isActive");

-- CreateTable lead_allocation_events
CREATE TABLE IF NOT EXISTS "lead_allocation_events" (
    "id" TEXT NOT NULL,
    "enquiryId" TEXT NOT NULL,
    "ruleId" TEXT,
    "strategy" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "organizationId" TEXT,
    "businessId" TEXT,
    "score" INTEGER,
    "reason" TEXT,
    "details" JSONB,
    "actorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lead_allocation_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "lead_allocation_events_enquiryId_idx" ON "lead_allocation_events"("enquiryId");
CREATE INDEX IF NOT EXISTS "lead_allocation_events_ruleId_idx" ON "lead_allocation_events"("ruleId");
CREATE INDEX IF NOT EXISTS "lead_allocation_events_createdAt_idx" ON "lead_allocation_events"("createdAt");
CREATE INDEX IF NOT EXISTS "lead_allocation_events_outcome_idx" ON "lead_allocation_events"("outcome");

-- FKs
DO $$ BEGIN
  ALTER TABLE "platform_enquiries" ADD CONSTRAINT "platform_enquiries_allocatedLeadId_fkey"
    FOREIGN KEY ("allocatedLeadId") REFERENCES "leads"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "lead_allocation_events" ADD CONSTRAINT "lead_allocation_events_enquiryId_fkey"
    FOREIGN KEY ("enquiryId") REFERENCES "platform_enquiries"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "lead_allocation_events" ADD CONSTRAINT "lead_allocation_events_ruleId_fkey"
    FOREIGN KEY ("ruleId") REFERENCES "lead_allocation_rules"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
