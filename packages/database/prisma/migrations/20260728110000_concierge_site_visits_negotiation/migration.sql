-- Concierge Phase 4: site visits, negotiation log, richer follow-up reasons

ALTER TYPE "ConciergeTimelineEventType" ADD VALUE IF NOT EXISTS 'SITE_VISIT_SCHEDULED';
ALTER TYPE "ConciergeTimelineEventType" ADD VALUE IF NOT EXISTS 'SITE_VISIT_COMPLETED';
ALTER TYPE "ConciergeTimelineEventType" ADD VALUE IF NOT EXISTS 'SITE_VISIT_CANCELLED';
ALTER TYPE "ConciergeTimelineEventType" ADD VALUE IF NOT EXISTS 'NEGOTIATION_LOGGED';

DO $$ BEGIN
  CREATE TYPE "ConciergeFollowUpReason" AS ENUM (
    'CALL_BACK',
    'AWAIT_CUSTOMER',
    'AWAIT_VENUE',
    'SITE_VISIT_FOLLOW_UP',
    'NEGOTIATION_FOLLOW_UP',
    'SHARE_SHORTLIST',
    'PAYMENT_CONFIRM',
    'DOCUMENT_COLLECTION',
    'OTHER'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "ConciergeSiteVisitStatus" AS ENUM (
    'SCHEDULED',
    'COMPLETED',
    'CANCELLED',
    'NO_SHOW'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "ConciergeNegotiationEntryType" AS ENUM (
    'OFFER',
    'COUNTER',
    'CONCESSION',
    'PRICE_UPDATE',
    'NOTE'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "concierge_lead_follow_ups"
  ADD COLUMN IF NOT EXISTS "reason" "ConciergeFollowUpReason";

CREATE INDEX IF NOT EXISTS "concierge_lead_follow_ups_reason_idx"
  ON "concierge_lead_follow_ups"("reason");

CREATE TABLE IF NOT EXISTS "concierge_lead_site_visits" (
  "id" TEXT NOT NULL,
  "leadId" TEXT NOT NULL,
  "businessId" TEXT,
  "venueId" TEXT,
  "recommendationId" TEXT,
  "createdById" TEXT NOT NULL,
  "scheduledAt" TIMESTAMP(3) NOT NULL,
  "completedAt" TIMESTAMP(3),
  "status" "ConciergeSiteVisitStatus" NOT NULL DEFAULT 'SCHEDULED',
  "locationNotes" TEXT,
  "attendeeNotes" TEXT,
  "outcomeNotes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "concierge_lead_site_visits_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "concierge_lead_site_visits_leadId_scheduledAt_idx"
  ON "concierge_lead_site_visits"("leadId", "scheduledAt");
CREATE INDEX IF NOT EXISTS "concierge_lead_site_visits_businessId_idx"
  ON "concierge_lead_site_visits"("businessId");
CREATE INDEX IF NOT EXISTS "concierge_lead_site_visits_venueId_idx"
  ON "concierge_lead_site_visits"("venueId");
CREATE INDEX IF NOT EXISTS "concierge_lead_site_visits_recommendationId_idx"
  ON "concierge_lead_site_visits"("recommendationId");
CREATE INDEX IF NOT EXISTS "concierge_lead_site_visits_createdById_idx"
  ON "concierge_lead_site_visits"("createdById");
CREATE INDEX IF NOT EXISTS "concierge_lead_site_visits_status_idx"
  ON "concierge_lead_site_visits"("status");

CREATE TABLE IF NOT EXISTS "concierge_lead_negotiation_logs" (
  "id" TEXT NOT NULL,
  "leadId" TEXT NOT NULL,
  "businessId" TEXT,
  "venueId" TEXT,
  "recommendationId" TEXT,
  "actorId" TEXT NOT NULL,
  "entryType" "ConciergeNegotiationEntryType" NOT NULL DEFAULT 'NOTE',
  "amount" DECIMAL(12,2),
  "currency" TEXT DEFAULT 'INR',
  "summary" TEXT NOT NULL,
  "details" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "concierge_lead_negotiation_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "concierge_lead_negotiation_logs_leadId_createdAt_idx"
  ON "concierge_lead_negotiation_logs"("leadId", "createdAt");
CREATE INDEX IF NOT EXISTS "concierge_lead_negotiation_logs_businessId_idx"
  ON "concierge_lead_negotiation_logs"("businessId");
CREATE INDEX IF NOT EXISTS "concierge_lead_negotiation_logs_recommendationId_idx"
  ON "concierge_lead_negotiation_logs"("recommendationId");
CREATE INDEX IF NOT EXISTS "concierge_lead_negotiation_logs_actorId_idx"
  ON "concierge_lead_negotiation_logs"("actorId");
CREATE INDEX IF NOT EXISTS "concierge_lead_negotiation_logs_entryType_idx"
  ON "concierge_lead_negotiation_logs"("entryType");

DO $$ BEGIN
  ALTER TABLE "concierge_lead_site_visits"
    ADD CONSTRAINT "concierge_lead_site_visits_leadId_fkey"
    FOREIGN KEY ("leadId") REFERENCES "concierge_leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "concierge_lead_site_visits"
    ADD CONSTRAINT "concierge_lead_site_visits_businessId_fkey"
    FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "concierge_lead_site_visits"
    ADD CONSTRAINT "concierge_lead_site_visits_venueId_fkey"
    FOREIGN KEY ("venueId") REFERENCES "venues"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "concierge_lead_site_visits"
    ADD CONSTRAINT "concierge_lead_site_visits_recommendationId_fkey"
    FOREIGN KEY ("recommendationId") REFERENCES "concierge_lead_recommendations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "concierge_lead_site_visits"
    ADD CONSTRAINT "concierge_lead_site_visits_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "concierge_lead_negotiation_logs"
    ADD CONSTRAINT "concierge_lead_negotiation_logs_leadId_fkey"
    FOREIGN KEY ("leadId") REFERENCES "concierge_leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "concierge_lead_negotiation_logs"
    ADD CONSTRAINT "concierge_lead_negotiation_logs_businessId_fkey"
    FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "concierge_lead_negotiation_logs"
    ADD CONSTRAINT "concierge_lead_negotiation_logs_venueId_fkey"
    FOREIGN KEY ("venueId") REFERENCES "venues"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "concierge_lead_negotiation_logs"
    ADD CONSTRAINT "concierge_lead_negotiation_logs_recommendationId_fkey"
    FOREIGN KEY ("recommendationId") REFERENCES "concierge_lead_recommendations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "concierge_lead_negotiation_logs"
    ADD CONSTRAINT "concierge_lead_negotiation_logs_actorId_fkey"
    FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
