import { useAuth } from '@/lib/auth';

export function CustomerProfilePage() {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <p className="ds-eyebrow">Profile</p>
        <h1 className="mt-2 font-display text-3xl text-foreground">Account</h1>
        <p className="ds-body-sm mt-2">
          Signed-in customer details from your Evanto account.
        </p>
      </div>
      <section className="ds-panel p-6">
        <dl className="grid gap-5 text-sm">
          {[
            ['Name', `${user.firstName} ${user.lastName}`],
            ['Email', user.email],
            ['Role', String(user.role)],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="ds-stat-label">{label}</dt>
              <dd className="mt-1 text-foreground">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
