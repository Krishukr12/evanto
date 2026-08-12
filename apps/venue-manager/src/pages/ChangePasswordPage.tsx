import { useState } from 'react';
import toast from 'react-hot-toast';
import { KeyRound } from 'lucide-react';
import { useAuth } from '@/lib/auth';

export function ChangePasswordPage() {
  const { changePassword, loading, user } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return (
      <div className="flex min-h-full items-center justify-center bg-[hsl(var(--ws-canvas))] text-sm text-[hsl(var(--ws-ink-muted))]">
        Loading…
      </div>
    );
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error('New passwords do not match');
      return;
    }
    setSubmitting(true);
    try {
      await changePassword(currentPassword, newPassword);
      toast.success('Password updated');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update password');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-full items-center justify-center bg-[hsl(var(--ws-canvas))] p-6">
      <div className="w-full max-w-md rounded-2xl border border-[hsl(var(--ws-surface-muted))] bg-white p-8 shadow-[var(--ws-shadow)]">
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-[hsl(var(--ws-accent) / 0.2)] text-[hsl(var(--ws-primary))]">
          <KeyRound className="h-6 w-6" />
        </div>
        <p className="ws-eyebrow">Security</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[hsl(var(--ws-ink))]">
          Change your password
        </h1>
        <p className="mt-2 text-sm text-[hsl(var(--ws-ink-muted))]">
          {user?.mustChangePassword
            ? 'You signed in with a temporary password. Set a new password to continue.'
            : 'Choose a new password for your account.'}
        </p>

        <form onSubmit={(e) => void onSubmit(e)} className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[hsl(var(--ws-ink))]">
              Current password
            </label>
            <input
              type="password"
              autoComplete="current-password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="h-11 w-full rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-[hsl(var(--ws-canvas))] px-3.5 text-sm outline-none transition focus:border-[hsl(var(--ws-mist))] focus:bg-white focus:ring-4 focus:ring-[hsl(var(--ws-accent) / 0.25)]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[hsl(var(--ws-ink))]">
              New password
            </label>
            <input
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="h-11 w-full rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-[hsl(var(--ws-canvas))] px-3.5 text-sm outline-none transition focus:border-[hsl(var(--ws-mist))] focus:bg-white focus:ring-4 focus:ring-[hsl(var(--ws-accent) / 0.25)]"
            />
            <p className="mt-1 text-xs text-[hsl(var(--ws-ink-muted))]">
              At least 8 characters, one uppercase letter, and one number.
            </p>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[hsl(var(--ws-ink))]">
              Confirm new password
            </label>
            <input
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="h-11 w-full rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-[hsl(var(--ws-canvas))] px-3.5 text-sm outline-none transition focus:border-[hsl(var(--ws-mist))] focus:bg-white focus:ring-4 focus:ring-[hsl(var(--ws-accent) / 0.25)]"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-[hsl(var(--ws-primary))] text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
          >
            {submitting ? 'Saving…' : 'Update password'}
          </button>
        </form>
      </div>
    </div>
  );
}
