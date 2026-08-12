import crypto from 'crypto';
import Razorpay from 'razorpay';
import { config } from '../config';

export function isRazorpayConfigured() {
  return Boolean(config.razorpay.keyId && config.razorpay.keySecret);
}

export function isRazorpayWebhookConfigured() {
  return Boolean(config.razorpay.webhookSecret || config.razorpay.keySecret);
}

export function getRazorpayConfigHealth() {
  const configured = isRazorpayConfigured();
  const webhookConfigured = Boolean(config.razorpay.webhookSecret);
  if (!configured) {
    return {
      status: 'warning' as const,
      configured: false,
      webhookConfigured: false,
      message: 'Razorpay keys missing — payments run in mock mode',
    };
  }
  if (!webhookConfigured) {
    return {
      status: 'warning' as const,
      configured: true,
      webhookConfigured: false,
      message: 'Razorpay connected but RAZORPAY_WEBHOOK_SECRET is not set',
    };
  }
  return {
    status: 'healthy' as const,
    configured: true,
    webhookConfigured: true,
    message: 'Razorpay keys and webhook secret configured',
  };
}

export function getRazorpayClient() {
  if (!isRazorpayConfigured()) return null;
  return new Razorpay({
    key_id: config.razorpay.keyId,
    key_secret: config.razorpay.keySecret,
  });
}

export function verifyRazorpayPaymentSignature(opts: {
  orderId: string;
  paymentId: string;
  signature: string;
}) {
  const body = `${opts.orderId}|${opts.paymentId}`;
  const expected = crypto
    .createHmac('sha256', config.razorpay.keySecret)
    .update(body)
    .digest('hex');
  return expected === opts.signature;
}

/** Verify Razorpay webhook body signature (X-Razorpay-Signature). */
export function verifyRazorpayWebhookSignature(rawBody: string, signature: string) {
  const secret = config.razorpay.webhookSecret || config.razorpay.keySecret;
  if (!secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return expected === signature;
}

export function rupeesToPaise(amount: number) {
  return Math.round(Number(amount) * 100);
}
