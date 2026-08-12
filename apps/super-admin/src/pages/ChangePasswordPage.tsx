import { useState } from 'react';
import toast from 'react-hot-toast';
import { KeyRound } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { PasswordInput } from '@/components/password-input';

export function ChangePasswordPage() {
  const { changePassword, loading, user } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return (
      <div className="flex min-h-full items-center justify-center bg-slate-50 text-sm text-slate-500">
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

  const fieldClass =
    'h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none transition focus:border-emerald-400 focus:bg-white focus:ring-4 focus:ring-emerald-100';

  return (
    <div className="flex min-h-full items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
          <KeyRound className="h-6 w-6" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-700">
          Security
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
          Change your password
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          {user?.mustChangePassword
            ? 'You signed in with a temporary password. Set a new password to continue.'
            : 'Choose a new password for your account.'}
        </p>

        <form onSubmit={(e) => void onSubmit(e)} className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-800">
              Current password
            </label>
            <PasswordInput
              autoComplete="current-password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              inputClassName={fieldClass}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-800">New password</label>
            <PasswordInput
              autoComplete="new-password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              inputClassName={fieldClass}
            />
            <p className="mt-1 text-xs text-slate-500">
              At least 8 characters, one uppercase letter, and one number.
            </p>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-800">
              Confirm new password
            </label>
            <PasswordInput
              autoComplete="new-password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              inputClassName={fieldClass}
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-emerald-700 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            {submitting ? 'Saving…' : 'Update password'}
          </button>
        </form>
      </div>
    </div>
  );
}
