-- Concierge Phase 5: analytics query index on status + updatedAt
CREATE INDEX IF NOT EXISTS "concierge_leads_status_updatedAt_idx"
  ON "concierge_leads"("status", "updatedAt");
