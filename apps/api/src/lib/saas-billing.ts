import type { BillingInterval, SubscriptionStatus } from '@venue-manager/database';
import { periodEndForInterval } from './saas';

/** Coupon discount math used when creating draft invoices. */
export function computeCouponDiscount(
  subtotal: number,
  coupon: { discountType: string; discountValue: { toString(): string } | number },
): number {
  const value = Number(coupon.discountValue);
  if (coupon.discountType === 'FIXED') return Math.min(subtotal, value);
  return Math.min(subtotal, (subtotal * value) / 100);
}

/** Period bounds after a successful SaaS invoice payment. */
export function computeRenewalPeriod(opts: {
  invoicePeriodStart: Date | null | undefined;
  invoicePeriodEnd: Date | null | undefined;
  currentPeriodEnd: Date | null | undefined;
  billingInterval: BillingInterval;
  now?: Date;
}): { periodStart: Date; periodEnd: Date | null } {
  const now = opts.now ?? new Date();
  const periodStart =
    opts.invoicePeriodStart ??
    (opts.currentPeriodEnd && opts.currentPeriodEnd > now ? opts.currentPeriodEnd : now);
  const periodEnd =
    opts.invoicePeriodEnd ?? periodEndForInterval(periodStart, opts.billingInterval);
  return { periodStart, periodEnd };
}

/** Whether paying an invoice should reactivate / renew the subscription. */
export function shouldRenewSubscriptionOnPay(status: SubscriptionStatus): boolean {
  return (
    status === 'PAST_DUE' ||
    status === 'GRACE_PERIOD' ||
    status === 'ACTIVE' ||
    status === 'TRIALING'
  );
}

export function renewalEventType(status: SubscriptionStatus): 'ACTIVATED' | 'RENEWED' {
  return status === 'PAST_DUE' || status === 'GRACE_PERIOD' ? 'ACTIVATED' : 'RENEWED';
}
