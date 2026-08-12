import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Loader2, MessageCircle, X } from 'lucide-react';
import type { ConciergeLead, ConciergeRecommendation } from '@/lib/concierge-leads';
import {
  fetchOutboundTemplates,
  previewOutboundNotification,
  sendLeadRecommendationWhatsApp,
  sendLeadWhatsApp,
  type OutboundTemplate,
} from '@/lib/outbound-notifications';

const inputClass =
  'mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100';
const labelClass = 'text-xs font-semibold uppercase tracking-[0.12em] text-slate-500';
const textareaClass =
  'mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100';

type Mode = 'send' | 'recommend' | null;

type Props = {
  lead: ConciergeLead;
  open: Mode;
  onClose: () => void;
  onSent?: () => void;
};

const EXEC_TEMPLATES = [
  'LEAD_CREATED',
  'LEAD_ASSIGNED',
  'LEAD_FOLLOWUP',
  'CUSTOM',
  'VENUE_RECOMMENDED',
  'BOOKING_CONFIRMED',
];

export function LeadWhatsAppDialog({ lead, open, onClose, onSent }: Props) {
  const [templates, setTemplates] = useState<OutboundTemplate[]>([]);
  const [event, setEvent] = useState('CUSTOM');
  const [phone, setPhone] = useState(lead.phone || '');
  const [message, setMessage] = useState('');
  const [preview, setPreview] = useState('');
  const [optionalMessage, setOptionalMessage] = useState('');
  const [selectedRecIds, setSelectedRecIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const recommendations = lead.recommendations || [];

  useEffect(() => {
    if (!open) return;
    setPhone(lead.phone || '');
    setError(null);
    setSuccess(null);
    setMessage('');
    setOptionalMessage('');
    setSelectedRecIds(recommendations.map((r) => r.id));
    setEvent(open === 'recommend' ? 'VENUE_RECOMMENDED' : 'CUSTOM');
    void fetchOutboundTemplates()
      .then(setTemplates)
      .catch(() => setTemplates([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, lead.id]);

  const selectableTemplates = useMemo(() => {
    const listed = templates.filter((t) => EXEC_TEMPLATES.includes(t.event));
    if (listed.length > 0) return listed;
    return EXEC_TEMPLATES.map((e) => ({
      event: e,
      name: e.replace(/_/g, ' '),
      description: '',
      variables: [],
    }));
  }, [templates]);

  useEffect(() => {
    if (!open || open !== 'send') return;
    let cancelled = false;
    void (async () => {
      try {
        const rendered = await previewOutboundNotification({
          event,
          name: lead.customerName,
          phone,
          messageOverride: message.trim() || undefined,
          payload: {
            customerName: lead.customerName,
            city: lead.preferredCity,
            budget: lead.budget ?? lead.budgetMax,
            guests: lead.guestCount,
            eventType: lead.eventType,
            leadNumber: lead.leadNumber,
            leadId: lead.id,
          },
        });
        if (!cancelled) setPreview(rendered.body);
      } catch {
        if (!cancelled) setPreview(message || '');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, event, message, phone, lead]);

  if (!open) return null;

  const toggleRec = (id: string) => {
    setSelectedRecIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      if (open === 'recommend') {
        await sendLeadRecommendationWhatsApp(lead.id, {
          phone: phone.trim() || undefined,
          recommendationIds: selectedRecIds,
          optionalMessage: optionalMessage.trim() || undefined,
        });
      } else {
        await sendLeadWhatsApp(lead.id, {
          event,
          phone: phone.trim() || undefined,
          messageOverride: message.trim() || undefined,
        });
      }
      setSuccess('WhatsApp queued successfully');
      onSent?.();
      setTimeout(() => onClose(), 900);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send WhatsApp');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-4 sm:items-center">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <div className="flex items-center gap-2">
            <MessageCircle className="h-4 w-4 text-emerald-700" />
            <h2 className="text-sm font-semibold text-slate-900">
              {open === 'recommend' ? 'Send Recommendation' : 'Send WhatsApp'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4 p-4">
          <div>
            <label className={labelClass}>Customer WhatsApp Number</label>
            <input
              className={inputClass}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="91XXXXXXXXXX"
              required
            />
          </div>

          {open === 'send' ? (
            <>
              <div>
                <label className={labelClass}>Template</label>
                <select
                  className={inputClass}
                  value={event}
                  onChange={(e) => setEvent(e.target.value)}
                >
                  {selectableTemplates.map((t) => (
                    <option key={t.event} value={t.event}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Edit Message</label>
                <textarea
                  className={textareaClass}
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Leave blank to use the template body, or override it…"
                />
              </div>
              <div>
                <label className={labelClass}>Preview</label>
                <pre className="mt-1.5 max-h-48 overflow-auto whitespace-pre-wrap rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs text-slate-700">
                  {preview || '—'}
                </pre>
              </div>
            </>
          ) : (
            <>
              <div>
                <label className={labelClass}>Selected Venues</label>
                <div className="mt-2 space-y-2">
                  {recommendations.length === 0 ? (
                    <p className="text-sm text-slate-500">Add venues to the shortlist first.</p>
                  ) : (
                    recommendations.map((rec: ConciergeRecommendation) => (
                      <label
                        key={rec.id}
                        className="flex items-center gap-2 rounded-xl border border-slate-100 px-3 py-2 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={selectedRecIds.includes(rec.id)}
                          onChange={() => toggleRec(rec.id)}
                        />
                        <span>
                          #{rec.rank} {rec.business?.businessName || 'Venue'}
                          {rec.business?.city ? ` · ${rec.business.city}` : ''}
                        </span>
                      </label>
                    ))
                  )}
                </div>
              </div>
              <div>
                <label className={labelClass}>Optional Message</label>
                <textarea
                  className={textareaClass}
                  rows={3}
                  value={optionalMessage}
                  onChange={(e) => setOptionalMessage(e.target.value)}
                  placeholder="Add a personal note…"
                />
              </div>
            </>
          )}

          {error ? <p className="text-sm text-red-600">{error}</p> : null}
          {success ? <p className="text-sm text-emerald-700">{success}</p> : null}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                busy ||
                (open === 'recommend' &&
                  (recommendations.length === 0 || selectedRecIds.length === 0))
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              Send
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
