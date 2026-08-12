import { useEffect, useState, type FormEvent } from 'react';
import { StatusBadge } from '@venue-manager/ui';
import { SaasPageChrome } from '@/components/saas-page-chrome';
import {
  createSaasBillingCoupon,
  createSaasBillingInvoice,
  fetchSaasBillingCoupons,
  fetchSaasBillingInvoices,
  fetchSaasOrganizations,
  formatInr,
  markSaasBillingInvoicePaid,
  openSaasBillingInvoice,
  recordSaasBillingPayment,
  updateSaasBillingCoupon,
  voidSaasBillingInvoice,
} from '@/lib/saas';

export function SaasBillingPage() {
  const [tab, setTab] = useState<'invoices' | 'coupons'>('invoices');
  const [invoices, setInvoices] = useState<Array<Record<string, unknown>>>([]);
  const [coupons, setCoupons] = useState<Array<Record<string, unknown>>>([]);
  const [orgs, setOrgs] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState<string | null>(null);

  const [orgId, setOrgId] = useState('');
  const [subtotal, setSubtotal] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [discountType, setDiscountType] = useState<'PERCENTAGE' | 'FIXED'>('PERCENTAGE');
  const [discountValue, setDiscountValue] = useState('');
  const [validFrom, setValidFrom] = useState('');

  const load = async () => {
    setError(null);
    try {
      const [inv, coup, organizations] = await Promise.all([
        fetchSaasBillingInvoices(),
        fetchSaasBillingCoupons(),
        fetchSaasOrganizations({ page: 1 }),
      ]);
      setInvoices(inv.data);
      setCoupons(coup);
      setOrgs(organizations.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load billing');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const createInvoice = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await createSaasBillingInvoice({
        organizationId: orgId,
        subtotal: Number(subtotal),
        taxAmount: 0,
        discountAmount: 0,
        lines: [
          {
            description: 'SaaS subscription period',
            quantity: 1,
            unitAmount: Number(subtotal),
          },
        ],
      });
      setSubtotal('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invoice create failed');
    }
  };

  const createCoupon = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await createSaasBillingCoupon({
        code: couponCode.trim(),
        discountType,
        discountValue: Number(discountValue),
        validFrom: new Date(validFrom).toISOString(),
        isActive: true,
      });
      setCouponCode('');
      setDiscountValue('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Coupon create failed');
    }
  };

  return (
    <SaasPageChrome
      title="Billing"
      subtitle="SaaS invoices and discount coupons (separate from marketplace booking coupons)."
      onRefresh={() => void load()}
      activePath="/saas/billing"
    >
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="flex gap-2">
        {(['invoices', 'coupons'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={
              tab === t
                ? 'rounded-full bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white'
                : 'rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600'
            }
          >
            {t === 'invoices' ? 'Invoices' : 'Coupons / Discounts'}
          </button>
        ))}
      </div>

      {tab === 'invoices' ? (
        <>
          <form onSubmit={(e) => void createInvoice(e)} className="sa-card grid gap-3 p-5 md:grid-cols-3">
            <select
              className="h-10 rounded-lg border border-slate-200 px-3 text-sm"
              value={orgId}
              onChange={(e) => setOrgId(e.target.value)}
              required
            >
              <option value="">Organization…</option>
              {orgs.map((o) => (
                <option key={String(o.id)} value={String(o.id)}>
                  {String(o.name)}
                </option>
              ))}
            </select>
            <input
              className="h-10 rounded-lg border border-slate-200 px-3 text-sm"
              placeholder="Subtotal (INR)"
              type="number"
              min="0"
              value={subtotal}
              onChange={(e) => setSubtotal(e.target.value)}
              required
            />
            <button type="submit" className="h-10 rounded-lg bg-slate-900 text-sm font-medium text-white">
              Create draft invoice
            </button>
          </form>

          <div className="sa-card overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Number</th>
                  <th className="px-4 py-3">Organization</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => {
                  const org = inv.organization as Record<string, unknown> | undefined;
                  const status = String(inv.status);
                  return (
                    <tr key={String(inv.id)} className="border-t border-slate-100 align-top">
                      <td className="px-4 py-3 font-mono text-xs">{String(inv.invoiceNumber)}</td>
                      <td className="px-4 py-3">{String(org?.name || '—')}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={status} />
                      </td>
                      <td className="px-4 py-3">{formatInr(inv.totalAmount as number)}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          {status === 'DRAFT' ? (
                            <button
                              type="button"
                              className="text-xs font-medium text-emerald-700"
                              onClick={() =>
                                void openSaasBillingInvoice(String(inv.id))
                                  .then(load)
                                  .catch((err) =>
                                    setError(err instanceof Error ? err.message : 'Open failed'),
                                  )
                              }
                            >
                              Open
                            </button>
                          ) : null}
                          {status === 'DRAFT' || status === 'OPEN' ? (
                            <>
                              <button
                                type="button"
                                className="text-xs font-medium text-emerald-700"
                                onClick={() =>
                                  void recordSaasBillingPayment(String(inv.id), {
                                    method: 'BANK_TRANSFER',
                                  })
                                    .then(load)
                                    .catch((err) =>
                                      setError(
                                        err instanceof Error ? err.message : 'Payment failed',
                                      ),
                                    )
                                }
                              >
                                Record payment
                              </button>
                              <button
                                type="button"
                                className="text-xs font-medium text-slate-600"
                                onClick={() =>
                                  void markSaasBillingInvoicePaid(String(inv.id))
                                    .then(load)
                                    .catch((err) =>
                                      setError(
                                        err instanceof Error ? err.message : 'Mark paid failed',
                                      ),
                                    )
                                }
                              >
                                Mark paid
                              </button>
                              <button
                                type="button"
                                className="text-xs font-medium text-rose-600"
                                onClick={() =>
                                  void voidSaasBillingInvoice(String(inv.id), 'Voided by admin')
                                    .then(load)
                                    .catch((err) =>
                                      setError(err instanceof Error ? err.message : 'Void failed'),
                                    )
                                }
                              >
                                Void
                              </button>
                            </>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <>
          <form onSubmit={(e) => void createCoupon(e)} className="sa-card grid gap-3 p-5 md:grid-cols-4">
            <input
              className="h-10 rounded-lg border border-slate-200 px-3 text-sm"
              placeholder="CODE"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value)}
              required
            />
            <select
              className="h-10 rounded-lg border border-slate-200 px-3 text-sm"
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value as 'PERCENTAGE' | 'FIXED')}
            >
              <option value="PERCENTAGE">PERCENTAGE</option>
              <option value="FIXED">FIXED</option>
            </select>
            <input
              className="h-10 rounded-lg border border-slate-200 px-3 text-sm"
              placeholder="Value"
              type="number"
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              required
            />
            <input
              className="h-10 rounded-lg border border-slate-200 px-3 text-sm"
              type="datetime-local"
              value={validFrom}
              onChange={(e) => setValidFrom(e.target.value)}
              required
            />
            <button
              type="submit"
              className="h-10 rounded-lg bg-slate-900 text-sm font-medium text-white md:col-span-4 md:w-fit md:px-4"
            >
              Create SaaS coupon
            </button>
          </form>

          <div className="sa-card overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Value</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {coupons.map((c) => (
                  <tr key={String(c.id)} className="border-t border-slate-100">
                    <td className="px-4 py-3 font-mono text-xs">{String(c.code)}</td>
                    <td className="px-4 py-3">{String(c.discountType)}</td>
                    <td className="px-4 py-3">{String(c.discountValue)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={c.isActive ? 'ACTIVE' : 'INACTIVE'} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        className="text-xs text-emerald-700"
                        onClick={() =>
                          void updateSaasBillingCoupon(String(c.id), {
                            isActive: !Boolean(c.isActive),
                          }).then(load)
                        }
                      >
                        Toggle
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </SaasPageChrome>
  );
}
