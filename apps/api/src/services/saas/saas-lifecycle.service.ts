import {
  type NotificationType,
  type Prisma,
  type SubscriptionStatus,
  prisma,
} from '@venue-manager/database';
import { config } from '../../config';
import { logger } from '../../lib/logger';
import {
  addDays,
  asJson,
  generateBillingInvoiceNumber,
  isWithinReminderWindow,
  periodEndForInterval,
  resolvePeriodBoundary,
} from '../../lib/saas';
import {
  decidePeriodEndAction,
  shouldExpireGrace,
  shouldExpirePastDue,
} from '../../lib/saas-lifecycle-policy';
import { notificationService } from '../notification.service';

export type LifecycleRunSummary = {
  ranAt: string;
  trialReminders: number;
  graceReminders: number;
  cancelled: number;
  enteredGrace: number;
  enteredPastDue: number;
  expired: number;
  invoicesCreated: number;
  errors: number;
};

type SubRow = {
  id: string;
  organizationId: string;
  planVersionId: string;
  status: SubscriptionStatus;
  billingInterval: 'MONTHLY' | 'YEARLY' | 'LIFETIME';
  trialEndsAt: Date | null;
  currentPeriodStart: Date;
  currentPeriodEnd: Date | null;
  graceEndsAt: Date | null;
  cancelAtPeriodEnd: boolean;
  autoRenew: boolean;
  metadata: Prisma.JsonValue;
  planVersion: {
    graceDays: number;
    priceMonthly: { toString(): string } | number;
    priceYearly: { toString(): string } | number;
    currency: string;
    plan: { name: string };
  };
  organization: {
    id: string;
    name: string;
    ownerId: string | null;
    billingEmail: string | null;
    owner: { id: string; email: string } | null;
  };
};

function metaObject(metadata: Prisma.JsonValue): Record<string, unknown> {
  if (metadata && typeof metadata === 'object' && !Array.isArray(metadata)) {
    return { ...(metadata as Record<string, unknown>) };
  }
  return {};
}

function remindersOf(metadata: Prisma.JsonValue): Record<string, string> {
  const meta = metaObject(metadata);
  const reminders = meta.lifecycleReminders;
  if (reminders && typeof reminders === 'object' && !Array.isArray(reminders)) {
    return { ...(reminders as Record<string, string>) };
  }
  return {};
}

function planPrice(sub: SubRow): number {
  if (sub.billingInterval === 'YEARLY') return Number(sub.planVersion.priceYearly);
  if (sub.billingInterval === 'LIFETIME') return 0;
  return Number(sub.planVersion.priceMonthly);
}

/**
 * Phase 10 — subscription lifecycle cron:
 * reminders, cancel-at-period-end, renewal invoices, grace, expiry.
 */
export class SaasLifecycleService {
  private lastRun: LifecycleRunSummary | null = null;

  getLastRun() {
    return this.lastRun;
  }

  async runOnce(now = new Date()): Promise<LifecycleRunSummary> {
    const summary: LifecycleRunSummary = {
      ranAt: now.toISOString(),
      trialReminders: 0,
      graceReminders: 0,
      cancelled: 0,
      enteredGrace: 0,
      enteredPastDue: 0,
      expired: 0,
      invoicesCreated: 0,
      errors: 0,
    };

    try {
      summary.trialReminders = await this.sendTrialReminders(now);
      summary.graceReminders = await this.sendGraceReminders(now);
      const period = await this.processPeriodEnds(now);
      summary.cancelled += period.cancelled;
      summary.enteredGrace += period.enteredGrace;
      summary.enteredPastDue += period.enteredPastDue;
      summary.expired += period.expired;
      summary.invoicesCreated += period.invoicesCreated;
      summary.errors += period.errors;
      const expired = await this.processGraceAndPastDueExpiry(now);
      summary.expired += expired.expired;
      summary.errors += expired.errors;
    } catch (err) {
      summary.errors += 1;
      logger.error(
        `SaaS lifecycle run failed: ${err instanceof Error ? err.message : 'unknown'}`,
      );
    }

    this.lastRun = summary;
    logger.info(`SaaS lifecycle tick: ${JSON.stringify(summary)}`);
    return summary;
  }

  private async loadSubs(where: Prisma.SubscriptionWhereInput) {
    return prisma.subscription.findMany({
      where,
      include: {
        planVersion: { include: { plan: { select: { name: true } } } },
        organization: {
          select: {
            id: true,
            name: true,
            ownerId: true,
            billingEmail: true,
            owner: { select: { id: true, email: true } },
          },
        },
      },
    }) as Promise<SubRow[]>;
  }

  private async sendTrialReminders(now: Date): Promise<number> {
    const maxDays = config.saas.trialReminderDays;
    const horizon = addDays(now, maxDays);
    const subs = await this.loadSubs({
      status: 'TRIALING',
      trialEndsAt: { gt: now, lte: horizon },
    });

    let count = 0;
    for (const sub of subs) {
      if (!sub.trialEndsAt || !isWithinReminderWindow(sub.trialEndsAt, now, maxDays)) continue;
      const key = `trialEnding:${sub.trialEndsAt.toISOString().slice(0, 10)}`;
      if (remindersOf(sub.metadata)[key]) continue;
      try {
        await this.notifyOrg(sub, {
          type: 'SUBSCRIPTION_TRIAL_ENDING',
          title: 'Your trial is ending soon',
          message: `Your ${sub.planVersion.plan.name} trial ends on ${sub.trialEndsAt.toISOString().slice(0, 10)}. Upgrade or add billing to keep access.`,
          data: { subscriptionId: sub.id, trialEndsAt: sub.trialEndsAt.toISOString() },
        });
        await this.markReminder(sub.id, sub.metadata, key);
        count += 1;
      } catch (err) {
        logger.warn(
          `Trial reminder failed for ${sub.id}: ${err instanceof Error ? err.message : 'unknown'}`,
        );
      }
    }
    return count;
  }

  private async sendGraceReminders(now: Date): Promise<number> {
    const maxDays = config.saas.graceReminderDays;
    const horizon = addDays(now, maxDays);
    const subs = await this.loadSubs({
      status: 'GRACE_PERIOD',
      graceEndsAt: { gt: now, lte: horizon },
    });

    let count = 0;
    for (const sub of subs) {
      if (!sub.graceEndsAt || !isWithinReminderWindow(sub.graceEndsAt, now, maxDays)) continue;
      const key = `graceEnding:${sub.graceEndsAt.toISOString().slice(0, 10)}`;
      if (remindersOf(sub.metadata)[key]) continue;
      try {
        await this.notifyOrg(sub, {
          type: 'SUBSCRIPTION_GRACE_STARTED',
          title: 'Grace period ending soon',
          message: `Your subscription grace period ends on ${sub.graceEndsAt.toISOString().slice(0, 10)}. Pay your open invoice to avoid losing access.`,
          data: { subscriptionId: sub.id, graceEndsAt: sub.graceEndsAt.toISOString() },
        });
        await this.markReminder(sub.id, sub.metadata, key);
        count += 1;
      } catch (err) {
        logger.warn(
          `Grace reminder failed for ${sub.id}: ${err instanceof Error ? err.message : 'unknown'}`,
        );
      }
    }
    return count;
  }

  private async processPeriodEnds(now: Date) {
    const result = {
      cancelled: 0,
      enteredGrace: 0,
      enteredPastDue: 0,
      expired: 0,
      invoicesCreated: 0,
      errors: 0,
    };

    const subs = await this.loadSubs({
      status: { in: ['TRIALING', 'ACTIVE'] },
      OR: [
        { status: 'TRIALING', trialEndsAt: { lte: now } },
        { status: 'ACTIVE', currentPeriodEnd: { lte: now } },
      ],
    });

    for (const sub of subs) {
      const boundary = resolvePeriodBoundary(sub);
      if (!boundary || boundary > now) continue;

      try {
        const decision = decidePeriodEndAction({
          cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
          autoRenew: sub.autoRenew,
          billingInterval: sub.billingInterval,
          graceDays: sub.planVersion.graceDays,
        });

        if (decision.action === 'cancel') {
          await this.transitionCancelled(sub, now);
          result.cancelled += 1;
          continue;
        }

        if (decision.action === 'expire') {
          await this.transitionExpired(sub, now, decision.reason);
          result.expired += 1;
          continue;
        }

        const invoiceCreated = await this.ensureRenewalInvoice(sub, now, boundary);
        if (invoiceCreated) result.invoicesCreated += 1;

        if (decision.action === 'grace') {
          await this.transitionGrace(sub, now, decision.graceDays, boundary);
          result.enteredGrace += 1;
        } else {
          await this.transitionPastDue(sub, now, boundary);
          result.enteredPastDue += 1;
        }
      } catch (err) {
        result.errors += 1;
        logger.warn(
          `Period-end failed for ${sub.id}: ${err instanceof Error ? err.message : 'unknown'}`,
        );
      }
    }

    return result;
  }

  private async processGraceAndPastDueExpiry(now: Date) {
    const result = { expired: 0, errors: 0 };

    const graceSubs = await this.loadSubs({
      status: 'GRACE_PERIOD',
      graceEndsAt: { lte: now },
    });
    for (const sub of graceSubs) {
      if (
        !shouldExpireGrace({
          status: sub.status,
          graceEndsAt: sub.graceEndsAt,
          now,
        })
      ) {
        continue;
      }
      try {
        await this.transitionExpired(sub, now, 'Grace period ended');
        result.expired += 1;
      } catch (err) {
        result.errors += 1;
        logger.warn(
          `Grace expiry failed for ${sub.id}: ${err instanceof Error ? err.message : 'unknown'}`,
        );
      }
    }

    const pastDueSubs = await this.loadSubs({
      status: 'PAST_DUE',
      currentPeriodEnd: { not: null },
    });
    for (const sub of pastDueSubs) {
      if (
        !shouldExpirePastDue({
          status: sub.status,
          currentPeriodEnd: sub.currentPeriodEnd,
          now,
          pastDueExpireDays: config.saas.pastDueExpireDays,
        })
      ) {
        continue;
      }
      try {
        await this.transitionExpired(sub, now, 'Past-due window ended');
        result.expired += 1;
      } catch (err) {
        result.errors += 1;
        logger.warn(
          `Past-due expiry failed for ${sub.id}: ${err instanceof Error ? err.message : 'unknown'}`,
        );
      }
    }

    return result;
  }

  private async transitionCancelled(sub: SubRow, now: Date) {
    await prisma.$transaction(async (tx) => {
      await tx.subscription.update({
        where: { id: sub.id },
        data: {
          status: 'CANCELLED',
          cancelledAt: now,
          expiresAt: now,
          cancelAtPeriodEnd: false,
          autoRenew: false,
        },
      });
      await tx.subscriptionEvent.create({
        data: {
          subscriptionId: sub.id,
          type: 'CANCELLED',
          fromStatus: sub.status,
          toStatus: 'CANCELLED',
          reason: 'Cancelled at period end (cron)',
        },
      });
    });
    await this.notifyOrg(sub, {
      type: 'SUBSCRIPTION_CANCELLED',
      title: 'Subscription cancelled',
      message: `Your ${sub.planVersion.plan.name} subscription has ended as scheduled.`,
      data: { subscriptionId: sub.id },
    });
  }

  private async transitionGrace(
    sub: SubRow,
    now: Date,
    graceDays: number,
    boundary: Date,
  ) {
    const graceEndsAt = addDays(now, graceDays);
    const fromTrial = sub.status === 'TRIALING';
    await prisma.$transaction(async (tx) => {
      await tx.subscription.update({
        where: { id: sub.id },
        data: {
          status: 'GRACE_PERIOD',
          graceEndsAt,
          currentPeriodEnd: boundary,
        },
      });
      if (fromTrial) {
        await tx.subscriptionEvent.create({
          data: {
            subscriptionId: sub.id,
            type: 'TRIAL_ENDED',
            fromStatus: 'TRIALING',
            toStatus: 'GRACE_PERIOD',
            reason: 'Trial ended — grace started (cron)',
          },
        });
      }
      await tx.subscriptionEvent.create({
        data: {
          subscriptionId: sub.id,
          type: 'GRACE_STARTED',
          fromStatus: sub.status,
          toStatus: 'GRACE_PERIOD',
          reason: `Grace for ${graceDays} day(s)`,
          metadata: asJson({ graceEndsAt: graceEndsAt.toISOString() }),
        },
      });
    });
    await this.notifyOrg(sub, {
      type: fromTrial ? 'SUBSCRIPTION_TRIAL_ENDED' : 'SUBSCRIPTION_GRACE_STARTED',
      title: fromTrial ? 'Trial ended — grace period started' : 'Payment overdue — grace period',
      message: `Your ${sub.planVersion.plan.name} subscription is in grace until ${graceEndsAt.toISOString().slice(0, 10)}. Pay your invoice to restore full standing.`,
      data: {
        subscriptionId: sub.id,
        graceEndsAt: graceEndsAt.toISOString(),
      },
    });
  }

  private async transitionPastDue(sub: SubRow, now: Date, boundary: Date) {
    const fromTrial = sub.status === 'TRIALING';
    await prisma.$transaction(async (tx) => {
      await tx.subscription.update({
        where: { id: sub.id },
        data: {
          status: 'PAST_DUE',
          currentPeriodEnd: boundary,
          graceEndsAt: null,
        },
      });
      if (fromTrial) {
        await tx.subscriptionEvent.create({
          data: {
            subscriptionId: sub.id,
            type: 'TRIAL_ENDED',
            fromStatus: 'TRIALING',
            toStatus: 'PAST_DUE',
            reason: 'Trial ended — past due (cron)',
          },
        });
      }
      await tx.subscriptionEvent.create({
        data: {
          subscriptionId: sub.id,
          type: 'PAST_DUE',
          fromStatus: sub.status,
          toStatus: 'PAST_DUE',
          reason: 'Period ended unpaid (cron)',
        },
      });
    });
    await this.notifyOrg(sub, {
      type: fromTrial ? 'SUBSCRIPTION_TRIAL_ENDED' : 'SUBSCRIPTION_PAST_DUE',
      title: fromTrial ? 'Trial ended — payment due' : 'Subscription past due',
      message: `Your ${sub.planVersion.plan.name} subscription is past due. Pay your open invoice to continue uninterrupted access.`,
      data: { subscriptionId: sub.id },
    });
  }

  private async transitionExpired(sub: SubRow, now: Date, reason: string) {
    await prisma.$transaction(async (tx) => {
      await tx.subscription.update({
        where: { id: sub.id },
        data: {
          status: 'EXPIRED',
          expiresAt: now,
          autoRenew: false,
        },
      });
      if (sub.status === 'GRACE_PERIOD') {
        await tx.subscriptionEvent.create({
          data: {
            subscriptionId: sub.id,
            type: 'GRACE_ENDED',
            fromStatus: 'GRACE_PERIOD',
            toStatus: 'EXPIRED',
            reason,
          },
        });
      }
      await tx.subscriptionEvent.create({
        data: {
          subscriptionId: sub.id,
          type: 'EXPIRED',
          fromStatus: sub.status,
          toStatus: 'EXPIRED',
          reason,
        },
      });
    });
    await this.notifyOrg(sub, {
      type: 'SUBSCRIPTION_EXPIRED',
      title: 'Subscription expired',
      message: `Your ${sub.planVersion.plan.name} subscription has expired. Reactivate from Subscription to restore access.`,
      data: { subscriptionId: sub.id },
    });
  }

  private async ensureRenewalInvoice(
    sub: SubRow,
    now: Date,
    boundary: Date,
  ): Promise<boolean> {
    const amount = planPrice(sub);
    if (amount <= 0) return false;

    const existing = await prisma.billingInvoice.findFirst({
      where: {
        subscriptionId: sub.id,
        status: { in: ['DRAFT', 'OPEN'] },
        deletedAt: null,
      },
    });
    if (existing) {
      if (existing.status === 'DRAFT') {
        await prisma.billingInvoice.update({
          where: { id: existing.id },
          data: { status: 'OPEN' },
        });
      }
      return false;
    }

    const nextEnd = periodEndForInterval(boundary, sub.billingInterval);
    const dueDate = addDays(now, 7);
    const description =
      sub.status === 'TRIALING'
        ? `${sub.planVersion.plan.name} — convert from trial`
        : `${sub.planVersion.plan.name} — renewal (${sub.billingInterval.toLowerCase()})`;

    await prisma.billingInvoice.create({
      data: {
        organizationId: sub.organizationId,
        subscriptionId: sub.id,
        invoiceNumber: generateBillingInvoiceNumber(now),
        status: 'OPEN',
        currency: sub.planVersion.currency,
        subtotal: amount,
        taxAmount: 0,
        discountAmount: 0,
        totalAmount: amount,
        periodStart: boundary,
        periodEnd: nextEnd ?? undefined,
        dueDate,
        billingName: sub.organization.name,
        billingEmail: sub.organization.billingEmail ?? sub.organization.owner?.email,
        notes: 'Auto-generated by SaaS lifecycle cron',
        lines: {
          create: [
            {
              description,
              quantity: 1,
              unitAmount: amount,
              totalAmount: amount,
            },
          ],
        },
      },
    });

    await this.notifyOrg(sub, {
      type: 'SUBSCRIPTION_RENEWAL_DUE',
      title: 'Subscription invoice ready',
      message: `An invoice for ₹${amount.toFixed(0)} is ready. Pay from Subscription → Invoices to continue service.`,
      data: { subscriptionId: sub.id, amount },
    });

    return true;
  }

  private async markReminder(
    subscriptionId: string,
    metadata: Prisma.JsonValue,
    key: string,
  ) {
    const meta = metaObject(metadata);
    const lifecycleReminders = {
      ...remindersOf(metadata),
      [key]: new Date().toISOString(),
    };
    await prisma.subscription.update({
      where: { id: subscriptionId },
      data: {
        metadata: asJson({ ...meta, lifecycleReminders }) as Prisma.InputJsonValue,
      },
    });
  }

  private async notifyOrg(
    sub: SubRow,
    payload: {
      type: NotificationType;
      title: string;
      message: string;
      data?: Record<string, unknown>;
    },
  ) {
    const userId = sub.organization.ownerId ?? sub.organization.owner?.id;
    if (!userId) return;
    const email =
      sub.organization.billingEmail ?? sub.organization.owner?.email ?? undefined;
    await notificationService.notify({
      userId,
      type: payload.type,
      title: payload.title,
      message: payload.message,
      data: {
        ...payload.data,
        organizationId: sub.organizationId,
      },
      email,
    });
  }
}

export const saasLifecycleService = new SaasLifecycleService();
