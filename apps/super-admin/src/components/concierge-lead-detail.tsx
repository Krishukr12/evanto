import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Hand,
  Loader2,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react';
import { StatusBadge } from '@venue-manager/ui';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { LeadWhatsAppDialog } from '@/components/lead-whatsapp-dialog';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import {
  CONCIERGE_FOLLOW_UP_REASONS,
  CONCIERGE_FOLLOW_UP_STATUSES,
  CONCIERGE_NEGOTIATION_ENTRY_TYPES,
  CONCIERGE_SITE_VISIT_STATUSES,
  CONCIERGE_STATUSES,
  CONCIERGE_TASK_STATUSES,
  CONCIERGE_TASK_TYPES,
  formatConciergeLabel,
  type ConciergeFollowUpReason,
  type ConciergeFollowUpStatus,
  type ConciergeLead,
  type ConciergeLeadStatus,
  type ConciergeLeadUpdatePayload,
  type ConciergeNegotiationEntryType,
  type ConciergeRecommendationStatus,
  type ConciergeSiteVisitStatus,
  type ConciergeSuggestionItem,
  type ConciergeSuggestionsResponse,
  type ConciergeTaskStatus,
  type ConciergeTaskType,
  type ConciergeVenueSearchItem,
  type ConciergeVenueSearchResponse,
} from '@/lib/concierge-leads';
import {
  ConciergeJourneyStrip,
  RequirementCaptureForm,
} from '@/components/requirement-capture-form';

const REQUIREMENTS_GATE = 70;

function isDiscoveryReady(lead: ConciergeLead | null | undefined): boolean {
  if (!lead) return false;
  if (lead.requirementsCapturedAt) return true;
  if ((lead.requirementsCompleteness ?? 0) >= REQUIREMENTS_GATE) return true;
  if (!lead.preferredCity?.trim()) return false;
  return (
    (lead.guestCount != null && lead.guestCount > 0) ||
    lead.budget != null ||
    lead.budgetMin != null ||
    lead.budgetMax != null ||
    Boolean(lead.eventType)
  );
}

const inputClass =
  'mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100';
const labelClass = 'text-xs font-semibold uppercase tracking-[0.12em] text-slate-500';
const textareaClass =
  'mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100';

export type ConciergeLeadDetailActions = {
  load: (id: string) => Promise<ConciergeLead>;
  updateStatus: (
    id: string,
    payload: { status: ConciergeLeadStatus; reason?: string },
  ) => Promise<ConciergeLead>;
  claim?: (id: string) => Promise<ConciergeLead>;
  updateLead?: (id: string, payload: ConciergeLeadUpdatePayload) => Promise<ConciergeLead>;
  /** Super Admin only — reassign lead to another Lead Executive */
  assign?: (
    id: string,
    payload: { assigneeId: string; notes?: string },
  ) => Promise<ConciergeLead>;
  /** Optional list of executives for reassignment picker */
  loadAssignees?: () => Promise<
    Array<{ id: string; firstName: string; lastName: string; email: string; status: string }>
  >;
  addNote: (id: string, body: string) => Promise<unknown>;
  addFollowUp: (
    id: string,
    payload: { dueAt: string; notes?: string; reason?: ConciergeFollowUpReason },
  ) => Promise<unknown>;
  updateFollowUp: (
    id: string,
    followUpId: string,
    payload: { status?: ConciergeFollowUpStatus },
  ) => Promise<unknown>;
  addTask: (
    id: string,
    payload: { title: string; type?: ConciergeTaskType; dueAt?: string },
  ) => Promise<unknown>;
  updateTask: (
    id: string,
    taskId: string,
    payload: { status?: ConciergeTaskStatus },
  ) => Promise<unknown>;
  addSiteVisit: (
    id: string,
    payload: {
      scheduledAt: string;
      recommendationId?: string;
      locationNotes?: string;
      attendeeNotes?: string;
    },
  ) => Promise<unknown>;
  updateSiteVisit: (
    id: string,
    siteVisitId: string,
    payload: { status?: ConciergeSiteVisitStatus; outcomeNotes?: string | null },
  ) => Promise<unknown>;
  addNegotiationLog: (
    id: string,
    payload: {
      summary: string;
      entryType?: ConciergeNegotiationEntryType;
      details?: string;
      amount?: number;
      recommendationId?: string;
    },
  ) => Promise<unknown>;
  searchVenues: (params: {
    city?: string;
    query?: string;
    minCapacity?: number;
  }) => Promise<ConciergeVenueSearchResponse>;
  loadSuggestions?: (id: string, limit?: number) => Promise<ConciergeSuggestionsResponse>;
  bulkAddRecommendations?: (
    id: string,
    businessIds: string[],
  ) => Promise<{ added: number; skipped: number }>;
  shareShortlist?: (
    id: string,
    payload?: { recommendationIds?: string[]; message?: string },
  ) => Promise<ConciergeLead>;
  addRecommendation: (
    id: string,
    payload: { businessId: string; notes?: string },
  ) => Promise<unknown>;
  updateRecommendation: (
    id: string,
    recommendationId: string,
    payload: { status?: ConciergeRecommendationStatus },
  ) => Promise<unknown>;
  convert: (
    id: string,
    payload: {
      recommendationId?: string;
      businessId?: string;
      eventDate: string;
      eventStartTime?: string;
      eventEndTime?: string;
      guestCount: number;
      quotedAmount?: number;
      specialRequests?: string;
      internalNotes?: string;
      bookingStatus?: 'INQUIRY' | 'PENDING_OWNER_APPROVAL' | 'CONFIRMED';
    },
  ) => Promise<ConciergeLead>;
  rebook?: (
    id: string,
    payload: {
      recommendationId?: string;
      businessId?: string;
      eventDate: string;
      eventStartTime?: string;
      eventEndTime?: string;
      guestCount: number;
      quotedAmount?: number;
      specialRequests?: string;
      internalNotes?: string;
      bookingStatus?: 'INQUIRY' | 'PENDING_OWNER_APPROVAL' | 'CONFIRMED';
    },
  ) => Promise<ConciergeLead>;
};

type Props = {
  leadId: string;
  backTo: string;
  backLabel: string;
  actions: ConciergeLeadDetailActions;
  /** When true, status/notes/FU/tasks require claim ownership for current user */
  requireOwnership?: boolean;
};

function toLocalInputValue(iso?: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalInputValue(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new Error('Invalid date/time');
  return d.toISOString();
}

export function ConciergeLeadDetailView({
  leadId,
  backTo,
  backLabel,
  actions,
  requireOwnership = false,
}: Props) {
  const { user, logout } = useAuth();
  const [lead, setLead] = useState<ConciergeLead | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [noteBody, setNoteBody] = useState('');
  const [followUpDue, setFollowUpDue] = useState('');
  const [assignees, setAssignees] = useState<
    Array<{ id: string; firstName: string; lastName: string; email: string; status: string }>
  >([]);
  const [reassignId, setReassignId] = useState('');
  const [reassignNotes, setReassignNotes] = useState('');
  const [showReassign, setShowReassign] = useState(false);
  const [followUpNotes, setFollowUpNotes] = useState('');
  const [followUpReason, setFollowUpReason] = useState<ConciergeFollowUpReason | ''>('');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskType, setTaskType] = useState<ConciergeTaskType>('CALL_CUSTOMER');
  const [taskDue, setTaskDue] = useState('');
  const [visitAt, setVisitAt] = useState('');
  const [visitRecId, setVisitRecId] = useState('');
  const [visitNotes, setVisitNotes] = useState('');
  const [negoType, setNegoType] = useState<ConciergeNegotiationEntryType>('OFFER');
  const [negoSummary, setNegoSummary] = useState('');
  const [negoAmount, setNegoAmount] = useState('');
  const [negoRecId, setNegoRecId] = useState('');
  const [negoDetails, setNegoDetails] = useState('');
  const [venueQuery, setVenueQuery] = useState('');
  const [venueCity, setVenueCity] = useState('');
  const [venueResults, setVenueResults] = useState<ConciergeVenueSearchItem[]>([]);
  const [searchingVenues, setSearchingVenues] = useState(false);
  const [suggestions, setSuggestions] = useState<ConciergeSuggestionItem[]>([]);
  const [suggestionMeta, setSuggestionMeta] = useState<{
    matchMode?: 'exact' | 'contains' | 'all';
    preferredCity?: string | null;
    candidateCount?: number;
  } | null>(null);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [convertRecId, setConvertRecId] = useState('');
  const [convertDate, setConvertDate] = useState('');
  const [convertGuests, setConvertGuests] = useState('');
  const [convertAmount, setConvertAmount] = useState('');
  const [convertStart, setConvertStart] = useState('');
  const [convertEnd, setConvertEnd] = useState('');
  const [convertSpecial, setConvertSpecial] = useState('');
  const [convertNotes, setConvertNotes] = useState('');
  const [convertStatus, setConvertStatus] = useState<
    'INQUIRY' | 'PENDING_OWNER_APPROVAL' | 'CONFIRMED'
  >('PENDING_OWNER_APPROVAL');
  const [whatsAppMode, setWhatsAppMode] = useState<'send' | 'recommend' | null>(null);

  const load = async () => {
    if (!leadId) return;
    setLoading(true);
    setError(null);
    setSuggestions([]);
    setSuggestionMeta(null);
    try {
      setLead(await actions.load(leadId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load lead');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leadId]);

  useEffect(() => {
    if (!actions.loadAssignees) return;
    void actions
      .loadAssignees()
      .then((rows) => setAssignees(rows.filter((r) => r.status === 'ACTIVE')))
      .catch(() => undefined);
  }, [actions]);

  useEffect(() => {
    if (!lead) return;
    if (lead.currentAssigneeId) setReassignId(lead.currentAssigneeId);
  }, [lead?.id, lead?.currentAssigneeId]);

  useEffect(() => {
    if (!user || !lead || !actions.loadSuggestions) return;
    const mine = !requireOwnership || lead.currentAssigneeId === user.id;
    // Allow preview matches even after conversion (shortlist adds stay blocked in UI)
    if (!mine && requireOwnership) return;
    if (!isDiscoveryReady(lead)) return;
    if (suggestions.length > 0 || loadingSuggestions) return;
    let cancelled = false;
    void (async () => {
      setLoadingSuggestions(true);
      setError(null);
      try {
        const res = await actions.loadSuggestions!(leadId, 12);
        if (cancelled) return;
        setSuggestions(res.items || []);
        setSuggestionMeta({
          matchMode: res.matchMode,
          preferredCity: res.preferredCity,
          candidateCount: res.candidateCount,
        });
      } catch (err) {
        if (cancelled) return;
        setSuggestions([]);
        setSuggestionMeta(null);
        setError(err instanceof Error ? err.message : 'Failed to generate suggestions');
      } finally {
        if (!cancelled) setLoadingSuggestions(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    user?.id,
    lead?.id,
    lead?.preferredCity,
    lead?.guestCount,
    lead?.budget,
    lead?.budgetMin,
    lead?.budgetMax,
    lead?.eventType,
    lead?.requirementsCapturedAt,
    lead?.requirementsCompleteness,
    lead?.currentAssigneeId,
    requireOwnership,
  ]);

  const onReassign = async () => {
    if (!actions.assign || !reassignId) return;
    if (reassignId === lead?.currentAssigneeId) {
      setError('Select a different Lead Executive to reassign');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      setLead(
        await actions.assign(leadId, {
          assigneeId: reassignId,
          notes: reassignNotes.trim() || undefined,
        }),
      );
      setShowReassign(false);
      setReassignNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reassign lead');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!lead) return;
    if (!venueCity && lead.preferredCity) setVenueCity(lead.preferredCity);
    if (!convertDate && lead.preferredDate) {
      const d = new Date(lead.preferredDate);
      if (!Number.isNaN(d.getTime())) {
        const pad = (n: number) => String(n).padStart(2, '0');
        setConvertDate(
          `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
        );
      }
    }
    if (!convertGuests && lead.guestCount) setConvertGuests(String(lead.guestCount));
    if (!convertAmount && lead.budget != null) setConvertAmount(String(Number(lead.budget)));
    if (!convertSpecial && lead.specialRequirements) {
      setConvertSpecial(lead.specialRequirements);
    }
    if (!convertRecId && lead.recommendations?.[0]?.id) {
      setConvertRecId(lead.recommendations[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lead?.id]);

  if (!user) return null;
  const chrome = workspaceTitleForRole(String(user.role));
  const isMine = lead?.currentAssigneeId === user.id;
  const inPool = Boolean(lead && !lead.currentAssigneeId);
  const canWrite = !requireOwnership || isMine;
  const canSchedule = canWrite && Boolean(lead?.currentAssigneeId);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  const onStatus = (status: ConciergeLeadStatus) => {
    void run(() => actions.updateStatus(leadId, { status }));
  };

  const onClaim = () => {
    if (!actions.claim) return;
    void run(async () => {
      setLead(await actions.claim!(leadId));
    });
  };

  const onNote = (e: FormEvent) => {
    e.preventDefault();
    if (!noteBody.trim()) return;
    void run(async () => {
      await actions.addNote(leadId, noteBody.trim());
      setNoteBody('');
    });
  };

  const onFollowUp = (e: FormEvent) => {
    e.preventDefault();
    if (!followUpDue) return;
    void run(async () => {
      await actions.addFollowUp(leadId, {
        dueAt: fromLocalInputValue(followUpDue),
        notes: followUpNotes.trim() || undefined,
        reason: followUpReason || undefined,
      });
      setFollowUpDue('');
      setFollowUpNotes('');
      setFollowUpReason('');
    });
  };

  const onTask = (e: FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    void run(async () => {
      await actions.addTask(leadId, {
        title: taskTitle.trim(),
        type: taskType,
        dueAt: taskDue ? fromLocalInputValue(taskDue) : undefined,
      });
      setTaskTitle('');
      setTaskDue('');
      setTaskType('CALL_CUSTOMER');
    });
  };

  const onSiteVisit = (e: FormEvent) => {
    e.preventDefault();
    if (!visitAt) return;
    void run(async () => {
      await actions.addSiteVisit(leadId, {
        scheduledAt: fromLocalInputValue(visitAt),
        recommendationId: visitRecId || undefined,
        attendeeNotes: visitNotes.trim() || undefined,
      });
      setVisitAt('');
      setVisitRecId('');
      setVisitNotes('');
    });
  };

  const onNegotiation = (e: FormEvent) => {
    e.preventDefault();
    if (!negoSummary.trim()) return;
    void run(async () => {
      await actions.addNegotiationLog(leadId, {
        summary: negoSummary.trim(),
        entryType: negoType,
        details: negoDetails.trim() || undefined,
        amount: negoAmount ? Number(negoAmount) : undefined,
        recommendationId: negoRecId || undefined,
      });
      setNegoSummary('');
      setNegoAmount('');
      setNegoDetails('');
      setNegoRecId('');
      setNegoType('OFFER');
    });
  };

  const onSearchVenues = (e: FormEvent) => {
    e.preventDefault();
    void (async () => {
      setSearchingVenues(true);
      setError(null);
      try {
        const res = await actions.searchVenues({
          city: venueCity.trim() || undefined,
          query: venueQuery.trim() || undefined,
          minCapacity: lead?.guestCount || undefined,
        });
        setVenueResults(res.data || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Venue search failed');
      } finally {
        setSearchingVenues(false);
      }
    })();
  };

  const discoveryReady = isDiscoveryReady(lead);

  const discoveryBlockReason = (() => {
    if (!lead || discoveryReady) return null;
    const missing: string[] = [];
    if (!lead.preferredCity?.trim()) missing.push('preferred city');
    const hasGuests = lead.guestCount != null && lead.guestCount > 0;
    const hasBudget =
      lead.budget != null || lead.budgetMin != null || lead.budgetMax != null;
    if (!hasGuests && !hasBudget && !lead.eventType) {
      missing.push('guest count, budget, or event type');
    }
    return `Add ${missing.join(' and ')} in Requirement Capture, then click Generate — or use “Save & mark discovery complete”.`;
  })();

  const onGenerateSuggestions = (opts?: { force?: boolean }) => {
    if (!actions.loadSuggestions) return;
    if (!opts?.force && loadingSuggestions) return;
    void (async () => {
      setLoadingSuggestions(true);
      setError(null);
      try {
        const res = await actions.loadSuggestions(leadId, 12);
        setSuggestions(res.items || []);
        setSuggestionMeta({
          matchMode: res.matchMode,
          preferredCity: res.preferredCity,
          candidateCount: res.candidateCount,
        });
      } catch (err) {
        setSuggestions([]);
        setSuggestionMeta(null);
        setError(err instanceof Error ? err.message : 'Failed to generate suggestions');
      } finally {
        setLoadingSuggestions(false);
      }
    })();
  };

  const onAddSuggestion = (businessId: string) =>
    void run(async () => {
      await actions.addRecommendation(leadId, {
        businessId,
        notes: 'Added from requirement-matched suggestions',
      });
      setSuggestions((prev) =>
        prev.map((s) =>
          s.business.id === businessId ? { ...s, alreadyShortlisted: true } : s,
        ),
      );
    });

  const onAddTopSuggestions = (count = 5) => {
    if (!actions.bulkAddRecommendations) return;
    const ids = suggestions
      .filter((s) => !s.alreadyShortlisted)
      .slice(0, count)
      .map((s) => s.business.id);
    if (ids.length === 0) return;
    void run(async () => {
      await actions.bulkAddRecommendations!(leadId, ids);
      setSuggestions((prev) =>
        prev.map((s) => (ids.includes(s.business.id) ? { ...s, alreadyShortlisted: true } : s)),
      );
    });
  };

  const onShareShortlist = () => {
    if (!actions.shareShortlist) return;
    void run(async () => {
      setLead(await actions.shareShortlist!(leadId, {}));
    });
  };

  const onRecommend = (businessId: string) => {
    void run(() =>
      actions.addRecommendation(leadId, {
        businessId,
        notes: 'Shortlisted for customer',
      }),
    );
  };

  const onConvert = (e: FormEvent) => {
    e.preventDefault();
    if (!convertDate || !convertGuests) return;
    void run(async () => {
      setLead(
        await actions.convert(leadId, {
          recommendationId: convertRecId || undefined,
          eventDate: convertDate,
          eventStartTime: convertStart.trim() || undefined,
          eventEndTime: convertEnd.trim() || undefined,
          guestCount: Number(convertGuests),
          quotedAmount: convertAmount ? Number(convertAmount) : undefined,
          specialRequests: convertSpecial.trim() || undefined,
          internalNotes: convertNotes.trim() || undefined,
          bookingStatus: convertStatus,
        }),
      );
    });
  };

  const onRebook = (e: FormEvent) => {
    e.preventDefault();
    if (!actions.rebook || !convertDate || !convertGuests || !convertRecId) return;
    void run(async () => {
      setLead(
        await actions.rebook!(leadId, {
          recommendationId: convertRecId,
          eventDate: convertDate,
          eventStartTime: convertStart.trim() || undefined,
          eventEndTime: convertEnd.trim() || undefined,
          guestCount: Number(convertGuests),
          quotedAmount: convertAmount ? Number(convertAmount) : undefined,
          specialRequests: convertSpecial.trim() || undefined,
          internalNotes: convertNotes.trim() || undefined,
          bookingStatus: convertStatus,
        }),
      );
    });
  };

  return (
    <AppWorkspaceShell
      title={chrome.title}
      tagline={chrome.tagline}
      navGroups={navForRole(String(user.role))}
      userName={`${user.firstName} ${user.lastName}`}
      userEmail={user.email}
      userInitials={`${user.firstName[0]}${user.lastName[0]}`}
      onLogout={logout}
    >
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Link
              to={backTo}
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {backLabel}
            </Link>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              {loading ? 'Loading…' : lead?.customerName || 'Lead'}
            </h1>
            {lead ? (
              <p className="mt-1 text-sm text-slate-500">
                {lead.leadNumber} · {formatConciergeLabel(lead.source)}
                {lead.preferredCity ? ` · ${lead.preferredCity}` : ''}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </div>

        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        ) : null}

        {loading && !lead ? (
          <div className="sa-card px-6 py-12 text-center text-sm text-slate-500">
            Loading lead…
          </div>
        ) : lead ? (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge status={lead.status} />
              {inPool ? (
                <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
                  Available in pool
                </span>
              ) : lead.currentAssignee ? (
                <span className="text-xs text-slate-500">
                  Owned by {lead.currentAssignee.firstName}{' '}
                  {lead.currentAssignee.lastName}
                  {lead.currentAssignee.employee?.employeeCode
                    ? ` · ${lead.currentAssignee.employee.employeeCode}`
                    : ''}
                </span>
              ) : null}
              {inPool && actions.claim ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={onClaim}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-60"
                >
                  {busy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Hand className="h-3.5 w-3.5" />
                  )}
                  Claim lead
                </button>
              ) : null}
              {actions.assign ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setShowReassign((v) => !v)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  {showReassign ? 'Cancel reassign' : 'Reassign lead'}
                </button>
              ) : null}
              {canWrite ? (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setWhatsAppMode('send')}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-60"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    Send WhatsApp
                  </button>
                  {(lead.recommendations?.length ?? 0) > 0 ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setWhatsAppMode('recommend')}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 text-xs font-semibold text-teal-900 hover:bg-teal-100 disabled:opacity-60"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Send Recommendation
                    </button>
                  ) : null}
                </>
              ) : null}
              {canWrite ? (
                <select
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs"
                  value={lead.status}
                  disabled={busy}
                  onChange={(e) => onStatus(e.target.value as ConciergeLeadStatus)}
                >
                  {CONCIERGE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {formatConciergeLabel(s)}
                    </option>
                  ))}
                </select>
              ) : null}
            </div>

            {showReassign && actions.assign ? (
              <section className="sa-card space-y-3 border border-teal-100 bg-teal-50/40 p-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Reassign lead</h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Only Super Admin can move ownership (e.g. absence or exit). Notes, timeline,
                    and history stay with the lead. Open follow-ups and tasks move to the new
                    owner.
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
                  <div>
                    <label className={labelClass}>Lead Executive</label>
                    <select
                      className={inputClass}
                      value={reassignId}
                      disabled={busy}
                      onChange={(e) => setReassignId(e.target.value)}
                    >
                      <option value="">Select executive…</option>
                      {assignees.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.firstName} {a.lastName} · {a.email}
                          {a.id === lead.currentAssigneeId ? ' (current)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Reason (optional)</label>
                    <input
                      className={inputClass}
                      value={reassignNotes}
                      disabled={busy}
                      placeholder="Absent / left company / workload…"
                      onChange={(e) => setReassignNotes(e.target.value)}
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      disabled={busy || !reassignId || reassignId === lead.currentAssigneeId}
                      onClick={() => void onReassign()}
                      className="inline-flex h-10 items-center rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                    >
                      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Confirm reassign'}
                    </button>
                  </div>
                </div>
                {(lead.assignments?.length ?? 0) > 1 ? (
                  <div className="border-t border-teal-100 pt-3">
                    <p className={labelClass}>Assignment history</p>
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
                      {lead.assignments?.map((a) => (
                        <li key={a.id} className="flex flex-wrap justify-between gap-2">
                          <span>
                            {a.assignee
                              ? `${a.assignee.firstName} ${a.assignee.lastName}`
                              : a.assigneeId}
                            {a.isCurrent ? (
                              <span className="ml-1 font-semibold text-teal-700">· current</span>
                            ) : null}
                          </span>
                          <span className="tabular-nums text-slate-400">
                            {new Date(a.assignedAt).toLocaleString('en-IN')}
                            {a.unassignedAt
                              ? ` → ${new Date(a.unassignedAt).toLocaleString('en-IN')}`
                              : ''}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </section>
            ) : null}

            <ConciergeJourneyStrip
              activeStep={
                lead.convertedBookingId
                  ? 3
                  : (lead.recommendations?.length ?? 0) > 0
                    ? 2
                    : discoveryReady
                      ? 1
                      : 0
              }
            />

            <div className="grid gap-6 lg:grid-cols-5">
              <section className="sa-card space-y-4 p-5 lg:col-span-3">
                {actions.updateLead ? (
                  <RequirementCaptureForm
                    lead={lead}
                    canEdit={canWrite}
                    busy={busy}
                    onSave={async (payload) => {
                      setBusy(true);
                      setError(null);
                      try {
                        const updated = await actions.updateLead!(leadId, payload);
                        setLead(updated);
                        setSuggestions([]);
                        setSuggestionMeta(null);
                        if (actions.loadSuggestions && isDiscoveryReady(updated) && !updated.convertedBookingId) {
                          setLoadingSuggestions(true);
                          try {
                            const res = await actions.loadSuggestions(leadId, 12);
                            setSuggestions(res.items || []);
                            setSuggestionMeta({
                              matchMode: res.matchMode,
                              preferredCity: res.preferredCity,
                              candidateCount: res.candidateCount,
                            });
                          } catch (suggestErr) {
                            setError(
                              suggestErr instanceof Error
                                ? suggestErr.message
                                : 'Failed to generate suggestions',
                            );
                          } finally {
                            setLoadingSuggestions(false);
                          }
                        }
                      } catch (err) {
                        setError(
                          err instanceof Error ? err.message : 'Failed to save requirements',
                        );
                        throw err;
                      } finally {
                        setBusy(false);
                      }
                    }}
                  />
                ) : (
                  <>
                    <h2 className="text-sm font-semibold text-slate-900">Customer & requirement</h2>
                    <dl className="grid gap-3 text-sm sm:grid-cols-2">
                      {(
                        [
                          ['Name', lead.customerName],
                          ['Phone', lead.phone],
                          ['Email', lead.email || '—'],
                          ['City', lead.preferredCity || '—'],
                          [
                            'Event type',
                            lead.eventType ? formatConciergeLabel(lead.eventType) : '—',
                          ],
                          ['Guests', lead.guestCount?.toString() || '—'],
                        ] as const
                      ).map(([label, value]) => (
                        <div key={label}>
                          <dt className={labelClass}>{label}</dt>
                          <dd className="mt-1 text-slate-900">{value}</dd>
                        </div>
                      ))}
                    </dl>
                  </>
                )}
              </section>

              <section className="sa-card overflow-hidden lg:col-span-2">
                <div className="border-b border-slate-100 px-5 py-4">
                  <h2 className="text-sm font-semibold text-slate-900">Timeline</h2>
                </div>
                {(lead.timeline?.length ?? 0) === 0 ? (
                  <p className="px-5 py-10 text-center text-sm text-slate-500">
                    No timeline events yet.
                  </p>
                ) : (
                  <ul className="max-h-[28rem] divide-y divide-slate-100 overflow-y-auto">
                    {lead.timeline!.map((item) => (
                      <li key={item.id} className="px-5 py-3">
                        <p className="text-sm font-medium text-slate-900">{item.title}</p>
                        {item.body ? (
                          <p className="mt-0.5 text-xs text-slate-600">{item.body}</p>
                        ) : null}
                        <p className="mt-1 text-[11px] text-slate-400">
                          {item.actor
                            ? `${item.actor.firstName} ${item.actor.lastName} · `
                            : ''}
                          {new Date(item.createdAt).toLocaleString('en-IN')}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            {actions.loadSuggestions ? (
              <section id="venue-match-panel" className="sa-card space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">Suggested venues</h2>
                    {suggestionMeta?.preferredCity ? (
                      <p className="mt-0.5 text-xs text-slate-500">
                        {suggestionMeta.preferredCity}
                        {suggestionMeta.matchMode === 'all' ? ' · broader search' : ''}
                        {suggestions.length > 0 ? ` · ${suggestions.length} matches` : ''}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {suggestions.length > 0 &&
                    canWrite &&
                    !lead.convertedBookingId &&
                    actions.bulkAddRecommendations ? (
                      <button
                        type="button"
                        disabled={busy || !discoveryReady}
                        onClick={() => onAddTopSuggestions(5)}
                        className="inline-flex h-9 items-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                      >
                        Add top 5
                      </button>
                    ) : null}
                    <button
                      type="button"
                      disabled={busy || loadingSuggestions || !discoveryReady}
                      onClick={() => onGenerateSuggestions({ force: true })}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                    >
                      {loadingSuggestions ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      {suggestions.length > 0 ? 'Refresh' : 'Find venues'}
                    </button>
                  </div>
                </div>

                {!discoveryReady ? (
                  <p className="text-sm text-slate-500">
                    {discoveryBlockReason || 'Add city and guests (or budget / event) above to find venues.'}
                  </p>
                ) : null}

                {!canWrite && !lead.convertedBookingId ? (
                  <p className="text-sm text-amber-800">Claim this lead to shortlist venues.</p>
                ) : null}

                {suggestions.length > 0 ? (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {suggestions.map((item) => (
                      <div
                        key={item.business.id}
                        className="rounded-xl border border-slate-100 bg-slate-50/40 p-4"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-medium text-slate-900">{item.business.businessName}</p>
                          <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-slate-600">
                            {item.score}%
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {item.business.city || '—'}
                          {item.business.capacityMax
                            ? ` · up to ${item.business.capacityMax} guests`
                            : ''}
                          {item.business.basePrice != null
                            ? ` · ₹${Number(item.business.basePrice).toLocaleString('en-IN')}`
                            : ''}
                        </p>
                        {item.reasons.length > 0 ? (
                          <p className="mt-2 flex flex-wrap gap-1">
                            {item.reasons.slice(0, 3).map((reason) => (
                              <span
                                key={reason}
                                className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600 ring-1 ring-slate-100"
                              >
                                {reason}
                              </span>
                            ))}
                          </p>
                        ) : null}
                        {item.alreadyShortlisted ? (
                          <p className="mt-3 text-xs font-semibold text-emerald-700">Shortlisted</p>
                        ) : canWrite && !lead.convertedBookingId ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onAddSuggestion(item.business.id)}
                            className="mt-3 inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Shortlist
                          </button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : loadingSuggestions ? (
                  <p className="text-sm text-slate-500">Finding venues…</p>
                ) : discoveryReady ? (
                  <p className="text-sm text-slate-500">No matches yet — try Find venues.</p>
                ) : null}
              </section>
            ) : null}

            {!canWrite && requireOwnership ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                Claim this lead to capture requirements, add notes, and schedule follow-ups.
              </div>
            ) : null}

            <div className="grid gap-6 lg:grid-cols-3">
              <section className="sa-card p-5">
                <h2 className="text-sm font-semibold text-slate-900">Notes</h2>
                {canWrite ? (
                  <form onSubmit={onNote} className="mt-3 space-y-2">
                    <textarea
                      className={textareaClass}
                      rows={3}
                      placeholder="Add an internal note…"
                      value={noteBody}
                      onChange={(e) => setNoteBody(e.target.value)}
                    />
                    <button
                      type="submit"
                      disabled={busy || !noteBody.trim()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add note
                    </button>
                  </form>
                ) : null}
                <div className="mt-4 max-h-72 space-y-3 overflow-y-auto">
                  {(lead.notes?.length ?? 0) === 0 ? (
                    <p className="text-sm text-slate-500">No notes yet.</p>
                  ) : (
                    lead.notes!.map((note) => (
                      <div
                        key={note.id}
                        className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2"
                      >
                        <p className="whitespace-pre-wrap text-sm text-slate-800">{note.body}</p>
                        <p className="mt-1 text-[11px] text-slate-400">
                          {note.author
                            ? `${note.author.firstName} ${note.author.lastName} · `
                            : ''}
                          {new Date(note.createdAt).toLocaleString('en-IN')}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </section>

              <section className="sa-card p-5">
                <h2 className="text-sm font-semibold text-slate-900">Follow-ups</h2>
                {canSchedule ? (
                  <form onSubmit={onFollowUp} className="mt-3 space-y-2">
                    <div>
                      <label className={labelClass}>Due</label>
                      <input
                        type="datetime-local"
                        className={inputClass}
                        value={followUpDue}
                        onChange={(e) => setFollowUpDue(e.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Reason</label>
                      <select
                        className={inputClass}
                        value={followUpReason}
                        onChange={(e) =>
                          setFollowUpReason(e.target.value as ConciergeFollowUpReason | '')
                        }
                      >
                        <option value="">Select reason (optional)</option>
                        {CONCIERGE_FOLLOW_UP_REASONS.map((r) => (
                          <option key={r} value={r}>
                            {formatConciergeLabel(r)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <textarea
                      className={textareaClass}
                      rows={2}
                      placeholder="Follow-up notes (optional)"
                      value={followUpNotes}
                      onChange={(e) => setFollowUpNotes(e.target.value)}
                    />
                    <button
                      type="submit"
                      disabled={busy || !followUpDue}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Schedule
                    </button>
                  </form>
                ) : canWrite && !lead.currentAssigneeId ? (
                  <p className="mt-3 text-xs text-slate-500">
                    Follow-ups can be scheduled after a Lead Executive claims this lead.
                  </p>
                ) : null}
                <div className="mt-4 max-h-72 space-y-3 overflow-y-auto">
                  {(lead.followUps?.length ?? 0) === 0 ? (
                    <p className="text-sm text-slate-500">No follow-ups scheduled.</p>
                  ) : (
                    lead.followUps!.map((fu) => (
                      <div
                        key={fu.id}
                        className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-medium text-slate-900">
                            {new Date(fu.dueAt).toLocaleString('en-IN')}
                          </p>
                          <StatusBadge status={fu.status} />
                        </div>
                        {fu.reason ? (
                          <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                            {formatConciergeLabel(fu.reason)}
                          </p>
                        ) : null}
                        {fu.notes ? (
                          <p className="mt-1 text-xs text-slate-600">{fu.notes}</p>
                        ) : null}
                        {canSchedule && fu.status === 'PENDING' ? (
                          <div className="mt-2 flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void run(() =>
                                  actions.updateFollowUp(leadId, fu.id, {
                                    status: 'COMPLETED',
                                  }),
                                )
                              }
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 text-[11px] font-semibold text-emerald-800"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              Done
                            </button>
                            <select
                              className="h-7 rounded-md border border-slate-200 bg-white px-1 text-[11px]"
                              value={fu.status}
                              disabled={busy}
                              onChange={(e) =>
                                void run(() =>
                                  actions.updateFollowUp(leadId, fu.id, {
                                    status: e.target.value as ConciergeFollowUpStatus,
                                  }),
                                )
                              }
                            >
                              {CONCIERGE_FOLLOW_UP_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {formatConciergeLabel(s)}
                                </option>
                              ))}
                            </select>
                          </div>
                        ) : null}
                      </div>
                    ))
                  )}
                </div>
              </section>

              <section className="sa-card p-5">
                <h2 className="text-sm font-semibold text-slate-900">Tasks</h2>
                {canSchedule ? (
                  <form onSubmit={onTask} className="mt-3 space-y-2">
                    <div>
                      <label className={labelClass}>Title</label>
                      <input
                        className={inputClass}
                        value={taskTitle}
                        onChange={(e) => setTaskTitle(e.target.value)}
                        placeholder="e.g. Call customer about budget"
                        required
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className={labelClass}>Type</label>
                        <select
                          className={inputClass}
                          value={taskType}
                          onChange={(e) =>
                            setTaskType(e.target.value as ConciergeTaskType)
                          }
                        >
                          {CONCIERGE_TASK_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {formatConciergeLabel(t)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className={labelClass}>Due (optional)</label>
                        <input
                          type="datetime-local"
                          className={inputClass}
                          value={taskDue}
                          onChange={(e) => setTaskDue(e.target.value)}
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={busy || !taskTitle.trim()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add task
                    </button>
                  </form>
                ) : canWrite && !lead.currentAssigneeId ? (
                  <p className="mt-3 text-xs text-slate-500">
                    Tasks can be added after a Lead Executive claims this lead.
                  </p>
                ) : null}
                <div className="mt-4 max-h-72 space-y-3 overflow-y-auto">
                  {(lead.tasks?.length ?? 0) === 0 ? (
                    <p className="text-sm text-slate-500">No tasks yet.</p>
                  ) : (
                    lead.tasks!.map((task) => (
                      <div
                        key={task.id}
                        className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-medium text-slate-900">{task.title}</p>
                          <StatusBadge status={task.status} />
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {formatConciergeLabel(task.type)}
                          {task.dueAt
                            ? ` · Due ${new Date(task.dueAt).toLocaleString('en-IN')}`
                            : ''}
                        </p>
                        {canSchedule && task.status !== 'COMPLETED' && task.status !== 'CANCELLED' ? (
                          <div className="mt-2 flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void run(() =>
                                  actions.updateTask(leadId, task.id, {
                                    status: 'COMPLETED',
                                  }),
                                )
                              }
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 text-[11px] font-semibold text-emerald-800"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              Complete
                            </button>
                            <select
                              className="h-7 rounded-md border border-slate-200 bg-white px-1 text-[11px]"
                              value={task.status}
                              disabled={busy}
                              onChange={(e) =>
                                void run(() =>
                                  actions.updateTask(leadId, task.id, {
                                    status: e.target.value as ConciergeTaskStatus,
                                  }),
                                )
                              }
                            >
                              {CONCIERGE_TASK_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {formatConciergeLabel(s)}
                                </option>
                              ))}
                            </select>
                          </div>
                        ) : null}
                      </div>
                    ))
                  )}
                </div>
              </section>

              <section className="sa-card p-5">
                <h2 className="text-sm font-semibold text-slate-900">Site visits</h2>
                {canSchedule ? (
                  <form onSubmit={onSiteVisit} className="mt-3 space-y-2">
                    <div>
                      <label className={labelClass}>When</label>
                      <input
                        type="datetime-local"
                        className={inputClass}
                        value={visitAt}
                        onChange={(e) => setVisitAt(e.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Venue (shortlist)</label>
                      <select
                        className={inputClass}
                        value={visitRecId}
                        onChange={(e) => setVisitRecId(e.target.value)}
                      >
                        <option value="">Optional shortlisted venue</option>
                        {(lead.recommendations || []).map((rec) => (
                          <option key={rec.id} value={rec.id}>
                            {rec.business?.businessName || rec.id}
                          </option>
                        ))}
                      </select>
                    </div>
                    <textarea
                      className={textareaClass}
                      rows={2}
                      placeholder="Attendees / meeting point notes"
                      value={visitNotes}
                      onChange={(e) => setVisitNotes(e.target.value)}
                    />
                    <button
                      type="submit"
                      disabled={busy || !visitAt}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Schedule visit
                    </button>
                  </form>
                ) : canWrite && !lead.currentAssigneeId ? (
                  <p className="mt-3 text-xs text-slate-500">
                    Claim this lead to schedule site visits.
                  </p>
                ) : null}
                <div className="mt-4 max-h-72 space-y-3 overflow-y-auto">
                  {(lead.siteVisits?.length ?? 0) === 0 ? (
                    <p className="text-sm text-slate-500">No site visits yet.</p>
                  ) : (
                    lead.siteVisits!.map((visit) => (
                      <div
                        key={visit.id}
                        className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-medium text-slate-900">
                            {new Date(visit.scheduledAt).toLocaleString('en-IN')}
                          </p>
                          <StatusBadge status={visit.status} />
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {visit.business?.businessName ||
                            visit.recommendation?.business?.businessName ||
                            'Venue TBD'}
                        </p>
                        {visit.attendeeNotes ? (
                          <p className="mt-1 text-xs text-slate-600">{visit.attendeeNotes}</p>
                        ) : null}
                        {visit.outcomeNotes ? (
                          <p className="mt-1 text-xs text-slate-700">
                            Outcome: {visit.outcomeNotes}
                          </p>
                        ) : null}
                        {canSchedule && visit.status === 'SCHEDULED' ? (
                          <div className="mt-2 flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void run(() =>
                                  actions.updateSiteVisit(leadId, visit.id, {
                                    status: 'COMPLETED',
                                  }),
                                )
                              }
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 text-[11px] font-semibold text-emerald-800"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              Completed
                            </button>
                            <select
                              className="h-7 rounded-md border border-slate-200 bg-white px-1 text-[11px]"
                              value={visit.status}
                              disabled={busy}
                              onChange={(e) =>
                                void run(() =>
                                  actions.updateSiteVisit(leadId, visit.id, {
                                    status: e.target.value as ConciergeSiteVisitStatus,
                                  }),
                                )
                              }
                            >
                              {CONCIERGE_SITE_VISIT_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {formatConciergeLabel(s)}
                                </option>
                              ))}
                            </select>
                          </div>
                        ) : null}
                      </div>
                    ))
                  )}
                </div>
              </section>

              <section className="sa-card p-5">
                <h2 className="text-sm font-semibold text-slate-900">Negotiation log</h2>
                {canSchedule ? (
                  <form onSubmit={onNegotiation} className="mt-3 space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className={labelClass}>Type</label>
                        <select
                          className={inputClass}
                          value={negoType}
                          onChange={(e) =>
                            setNegoType(e.target.value as ConciergeNegotiationEntryType)
                          }
                        >
                          {CONCIERGE_NEGOTIATION_ENTRY_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {formatConciergeLabel(t)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className={labelClass}>Amount (₹)</label>
                        <input
                          type="number"
                          min={0}
                          className={inputClass}
                          value={negoAmount}
                          onChange={(e) => setNegoAmount(e.target.value)}
                          placeholder="Optional"
                        />
                      </div>
                    </div>
                    <div>
                      <label className={labelClass}>Venue (shortlist)</label>
                      <select
                        className={inputClass}
                        value={negoRecId}
                        onChange={(e) => setNegoRecId(e.target.value)}
                      >
                        <option value="">Optional shortlisted venue</option>
                        {(lead.recommendations || []).map((rec) => (
                          <option key={rec.id} value={rec.id}>
                            {rec.business?.businessName || rec.id}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={labelClass}>Summary</label>
                      <input
                        className={inputClass}
                        value={negoSummary}
                        onChange={(e) => setNegoSummary(e.target.value)}
                        placeholder="e.g. Venue offered 10% off weekday package"
                        required
                      />
                    </div>
                    <textarea
                      className={textareaClass}
                      rows={2}
                      placeholder="Details (optional)"
                      value={negoDetails}
                      onChange={(e) => setNegoDetails(e.target.value)}
                    />
                    <button
                      type="submit"
                      disabled={busy || !negoSummary.trim()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Log entry
                    </button>
                  </form>
                ) : canWrite && !lead.currentAssigneeId ? (
                  <p className="mt-3 text-xs text-slate-500">
                    Claim this lead to log negotiation entries.
                  </p>
                ) : null}
                <div className="mt-4 max-h-72 space-y-3 overflow-y-auto">
                  {(lead.negotiationLogs?.length ?? 0) === 0 ? (
                    <p className="text-sm text-slate-500">No negotiation entries yet.</p>
                  ) : (
                    lead.negotiationLogs!.map((entry) => (
                      <div
                        key={entry.id}
                        className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                            {formatConciergeLabel(entry.entryType)}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {new Date(entry.createdAt).toLocaleString('en-IN')}
                          </p>
                        </div>
                        <p className="mt-1 text-sm font-medium text-slate-900">{entry.summary}</p>
                        {entry.amount != null ? (
                          <p className="mt-0.5 text-xs text-slate-600">
                            ₹{Number(entry.amount).toLocaleString('en-IN')}
                            {entry.currency && entry.currency !== 'INR'
                              ? ` ${entry.currency}`
                              : ''}
                          </p>
                        ) : null}
                        <p className="mt-0.5 text-xs text-slate-500">
                          {entry.business?.businessName ||
                            entry.recommendation?.business?.businessName ||
                            ''}
                          {entry.actor
                            ? `${entry.business || entry.recommendation?.business ? ' · ' : ''}${entry.actor.firstName} ${entry.actor.lastName}`
                            : ''}
                        </p>
                        {entry.details ? (
                          <p className="mt-1 text-xs text-slate-600">{entry.details}</p>
                        ) : null}
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>

            <section className="sa-card space-y-5 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-slate-900">Shortlist & booking</h2>
                {lead.convertedBooking ? (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                    Booked · {lead.convertedBooking.bookingNumber}
                    {lead.convertedBooking.business
                      ? ` · ${lead.convertedBooking.business.businessName}`
                      : ''}
                  </div>
                ) : null}
              </div>

              {canWrite && !lead.convertedBookingId ? (
                <form
                  onSubmit={onSearchVenues}
                  className="grid gap-3 rounded-xl border border-slate-100 bg-slate-50/50 p-4 sm:grid-cols-[1fr_1fr_auto]"
                >
                  <div>
                    <label className={labelClass}>City</label>
                    <input
                      className={inputClass}
                      value={venueCity}
                      onChange={(e) => setVenueCity(e.target.value)}
                      placeholder="Bangalore"
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Search venue</label>
                    <input
                      className={inputClass}
                      value={venueQuery}
                      onChange={(e) => setVenueQuery(e.target.value)}
                      placeholder="Banquet, resort…"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      disabled={searchingVenues}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
                    >
                      {searchingVenues ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Search className="h-4 w-4" />
                      )}
                      Search
                    </button>
                  </div>
                </form>
              ) : null}

              {venueResults.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {venueResults.map((biz) => (
                    <div
                      key={biz.id}
                      className="rounded-xl border border-slate-100 bg-white p-4"
                    >
                      <p className="font-medium text-slate-900">{biz.businessName}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {biz.city || '—'}
                        {biz.capacityMax ? ` · up to ${biz.capacityMax} guests` : ''}
                        {biz.basePrice != null
                          ? ` · ₹${Number(biz.basePrice).toLocaleString('en-IN')}`
                          : ''}
                      </p>
                      {canWrite && !lead.convertedBookingId ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onRecommend(biz.id)}
                          className="mt-3 inline-flex h-8 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 text-xs font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-60"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          Recommend
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : null}

              <div className="grid gap-4 lg:grid-cols-2">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                      Shortlist
                    </h3>
                    {canWrite &&
                    !lead.convertedBookingId &&
                    actions.shareShortlist &&
                    (lead.recommendations?.length ?? 0) > 0 ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={busy || !discoveryReady}
                          onClick={() => setWhatsAppMode('recommend')}
                          className="inline-flex h-8 items-center rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-60"
                        >
                          WhatsApp shortlist
                        </button>
                        <button
                          type="button"
                          disabled={busy || !discoveryReady || !lead.email}
                          onClick={onShareShortlist}
                          title={
                            !lead.email
                              ? 'Add customer email in requirements first'
                              : !discoveryReady
                                ? 'Finish requirement capture first'
                                : 'Email shortlist to customer'
                          }
                          className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                        >
                          Email shortlist
                        </button>
                      </div>
                    ) : null}
                  </div>
                  {(lead.recommendations?.length ?? 0) === 0 ? (
                    <p className="mt-3 text-sm text-slate-500">No venues recommended yet.</p>
                  ) : (
                    <div className="mt-3 space-y-2">
                      {lead.recommendations!.map((rec) => (
                        <div
                          key={rec.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 px-3 py-2"
                        >
                          <div>
                            <p className="text-sm font-medium text-slate-900">
                              #{rec.rank} {rec.business?.businessName || 'Venue'}
                            </p>
                            <p className="text-xs text-slate-500">
                              {rec.business?.city || '—'}
                              {rec.business?.basePrice != null
                                ? ` · ₹${Number(rec.business.basePrice).toLocaleString('en-IN')}`
                                : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <StatusBadge status={rec.status} />
                            {canWrite && rec.status === 'SUGGESTED' ? (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void run(() =>
                                    actions.updateRecommendation(leadId, rec.id, {
                                      status: 'SHARED',
                                    }),
                                  )
                                }
                                className="h-7 rounded-md border border-slate-200 px-2 text-[11px] font-semibold text-slate-700"
                              >
                                Mark shared
                              </button>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                    Booking
                  </h3>
                  {lead.convertedBookingId ? (
                    <div className="mt-3 space-y-3">
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 px-3 py-2.5">
                        <p className="text-sm text-emerald-900">
                          <span className="font-semibold">
                            {lead.convertedBooking?.bookingNumber}
                          </span>
                          {lead.convertedBooking?.business
                            ? ` · ${lead.convertedBooking.business.businessName}`
                            : ''}
                          {lead.convertedBooking?.status
                            ? ` · ${formatConciergeLabel(lead.convertedBooking.status)}`
                            : ''}
                        </p>
                      </div>
                      {canWrite && actions.rebook ? (
                        <form
                          onSubmit={onRebook}
                          className="space-y-2 rounded-xl border border-slate-100 bg-slate-50/60 p-3"
                        >
                          <h4 className="text-xs font-semibold text-slate-800">Change venue</h4>
                          <div>
                            <label className={labelClass}>Shortlisted venue</label>
                            <select
                              className={inputClass}
                              value={convertRecId}
                              onChange={(e) => setConvertRecId(e.target.value)}
                              required
                            >
                              <option value="">Select venue</option>
                              {(lead.recommendations || [])
                                .filter(
                                  (rec) =>
                                    rec.businessId !==
                                    (lead.convertedBooking?.businessId ||
                                      lead.convertedBooking?.business?.id),
                                )
                                .map((rec) => (
                                  <option key={rec.id} value={rec.id}>
                                    {rec.business?.businessName || rec.id}
                                  </option>
                                ))}
                            </select>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className={labelClass}>Event date</label>
                              <input
                                type="date"
                                className={inputClass}
                                value={convertDate}
                                onChange={(e) => setConvertDate(e.target.value)}
                                required
                              />
                            </div>
                            <div>
                              <label className={labelClass}>Guests</label>
                              <input
                                type="number"
                                min={1}
                                className={inputClass}
                                value={convertGuests}
                                onChange={(e) => setConvertGuests(e.target.value)}
                                required
                              />
                            </div>
                          </div>
                          <button
                            type="submit"
                            disabled={busy || !convertRecId}
                            className="inline-flex h-9 items-center rounded-xl bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                          >
                            Rebook
                          </button>
                        </form>
                      ) : null}
                    </div>
                  ) : canWrite ? (
                    <form onSubmit={onConvert} className="mt-3 space-y-2">
                      <div>
                        <label className={labelClass}>Shortlisted venue</label>
                        <select
                          className={inputClass}
                          value={convertRecId}
                          onChange={(e) => setConvertRecId(e.target.value)}
                          required
                        >
                          <option value="">Select venue</option>
                          {(lead.recommendations || []).map((rec) => (
                            <option key={rec.id} value={rec.id}>
                              {rec.business?.businessName || rec.id}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className={labelClass}>Event date</label>
                          <input
                            type="date"
                            className={inputClass}
                            value={convertDate}
                            onChange={(e) => setConvertDate(e.target.value)}
                            required
                          />
                        </div>
                        <div>
                          <label className={labelClass}>Guests</label>
                          <input
                            type="number"
                            min={1}
                            className={inputClass}
                            value={convertGuests}
                            onChange={(e) => setConvertGuests(e.target.value)}
                            required
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className={labelClass}>Start time</label>
                          <input
                            type="time"
                            className={inputClass}
                            value={convertStart}
                            onChange={(e) => setConvertStart(e.target.value)}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>End time</label>
                          <input
                            type="time"
                            className={inputClass}
                            value={convertEnd}
                            onChange={(e) => setConvertEnd(e.target.value)}
                          />
                        </div>
                      </div>
                      <div>
                        <label className={labelClass}>Quoted amount (optional)</label>
                        <input
                          type="number"
                          min={1}
                          className={inputClass}
                          value={convertAmount}
                          onChange={(e) => setConvertAmount(e.target.value)}
                          placeholder="Uses budget / venue base price"
                        />
                      </div>
                      <div>
                        <label className={labelClass}>Initial booking status</label>
                        <select
                          className={inputClass}
                          value={convertStatus}
                          onChange={(e) =>
                            setConvertStatus(
                              e.target.value as
                                | 'INQUIRY'
                                | 'PENDING_OWNER_APPROVAL'
                                | 'CONFIRMED',
                            )
                          }
                        >
                          <option value="PENDING_OWNER_APPROVAL">
                            Pending venue approval
                          </option>
                          <option value="INQUIRY">Inquiry</option>
                          <option value="CONFIRMED">Confirmed</option>
                        </select>
                      </div>
                      <div>
                        <label className={labelClass}>Special requests</label>
                        <textarea
                          className={inputClass}
                          rows={2}
                          value={convertSpecial}
                          onChange={(e) => setConvertSpecial(e.target.value)}
                          placeholder="Visible to venue on the booking"
                        />
                      </div>
                      <div>
                        <label className={labelClass}>Internal notes</label>
                        <textarea
                          className={inputClass}
                          rows={2}
                          value={convertNotes}
                          onChange={(e) => setConvertNotes(e.target.value)}
                          placeholder="Staff-only notes on the booking"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={busy || !convertRecId || !convertDate || !convertGuests}
                        className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Book
                      </button>
                    </form>
                  ) : (
                    <p className="mt-3 text-sm text-slate-500">
                      Claim this lead to book on behalf of the customer.
                    </p>
                  )}
                </div>
              </div>
            </section>
          </>
        ) : null}
      </div>
      {lead ? (
        <LeadWhatsAppDialog
          lead={lead}
          open={whatsAppMode}
          onClose={() => setWhatsAppMode(null)}
          onSent={() => void load()}
        />
      ) : null}
    </AppWorkspaceShell>
  );
}
