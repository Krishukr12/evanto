-- Enrich login history + attendance for employee HR module

ALTER TABLE "login_history" ADD COLUMN IF NOT EXISTS "logoutAt" TIMESTAMP(3);

ALTER TABLE "attendance_sessions" ADD COLUMN IF NOT EXISTS "checkInBrowser" TEXT;
ALTER TABLE "attendance_sessions" ADD COLUMN IF NOT EXISTS "checkInOs" TEXT;
ALTER TABLE "attendance_sessions" ADD COLUMN IF NOT EXISTS "checkInUserAgent" TEXT;

ALTER TABLE "sales_executive_profiles" ADD COLUMN IF NOT EXISTS "notes" TEXT;
