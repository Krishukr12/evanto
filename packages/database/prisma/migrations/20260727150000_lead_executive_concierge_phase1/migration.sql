-- Lead Executive (Booking Concierge) Phase 1

-- AlterEnum: add LEAD_EXECUTIVE to UserRole
ALTER TYPE "UserRole" ADD VALUE 'LEAD_EXECUTIVE';

-- CreateEnum
CREATE TYPE "ConciergeLeadStatus" AS ENUM (
  'NEW',
  'ASSIGNED',
  'CONTACTED',
  'CUSTOMER_INTERESTED',
  'VENUE_SHORTLISTED',
  'NEGOTIATION',
  'WAITING_FOR_CUSTOMER',
  'WAITING_FOR_VENUE',
  'BOOKING_CONFIRMED',
  'LOST',
  'CANCELLED',
  'SPAM'
);

CREATE TYPE "ConciergeLeadSource" AS ENUM (
  'REQUEST_CALLBACK',
  'CONTACT_VENUE',
  'NEED_HELP_BOOKING',
  'WHATSAPP',
  'PHONE',
  'CUSTOM_REQUIREMENT',
  'LARGE_EVENT',
  'WEDDING',
  'CORPORATE',
  'OTHER'
);

CREATE TYPE "ConciergeAssignmentType" AS ENUM (
  'MANUAL',
  'BULK',
  'ROUND_ROBIN',
  'AUTO'
);

CREATE TYPE "ConciergeTimelineEventType" AS ENUM (
  'LEAD_CREATED',
  'ASSIGNED',
  'REASSIGNED',
  'STATUS_CHANGED',
  'CUSTOMER_CALLED',
  'WHATSAPP_SENT',
  'EMAIL_SENT',
  'SMS_SENT',
  'VENUE_CONTACTED',
  'NEGOTIATION_STARTED',
  'FOLLOW_UP_DONE',
  'FOLLOW_UP_SCHEDULED',
  'CUSTOMER_RESPONDED',
  'VENUE_UPDATED_PRICING',
  'NOTE_ADDED',
  'TASK_CREATED',
  'TASK_COMPLETED',
  'VENUE_RECOMMENDED',
  'BOOKING_CONFIRMED',
  'LOST',
  'CANCELLED',
  'OTHER'
);

CREATE TYPE "ConciergeCommChannel" AS ENUM (
  'PHONE',
  'WHATSAPP',
  'EMAIL',
  'SMS',
  'MEETING'
);

CREATE TYPE "ConciergeCommDirection" AS ENUM (
  'INBOUND',
  'OUTBOUND'
);

CREATE TYPE "ConciergeTaskType" AS ENUM (
  'CALL_CUSTOMER',
  'CALL_VENUE',
  'SEND_QUOTATION',
  'ARRANGE_SITE_VISIT',
  'CONFIRM_PAYMENT',
  'COLLECT_DOCUMENTS',
  'OTHER'
);

CREATE TYPE "ConciergeFollowUpStatus" AS ENUM (
  'PENDING',
  'COMPLETED',
  'MISSED',
  'CANCELLED'
);

CREATE TYPE "ConciergeRecommendationStatus" AS ENUM (
  'SUGGESTED',
  'SHARED',
  'ACCEPTED',
  'REJECTED'
);

-- CreateTable
CREATE TABLE "lead_executive_teams" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lead_executive_teams_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lead_executive_profiles" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "employeeId" TEXT,
    "department" TEXT,
    "joiningDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "city" TEXT,
    "state" TEXT,
    "languagesKnown" JSONB,
    "shiftTiming" TEXT,
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "teamId" TEXT,
    "managerId" TEXT,
    "notes" TEXT,
    "isOnline" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lead_executive_profiles_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "concierge_leads" (
    "id" TEXT NOT NULL,
    "leadNumber" TEXT NOT NULL,
    "status" "ConciergeLeadStatus" NOT NULL DEFAULT 'NEW',
    "source" "ConciergeLeadSource" NOT NULL DEFAULT 'OTHER',
    "customerId" TEXT,
    "currentAssigneeId" TEXT,
    "convertedBookingId" TEXT,
    "customerName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "preferredContactTime" TEXT,
    "eventType" "EventType",
    "budget" DECIMAL(12,2),
    "guestCount" INTEGER,
    "preferredCity" TEXT,
    "preferredDate" DATE,
    "specialRequirements" TEXT,
    "lostReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "concierge_leads_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "concierge_lead_assignments" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "assigneeId" TEXT NOT NULL,
    "assignedById" TEXT,
    "type" "ConciergeAssignmentType" NOT NULL DEFAULT 'MANUAL',
    "isCurrent" BOOLEAN NOT NULL DEFAULT true,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "unassignedAt" TIMESTAMP(3),
    "notes" TEXT,

    CONSTRAINT "concierge_lead_assignments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "concierge_lead_status_history" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "fromStatus" "ConciergeLeadStatus",
    "toStatus" "ConciergeLeadStatus" NOT NULL,
    "changedById" TEXT,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "concierge_lead_status_history_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "concierge_lead_timeline" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "actorId" TEXT,
    "eventType" "ConciergeTimelineEventType" NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "concierge_lead_timeline_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "concierge_lead_notes" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "concierge_lead_notes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "concierge_lead_follow_ups" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "assigneeId" TEXT NOT NULL,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "status" "ConciergeFollowUpStatus" NOT NULL DEFAULT 'PENDING',
    "notes" TEXT,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "concierge_lead_follow_ups_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "concierge_lead_tasks" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "assigneeId" TEXT NOT NULL,
    "type" "ConciergeTaskType" NOT NULL DEFAULT 'OTHER',
    "title" TEXT NOT NULL,
    "description" TEXT,
    "status" "TaskStatus" NOT NULL DEFAULT 'PENDING',
    "priority" "TaskPriority" NOT NULL DEFAULT 'MEDIUM',
    "dueAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "concierge_lead_tasks_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "concierge_lead_communications" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "actorId" TEXT,
    "channel" "ConciergeCommChannel" NOT NULL,
    "direction" "ConciergeCommDirection" NOT NULL DEFAULT 'OUTBOUND',
    "subject" TEXT,
    "body" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "concierge_lead_communications_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "concierge_lead_recommendations" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "venueId" TEXT,
    "businessId" TEXT,
    "recommendedById" TEXT NOT NULL,
    "rank" INTEGER NOT NULL DEFAULT 1,
    "notes" TEXT,
    "pricingSnapshot" JSONB,
    "status" "ConciergeRecommendationStatus" NOT NULL DEFAULT 'SUGGESTED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "concierge_lead_recommendations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "concierge_lead_audits" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "oldData" JSONB,
    "newData" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "concierge_lead_audits_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "lead_executive_profiles_userId_key" ON "lead_executive_profiles"("userId");
CREATE UNIQUE INDEX "lead_executive_profiles_employeeId_key" ON "lead_executive_profiles"("employeeId");
CREATE INDEX "lead_executive_profiles_city_idx" ON "lead_executive_profiles"("city");
CREATE INDEX "lead_executive_profiles_status_idx" ON "lead_executive_profiles"("status");
CREATE INDEX "lead_executive_profiles_teamId_idx" ON "lead_executive_profiles"("teamId");
CREATE INDEX "lead_executive_profiles_managerId_idx" ON "lead_executive_profiles"("managerId");

CREATE UNIQUE INDEX "concierge_leads_leadNumber_key" ON "concierge_leads"("leadNumber");
CREATE UNIQUE INDEX "concierge_leads_convertedBookingId_key" ON "concierge_leads"("convertedBookingId");
CREATE INDEX "concierge_leads_status_deletedAt_idx" ON "concierge_leads"("status", "deletedAt");
CREATE INDEX "concierge_leads_currentAssigneeId_status_idx" ON "concierge_leads"("currentAssigneeId", "status");
CREATE INDEX "concierge_leads_phone_idx" ON "concierge_leads"("phone");
CREATE INDEX "concierge_leads_leadNumber_idx" ON "concierge_leads"("leadNumber");
CREATE INDEX "concierge_leads_preferredCity_idx" ON "concierge_leads"("preferredCity");
CREATE INDEX "concierge_leads_createdAt_idx" ON "concierge_leads"("createdAt");
CREATE INDEX "concierge_leads_source_idx" ON "concierge_leads"("source");
CREATE INDEX "concierge_leads_deletedAt_idx" ON "concierge_leads"("deletedAt");

CREATE INDEX "concierge_lead_assignments_leadId_idx" ON "concierge_lead_assignments"("leadId");
CREATE INDEX "concierge_lead_assignments_assigneeId_isCurrent_idx" ON "concierge_lead_assignments"("assigneeId", "isCurrent");
CREATE INDEX "concierge_lead_assignments_assignedAt_idx" ON "concierge_lead_assignments"("assignedAt");

CREATE INDEX "concierge_lead_status_history_leadId_createdAt_idx" ON "concierge_lead_status_history"("leadId", "createdAt");
CREATE INDEX "concierge_lead_status_history_toStatus_idx" ON "concierge_lead_status_history"("toStatus");

CREATE INDEX "concierge_lead_timeline_leadId_createdAt_idx" ON "concierge_lead_timeline"("leadId", "createdAt");
CREATE INDEX "concierge_lead_timeline_eventType_idx" ON "concierge_lead_timeline"("eventType");
CREATE INDEX "concierge_lead_timeline_createdAt_idx" ON "concierge_lead_timeline"("createdAt");

CREATE INDEX "concierge_lead_notes_leadId_createdAt_idx" ON "concierge_lead_notes"("leadId", "createdAt");
CREATE INDEX "concierge_lead_notes_authorId_idx" ON "concierge_lead_notes"("authorId");

CREATE INDEX "concierge_lead_follow_ups_leadId_idx" ON "concierge_lead_follow_ups"("leadId");
CREATE INDEX "concierge_lead_follow_ups_assigneeId_status_dueAt_idx" ON "concierge_lead_follow_ups"("assigneeId", "status", "dueAt");
CREATE INDEX "concierge_lead_follow_ups_dueAt_status_idx" ON "concierge_lead_follow_ups"("dueAt", "status");

CREATE INDEX "concierge_lead_tasks_leadId_idx" ON "concierge_lead_tasks"("leadId");
CREATE INDEX "concierge_lead_tasks_assigneeId_status_idx" ON "concierge_lead_tasks"("assigneeId", "status");
CREATE INDEX "concierge_lead_tasks_dueAt_idx" ON "concierge_lead_tasks"("dueAt");
CREATE INDEX "concierge_lead_tasks_deletedAt_idx" ON "concierge_lead_tasks"("deletedAt");

CREATE INDEX "concierge_lead_communications_leadId_createdAt_idx" ON "concierge_lead_communications"("leadId", "createdAt");
CREATE INDEX "concierge_lead_communications_channel_idx" ON "concierge_lead_communications"("channel");

CREATE INDEX "concierge_lead_recommendations_leadId_idx" ON "concierge_lead_recommendations"("leadId");
CREATE INDEX "concierge_lead_recommendations_venueId_idx" ON "concierge_lead_recommendations"("venueId");
CREATE INDEX "concierge_lead_recommendations_businessId_idx" ON "concierge_lead_recommendations"("businessId");
CREATE INDEX "concierge_lead_recommendations_recommendedById_idx" ON "concierge_lead_recommendations"("recommendedById");
CREATE INDEX "concierge_lead_recommendations_status_idx" ON "concierge_lead_recommendations"("status");

CREATE INDEX "concierge_lead_audits_leadId_createdAt_idx" ON "concierge_lead_audits"("leadId", "createdAt");
CREATE INDEX "concierge_lead_audits_action_idx" ON "concierge_lead_audits"("action");
CREATE INDEX "concierge_lead_audits_createdAt_idx" ON "concierge_lead_audits"("createdAt");

-- AddForeignKey
ALTER TABLE "lead_executive_profiles" ADD CONSTRAINT "lead_executive_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "lead_executive_profiles" ADD CONSTRAINT "lead_executive_profiles_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "lead_executive_teams"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "lead_executive_profiles" ADD CONSTRAINT "lead_executive_profiles_managerId_fkey" FOREIGN KEY ("managerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "concierge_leads" ADD CONSTRAINT "concierge_leads_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "concierge_leads" ADD CONSTRAINT "concierge_leads_currentAssigneeId_fkey" FOREIGN KEY ("currentAssigneeId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "concierge_leads" ADD CONSTRAINT "concierge_leads_convertedBookingId_fkey" FOREIGN KEY ("convertedBookingId") REFERENCES "bookings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "concierge_lead_assignments" ADD CONSTRAINT "concierge_lead_assignments_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "concierge_leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "concierge_lead_assignments" ADD CONSTRAINT "concierge_lead_assignments_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "concierge_lead_assignments" ADD CONSTRAINT "concierge_lead_assignments_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "concierge_lead_status_history" ADD CONSTRAINT "concierge_lead_status_history_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "concierge_leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "concierge_lead_status_history" ADD CONSTRAINT "concierge_lead_status_history_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "concierge_lead_timeline" ADD CONSTRAINT "concierge_lead_timeline_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "concierge_leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "concierge_lead_timeline" ADD CONSTRAINT "concierge_lead_timeline_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "concierge_lead_notes" ADD CONSTRAINT "concierge_lead_notes_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "concierge_leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "concierge_lead_notes" ADD CONSTRAINT "concierge_lead_notes_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "concierge_lead_follow_ups" ADD CONSTRAINT "concierge_lead_follow_ups_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "concierge_leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "concierge_lead_follow_ups" ADD CONSTRAINT "concierge_lead_follow_ups_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "concierge_lead_tasks" ADD CONSTRAINT "concierge_lead_tasks_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "concierge_leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "concierge_lead_tasks" ADD CONSTRAINT "concierge_lead_tasks_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "concierge_lead_communications" ADD CONSTRAINT "concierge_lead_communications_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "concierge_leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "concierge_lead_communications" ADD CONSTRAINT "concierge_lead_communications_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "concierge_lead_recommendations" ADD CONSTRAINT "concierge_lead_recommendations_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "concierge_leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "concierge_lead_recommendations" ADD CONSTRAINT "concierge_lead_recommendations_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "venues"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "concierge_lead_recommendations" ADD CONSTRAINT "concierge_lead_recommendations_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "concierge_lead_recommendations" ADD CONSTRAINT "concierge_lead_recommendations_recommendedById_fkey" FOREIGN KEY ("recommendedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "concierge_lead_audits" ADD CONSTRAINT "concierge_lead_audits_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "concierge_leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "concierge_lead_audits" ADD CONSTRAINT "concierge_lead_audits_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
