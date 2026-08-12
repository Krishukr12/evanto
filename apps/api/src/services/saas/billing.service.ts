import { prisma, type Prisma } from '@venue-manager/database';
import { AppError, handlePrismaError } from '../../lib/errors';
import { config } from '../../config';
import {
  getRazorpayClient,
  isRazorpayConfigured,
  rupeesToPaise,
  verifyRazorpayPaymentSignature,
} from '../../lib/razorpay';
import {
  asJson,
  generateBillingInvoiceNumber,
  NON_TERMINAL_SUBSCRIPTION_STATUSES,
  serializeSaas,
} from '../../lib/saas';
import {
  computeCouponDiscount,
  computeRenewalPeriod,
  renewalEventType,
  shouldRenewSubscriptionOnPay,
} from '../../lib/saas-billing';
import { notificationService } from '../notification.service';

/**
 * SaaS billing — invoices, coupons, manual + Razorpay payments (Phase 9).
 * Marketplace booking payments remain in PaymentService.
 */
export class BillingService {
  async listInvoices(opts: {
    page: number;
    limit: number;
    organizationId?: string;
    status?: string;
  }) {
    const where = {
      deletedAt: null as null,
      ...(opts.organizationId ? { organizationId: opts.organizationId } : {}),
      ...(opts.status
        ? { status: opts.status as 'DRAFT' | 'OPEN' | 'PAID' | 'VOID' | 'UNCOLLECTIBLE' }
        : {}),
    };

    const [total, data] = await Promise.all([
      prisma.billingInvoice.count({ where }),
      prisma.billingInvoice.findMany({
        where,
        include: {
          lines: true,
          organization: { select: { id: true, name: true, slug: true } },
          _count: { select: { payments: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (opts.page - 1) * opts.limit,
        take: opts.limit,
      }),
    ]);

    return serializeSaas({
      data,
      meta: {
        total,
        page: opts.page,
        limit: opts.limit,
        totalPages: Math.max(1, Math.ceil(total / opts.limit)),
        hasNext: opts.page * opts.limit < total,
        hasPrev: opts.page > 1,
      },
    });
  }

  async getInvoice(id: string) {
    const invoice = await prisma.billingInvoice.findFirst({
      where: { id, deletedAt: null },
      include: {
        lines: true,
        payments: true,
        organization: true,
        subscription: { include: { planVersion: { include: { plan: true } } } },
      },
    });
    if (!invoice) throw AppError.notFound('Billing invoice not found');
    return serializeSaas(invoice);
  }

  async createDraftInvoice(
    data: {
      organizationId: string;
      subscriptionId?: string;
      subtotal: number;
      taxAmount?: number;
      discountAmount?: number;
      currency?: string;
      periodStart?: string;
      periodEnd?: string;
      dueDate?: string;
      billingName?: string;
      billingEmail?: string;
      billingAddress?: string;
      notes?: string;
      couponCode?: string;
      lines?: Array<{ description: string; quantity: number; unitAmount: number }>;
    },
    actorId?: string,
  ) {
    const org = await prisma.organization.findFirst({
      where: { id: data.organizationId, deletedAt: null },
    });
    if (!org) throw AppError.notFound('Organization not found');

    let subscriptionId = data.subscriptionId;
    if (subscriptionId) {
      const sub = await prisma.subscription.findUnique({ where: { id: subscriptionId } });
      if (!sub || sub.organizationId !== data.organizationId) {
        throw AppError.badRequest('Subscription does not belong to organization');
      }
    } else {
      const live = await prisma.subscription.findFirst({
        where: {
          organizationId: data.organizationId,
          status: { in: [...NON_TERMINAL_SUBSCRIPTION_STATUSES] },
        },
        orderBy: { createdAt: 'desc' },
      });
      subscriptionId = live?.id;
    }

    const taxAmount = data.taxAmount ?? 0;
    let discountAmount = data.discountAmount ?? 0;
    let couponCode = data.couponCode?.trim().toUpperCase();

    if (couponCode) {
      const coupon = await this.resolveActiveCoupon(couponCode);
      discountAmount = computeCouponDiscount(data.subtotal, coupon);
    }

    const totalAmount = Math.max(0, data.subtotal + taxAmount - discountAmount);

    try {
      const invoice = await prisma.$transaction(async (tx) => {
        const created = await tx.billingInvoice.create({
          data: {
            organizationId: data.organizationId,
            subscriptionId,
            invoiceNumber: generateBillingInvoiceNumber(),
            status: 'DRAFT',
            currency: data.currency ?? 'INR',
            subtotal: data.subtotal,
            taxAmount,
            discountAmount,
            totalAmount,
            periodStart: data.periodStart ? new Date(data.periodStart) : undefined,
            periodEnd: data.periodEnd ? new Date(data.periodEnd) : undefined,
            dueDate: data.dueDate ? new Date(data.dueDate) : undefined,
            billingName: data.billingName ?? org.name,
            billingEmail: data.billingEmail ?? org.billingEmail,
            billingAddress: data.billingAddress,
            notes: data.notes,
            couponCode,
            lines: {
              create: (data.lines ?? []).map((line) => ({
                description: line.description,
                quantity: line.quantity,
                unitAmount: line.unitAmount,
                totalAmount: line.quantity * line.unitAmount,
              })),
            },
          },
          include: { lines: true },
        });

        if (couponCode) {
          await tx.billingCoupon.updateMany({
            where: { code: couponCode, deletedAt: null },
            data: { redeemedCount: { increment: 1 } },
          });
        }

        await tx.saasAuditLog.create({
          data: {
            organizationId: data.organizationId,
            actorId,
            action: 'BILLING_INVOICE_CREATED',
            entity: 'BillingInvoice',
            entityId: created.id,
            newData: { invoiceNumber: created.invoiceNumber, totalAmount, couponCode },
          },
        });

        return created;
      });

      return serializeSaas(invoice);
    } catch (err) {
      throw handlePrismaError(err);
    }
  }

  async openInvoice(invoiceId: string, actorId?: string) {
    const invoice = await this.requireInvoice(invoiceId);
    if (invoice.status !== 'DRAFT') {
      throw AppError.badRequest('Only DRAFT invoices can be opened');
    }
    const updated = await prisma.billingInvoice.update({
      where: { id: invoiceId },
      data: {
        status: 'OPEN',
        dueDate: invoice.dueDate ?? new Date(Date.now() + 7 * 86400000),
      },
      include: { lines: true, organization: { select: { id: true, name: true } } },
    });
    await prisma.saasAuditLog.create({
      data: {
        organizationId: invoice.organizationId,
        actorId,
        action: 'BILLING_INVOICE_OPENED',
        entity: 'BillingInvoice',
        entityId: invoiceId,
      },
    });
    return serializeSaas(updated);
  }

  async voidInvoice(invoiceId: string, actorId?: string, reason?: string) {
    const invoice = await this.requireInvoice(invoiceId);
    if (invoice.status === 'PAID') {
      throw AppError.badRequest('Paid invoices cannot be voided');
    }
    if (invoice.status === 'VOID') return serializeSaas(invoice);

    const updated = await prisma.billingInvoice.update({
      where: { id: invoiceId },
      data: {
        status: 'VOID',
        notes: reason
          ? `${invoice.notes ? `${invoice.notes}\n` : ''}Voided: ${reason}`
          : invoice.notes,
      },
      include: { lines: true },
    });
    await prisma.saasAuditLog.create({
      data: {
        organizationId: invoice.organizationId,
        actorId,
        action: 'BILLING_INVOICE_VOIDED',
        entity: 'BillingInvoice',
        entityId: invoiceId,
        newData: asJson({ reason }),
      },
    });
    return serializeSaas(updated);
  }

  /** Admin offline / bank / cash payment → marks invoice PAID. */
  async recordManualPayment(
    invoiceId: string,
    data: {
      amount?: number;
      method?: string;
      reference?: string;
      notes?: string;
      paidAt?: string;
    },
    actorId?: string,
  ) {
    const invoice = await this.requireInvoice(invoiceId);
    if (invoice.status !== 'OPEN' && invoice.status !== 'DRAFT') {
      throw AppError.badRequest('Only DRAFT/OPEN invoices can accept manual payment');
    }
    const amount = data.amount ?? Number(invoice.totalAmount);
    if (amount <= 0) throw AppError.badRequest('Payment amount must be positive');

    const result = await prisma.$transaction(async (tx) => {
      if (invoice.status === 'DRAFT') {
        await tx.billingInvoice.update({
          where: { id: invoiceId },
          data: { status: 'OPEN' },
        });
      }

      const payment = await tx.billingPayment.create({
        data: {
          organizationId: invoice.organizationId,
          invoiceId,
          amount,
          currency: invoice.currency,
          status: 'COMPLETED',
          method: data.method || 'MANUAL',
          gateway: 'MANUAL',
          gatewayPaymentId: data.reference,
          paidAt: data.paidAt ? new Date(data.paidAt) : new Date(),
          metadata: asJson({ notes: data.notes, actorId }),
        },
      });

      const paid = await this.markInvoicePaidTx(
        tx,
        invoiceId,
        invoice.organizationId,
        actorId,
        'MANUAL',
      );
      return { payment, paid };
    });

    if (result.paid.renewed) {
      await this.notifySubscriptionRenewed({
        organizationId: invoice.organizationId,
        invoiceId,
        invoiceNumber: result.paid.invoiceNumber,
      });
    }

    return serializeSaas({
      payment: result.payment,
      invoice: await this.getInvoice(invoiceId),
    });
  }

  /** Owner starts Razorpay (or mock) checkout for an OPEN invoice. */
  async createGatewayOrder(invoiceId: string, organizationId: string) {
    const invoice = await this.requireInvoice(invoiceId);
    if (invoice.organizationId !== organizationId) {
      throw AppError.notFound('Billing invoice not found');
    }
    if (invoice.status !== 'OPEN') {
      throw AppError.badRequest('Only OPEN invoices can be paid online');
    }

    const amount = Number(invoice.totalAmount);
    if (amount <= 0) throw AppError.badRequest('Invoice total must be positive');

    const razorpay = getRazorpayClient();
    let gatewayOrderId: string | undefined;

    if (razorpay) {
      const order = await razorpay.orders.create({
        amount: rupeesToPaise(amount),
        currency: invoice.currency || 'INR',
        receipt: invoice.invoiceNumber.slice(0, 40),
        notes: {
          invoiceId: invoice.id,
          organizationId: invoice.organizationId,
          kind: 'saas_billing',
        },
      });
      gatewayOrderId = order.id;
    } else {
      gatewayOrderId = `mock_order_${invoice.id.slice(-8)}_${Date.now()}`;
    }

    const payment = await prisma.billingPayment.create({
      data: {
        organizationId: invoice.organizationId,
        invoiceId: invoice.id,
        amount,
        currency: invoice.currency,
        status: 'PENDING',
        method: 'RAZORPAY',
        gateway: isRazorpayConfigured() ? 'RAZORPAY' : 'MOCK',
        gatewayOrderId,
      },
    });

    return serializeSaas({
      payment,
      razorpayOrderId: gatewayOrderId,
      amount,
      currency: invoice.currency,
      keyId: config.razorpay.keyId || null,
      mockMode: !isRazorpayConfigured(),
      invoiceNumber: invoice.invoiceNumber,
    });
  }

  async confirmGatewayPayment(
    organizationId: string,
    data: {
      paymentId: string;
      razorpayPaymentId?: string;
      razorpaySignature?: string;
    },
  ) {
    const payment = await prisma.billingPayment.findFirst({
      where: { id: data.paymentId, organizationId },
      include: { invoice: true },
    });
    if (!payment) throw AppError.notFound('Billing payment not found');
    if (payment.status === 'COMPLETED') {
      return serializeSaas({
        payment,
        invoice: payment.invoiceId ? await this.getInvoice(payment.invoiceId) : null,
      });
    }
    if (!payment.invoiceId || !payment.invoice) {
      throw AppError.badRequest('Payment is not linked to an invoice');
    }
    if (payment.invoice.status === 'PAID') {
      throw AppError.badRequest('Invoice is already paid');
    }

    const live = isRazorpayConfigured();
    if (live) {
      if (!payment.gatewayOrderId || !data.razorpayPaymentId || !data.razorpaySignature) {
        throw AppError.badRequest('Razorpay payment details required');
      }
      const ok = verifyRazorpayPaymentSignature({
        orderId: payment.gatewayOrderId,
        paymentId: data.razorpayPaymentId,
        signature: data.razorpaySignature,
      });
      if (!ok) throw AppError.badRequest('Invalid payment signature');
    }

    const paid = await prisma.$transaction(async (tx) => {
      await tx.billingPayment.update({
        where: { id: payment.id },
        data: {
          status: 'COMPLETED',
          gatewayPaymentId: data.razorpayPaymentId || `mock_pay_${payment.id.slice(-8)}`,
          gatewaySignature: data.razorpaySignature,
          paidAt: new Date(),
        },
      });
      return this.markInvoicePaidTx(
        tx,
        payment.invoiceId!,
        organizationId,
        undefined,
        live ? 'RAZORPAY' : 'MOCK',
      );
    });

    if (paid.renewed) {
      await this.notifySubscriptionRenewed({
        organizationId,
        invoiceId: payment.invoiceId,
        invoiceNumber: paid.invoiceNumber,
      });
    }

    return serializeSaas({
      payment: await prisma.billingPayment.findUniqueOrThrow({ where: { id: payment.id } }),
      invoice: await this.getInvoice(payment.invoiceId),
    });
  }

  /** Admin force mark-paid without gateway (e.g. disputed settlement). */
  async markPaid(invoiceId: string, actorId?: string) {
    const invoice = await this.requireInvoice(invoiceId);
    if (invoice.status === 'PAID') return this.getInvoice(invoiceId);
    if (invoice.status === 'VOID') throw AppError.badRequest('Cannot mark a void invoice as paid');

    const paid = await prisma.$transaction(async (tx) => {
      await tx.billingPayment.create({
        data: {
          organizationId: invoice.organizationId,
          invoiceId,
          amount: invoice.totalAmount,
          currency: invoice.currency,
          status: 'COMPLETED',
          method: 'ADMIN_MARK_PAID',
          gateway: 'MANUAL',
          paidAt: new Date(),
          metadata: asJson({ actorId }),
        },
      });
      return this.markInvoicePaidTx(tx, invoiceId, invoice.organizationId, actorId, 'ADMIN');
    });

    if (paid.renewed) {
      await this.notifySubscriptionRenewed({
        organizationId: invoice.organizationId,
        invoiceId,
        invoiceNumber: paid.invoiceNumber,
      });
    }

    return this.getInvoice(invoiceId);
  }

  /** Razorpay webhook: payment.captured → complete matching PENDING BillingPayment. */
  async handleRazorpayWebhook(payload: {
    event?: string;
    payload?: {
      payment?: { entity?: Record<string, unknown> };
      order?: { entity?: Record<string, unknown> };
    };
  }) {
    const event = payload.event;
    if (event !== 'payment.captured' && event !== 'order.paid') {
      return { ignored: true, event };
    }
    const payEntity = payload.payload?.payment?.entity;
    const orderEntity = payload.payload?.order?.entity;
    const orderId =
      (payEntity?.order_id != null ? String(payEntity.order_id) : null) ||
      (orderEntity?.id != null ? String(orderEntity.id) : null);
    const gatewayPaymentId = payEntity?.id != null ? String(payEntity.id) : null;
    if (!orderId) return { ignored: true, reason: 'no_order_id' };

    const payment = await prisma.billingPayment.findFirst({
      where: { gatewayOrderId: orderId, status: 'PENDING' },
    });
    if (!payment?.invoiceId) return { ignored: true, reason: 'payment_not_found' };

    // Webhook authenticity is verified at the route; complete without client signature.
    const paid = await prisma.$transaction(async (tx) => {
      await tx.billingPayment.update({
        where: { id: payment.id },
        data: {
          status: 'COMPLETED',
          gatewayPaymentId: gatewayPaymentId || undefined,
          paidAt: new Date(),
          metadata: asJson({ source: 'webhook', event }),
        },
      });
      return this.markInvoicePaidTx(
        tx,
        payment.invoiceId!,
        payment.organizationId,
        undefined,
        'RAZORPAY_WEBHOOK',
      );
    });

    if (paid.renewed) {
      await this.notifySubscriptionRenewed({
        organizationId: payment.organizationId,
        invoiceId: payment.invoiceId,
        invoiceNumber: paid.invoiceNumber,
      });
    }

    return { ok: true, paymentId: payment.id, invoiceId: payment.invoiceId };
  }

  private async requireInvoice(id: string) {
    const invoice = await prisma.billingInvoice.findFirst({
      where: { id, deletedAt: null },
    });
    if (!invoice) throw AppError.notFound('Billing invoice not found');
    return invoice;
  }

  private async resolveActiveCoupon(code: string) {
    const coupon = await prisma.billingCoupon.findFirst({
      where: { code, deletedAt: null, isActive: true },
    });
    if (!coupon) throw AppError.badRequest(`Coupon not found: ${code}`);
    const now = new Date();
    if (coupon.validFrom > now) throw AppError.badRequest('Coupon is not yet valid');
    if (coupon.validUntil && coupon.validUntil < now) {
      throw AppError.badRequest('Coupon has expired');
    }
    if (coupon.maxRedemptions != null && coupon.redeemedCount >= coupon.maxRedemptions) {
      throw AppError.badRequest('Coupon redemption limit reached');
    }
    return coupon;
  }

  private async markInvoicePaidTx(
    tx: Prisma.TransactionClient,
    invoiceId: string,
    organizationId: string,
    actorId: string | undefined,
    source: string,
  ): Promise<{ invoiceNumber: string; renewed: boolean }> {
    const invoice = await tx.billingInvoice.update({
      where: { id: invoiceId },
      data: { status: 'PAID', paidAt: new Date() },
    });

    await tx.saasAuditLog.create({
      data: {
        organizationId,
        actorId,
        action: 'BILLING_INVOICE_PAID',
        entity: 'BillingInvoice',
        entityId: invoiceId,
        newData: asJson({ source, invoiceNumber: invoice.invoiceNumber }),
      },
    });

    let renewed = false;
    if (invoice.subscriptionId) {
      const sub = await tx.subscription.findUnique({
        where: { id: invoice.subscriptionId },
      });
      if (sub && shouldRenewSubscriptionOnPay(sub.status)) {
        const { periodStart, periodEnd } = computeRenewalPeriod({
          invoicePeriodStart: invoice.periodStart,
          invoicePeriodEnd: invoice.periodEnd,
          currentPeriodEnd: sub.currentPeriodEnd,
          billingInterval: sub.billingInterval,
        });
        await tx.subscription.update({
          where: { id: sub.id },
          data: {
            status: 'ACTIVE',
            graceEndsAt: null,
            expiresAt: null,
            cancelAtPeriodEnd: false,
            currentPeriodStart: periodStart,
            currentPeriodEnd: periodEnd,
            autoRenew: true,
          },
        });
        await tx.subscriptionEvent.create({
          data: {
            subscriptionId: sub.id,
            type: renewalEventType(sub.status),
            fromStatus: sub.status,
            toStatus: 'ACTIVE',
            actorId,
            reason: `Invoice ${invoice.invoiceNumber} paid (${source})`,
            metadata: asJson({
              periodStart: periodStart.toISOString(),
              periodEnd: periodEnd?.toISOString() ?? null,
            }),
          },
        });
        renewed = true;
      }
    }

    return { invoiceNumber: invoice.invoiceNumber, renewed };
  }

  private async notifySubscriptionRenewed(opts: {
    organizationId: string;
    invoiceId: string;
    invoiceNumber: string;
  }) {
    try {
      const org = await prisma.organization.findFirst({
        where: { id: opts.organizationId, deletedAt: null },
        include: { owner: { select: { id: true, email: true } } },
      });
      if (!org?.ownerId) return;
      await notificationService.notify({
        userId: org.ownerId,
        type: 'SUBSCRIPTION_RENEWED',
        title: 'Subscription renewed',
        message: `Payment received for invoice ${opts.invoiceNumber}. Your subscription is active.`,
        data: {
          invoiceId: opts.invoiceId,
          organizationId: opts.organizationId,
        },
        email: org.billingEmail ?? org.owner.email,
      });
    } catch {
      // non-blocking
    }
  }

  async listCoupons(opts?: { activeOnly?: boolean }) {
    const coupons = await prisma.billingCoupon.findMany({
      where: {
        deletedAt: null,
        ...(opts?.activeOnly ? { isActive: true } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
    return serializeSaas(coupons);
  }

  async createCoupon(
    data: {
      code: string;
      description?: string;
      discountType?: 'PERCENTAGE' | 'FIXED';
      discountValue: number;
      maxRedemptions?: number;
      validFrom: string;
      validUntil?: string;
      isActive?: boolean;
      metadata?: Record<string, unknown>;
    },
    actorId?: string,
  ) {
    if (data.discountType === 'PERCENTAGE' && data.discountValue > 100) {
      throw AppError.badRequest('Percentage discount cannot exceed 100');
    }

    try {
      const coupon = await prisma.billingCoupon.create({
        data: {
          code: data.code,
          description: data.description,
          discountType: data.discountType ?? 'PERCENTAGE',
          discountValue: data.discountValue,
          maxRedemptions: data.maxRedemptions,
          validFrom: new Date(data.validFrom),
          validUntil: data.validUntil ? new Date(data.validUntil) : undefined,
          isActive: data.isActive ?? true,
          metadata: asJson(data.metadata),
        },
      });

      await prisma.saasAuditLog.create({
        data: {
          actorId,
          action: 'BILLING_COUPON_CREATED',
          entity: 'BillingCoupon',
          entityId: coupon.id,
          newData: asJson({ code: coupon.code }),
        },
      });

      return serializeSaas(coupon);
    } catch (err) {
      throw handlePrismaError(err);
    }
  }

  async updateCoupon(
    id: string,
    data: Partial<{
      description: string;
      discountType: 'PERCENTAGE' | 'FIXED';
      discountValue: number;
      maxRedemptions: number;
      validFrom: string;
      validUntil: string;
      isActive: boolean;
      metadata: Record<string, unknown>;
    }>,
    actorId?: string,
  ) {
    const existing = await prisma.billingCoupon.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) throw AppError.notFound('Billing coupon not found');

    try {
      const coupon = await prisma.billingCoupon.update({
        where: { id },
        data: {
          description: data.description,
          discountType: data.discountType,
          discountValue: data.discountValue,
          maxRedemptions: data.maxRedemptions,
          validFrom: data.validFrom ? new Date(data.validFrom) : undefined,
          validUntil: data.validUntil ? new Date(data.validUntil) : undefined,
          isActive: data.isActive,
          metadata: asJson(data.metadata),
        },
      });

      await prisma.saasAuditLog.create({
        data: {
          actorId,
          action: 'BILLING_COUPON_UPDATED',
          entity: 'BillingCoupon',
          entityId: id,
          newData: asJson(data as Record<string, unknown>),
        },
      });

      return serializeSaas(coupon);
    } catch (err) {
      throw handlePrismaError(err);
    }
  }
}

export const billingService = new BillingService();
