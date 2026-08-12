import { useEffect, useState } from 'react';
import { StatusBadge } from '@venue-manager/ui';
import { SubscriptionPageChrome } from '@/components/subscription-page-chrome';
import {
  confirmOwnerSaasPayment,
  fetchOwnerSaasInvoices,
  formatDate,
  formatInr,
  startOwnerSaasInvoicePayment,
} from '@/lib/saas';
import { formatSaasApiError } from '@/lib/saas-errors';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

async function loadRazorpayScript() {
  if (window.Razorpay) return true;
  return new Promise<boolean>((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function SubscriptionInvoicesPage() {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [payingId, setPayingId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchOwnerSaasInvoices();
      setItems(res.data);
    } catch (err) {
      setError(formatSaasApiError(err, 'Failed to load invoices'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const pay = async (invoiceId: string) => {
    setPayingId(invoiceId);
    setError(null);
    setMessage(null);
    try {
      const order = await startOwnerSaasInvoicePayment(invoiceId);
      const paymentId = String(order.payment.id);

      if (order.mockMode) {
        await confirmOwnerSaasPayment({ paymentId });
        setMessage(`Invoice ${order.invoiceNumber} paid (mock mode — no Razorpay keys).`);
        await load();
        return;
      }

      const ok = await loadRazorpayScript();
      if (!ok || !window.Razorpay || !order.keyId) {
        throw new Error('Razorpay checkout could not be loaded. Contact Evanto support.');
      }

      await new Promise<void>((resolve, reject) => {
        const rzp = new window.Razorpay!({
          key: order.keyId,
          amount: Math.round(Number(order.amount) * 100),
          currency: order.currency || 'INR',
          name: 'Evanto',
          description: `Invoice ${order.invoiceNumber}`,
          order_id: order.razorpayOrderId,
          handler: async (response: {
            razorpay_payment_id: string;
            razorpay_order_id: string;
            razorpay_signature: string;
          }) => {
            try {
              await confirmOwnerSaasPayment({
                paymentId,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              });
              setMessage(`Invoice ${order.invoiceNumber} paid successfully.`);
              await load();
              resolve();
            } catch (err) {
              reject(err);
            }
          },
          modal: {
            ondismiss: () => reject(new Error('Payment cancelled')),
          },
        });
        rzp.open();
      });
    } catch (err) {
      setError(formatSaasApiError(err, 'Payment failed'));
    } finally {
      setPayingId(null);
    }
  };

  return (
    <SubscriptionPageChrome
      title="SaaS invoices"
      subtitle="Subscription billing documents for your organization. Booking invoices stay under Finance → Invoices."
      onRefresh={() => void load()}
      activePath="/subscription/invoices"
    >
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}
      {message ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {message}
        </div>
      ) : null}

      {loading && !items.length ? (
        <p className="ws-card px-6 py-12 text-center text-sm text-slate-500">Loading invoices…</p>
      ) : (
        <section className="ws-card overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Number</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Period</th>
                <th className="px-4 py-3">Due</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {items.map((inv) => {
                const status = String(inv.status);
                return (
                  <tr key={String(inv.id)} className="border-t border-slate-100">
                    <td className="px-4 py-3 font-mono text-xs">{String(inv.invoiceNumber)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {formatDate(inv.periodStart as string)} – {formatDate(inv.periodEnd as string)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {formatDate(inv.dueDate as string)}
                    </td>
                    <td className="px-4 py-3 font-medium tabular-nums">
                      {formatInr(inv.totalAmount as number)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {status === 'OPEN' ? (
                        <button
                          type="button"
                          disabled={payingId === String(inv.id)}
                          onClick={() => void pay(String(inv.id))}
                          className="h-8 rounded-lg bg-[hsl(var(--ws-primary))] px-3 text-xs font-semibold text-white disabled:opacity-50"
                        >
                          {payingId === String(inv.id) ? 'Paying…' : 'Pay now'}
                        </button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
              {!items.length ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No SaaS invoices yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </section>
      )}
    </SubscriptionPageChrome>
  );
}
