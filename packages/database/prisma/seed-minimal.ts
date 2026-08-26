/**
 * Minimal production-bootstrap seed:
 * - Wipes all app tables (keeps Prisma migrations)
 * - 2 SUPER_ADMIN users
 * - SaaS feature/plan/pricing catalog + default lead allocation rule
 *
 * Does NOT create venues, customers, bookings, sales users, cities, or other demo data.
 *
 *   pnpm --filter @venue-manager/database db:seed-minimal
 */
import { PrismaClient, UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { seedSaasCatalog } from './seed-saas';

const prisma = new PrismaClient();

const DEFAULT_PASSWORD = 'Password@123';

const SUPER_ADMINS = [
  {
    email: 'krishan@evanto.co.in',
    firstName: 'Krishan',
    lastName: 'Kumar',
  },
  {
    email: 'akash.rao@evanto.co.in',
    firstName: 'Akash',
    lastName: 'Rao',
  },
] as const;

/** Wipe all app tables so seed is a clean slate. Keeps `_prisma_migrations`. */
async function resetDatabase() {
  const tables = await prisma.$queryRaw<Array<{ tablename: string }>>`
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename NOT IN ('_prisma_migrations')
  `;

  if (tables.length === 0) return;

  const tableList = tables.map(({ tablename }) => `"${tablename}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${tableList} RESTART IDENTITY CASCADE`);
  await prisma.$executeRawUnsafe(`
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'employee_code_seq' AND relkind = 'S') THEN
        ALTER SEQUENCE employee_code_seq RESTART WITH 1;
      END IF;
    END $$;
  `);
}

async function seedLeadAllocationRule(client: PrismaClient) {
  await client.leadAllocationRule.upsert({
    where: { key: 'default' },
    create: {
      key: 'default',
      name: 'Default allocation',
      isActive: true,
      strategies: ['CITY', 'BUDGET_BAND', 'PLAN_PRIORITY', 'ROUND_ROBIN'],
      planPriority: {
        enterprise: 100,
        professional: 80,
        starter: 50,
        legacy_unlimited: 10,
      },
      budgetTolerancePercent: 25,
      requireCrmModule: true,
      requireLeadQuota: true,
      excludeLegacyUnlimited: true,
    },
    update: {
      isActive: true,
    },
  });
}

async function main() {
  console.log('🌱 Minimal seed (wipe + super admins + SaaS catalog only)...');

  const before = await prisma.$queryRaw<Array<{ users: bigint; businesses: bigint; venues: bigint; bookings: bigint }>>`
    SELECT
      (SELECT COUNT(*) FROM users) AS users,
      (SELECT COUNT(*) FROM businesses) AS businesses,
      (SELECT COUNT(*) FROM venues) AS venues,
      (SELECT COUNT(*) FROM bookings) AS bookings
  `.catch(() => [{ users: 0n, businesses: 0n, venues: 0n, bookings: 0n }]);
  const counts = before[0];
  if (counts) {
    console.log(
      `🧹 Clearing existing data (users=${counts.users}, businesses=${counts.businesses}, venues=${counts.venues}, bookings=${counts.bookings})...`,
    );
  } else {
    console.log('🧹 Clearing existing data...');
  }
  await resetDatabase();

  const passwordHash = await bcrypt.hash(DEFAULT_PASSWORD, 12);

  for (const admin of SUPER_ADMINS) {
    const user = await prisma.user.upsert({
      where: { email: admin.email },
      create: {
        email: admin.email,
        passwordHash,
        firstName: admin.firstName,
        lastName: admin.lastName,
        role: UserRole.SUPER_ADMIN,
        status: 'ACTIVE',
        emailVerified: true,
        phoneVerified: false,
        mustChangePassword: true,
      },
      update: {
        passwordHash,
        firstName: admin.firstName,
        lastName: admin.lastName,
        role: UserRole.SUPER_ADMIN,
        status: 'ACTIVE',
        emailVerified: true,
        mustChangePassword: true,
        deletedAt: null,
      },
    });
    console.log(`✅ Super admin ready: ${user.email}`);
  }

  console.log('📦 Seeding SaaS catalog (features, plans, prices)...');
  await seedSaasCatalog(prisma);
  console.log('🎯 Seeding default lead allocation rule...');
  await seedLeadAllocationRule(prisma);

  console.log('');
  console.log('✅ Minimal seed complete');
  console.log(`   Login password (change after first login): ${DEFAULT_PASSWORD}`);
  console.log('   Users:');
  for (const admin of SUPER_ADMINS) {
    console.log(`   - ${admin.email}`);
  }
}

main()
  .catch((e) => {
    console.error('❌ Minimal seed failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
