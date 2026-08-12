-- AlterEnum: sales onboarding drafts before verification submit
ALTER TYPE "BusinessStatus" ADD VALUE IF NOT EXISTS 'DRAFT';
