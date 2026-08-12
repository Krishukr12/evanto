import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Loader2, MessageCircle, RefreshCw, Unplug } from 'lucide-react';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import {
  fetchAdminSettings,
  fetchWhatsAppStatus,
  logoutWhatsApp,
  reconnectWhatsApp,
  updateAdminSetting,
  type WhatsAppLinkStatus,
} from '@/lib/admin';

type SettingRow = { id: string; key: string; value: string; type: string };

function statusLabel(status: WhatsAppLinkStatus['status'] | undefined) {
  switch (status) {
    case 'connected':
      return 'Connected';
    case 'qr':
      return 'Waiting for scan';
    case 'connecting':
      return 'Connecting…';
    case 'disconnected':
      return 'Disconnected';
    case 'error':
      return 'Error';
    case 'disabled':
      return 'Disabled';
    default:
      return 'Unknown';
  }
}

function statusTone(status: WhatsAppLinkStatus['status'] | undefined) {
  switch (status) {
    case 'connected':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'qr':
    case 'connecting':
      return 'bg-amber-50 text-amber-900 border-amber-200';
    case 'error':
      return 'bg-red-50 text-red-800 border-red-200';
    default:
      return 'bg-slate-50 text-slate-700 border-slate-200';
  }
}

export function SettingsPage() {
  const { user, logout } = useAuth();
  const [items, setItems] = useState<SettingRow[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [savedKey, setSavedKey] = useState<string | null>(null);

  const [wa, setWa] = useState<WhatsAppLinkStatus | null>(null);
  const [waLoading, setWaLoading] = useState(true);
  const [waError, setWaError] = useState<string | null>(null);
  const [waBusy, setWaBusy] = useState<'reconnect' | 'logout' | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await fetchAdminSettings();
      setItems(rows);
      setDrafts(Object.fromEntries(rows.map((r) => [r.key, r.value])));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load settings');
    } finally {
      setLoading(false);
    }
  };

  const loadWhatsApp = useCallback(async (silent = false) => {
    if (!silent) setWaLoading(true);
    try {
      const status = await fetchWhatsAppStatus();
      setWa(status);
      setWaError(null);
    } catch (err) {
      setWaError(err instanceof Error ? err.message : 'Failed to load WhatsApp status');
    } finally {
      if (!silent) setWaLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    void loadWhatsApp();
  }, [loadWhatsApp]);

  // Poll while waiting for QR scan / connecting / recovering from error
  useEffect(() => {
    if (
      !wa ||
      wa.status === 'connected' ||
      wa.status === 'disabled' ||
      (wa.enabled === false)
    ) {
      return;
    }
    const id = window.setInterval(() => {
      void loadWhatsApp(true);
    }, 2500);
    return () => window.clearInterval(id);
  }, [wa?.status, wa?.enabled, loadWhatsApp]);

  const save = async (row: SettingRow) => {
    setBusyKey(row.key);
    setSavedKey(null);
    setError(null);
    try {
      await updateAdminSetting(row.key, drafts[row.key] ?? row.value, row.type || 'string');
      setSavedKey(row.key);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save setting');
    } finally {
      setBusyKey(null);
    }
  };

  const onReconnect = async () => {
    setWaBusy('reconnect');
    setWaError(null);
    try {
      const status = await reconnectWhatsApp();
      setWa(status);
    } catch (err) {
      setWaError(err instanceof Error ? err.message : 'Failed to reconnect WhatsApp');
    } finally {
      setWaBusy(null);
    }
  };

  const onLogout = async () => {
    if (
      !window.confirm(
        'Disconnect this WhatsApp and clear the session? You will need to scan a new QR to send notifications again.',
      )
    ) {
      return;
    }
    setWaBusy('logout');
    setWaError(null);
    try {
      const status = await logoutWhatsApp();
      setWa(status);
    } catch (err) {
      setWaError(err instanceof Error ? err.message : 'Failed to logout WhatsApp');
    } finally {
      setWaBusy(null);
    }
  };

  if (!user) return null;
  const chrome = workspaceTitleForRole(String(user.role));
  const qrSrc = wa?.qrPngBase64 ? `data:image/png;base64,${wa.qrPngBase64}` : null;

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
              Platform settings
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              System config, taxes, and the WhatsApp number used for all outbound notifications.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              void load();
              void loadWhatsApp();
            }}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </div>

        {/* WhatsApp link — singleton session for all notifications */}
        <section className="sa-card overflow-hidden">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800">
                <MessageCircle className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">WhatsApp notifications</h2>
                <p className="mt-0.5 max-w-xl text-xs text-slate-500">
                  Link one WhatsApp account. Every Evanto notification (leads, bookings, payments,
                  recommendations) is sent from this number only.
                </p>
              </div>
            </div>
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold ${statusTone(wa?.status)}`}
            >
              {waLoading && !wa ? 'Loading…' : statusLabel(wa?.status)}
            </span>
          </div>

          <div className="grid gap-6 px-5 py-5 lg:grid-cols-[220px_1fr]">
            <div className="flex flex-col items-center justify-center">
              {waLoading && !wa ? (
                <div className="flex h-[200px] w-[200px] items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50">
                  <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
                </div>
              ) : wa?.status === 'connected' ? (
                <div className="flex h-[200px] w-[200px] flex-col items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 text-center">
                  <CheckCircle2 className="h-10 w-10 text-emerald-600" />
                  <p className="text-sm font-semibold text-emerald-900">Linked</p>
                  <p className="px-3 text-xs text-emerald-800">
                    +{wa.phoneNumber || 'connected'}
                  </p>
                </div>
              ) : qrSrc ? (
                <img
                  src={qrSrc}
                  alt="WhatsApp QR code"
                  className="h-[200px] w-[200px] rounded-2xl border border-slate-200 bg-white p-2 shadow-sm"
                />
              ) : (
                <div className="flex h-[200px] w-[200px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 text-center">
                  <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
                  <p className="text-xs text-slate-500">
                    Generating QR… click Refresh QR if it doesn’t appear.
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-4">
              {waError ? <p className="text-sm text-red-600">{waError}</p> : null}

              {wa?.enabled === false ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
                  <p className="font-semibold">Notifications disabled</p>
                  <p className="mt-1 text-xs text-amber-900/80">
                    Set <code className="rounded bg-amber-100 px-1">NOTIFICATION_ENABLED=true</code>{' '}
                    in the API <code className="rounded bg-amber-100 px-1">.env</code> and restart
                    the API.
                  </p>
                </div>
              ) : wa?.status === 'connected' ? (
                <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 px-4 py-3 text-sm text-emerald-950">
                  <p className="font-semibold">Ready to send</p>
                  <p className="mt-1 text-xs text-emerald-900/80">
                    Notifications will go out from <strong>+{wa.phoneNumber}</strong>. Keep this
                    phone online with WhatsApp linked. New venue enquiries notify Lead Executives
                    and Venue Owners on WhatsApp.
                  </p>
                </div>
              ) : (
                <ol className="list-decimal space-y-1.5 pl-4 text-sm text-slate-700">
                  <li>Open WhatsApp on your phone</li>
                  <li>
                    Go to <strong>Linked Devices</strong> → <strong>Link a Device</strong>
                  </li>
                  <li>Scan the QR on the left</li>
                  <li>This page updates automatically when linked (badge shows Connected)</li>
                </ol>
              )}

              {wa?.status === 'connecting' && !qrSrc ? (
                <p className="text-xs text-amber-800">
                  Still connecting… if no QR appears in ~20s, click <strong>Refresh QR</strong>.
                  Keep only one API process running.
                </p>
              ) : null}

              {wa?.lastError ? (
                <p className="text-xs text-red-600">Last error: {wa.lastError}</p>
              ) : null}

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  disabled={waBusy !== null}
                  onClick={() => void onReconnect()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  {waBusy === 'reconnect' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  Refresh QR
                </button>
                <button
                  type="button"
                  disabled={waBusy !== null || wa?.status === 'disconnected'}
                  onClick={() => void onLogout()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-800 hover:bg-red-100 disabled:opacity-60"
                >
                  {waBusy === 'logout' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Unplug className="h-3.5 w-3.5" />
                  )}
                  Disconnect
                </button>
              </div>

              {wa?.sessionPath ? (
                <p className="text-[11px] text-slate-400">Session: {wa.sessionPath}</p>
              ) : null}
            </div>
          </div>
        </section>

        <section className="sa-card overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">Platform keys</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Taxes (gst_percent), commission, advance payment, and other system config.
            </p>
          </div>
          {loading ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">Loading settings…</p>
          ) : error ? (
            <p className="px-6 py-12 text-center text-sm text-red-600">{error}</p>
          ) : items.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">No settings configured.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {items.map((row) => (
                <div
                  key={row.id}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-[200px] flex-1">
                    <p className="text-sm font-semibold text-slate-900">{row.key}</p>
                    <p className="mt-0.5 text-xs text-slate-500">type: {row.type}</p>
                  </div>
                  <input
                    value={drafts[row.key] ?? ''}
                    onChange={(e) =>
                      setDrafts((prev) => ({ ...prev, [row.key]: e.target.value }))
                    }
                    className="h-10 w-full max-w-md rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-300"
                  />
                  <button
                    type="button"
                    disabled={busyKey === row.key || drafts[row.key] === row.value}
                    onClick={() => void save(row)}
                    className="h-10 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {busyKey === row.key ? 'Saving…' : savedKey === row.key ? 'Saved' : 'Save'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppWorkspaceShell>
  );
}
