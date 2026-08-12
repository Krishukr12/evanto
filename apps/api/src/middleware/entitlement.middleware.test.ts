import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NextFunction, Request, Response } from 'express';

vi.mock('../config', () => ({
  config: { saas: { enforcement: true } },
}));

vi.mock('../services/saas/tenant.service', () => ({
  tenantService: { getByOwnerId: vi.fn() },
}));

vi.mock('../repositories/subscription.repository', () => ({
  subscriptionRepository: { findNonTerminalForOrg: vi.fn() },
}));

vi.mock('../services/saas/entitlement.service', () => ({
  entitlementService: {
    getActiveSubscription: vi.fn(),
    getAnySubscription: vi.fn(),
    isFeatureEnabled: vi.fn(),
    checkLimit: vi.fn(),
  },
}));

vi.mock('../services/saas/usage.service', () => ({
  usageService: { increment: vi.fn() },
}));

import { config } from '../config';
import { tenantService } from '../services/saas/tenant.service';
import { entitlementService } from '../services/saas/entitlement.service';
import {
  requireActiveSubscription,
  requireFeature,
  requireQuota,
  resolveOwnerOrganization,
} from './entitlement.middleware';

function mockRes() {
  return {
    statusCode: 200,
    on: vi.fn(),
  } as unknown as Response;
}

function run(
  mw: (req: Request, res: Response, next: NextFunction) => void,
  req: Partial<Request>,
) {
  return new Promise<{ nextErr?: unknown; nextCalled: boolean }>((resolve) => {
    const next = ((err?: unknown) => {
      resolve({ nextErr: err, nextCalled: err === undefined });
    }) as NextFunction;
    mw(req as Request, mockRes(), next);
  });
}

describe('entitlement.middleware', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (config.saas as { enforcement: boolean }).enforcement = true;
  });

  it('skips all checks when SAAS_ENFORCEMENT is off', async () => {
    (config.saas as { enforcement: boolean }).enforcement = false;
    const { nextCalled, nextErr } = await run(resolveOwnerOrganization, {
      user: { id: 'u1' } as Request['user'],
    });
    expect(nextCalled).toBe(true);
    expect(nextErr).toBeUndefined();
    expect(tenantService.getByOwnerId).not.toHaveBeenCalled();
  });

  it('requires organization for active subscription', async () => {
    vi.mocked(tenantService.getByOwnerId).mockResolvedValue(null as never);
    const { nextErr } = await run(requireActiveSubscription, {
      user: { id: 'u1' } as Request['user'],
    });
    expect(nextErr).toMatchObject({ code: 'SUBSCRIPTION_REQUIRED', statusCode: 403 });
  });

  it('blocks expired subscriptions', async () => {
    vi.mocked(tenantService.getByOwnerId).mockResolvedValue({
      id: 'org1',
      name: 'Acme',
    } as never);
    vi.mocked(entitlementService.getActiveSubscription).mockResolvedValue(null as never);
    vi.mocked(entitlementService.getAnySubscription).mockResolvedValue({
      status: 'EXPIRED',
      planVersion: { plan: { code: 'starter', name: 'Starter' } },
    } as never);

    const { nextErr } = await run(requireActiveSubscription, {
      user: { id: 'u1' } as Request['user'],
      saas: {
        organizationId: 'org1',
        organizationName: 'Acme',
        subscriptionId: null,
        subscriptionStatus: null,
        planCode: null,
        planName: null,
      },
    });
    expect(nextErr).toMatchObject({
      code: 'SUBSCRIPTION_INACTIVE',
      meta: expect.objectContaining({ reason: 'EXPIRED' }),
    });
  });

  it('allows usable subscriptions', async () => {
    vi.mocked(entitlementService.getActiveSubscription).mockResolvedValue({
      id: 'sub1',
      status: 'ACTIVE',
      planVersion: { plan: { code: 'pro', name: 'Pro' } },
    } as never);

    const req = {
      user: { id: 'u1' } as Request['user'],
      saas: {
        organizationId: 'org1',
        organizationName: 'Acme',
        subscriptionId: null,
        subscriptionStatus: null,
        planCode: null,
        planName: null,
      },
    };
    const { nextCalled, nextErr } = await run(requireActiveSubscription, req);
    expect(nextCalled).toBe(true);
    expect(nextErr).toBeUndefined();
    expect(req.saas.subscriptionStatus).toBe('ACTIVE');
  });

  it('locks disabled features', async () => {
    vi.mocked(entitlementService.getActiveSubscription).mockResolvedValue({
      id: 'sub1',
      status: 'ACTIVE',
      planVersion: { plan: { code: 'starter', name: 'Starter' } },
    } as never);
    vi.mocked(entitlementService.isFeatureEnabled).mockResolvedValue(false);

    const { nextErr } = await run(requireFeature('module.crm'), {
      user: { id: 'u1' } as Request['user'],
      saas: {
        organizationId: 'org1',
        organizationName: 'Acme',
        subscriptionId: 'sub1',
        subscriptionStatus: 'ACTIVE',
        planCode: 'starter',
        planName: 'Starter',
      },
    });
    expect(nextErr).toMatchObject({
      code: 'FEATURE_LOCKED',
      meta: expect.objectContaining({ featureKey: 'module.crm', upgradeRequired: true }),
    });
  });

  it('enforces quota limits', async () => {
    vi.mocked(entitlementService.getActiveSubscription).mockResolvedValue({
      id: 'sub1',
      status: 'ACTIVE',
      planVersion: { plan: { code: 'starter', name: 'Starter' } },
    } as never);
    vi.mocked(entitlementService.checkLimit).mockResolvedValue({
      allowed: false,
      reason: 'LIMIT_EXCEEDED',
      used: '10',
      limit: '10',
      remaining: '0',
      metering: 'quota',
    } as never);

    const { nextErr } = await run(requireQuota('leads.monthly'), {
      user: { id: 'u1' } as Request['user'],
      saas: {
        organizationId: 'org1',
        organizationName: 'Acme',
        subscriptionId: 'sub1',
        subscriptionStatus: 'ACTIVE',
        planCode: 'starter',
        planName: 'Starter',
      },
    });
    expect(nextErr).toMatchObject({
      code: 'LIMIT_EXCEEDED',
      meta: expect.objectContaining({
        featureKey: 'leads.monthly',
        used: '10',
        limit: '10',
      }),
    });
  });
});
