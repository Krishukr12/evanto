-- Concierge Phase 1: requirement capture fields + COCKTAIL event + REQUIREMENTS_UPDATED timeline

ALTER TYPE "EventType" ADD VALUE IF NOT EXISTS 'COCKTAIL';

ALTER TYPE "ConciergeTimelineEventType" ADD VALUE IF NOT EXISTS 'REQUIREMENTS_UPDATED';

DO $$ BEGIN
  CREATE TYPE "ConciergeIndoorOutdoor" AS ENUM ('INDOOR', 'OUTDOOR', 'EITHER');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "concierge_leads"
  ADD COLUMN IF NOT EXISTS "budgetMin" DECIMAL(12,2),
  ADD COLUMN IF NOT EXISTS "budgetMax" DECIMAL(12,2),
  ADD COLUMN IF NOT EXISTS "preferredLocality" TEXT,
  ADD COLUMN IF NOT EXISTS "dateFlexible" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "indoorOutdoor" "ConciergeIndoorOutdoor",
  ADD COLUMN IF NOT EXISTS "venueTypePreference" TEXT,
  ADD COLUMN IF NOT EXISTS "foodPreference" TEXT,
  ADD COLUMN IF NOT EXISTS "decorationRequired" BOOLEAN,
  ADD COLUMN IF NOT EXISTS "photographyRequired" BOOLEAN,
  ADD COLUMN IF NOT EXISTS "entertainmentRequired" BOOLEAN,
  ADD COLUMN IF NOT EXISTS "parkingRequired" BOOLEAN,
  ADD COLUMN IF NOT EXISTS "roomsRequired" BOOLEAN,
  ADD COLUMN IF NOT EXISTS "roomsCount" INTEGER,
  ADD COLUMN IF NOT EXISTS "accommodationRequired" BOOLEAN,
  ADD COLUMN IF NOT EXISTS "additionalNotes" TEXT,
  ADD COLUMN IF NOT EXISTS "requirementsCapturedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "requirementsCompleteness" INTEGER;
