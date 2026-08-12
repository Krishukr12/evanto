import { createHmac } from 'crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../config', () => ({
  config: {
    razorpay: {
      keyId: 'rzp_test',
      keySecret: 'test_secret',
      webhookSecret: 'whsec',
    },
  },
}));

import {
  rupeesToPaise,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from './razorpay';

describe('razorpay helpers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('converts rupees to paise', () => {
    expect(rupeesToPaise(1999)).toBe(199900);
    expect(rupeesToPaise(10.5)).toBe(1050);
  });

  it('verifies payment signatures', () => {
    const orderId = 'order_1';
    const paymentId = 'pay_1';
    const signature = createHmac('sha256', 'test_secret')
      .update(`${orderId}|${paymentId}`)
      .digest('hex');
    expect(
      verifyRazorpayPaymentSignature({ orderId, paymentId, signature }),
    ).toBe(true);
    expect(
      verifyRazorpayPaymentSignature({ orderId, paymentId, signature: 'bad' }),
    ).toBe(false);
  });

  it('verifies webhook signatures', () => {
    const body = '{"event":"payment.captured"}';
    const signature = createHmac('sha256', 'whsec').update(body).digest('hex');
    expect(verifyRazorpayWebhookSignature(body, signature)).toBe(true);
  });
});
