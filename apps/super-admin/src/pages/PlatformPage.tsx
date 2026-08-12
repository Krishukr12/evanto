import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  CheckCircle2,
  Loader2,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import {
  fetchPlatformHealth,
  fetchPlatformAlertSettings,
  savePlatformAlertSettings,
  runPlatformCron,
  drainFailedQueueJobs,
  type HealthLevel,
  type PlatformHealthSnapshot,
  type PlatformAlertSettings,
} from '@/lib/admin';

function statusTone(status: HealthLevel | string | undefined) {
  switch (status) {
    case 'healthy':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'warning':
      return 'bg-amber-50 text-amber-900 border-amber-200';
    case 'error':
    case 'failed':
    case 'critical':
      return 'bg-red-50 text-red-800 border-red-200';
    default:
      return 'bg-slate-50 text-slate-700 border-slate-200';
  }
}

function statusLabel(status: HealthLevel | string | undefined) {
  switch (status) {
    case 'healthy':
      return 'Healthy';
    case 'warning':
      return 'Warning';
    case 'error':
    case 'failed':
      return 'Error';
    case 'running':
      return 'Running';
    case 'disabled':
      return 'Disabled';
    case 'never_run':
      return 'Never run';
    case 'idle':
      return 'Idle';
    default:
      return status ? String(status) : 'Unknown';
  }
}

function formatTime(iso: string | null | undefined) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return iso;
  }
}

function formatDuration(ms: number | null | undefined) {
  if (ms == null) return '—';
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(1)} sec`;
}

function OverallIcon({ overall }: { overall: HealthLevel }) {
  if (overall === 'healthy') {
    return <CheckCircle2 className="h-6 w-6 text-emerald-600" />;
  }
  if (overall === 'warning') {
    return <AlertTriangle className="h-6 w-6 text-amber-600" />;
  }
  return <XCircle className="h-6 w-6 text-red-600" />;
}

function overallBannerTone(overall: HealthLevel) {
  if (overall === 'healthy') return 'border-emerald-200 bg-emerald-50';
  if (overall === 'warning') return 'border-amber-200 bg-amber-50';
  return 'border-red-200 bg-red-50';
}

function str(v: unknown, fallback = '—') {
  if (v == null || v === '') return fallback;
  return String(v);
}

function asIso(v: unknown): string | null {
  if (typeof v !== 'string' || !v) return null;
  return v;
}

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="sa-card scroll-mt-6 overflow-hidden">
      <div className="border-b border-slate-100 px-5 py-4">
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
      </div>
      <div className="px-5 py-4">{children}</div>
    </section>
  );
}

function DetailGrid({ items }: { items: Array<{ label: string; value: string }> }) {
  return (
    <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <div key={item.label}>
          <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
            {item.label}
          </dt>
          <dd className="mt-1 text-sm text-slate-800 break-words">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function PlatformPage() {
  const { user, logout } = useAuth();
  const [data, setData] = useState<PlatformHealthSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cronBusy, setCronBusy] = useState<string | null>(null);
  const [drainingJobs, setDrainingJobs] = useState(false);

  // Alert settings state
  const [alertSettings, setAlertSettings] = useState<PlatformAlertSettings>({ email: '', enabled: false });
  const [alertLoading, setAlertLoading] = useState(true);
  const [alertSaving, setAlertSaving] = useState(false);
  const [alertSaved, setAlertSaved] = useState(false);
  const [alertError, setAlertError] = useState<string | null>(null);
  const alertEmailRef = useRef<HTMLInputElement>(null);
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const snapshot = await fetchPlatformHealth();
      setData(snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load platform health');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => {
      void load(true);
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    fetchPlatformAlertSettings()
      .then((s) => setAlertSettings(s))
      .catch(() => {})
      .finally(() => setAlertLoading(false));
  }, []);

  const saveAlertSettings = async (patch: Partial<PlatformAlertSettings>) => {
    const previous = alertSettings;
    const next = { ...alertSettings, ...patch };
    setAlertSettings(next);
    setAlertSaving(true);
    setAlertSaved(false);
    setAlertError(null);
    try {
      const saved = await savePlatformAlertSettings(next);
      // Trust server response so UI never drifts from DB
      setAlertSettings(saved);
      setAlertSaved(true);
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
      savedTimerRef.current = setTimeout(() => setAlertSaved(false), 3000);
    } catch (err) {
      // Revert optimistic UI if save failed
      setAlertSettings(previous);
      setAlertError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setAlertSaving(false);
    }
  };

  const clearFailedJobs = async () => {
    setDrainingJobs(true);
    setError(null);
    try {
      await drainFailedQueueJobs();
      await load(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to drain failed jobs');
    } finally {
      setDrainingJobs(false);
    }
  };

  const retryCron = async (id: string) => {
    setCronBusy(id);
    setError(null);
    try {
      await runPlatformCron(id);
      await load(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to run cron');
    } finally {
      setCronBusy(null);
    }
  };

  if (!user) return null;
  const chrome = workspaceTitleForRole(String(user.role));

  const email = data?.sections.email ?? {};
  const whatsapp = data?.sections.whatsapp ?? {};
  const payment = data?.sections.payment ?? {};
  const workersSection = data?.sections.workers ?? {};
  const database = data?.sections.database ?? {};
  const redis = data?.sections.redis ?? {};
  const storage = data?.sections.storage ?? {};
  const notifications = data?.sections.notifications ?? {};
  const workers = (workersSection.workers as Array<Record<string, unknown>> | undefined) ?? [];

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
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">
              Settings
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              Platform
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Live operational health of critical Evanto services. Auto-refreshes every 30 seconds.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Refresh
          </button>
        </div>

        {/* ── Alert Settings Card ── */}
        <section className="sa-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div className="flex items-center gap-2">
              {alertSettings.enabled
                ? <Bell className="h-4 w-4 text-blue-600" />
                : <BellOff className="h-4 w-4 text-slate-400" />}
              <h2 className="text-sm font-semibold text-slate-900">Platform Alert Emails</h2>
              {alertSaved && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="h-3 w-3" /> Saved
                </span>
              )}
            </div>
            {/* Toggle */}
            {!alertLoading && (
              <button
                type="button"
                disabled={alertSaving}
                onClick={() => void saveAlertSettings({ enabled: !alertSettings.enabled })}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none disabled:opacity-60 ${
                  alertSettings.enabled ? 'bg-blue-600' : 'bg-slate-300'
                }`}
                role="switch"
                aria-checked={alertSettings.enabled}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition-transform duration-200 ${
                    alertSettings.enabled ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            )}
          </div>
          <div className="px-5 py-4">
            {alertLoading ? (
              <div className="flex items-center gap-2 text-sm text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading…
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-slate-500">
                  {alertSettings.enabled
                    ? 'Alert emails are ON. You will only get email when a service goes critical (real failures) — not for expected local warnings like missing Razorpay keys. 15-minute cooldown per issue.'
                    : 'Alert emails are OFF. Flip this toggle on to receive email when platform services fail.'}
                </p>
                <div className="flex flex-wrap items-end gap-3">
                  <div className="min-w-0 flex-1">
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Recipient Email(s)
                      <span className="ml-1 font-normal text-slate-400">(comma-separated for multiple)</span>
                    </label>
                    <input
                      ref={alertEmailRef}
                      type="text"
                      value={alertSettings.email}
                      onChange={(e) => setAlertSettings((s) => ({ ...s, email: e.target.value }))}
                      placeholder="dev@yourcompany.com, tech@yourcompany.com"
                      disabled={alertSaving}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:opacity-60"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={alertSaving || !alertSettings.email.trim()}
                    onClick={() => void saveAlertSettings({})}
                    className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {alertSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    Save
                  </button>
                </div>
                {alertError && (
                  <p className="text-xs text-red-600">{alertError}</p>
                )}
                {alertSettings.enabled && !alertSettings.email.trim() && (
                  <p className="text-xs text-amber-600">
                    ⚠ Alerts are enabled but no email address is set — no emails will be sent.
                  </p>
                )}
              </div>
            )}
          </div>
        </section>

        {error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        ) : null}

        {loading && !data ? (
          <div className="flex items-center justify-center gap-2 py-20 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin" />
            Checking platform health…
          </div>
        ) : data ? (
          <>
            {/* Overall health */}
            <section
              className={`sa-card overflow-hidden border ${overallBannerTone(data.overall)}`}
            >
              <div className="flex flex-wrap items-center gap-4 px-5 py-5">
                <OverallIcon overall={data.overall} />
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg font-semibold text-slate-900">{data.overallLabel}</h2>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Last checked {formatTime(data.checkedAt)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 text-sm">
                  <div className="rounded-lg border border-emerald-200 bg-white/70 px-3 py-2">
                    <div className="text-xs text-slate-500">Healthy</div>
                    <div className="font-semibold text-emerald-800">{data.counts.healthy}</div>
                  </div>
                  <div className="rounded-lg border border-amber-200 bg-white/70 px-3 py-2">
                    <div className="text-xs text-slate-500">Warnings</div>
                    <div className="font-semibold text-amber-800">{data.counts.warning}</div>
                  </div>
                  <div className="rounded-lg border border-red-200 bg-white/70 px-3 py-2">
                    <div className="text-xs text-slate-500">Critical</div>
                    <div className="font-semibold text-red-800">{data.counts.critical}</div>
                  </div>
                </div>
              </div>
            </section>

            {/* Attention Required */}
            <Section id="attention" title="Attention Required">
              {data.attention.length === 0 ? (
                <div className="flex items-center gap-2 text-sm text-emerald-800">
                  <CheckCircle2 className="h-4 w-4" />
                  No platform issues detected.
                </div>
              ) : (
                <ul className="space-y-3">
                  {data.attention.map((item) => (
                    <li
                      key={item.id}
                      className={`flex flex-wrap items-start justify-between gap-3 rounded-xl border px-4 py-3 ${
                        item.severity === 'critical'
                          ? 'border-red-200 bg-red-50'
                          : 'border-amber-200 bg-amber-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${statusTone(
                              item.severity === 'critical' ? 'error' : 'warning',
                            )}`}
                          >
                            {item.severity === 'critical' ? 'Critical' : 'Warning'}
                          </span>
                          <span className="font-medium text-slate-900">{item.serviceName}</span>
                        </div>
                        <p className="mt-1 text-sm text-slate-700">{item.message}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          Detected {formatTime(item.detectedAt)}
                        </p>
                      </div>
                      <a
                        href={`#${item.sectionId}`}
                        className="shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Open section
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </Section>

            {/* Service cards */}
            <Section id="services" title="Service Status">
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {data.services.map((service) => (
                  <a
                    key={service.id}
                    href={`#${service.id === 'queues' ? 'queues' : service.id === 'crons' ? 'crons' : service.id}`}
                    className="block rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300 hover:shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">{service.name}</h3>
                      <span
                        className={`inline-flex shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium ${statusTone(
                          service.status,
                        )}`}
                      >
                        {statusLabel(service.status)}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-slate-600 line-clamp-2">{service.message}</p>
                    <div className="mt-3 space-y-1 text-xs text-slate-500">
                      <div>Last checked: {formatTime(service.lastChecked)}</div>
                      <div>Last success: {formatTime(service.lastSuccess)}</div>
                    </div>
                  </a>
                ))}
              </div>
            </Section>

            {/* Cron Jobs */}
            <Section id="crons" title="Cron Jobs">
              <div className="space-y-3">
                {data.crons.map((cron) => {
                  const level =
                    cron.health ||
                    (cron.status === 'failed'
                      ? 'error'
                      : cron.status === 'disabled'
                        ? 'warning'
                        : 'healthy');
                  return (
                    <div
                      key={cron.id}
                      className={`rounded-xl border px-4 py-3 ${
                        level === 'error'
                          ? 'border-red-200 bg-red-50/50'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-slate-900">{cron.name}</h3>
                            <span
                              className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${statusTone(
                                level,
                              )}`}
                            >
                              {statusLabel(cron.status)}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-500">{cron.description}</p>
                          <div className="mt-2 grid gap-1 text-xs text-slate-600 sm:grid-cols-2 lg:grid-cols-4">
                            <div>Schedule: {cron.schedule} ({cron.timezone})</div>
                            <div>Last run: {formatTime(cron.lastRun)}</div>
                            <div>Next run: {formatTime(cron.nextRun)}</div>
                            <div>Duration: {formatDuration(cron.durationMs)}</div>
                          </div>
                          {cron.lastError ? (
                            <p className="mt-2 text-sm text-red-700">Reason: {cron.lastError}</p>
                          ) : null}
                        </div>
                        {cron.enabled ? (
                          <button
                            type="button"
                            disabled={cronBusy === cron.id}
                            onClick={() => void retryCron(cron.id)}
                            className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                          >
                            {cronBusy === cron.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : null}
                            {cron.status === 'failed' ? 'Retry' : 'Run now'}
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Section>

            {/* Queues */}
            <Section id="queues" title="Queue Status">
              {data.queues.some((q) => q.failed > 0) && (
                <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
                  <p className="text-sm text-amber-800">
                    There are failed jobs in one or more queues. Clear them to resolve the warnings.
                  </p>
                  <button
                    type="button"
                    onClick={() => void clearFailedJobs()}
                    disabled={drainingJobs}
                    className="inline-flex shrink-0 h-9 items-center gap-2 rounded-lg border border-amber-300 bg-white px-3 text-xs font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                  >
                    {drainingJobs ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                    Clear Failed Jobs
                  </button>
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                {data.queues.map((queue) => (
                  <div
                    key={queue.id}
                    className={`rounded-xl border p-4 ${
                      queue.status === 'error'
                        ? 'border-red-200 bg-red-50/50'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">{queue.name}</h3>
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${statusTone(
                          queue.status,
                        )}`}
                      >
                        {queue.status === 'error' ? 'Attention Required' : 'Healthy'}
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-sm text-slate-700">
                      <div>Waiting: {queue.waiting}</div>
                      <div>Processing: {queue.active}</div>
                      <div>Failed: {queue.failed}</div>
                      <div>Completed: {queue.completed}</div>
                    </div>
                    <p className="mt-2 text-xs text-slate-500">{queue.message}</p>
                  </div>
                ))}
              </div>
            </Section>

            <Section id="email" title="Email Service">
              <DetailGrid
                items={[
                  {
                    label: 'SMTP Status',
                    value: `${statusLabel(str(email.smtpStatus, 'unknown'))} — ${str(email.smtpMessage)}`,
                  },
                  { label: 'Last Email Sent', value: formatTime(asIso(email.lastEmailSent)) },
                  {
                    label: 'Last Failed Email',
                    value: formatTime(asIso(email.lastFailedEmail)),
                  },
                  { label: 'Failure Reason', value: str(email.lastFailureReason) },
                  { label: 'Pending Emails', value: str(email.pendingEmails, '0') },
                  { label: 'Failed Emails', value: str(email.failedEmails, '0') },
                ]}
              />
            </Section>

            <Section id="whatsapp" title="WhatsApp Service">
              <DetailGrid
                items={[
                  {
                    label: 'API Status',
                    value: `${statusLabel(str(whatsapp.apiStatus, 'unknown'))} — ${str(whatsapp.apiMessage)}`,
                  },
                  { label: 'Phone Status', value: str(whatsapp.phoneStatus) },
                  { label: 'Phone Number', value: str(whatsapp.phoneNumber) },
                  { label: 'Provider', value: str(whatsapp.provider) },
                  {
                    label: 'Last Message Sent',
                    value: formatTime(asIso(whatsapp.lastMessageSent)),
                  },
                  {
                    label: 'Last Failed Message',
                    value: formatTime(asIso(whatsapp.lastFailedMessage)),
                  },
                  { label: 'Failure Reason', value: str(whatsapp.lastFailedReason) },
                  { label: 'Pending Messages', value: str(whatsapp.pendingMessages, '0') },
                  { label: 'Failed Messages', value: str(whatsapp.failedMessages, '0') },
                ]}
              />
            </Section>

            <Section id="razorpay" title="Payment Gateway">
              <DetailGrid
                items={[
                  {
                    label: 'Razorpay Connection',
                    value: `${statusLabel(str(payment.connection, 'unknown'))} — ${str(payment.connectionMessage)}`,
                  },
                  { label: 'Webhook Status', value: str(payment.webhookStatus) },
                  {
                    label: 'Last Payment Received',
                    value: formatTime(asIso(payment.lastPaymentReceived)),
                  },
                  { label: 'Last Payment #', value: str(payment.lastPaymentNumber) },
                  {
                    label: 'Last Failed Payment',
                    value: formatTime(asIso(payment.lastFailedPayment)),
                  },
                  { label: 'Failure Reason', value: str(payment.lastFailedReason) },
                  { label: 'Last Webhook Event', value: str(payment.lastWebhookEvent) },
                ]}
              />
            </Section>

            <Section id="workers" title="Background Workers">
              {workers.length === 0 ? (
                <p className="text-sm text-slate-500">No worker data available.</p>
              ) : (
                <div className="space-y-3">
                  {workers.map((w) => (
                    <div
                      key={str(w.id)}
                      className={`rounded-xl border px-4 py-3 ${
                        w.status === 'error'
                          ? 'border-red-200 bg-red-50/50'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">{str(w.name)}</h3>
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${statusTone(
                            str(w.status),
                          )}`}
                        >
                          {statusLabel(str(w.status))}
                        </span>
                      </div>
                      <div className="mt-2 grid gap-1 text-xs text-slate-600 sm:grid-cols-2 lg:grid-cols-4">
                        <div>Current job: {str(w.currentJob)}</div>
                        <div>Restart count: {str(w.restartCount, '0')}</div>
                        <div>Last heartbeat: {formatTime(asIso(w.lastHeartbeat))}</div>
                        <div>{str(w.message)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Section>

            <Section id="database" title="Database">
              <DetailGrid
                items={[
                  {
                    label: 'Database Status',
                    value: statusLabel(str(database.status, 'unknown')),
                  },
                  {
                    label: 'Connection Status',
                    value: database.connected ? 'Connected' : 'Disconnected',
                  },
                  {
                    label: 'Response Time',
                    value:
                      database.responseTimeMs != null
                        ? `${database.responseTimeMs} ms`
                        : '—',
                  },
                  { label: 'Message', value: str(database.message) },
                ]}
              />
            </Section>

            <Section id="redis" title="Redis">
              <DetailGrid
                items={[
                  { label: 'Redis Status', value: statusLabel(str(redis.status, 'unknown')) },
                  {
                    label: 'Connected',
                    value: redis.connected ? 'Connected' : 'Disconnected',
                  },
                  { label: 'Memory Usage', value: str(redis.memoryUsed) },
                  { label: 'Memory Peak', value: str(redis.memoryPeak) },
                  {
                    label: 'Latency',
                    value: redis.latencyMs != null ? `${redis.latencyMs} ms` : '—',
                  },
                  {
                    label: 'Queue Connection',
                    value: redis.queueConnection ? 'Ready' : 'Not ready',
                  },
                  { label: 'Message', value: str(redis.message) },
                ]}
              />
            </Section>

            <Section id="storage" title="File Storage">
              <DetailGrid
                items={[
                  {
                    label: 'Storage Status',
                    value: statusLabel(str(storage.status, 'unknown')),
                  },
                  { label: 'Mode', value: str(storage.mode) },
                  { label: 'Available Space', value: str(storage.availableSpace) },
                  {
                    label: 'Upload Status',
                    value: statusLabel(str(storage.uploadStatus, 'unknown')),
                  },
                  { label: 'Last Upload', value: formatTime(asIso(storage.lastUpload)) },
                  {
                    label: 'Last Failed Upload',
                    value: formatTime(asIso(storage.lastFailedUpload)),
                  },
                  { label: 'Failure Reason', value: str(storage.lastFailedReason) },
                  { label: 'Message', value: str(storage.message) },
                ]}
              />
            </Section>

            <Section id="notifications" title="Notifications">
              <DetailGrid
                items={[
                  {
                    label: 'Service Status',
                    value: statusLabel(str(notifications.status, 'unknown')),
                  },
                  { label: 'Pending Notifications', value: str(notifications.pending, '0') },
                  { label: 'Failed Notifications', value: str(notifications.failed, '0') },
                  {
                    label: 'Last Notification Sent',
                    value: formatTime(asIso(notifications.lastNotificationSent)),
                  },
                  { label: 'Message', value: str(notifications.message) },
                ]}
              />
            </Section>
          </>
        ) : null}
      </div>
    </AppWorkspaceShell>
  );
}
