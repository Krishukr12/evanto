import {
  type BillingInterval,
  type SubscriptionStatus,
  prisma,
} from '@venue-manager/database';
import { AppError, handlePrismaError } from '../../lib/errors';
import {
  addDays,
  NON_TERMINAL_SUBSCRIPTION_STATUSES,
  periodEndForInterval,
  serializeSaas,
} from '../../lib/saas';
import { subscriptionRepository } from '../../repositories/subscription.repository';

export class SubscriptionService {
  async getById(id: string) {
    const sub = await subscriptionRepository.findById(id);
    if (!sub) throw AppError.notFound('Subscription not found');
    return serializeSaas(sub);
  }

  async getForOrganization(organizationId: string) {
    const sub = await subscriptionRepository.findNonTerminalForOrg(organizationId);
    return sub ? serializeSaas(sub) : null;
  }

  async list(opts: {
    page: number;
    limit: number;
    status?: string;
    organizationId?: string;
    q?: string;
  }) {
    const result = await subscriptionRepository.list({
      page: opts.page,
      limit: opts.limit,
      status: opts.status as SubscriptionStatus | undefined,
      organizationId: opts.organizationId,
      q: opts.q,
    });
    return serializeSaas(result);
  }

  async assign(input: {
    organizationId: string;
    planVersionId: string;
    billingInterval?: BillingInterval;
    startTrial?: boolean;
    autoRenew?: boolean;
    reason?: string;
    actorId?: string;
    source?: string;
  }) {
    const org = await prisma.organization.findFirst({
      where: { id: input.organizationId, deletedAt: null },
    });
    if (!org) throw AppError.notFound('Organization not found');

    const planVersion = await prisma.planVersion.findUnique({
      where: { id: input.planVersionId },
      include: { plan: true, _count: { select: { features: true } } },
    });
    if (!planVersion) throw AppError.notFound('Plan version not found');
    if (planVersion.status !== 'ACTIVE') {
      throw AppError.badRequest('Can only assign an ACTIVE plan version');
    }
    if (planVersion._count.features === 0) {
      throw AppError.badRequest('Plan version has no entitlements');
    }

    const existing = await subscriptionRepository.findNonTerminalForOrg(input.organizationId);
    if (existing) {
      throw AppError.conflict(
        'Organization already has an active subscription. Use change-plan instead.',
      );
    }

    const interval = input.billingInterval ?? 'MONTHLY';
    const now = new Date();
    const trialDays = planVersion.trialDays;
    const startTrial = Boolean(input.startTrial && trialDays > 0);

    const status: SubscriptionStatus = startTrial ? 'TRIALING' : 'ACTIVE';
    const trialStartsAt = startTrial ? now : null;
    const trialEndsAt = startTrial ? addDays(now, trialDays) : null;
    const currentPeriodStart = now;
    const currentPeriodEnd = startTrial
      ? trialEndsAt
      : periodEndForInterval(now, interval);

    try {
      const sub = await prisma.$transaction(async (tx) => {
        const created = await subscriptionRepository.create(
          {
            organizationId: input.organizationId,
            planVersionId: input.planVersionId,
            status,
            billingInterval: interval,
            trialStartsAt,
            trialEndsAt,
            currentPeriodStart,
            currentPeriodEnd,
            autoRenew: input.autoRenew ?? true,
            metadata: { source: input.source ?? 'api_assign' },
          },
          tx,
        );

        await tx.subscriptionEvent.create({
          data: {
            subscriptionId: created.id,
            type: startTrial ? 'TRIAL_STARTED' : 'CREATED',
            toStatus: status,
            actorId: input.actorId,
            reason: input.reason ?? 'Subscription assigned',
          },
        });

        await tx.subscriptionHistory.create({
          data: {
            subscriptionId: created.id,
            toPlanVersionId: input.planVersionId,
            changeType: 'ASSIGNED',
            actorId: input.actorId,
            reason: input.reason,
          },
        });

        await tx.saasAuditLog.create({
          data: {
            organizationId: input.organizationId,
            actorId: input.actorId,
            action: 'SUBSCRIPTION_ASSIGNED',
            entity: 'Subscription',
            entityId: created.id,
            newData: {
              planVersionId: input.planVersionId,
              status,
              billingInterval: interval,
            },
          },
        });

        return created;
      });

      return this.getById(sub.id);
    } catch (err) {
      throw handlePrismaError(err);
    }
  }

  async changePlan(
    subscriptionId: string,
    input: {
      planVersionId: string;
      billingInterval?: BillingInterval;
      reason?: string;
      actorId?: string;
    },
  ) {
    const current = await subscriptionRepository.findById(subscriptionId);
    if (!current) throw AppError.notFound('Subscription not found');
    if (!NON_TERMINAL_SUBSCRIPTION_STATUSES.includes(current.status)) {
      throw AppError.badRequest('Cannot change plan on a terminal subscription');
    }

    const planVersion = await prisma.planVersion.findUnique({
      where: { id: input.planVersionId },
      include: { plan: true },
    });
    if (!planVersion || planVersion.status !== 'ACTIVE') {
      throw AppError.badRequest('Target plan version must be ACTIVE');
    }

    const fromId = current.planVersionId;
    const fromPrice = Number(current.planVersion.priceMonthly);
    const toPrice = Number(planVersion.priceMonthly);
    const changeType =
      toPrice > fromPrice ? 'UPGRADE' : toPrice < fromPrice ? 'DOWNGRADE' : 'PLAN_VERSION_MIGRATE';

    const interval = input.billingInterval ?? current.billingInterval;
    const now = new Date();

    try {
      await prisma.$transaction(async (tx) => {
        await subscriptionRepository.update(
          subscriptionId,
          {
            planVersion: { connect: { id: input.planVersionId } },
            billingInterval: interval,
            status: current.status === 'TRIALING' ? 'TRIALING' : 'ACTIVE',
            currentPeriodStart: now,
            currentPeriodEnd: periodEndForInterval(now, interval),
            cancelAtPeriodEnd: false,
            cancelledAt: null,
            cancelReason: null,
          },
          tx,
        );

        await tx.subscriptionEvent.create({
          data: {
            subscriptionId,
            type: changeType === 'UPGRADE' ? 'UPGRADED' : changeType === 'DOWNGRADE' ? 'DOWNGRADED' : 'ACTIVATED',
            fromStatus: current.status,
            toStatus: current.status === 'TRIALING' ? 'TRIALING' : 'ACTIVE',
            actorId: input.actorId,
            reason: input.reason,
            metadata: { fromPlanVersionId: fromId, toPlanVersionId: input.planVersionId },
          },
        });

        await tx.subscriptionHistory.create({
          data: {
            subscriptionId,
            fromPlanVersionId: fromId,
            toPlanVersionId: input.planVersionId,
            changeType,
            actorId: input.actorId,
            reason: input.reason,
          },
        });

        await tx.saasAuditLog.create({
          data: {
            organizationId: current.organizationId,
            actorId: input.actorId,
            action: 'SUBSCRIPTION_PLAN_CHANGED',
            entity: 'Subscription',
            entityId: subscriptionId,
            oldData: { planVersionId: fromId },
            newData: { planVersionId: input.planVersionId, changeType },
          },
        });
      });

      return this.getById(subscriptionId);
    } catch (err) {
      throw handlePrismaError(err);
    }
  }

  async cancel(
    subscriptionId: string,
    input: { cancelAtPeriodEnd?: boolean; reason?: string; actorId?: string },
  ) {
    const current = await subscriptionRepository.findById(subscriptionId);
    if (!current) throw AppError.notFound('Subscription not found');
    if (!NON_TERMINAL_SUBSCRIPTION_STATUSES.includes(current.status)) {
      throw AppError.badRequest('Subscription is already terminal');
    }

    const now = new Date();
    const cancelAtPeriodEnd = Boolean(input.cancelAtPeriodEnd);

    await prisma.$transaction(async (tx) => {
      if (cancelAtPeriodEnd) {
        await subscriptionRepository.update(
          subscriptionId,
          {
            cancelAtPeriodEnd: true,
            cancelReason: input.reason,
            autoRenew: false,
          },
          tx,
        );
      } else {
        await subscriptionRepository.update(
          subscriptionId,
          {
            status: 'CANCELLED',
            cancelledAt: now,
            cancelAtPeriodEnd: false,
            cancelReason: input.reason,
            autoRenew: false,
            expiresAt: now,
          },
          tx,
        );
      }

      await tx.subscriptionEvent.create({
        data: {
          subscriptionId,
          type: 'CANCELLED',
          fromStatus: current.status,
          toStatus: cancelAtPeriodEnd ? current.status : 'CANCELLED',
          actorId: input.actorId,
          reason: input.reason,
          metadata: { cancelAtPeriodEnd },
        },
      });

      await tx.saasAuditLog.create({
        data: {
          organizationId: current.organizationId,
          actorId: input.actorId,
          action: 'SUBSCRIPTION_CANCELLED',
          entity: 'Subscription',
          entityId: subscriptionId,
          newData: { cancelAtPeriodEnd, reason: input.reason },
        },
      });
    });

    return this.getById(subscriptionId);
  }

  async reactivate(subscriptionId: string, actorId?: string) {
    const current = await subscriptionRepository.findById(subscriptionId);
    if (!current) throw AppError.notFound('Subscription not found');

    if (NON_TERMINAL_SUBSCRIPTION_STATUSES.includes(current.status) && !current.cancelAtPeriodEnd) {
      throw AppError.badRequest('Subscription is already active');
    }

    const other = await subscriptionRepository.findNonTerminalForOrg(current.organizationId);
    if (other && other.id !== current.id) {
      throw AppError.conflict('Organization already has another active subscription');
    }

    const now = new Date();
    const periodEnd = periodEndForInterval(now, current.billingInterval);

    await prisma.$transaction(async (tx) => {
      await subscriptionRepository.update(
        subscriptionId,
        {
          status: 'ACTIVE',
          cancelAtPeriodEnd: false,
          cancelledAt: null,
          cancelReason: null,
          expiresAt: null,
          graceEndsAt: null,
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
          autoRenew: true,
        },
        tx,
      );

      await tx.subscriptionEvent.create({
        data: {
          subscriptionId,
          type: 'REACTIVATED',
          fromStatus: current.status,
          toStatus: 'ACTIVE',
          actorId,
        },
      });

      await tx.subscriptionHistory.create({
        data: {
          subscriptionId,
          fromPlanVersionId: current.planVersionId,
          toPlanVersionId: current.planVersionId,
          changeType: 'REACTIVATION',
          actorId,
        },
      });
    });

    return this.getById(subscriptionId);
  }

  /**
   * Owner self-serve: start a trial / activate a public plan, or change plan.
   * Creates an OPEN invoice for the selected amount (payment gateway later).
   */
  async subscribeAsOwner(input: {
    organizationId: string;
    planVersionId: string;
    billingInterval: 'MONTHLY' | 'YEARLY';
    startTrial?: boolean;
    actorId: string;
  }) {
    const planVersion = await prisma.planVersion.findUnique({
      where: { id: input.planVersionId },
      include: { plan: true, _count: { select: { features: true } } },
    });
    if (!planVersion) throw AppError.notFound('Plan version not found');
    if (planVersion.status !== 'ACTIVE') {
      throw AppError.badRequest('This plan version is not available');
    }
    if (!planVersion.plan.isActive || !planVersion.plan.isPublic || planVersion.plan.isLegacy) {
      throw AppError.badRequest('This plan is not available for self-serve subscription');
    }
    if (planVersion._count.features === 0) {
      throw AppError.badRequest('Plan version has no entitlements');
    }

    const amount =
      input.billingInterval === 'YEARLY'
        ? Number(planVersion.priceYearly)
        : Number(planVersion.priceMonthly);
    const currency = planVersion.currency || 'INR';
    const trialDays = planVersion.trialDays;
    const wantTrial = Boolean(input.startTrial !== false && trialDays > 0);

    const existing = await subscriptionRepository.findNonTerminalForOrg(input.organizationId);
    let action: 'ASSIGNED' | 'CHANGED' | 'UNCHANGED' = 'ASSIGNED';
    let subscription;

    if (existing) {
      const samePlan = existing.planVersionId === input.planVersionId;
      const sameInterval = existing.billingInterval === input.billingInterval;
      if (samePlan && sameInterval) {
        action = 'UNCHANGED';
        subscription = await this.getById(existing.id);
      } else {
        action = 'CHANGED';
        subscription = await this.changePlan(existing.id, {
          planVersionId: input.planVersionId,
          billingInterval: input.billingInterval,
          reason: 'Owner self-serve plan change',
          actorId: input.actorId,
        });
      }
    } else {
      subscription = await this.assign({
        organizationId: input.organizationId,
        planVersionId: input.planVersionId,
        billingInterval: input.billingInterval,
        startTrial: wantTrial,
        autoRenew: true,
        reason: 'Owner self-serve subscription',
        actorId: input.actorId,
        source: 'owner_self_serve',
      });
      action = 'ASSIGNED';
    }

    const sub = subscription as Record<string, unknown>;
    const subscriptionId = String(sub.id);
    const status = String(sub.status);
    const trialEndsAt = sub.trialEndsAt != null ? String(sub.trialEndsAt) : null;
    const periodStart = sub.currentPeriodStart != null ? String(sub.currentPeriodStart) : undefined;
    const periodEnd = sub.currentPeriodEnd != null ? String(sub.currentPeriodEnd) : undefined;

    let invoice = null;
    if (action !== 'UNCHANGED' && amount > 0) {
      const { billingService } = await import('./billing.service');
      const isTrialing = status === 'TRIALING';
      const dueDate =
        isTrialing && trialEndsAt
          ? new Date(trialEndsAt)
          : new Date(Date.now() + 7 * 86400000);
      const intervalLabel = input.billingInterval === 'YEARLY' ? 'yearly' : 'monthly';
      const draft = await billingService.createDraftInvoice(
        {
          organizationId: input.organizationId,
          subscriptionId,
          subtotal: amount,
          currency,
          periodStart,
          periodEnd,
          dueDate: dueDate.toISOString(),
          notes: isTrialing
            ? `Plan selected via Owner Portal. Amount due after trial ends (${trialDays} days). Online payment coming soon.`
            : 'Plan selected via Owner Portal. Online payment coming soon — contact Evanto to pay this invoice.',
          lines: [
            {
              description: `${planVersion.plan.name} (${intervalLabel})`,
              quantity: 1,
              unitAmount: amount,
            },
          ],
        },
        input.actorId,
      );
      invoice = await billingService.openInvoice(String((draft as { id: string }).id), input.actorId);
    }

    return {
      action,
      subscription,
      invoice,
      quote: {
        planCode: planVersion.plan.code,
        planName: planVersion.plan.name,
        planVersionId: planVersion.id,
        billingInterval: input.billingInterval,
        amount,
        currency,
        trialDays: wantTrial && action === 'ASSIGNED' ? trialDays : 0,
        amountDueNow: status === 'TRIALING' ? 0 : amount,
      },
    };
  }
}

export const subscriptionService = new SubscriptionService();
