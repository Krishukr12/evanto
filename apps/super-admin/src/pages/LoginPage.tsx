import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Building2 } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { PasswordInput } from '@/components/password-input';

export function LoginPage() {
  const { login, loading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    document.title = 'Sign in — Evanto';
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-full items-center justify-center bg-[hsl(var(--ws-canvas))] text-sm text-[hsl(var(--ws-ink-muted))]">
        Loading…
      </div>
    );
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await login(email, password);
      toast.success('Signed in');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  const fieldClass =
    'h-11 w-full rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-[hsl(var(--ws-canvas))] px-3.5 text-sm outline-none transition focus:border-[hsl(var(--ws-mist))] focus:bg-white focus:ring-4 focus:ring-[hsl(var(--ws-accent) / 0.25)]';

  return (
    <div className="flex min-h-full bg-[hsl(var(--ws-canvas))]">
      <div className="relative hidden w-[42%] overflow-hidden bg-[hsl(var(--ws-primary))] lg:flex lg:flex-col lg:justify-between lg:p-10">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(27,212,136,0.28),transparent_45%),radial-gradient(circle_at_80%_0%,rgba(178,201,197,0.22),transparent_40%)]" />
        <div className="relative">
          <div className="mb-8 flex h-12 w-12 items-center justify-center rounded-2xl bg-[hsl(var(--ws-accent))] text-[hsl(var(--ws-primary))] shadow-lg">
            <Building2 className="h-6 w-6" />
          </div>
          <h1 className="max-w-sm text-3xl font-semibold tracking-tight text-white">
            Evanto Staff Portal
          </h1>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/75">
            Sign in as Super Admin, Sales Executive, or Lead Executive to manage venues, onboarding,
            and concierge operations.
          </p>
        </div>
        <p className="relative text-xs text-white/50">Enterprise venue operations platform</p>
      </div>

      <div className="flex flex-1 items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-[hsl(var(--ws-surface-muted))] bg-white p-8 shadow-[var(--ws-shadow)]">
          <div className="mb-8">
            <p className="ws-eyebrow">Sign in</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[hsl(var(--ws-ink))]">
              Welcome back
            </h2>
            <p className="mt-1 text-sm text-[hsl(var(--ws-ink-muted))]">
              Super Admin, Sales, or Lead Executive credentials.
            </p>
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[hsl(var(--ws-ink))]">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className={fieldClass}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[hsl(var(--ws-ink))]">
                Password
              </label>
              <PasswordInput
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                inputClassName={fieldClass}
              />
            </div>
            <button type="submit" disabled={submitting} className="ws-btn-primary h-11 w-full">
              {submitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
