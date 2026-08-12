/**
 * Minimal production-bootstrap seed:
 * - 2 SUPER_ADMIN users
 * - SaaS feature/plan/pricing catalog + default lead allocation rule
 *
 * Does NOT create venues, customers, bookings, sales users, or other demo data.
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
  console.log('🌱 Minimal seed (super admins + SaaS catalog only)...');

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
