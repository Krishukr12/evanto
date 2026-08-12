-- Phone verification flag on MasterEnquiry (concierge_leads)
ALTER TABLE "concierge_leads" ADD COLUMN IF NOT EXISTS "phoneVerified" BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS "concierge_leads_phoneVerified_idx" ON "concierge_leads"("phoneVerified");
