import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../config', () => ({
  config: { razorpay: { keyId: '', keySecret: '', webhookSecret: '' }, saas: { enforcement: true } },
}));

vi.mock('../../lib/razorpay', () => ({
  getRazorpayClient: () => null,
  isRazorpayConfigured: () => false,
  rupeesToPaise: (n: number) => Math.round(n * 100),
  verifyRazorpayPaymentSignature: () => true,
}));

vi.mock('../notification.service', () => ({
  notificationService: { notify: vi.fn() },
}));

const invoiceFindFirst = vi.fn();
const paymentCreate = vi.fn();
const invoiceUpdate = vi.fn();
const subscriptionFindUnique = vi.fn();
const subscriptionUpdate = vi.fn();
const eventCreate = vi.fn();
const auditCreate = vi.fn();
const invoiceGet = vi.fn();

vi.mock('@venue-manager/database', () => ({
  prisma: {
    billingInvoice: {
      findFirst: (...args: unknown[]) => invoiceFindFirst(...args),
      update: (...args: unknown[]) => invoiceUpdate(...args),
      findUnique: (...args: unknown[]) => invoiceGet(...args),
    },
    billingPayment: {
      create: (...args: unknown[]) => paymentCreate(...args),
    },
    subscription: {
      findUnique: (...args: unknown[]) => subscriptionFindUnique(...args),
      update: (...args: unknown[]) => subscriptionUpdate(...args),
    },
    subscriptionEvent: {
      create: (...args: unknown[]) => eventCreate(...args),
    },
    saasAuditLog: {
      create: (...args: unknown[]) => auditCreate(...args),
    },
    organization: {
      findFirst: vi.fn().mockResolvedValue(null),
    },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        billingInvoice: {
          update: (...args: unknown[]) => invoiceUpdate(...args),
        },
        billingPayment: {
          create: (...args: unknown[]) => paymentCreate(...args),
        },
        subscription: {
          findUnique: (...args: unknown[]) => subscriptionFindUnique(...args),
          update: (...args: unknown[]) => subscriptionUpdate(...args),
        },
        subscriptionEvent: {
          create: (...args: unknown[]) => eventCreate(...args),
        },
        saasAuditLog: {
          create: (...args: unknown[]) => auditCreate(...args),
        },
      };
      return fn(tx);
    },
  },
}));

import { billingService } from './billing.service';

describe('billingService.markPaid', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects void invoices', async () => {
    invoiceFindFirst.mockResolvedValue({
      id: 'inv1',
      status: 'VOID',
      organizationId: 'org1',
      totalAmount: 100,
      currency: 'INR',
      deletedAt: null,
    });
    await expect(billingService.markPaid('inv1', 'admin1')).rejects.toMatchObject({
      statusCode: 400,
    });
  });

  it('is idempotent for already paid invoices', async () => {
    invoiceFindFirst.mockResolvedValue({
      id: 'inv1',
      status: 'PAID',
      organizationId: 'org1',
      deletedAt: null,
      invoiceNumber: 'SINV-1',
      lines: [],
      payments: [],
      organization: {},
      subscription: null,
    });
    // getInvoice path uses findFirst again with includes — reuse same shape
    const result = await billingService.markPaid('inv1', 'admin1');
    expect(paymentCreate).not.toHaveBeenCalled();
    expect(result).toBeTruthy();
  });

  it('marks open invoice paid and activates past-due subscription', async () => {
    invoiceFindFirst
      .mockResolvedValueOnce({
        id: 'inv1',
        status: 'OPEN',
        organizationId: 'org1',
        subscriptionId: 'sub1',
        totalAmount: 1999,
        currency: 'INR',
        invoiceNumber: 'SINV-1',
        periodStart: new Date('2026-08-01T00:00:00.000Z'),
        periodEnd: new Date('2026-09-01T00:00:00.000Z'),
        deletedAt: null,
      })
      .mockResolvedValueOnce({
        id: 'inv1',
        status: 'PAID',
        organizationId: 'org1',
        invoiceNumber: 'SINV-1',
        lines: [],
        payments: [],
        organization: {},
        subscription: null,
      });

    invoiceUpdate.mockResolvedValue({
      id: 'inv1',
      invoiceNumber: 'SINV-1',
      subscriptionId: 'sub1',
      periodStart: new Date('2026-08-01T00:00:00.000Z'),
      periodEnd: new Date('2026-09-01T00:00:00.000Z'),
      status: 'PAID',
    });
    paymentCreate.mockResolvedValue({ id: 'pay1' });
    subscriptionFindUnique.mockResolvedValue({
      id: 'sub1',
      status: 'PAST_DUE',
      billingInterval: 'MONTHLY',
      currentPeriodEnd: new Date('2026-07-01T00:00:00.000Z'),
    });
    subscriptionUpdate.mockResolvedValue({});
    eventCreate.mockResolvedValue({});
    auditCreate.mockResolvedValue({});

    await billingService.markPaid('inv1', 'admin1');

    expect(paymentCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          method: 'ADMIN_MARK_PAID',
          status: 'COMPLETED',
        }),
      }),
    );
    expect(subscriptionUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'ACTIVE',
          currentPeriodStart: new Date('2026-08-01T00:00:00.000Z'),
          currentPeriodEnd: new Date('2026-09-01T00:00:00.000Z'),
        }),
      }),
    );
    expect(eventCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ type: 'ACTIVATED', toStatus: 'ACTIVE' }),
      }),
    );
  });
});
