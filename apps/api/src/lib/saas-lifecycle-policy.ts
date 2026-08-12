/**
 * Pure period-end decision for the SaaS lifecycle cron (unit-tested).
 */
export type PeriodEndDecision =
  | { action: 'cancel' }
  | { action: 'expire'; reason: string }
  | { action: 'grace'; graceDays: number }
  | { action: 'past_due' };

export function decidePeriodEndAction(sub: {
  cancelAtPeriodEnd: boolean;
  autoRenew: boolean;
  billingInterval: string;
  graceDays: number;
}): PeriodEndDecision {
  if (sub.cancelAtPeriodEnd) return { action: 'cancel' };
  if (!sub.autoRenew || sub.billingInterval === 'LIFETIME') {
    return { action: 'expire', reason: 'Period ended without auto-renew' };
  }
  if (sub.graceDays > 0) return { action: 'grace', graceDays: sub.graceDays };
  return { action: 'past_due' };
}

export function shouldExpireGrace(opts: {
  status: string;
  graceEndsAt: Date | null;
  now: Date;
}): boolean {
  return (
    opts.status === 'GRACE_PERIOD' &&
    opts.graceEndsAt != null &&
    opts.graceEndsAt.getTime() <= opts.now.getTime()
  );
}

export function shouldExpirePastDue(opts: {
  status: string;
  currentPeriodEnd: Date | null;
  now: Date;
  pastDueExpireDays: number;
}): boolean {
  if (opts.status !== 'PAST_DUE' || !opts.currentPeriodEnd) return false;
  const cutoff = opts.currentPeriodEnd.getTime() + opts.pastDueExpireDays * 86400000;
  return opts.now.getTime() >= cutoff;
}
