import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../config', () => ({
  config: { saas: { enforcement: true } },
}));

vi.mock('@venue-manager/database', () => ({
  prisma: {
    business: { findUnique: vi.fn() },
  },
}));

vi.mock('./tenant.service', () => ({
  tenantService: {
    getByOwnerId: vi.fn(),
  },
}));

vi.mock('./entitlement.service', () => ({
  entitlementService: {
    checkLimit: vi.fn(),
  },
}));

vi.mock('./usage.service', () => ({
  usageService: {
    increment: vi.fn(),
  },
}));

import { config } from '../../config';
import { entitlementService } from './entitlement.service';
import { usageService } from './usage.service';
import { consumeQuota, recordQuota } from './metering.service';

describe('metering.service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (config.saas as { enforcement: boolean }).enforcement = true;
  });

  it('skips when enforcement is off', async () => {
    (config.saas as { enforcement: boolean }).enforcement = false;
    const result = await consumeQuota({
      organizationId: 'org_1',
      featureKey: 'invoices.monthly',
    });
    expect(result).toEqual({ skipped: true });
    expect(entitlementService.checkLimit).not.toHaveBeenCalled();
  });

  it('skips when organization is missing and not required', async () => {
    const result = await consumeQuota({
      organizationId: null,
      featureKey: 'storage.bytes',
      amount: 100n,
    });
    expect(result).toEqual({ skipped: true });
  });

  it('throws LIMIT_EXCEEDED when check fails', async () => {
    vi.mocked(entitlementService.checkLimit).mockResolvedValue({
      allowed: false,
      reason: 'LIMIT_EXCEEDED',
      enabled: true,
      unlimited: false,
      used: '10',
      limit: '10',
      remaining: '0',
      featureKey: 'invoices.monthly',
      metering: 'quota',
    } as never);

    await expect(
      consumeQuota({
        organizationId: 'org_1',
        featureKey: 'invoices.monthly',
      }),
    ).rejects.toMatchObject({ code: 'LIMIT_EXCEEDED' });
  });

  it('meters after an allowed check', async () => {
    vi.mocked(entitlementService.checkLimit).mockResolvedValue({
      allowed: true,
      reason: 'OK',
      enabled: true,
      unlimited: false,
      used: '1',
      limit: '50',
      remaining: '49',
      featureKey: 'invoices.monthly',
      metering: 'quota',
    } as never);
    vi.mocked(usageService.increment).mockResolvedValue({} as never);

    const result = await consumeQuota({
      organizationId: 'org_1',
      featureKey: 'invoices.monthly',
      amount: 1n,
      meter: true,
    });

    expect(result.skipped).toBe(false);
    expect(usageService.increment).toHaveBeenCalledWith('org_1', 'invoices.monthly', 1n, {
      skipLimitCheck: true,
      actorId: undefined,
    });
  });

  it('recordQuota increments with skipLimitCheck', async () => {
    vi.mocked(usageService.increment).mockResolvedValue({} as never);
    await recordQuota({
      organizationId: 'org_1',
      featureKey: 'storage.bytes',
      amount: 2048n,
      actorId: 'user_1',
    });
    expect(usageService.increment).toHaveBeenCalledWith('org_1', 'storage.bytes', 2048n, {
      skipLimitCheck: true,
      actorId: 'user_1',
    });
  });
});
