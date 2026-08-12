-- Shared Employee module (Sales + Lead + future staff roles)

-- AlterEnum
CREATE TYPE "AttendanceSource" AS ENUM ('PORTAL', 'ADMIN');

-- AlterTable: enrich login history
ALTER TABLE "login_history" ADD COLUMN IF NOT EXISTS "browser" TEXT;
ALTER TABLE "login_history" ADD COLUMN IF NOT EXISTS "os" TEXT;
ALTER TABLE "login_history" ADD COLUMN IF NOT EXISTS "device" TEXT;

-- CreateTable
CREATE TABLE "employees" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "employeeCode" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "joiningDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "employees_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "attendance_sessions" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "checkInAt" TIMESTAMP(3) NOT NULL,
    "checkOutAt" TIMESTAMP(3),
    "checkInIp" TEXT,
    "checkOutIp" TEXT,
    "source" "AttendanceSource" NOT NULL DEFAULT 'PORTAL',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "attendance_sessions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "employee_activities" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "actorUserId" TEXT,
    "action" TEXT NOT NULL,
    "meta" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "employee_activities_pkey" PRIMARY KEY ("id")
);

-- Indexes
CREATE UNIQUE INDEX "employees_userId_key" ON "employees"("userId");
CREATE UNIQUE INDEX "employees_employeeCode_key" ON "employees"("employeeCode");
CREATE INDEX "employees_role_idx" ON "employees"("role");
CREATE INDEX "employees_status_idx" ON "employees"("status");
CREATE INDEX "employees_joiningDate_idx" ON "employees"("joiningDate");
CREATE INDEX "employees_deletedAt_idx" ON "employees"("deletedAt");

CREATE INDEX "attendance_sessions_employeeId_idx" ON "attendance_sessions"("employeeId");
CREATE INDEX "attendance_sessions_checkInAt_idx" ON "attendance_sessions"("checkInAt");
CREATE INDEX "attendance_sessions_employeeId_checkOutAt_idx" ON "attendance_sessions"("employeeId", "checkOutAt");

CREATE INDEX "employee_activities_employeeId_idx" ON "employee_activities"("employeeId");
CREATE INDEX "employee_activities_createdAt_idx" ON "employee_activities"("createdAt");
CREATE INDEX "employee_activities_action_idx" ON "employee_activities"("action");

-- FKs
ALTER TABLE "employees" ADD CONSTRAINT "employees_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "employee_activities" ADD CONSTRAINT "employee_activities_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "employee_activities" ADD CONSTRAINT "employee_activities_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Employee code sequence (never reused; soft-delete does not rewind)
CREATE SEQUENCE IF NOT EXISTS employee_code_seq START 1;

CREATE OR REPLACE FUNCTION next_employee_code() RETURNS TEXT AS $$
BEGIN
  RETURN 'EMP-' || lpad(nextval('employee_code_seq')::text, 6, '0');
END;
$$ LANGUAGE plpgsql;

-- Backfill existing Sales + Lead users (oldest first) onto EMP-000001+
DO $$
DECLARE
  r RECORD;
  code TEXT;
BEGIN
  FOR r IN
    SELECT u.id AS "userId", u.role, u.status, u."deletedAt",
           COALESCE(se."joiningDate", le."joiningDate", u."createdAt") AS "joiningDate"
    FROM "users" u
    LEFT JOIN "sales_executive_profiles" se ON se."userId" = u.id
    LEFT JOIN "lead_executive_profiles" le ON le."userId" = u.id
    WHERE u.role IN ('SALES_EXECUTIVE', 'LEAD_EXECUTIVE')
    ORDER BY u."createdAt" ASC
  LOOP
    IF NOT EXISTS (SELECT 1 FROM "employees" e WHERE e."userId" = r."userId") THEN
      code := next_employee_code();
      INSERT INTO "employees" (
        "id", "userId", "employeeCode", "role", "joiningDate", "status",
        "createdAt", "updatedAt", "deletedAt"
      ) VALUES (
        replace(gen_random_uuid()::text, '-', ''),
        r."userId", code, r.role, r."joiningDate", r.status,
        CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, r."deletedAt"
      );
    END IF;
  END LOOP;
END $$;

-- Drop legacy Lead profile employeeId (codes now live on employees.employeeCode)
DROP INDEX IF EXISTS "lead_executive_profiles_employeeId_key";
ALTER TABLE "lead_executive_profiles" DROP COLUMN IF EXISTS "employeeId";
