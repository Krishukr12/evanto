#!/usr/bin/env bash
# Local DB reset: wipe → push full Prisma schema → mark migrations applied → seed.
# Needed because migration history is incremental (no CREATE baseline for core tables).
set -euo pipefail

cd "$(dirname "$0")/.."

echo "🗄️  Resetting database (force-push schema)..."
pnpm exec prisma db push --force-reset --skip-generate

echo "📌 Creating migration history table..."
pnpm exec prisma db execute --schema prisma/schema.prisma --stdin <<'SQL'
CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
    "id" VARCHAR(36) PRIMARY KEY NOT NULL,
    "checksum" VARCHAR(64) NOT NULL,
    "finished_at" TIMESTAMPTZ,
    "migration_name" VARCHAR(255) NOT NULL,
    "logs" TEXT,
    "rolled_back_at" TIMESTAMPTZ,
    "started_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
    "applied_steps_count" INTEGER NOT NULL DEFAULT 0
);
DELETE FROM "_prisma_migrations";
SQL

echo "📌 Installing DB functions (not represented in Prisma schema)..."
pnpm exec prisma db execute --schema prisma/schema.prisma --stdin <<'SQL'
CREATE SEQUENCE IF NOT EXISTS employee_code_seq START 1;

CREATE OR REPLACE FUNCTION next_employee_code() RETURNS TEXT AS $$
BEGIN
  RETURN 'EMP-' || lpad(nextval('employee_code_seq')::text, 6, '0');
END;
$$ LANGUAGE plpgsql;
SQL

echo "📌 Baselining migration history..."
for dir in prisma/migrations/*/; do
  name="$(basename "$dir")"
  [[ "$name" == .* ]] && continue
  echo "  → resolve --applied $name"
  pnpm exec prisma migrate resolve --applied "$name"
done

echo "🌱 Seeding..."
pnpm exec tsx prisma/seed.ts

echo "✅ Database reset complete."
