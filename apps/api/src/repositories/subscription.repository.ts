import {
  type BillingInterval,
  type Prisma,
  type SubscriptionStatus,
  prisma,
} from '@venue-manager/database';
import { NON_TERMINAL_SUBSCRIPTION_STATUSES } from '../lib/saas';

const subscriptionInclude = {
  planVersion: {
    include: {
      plan: true,
      features: { include: { feature: true } },
    },
  },
  organization: {
    select: {
      id: true,
      name: true,
      slug: true,
      ownerId: true,
      status: true,
      billingEmail: true,
    },
  },
} satisfies Prisma.SubscriptionInclude;

export type SubscriptionWithDetails = Prisma.SubscriptionGetPayload<{
  include: typeof subscriptionInclude;
}>;

export class SubscriptionRepository {
  async findById(id: string) {
    return prisma.subscription.findUnique({
      where: { id },
      include: subscriptionInclude,
    });
  }

  async findNonTerminalForOrg(organizationId: string) {
    return prisma.subscription.findFirst({
      where: {
        organizationId,
        status: { in: NON_TERMINAL_SUBSCRIPTION_STATUSES },
      },
      include: subscriptionInclude,
      orderBy: { createdAt: 'desc' },
    });
  }

  async list(opts: {
    page: number;
    limit: number;
    status?: SubscriptionStatus;
    organizationId?: string;
    q?: string;
  }) {
    const where: Prisma.SubscriptionWhereInput = {
      ...(opts.status ? { status: opts.status } : {}),
      ...(opts.organizationId ? { organizationId: opts.organizationId } : {}),
      ...(opts.q
        ? {
            OR: [
              { organization: { name: { contains: opts.q, mode: 'insensitive' } } },
              { organization: { slug: { contains: opts.q, mode: 'insensitive' } } },
              { id: { contains: opts.q } },
            ],
          }
        : {}),
    };

    const [total, data] = await Promise.all([
      prisma.subscription.count({ where }),
      prisma.subscription.findMany({
        where,
        include: subscriptionInclude,
        orderBy: { createdAt: 'desc' },
        skip: (opts.page - 1) * opts.limit,
        take: opts.limit,
      }),
    ]);

    return {
      data,
      meta: {
        total,
        page: opts.page,
        limit: opts.limit,
        totalPages: Math.max(1, Math.ceil(total / opts.limit)),
        hasNext: opts.page * opts.limit < total,
        hasPrev: opts.page > 1,
      },
    };
  }

  async create(
    data: {
      organizationId: string;
      planVersionId: string;
      status: SubscriptionStatus;
      billingInterval: BillingInterval;
      trialStartsAt?: Date | null;
      trialEndsAt?: Date | null;
      currentPeriodStart: Date;
      currentPeriodEnd?: Date | null;
      graceEndsAt?: Date | null;
      autoRenew?: boolean;
      metadata?: Prisma.InputJsonValue;
    },
    tx: Prisma.TransactionClient = prisma,
  ) {
    return tx.subscription.create({
      data: {
        organizationId: data.organizationId,
        planVersionId: data.planVersionId,
        status: data.status,
        billingInterval: data.billingInterval,
        trialStartsAt: data.trialStartsAt ?? undefined,
        trialEndsAt: data.trialEndsAt ?? undefined,
        currentPeriodStart: data.currentPeriodStart,
        currentPeriodEnd: data.currentPeriodEnd ?? undefined,
        graceEndsAt: data.graceEndsAt ?? undefined,
        autoRenew: data.autoRenew ?? true,
        metadata: data.metadata,
      },
      include: subscriptionInclude,
    });
  }

  async update(
    id: string,
    data: Prisma.SubscriptionUpdateInput,
    tx: Prisma.TransactionClient = prisma,
  ) {
    return tx.subscription.update({
      where: { id },
      data,
      include: subscriptionInclude,
    });
  }
}

export const subscriptionRepository = new SubscriptionRepository();
