import { AppWorkspaceShell } from '@/components/workspace-shell';
import { venueManagerNavGroups } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import { Building2 } from 'lucide-react';

export function ModulePlaceholder({ title, phase = 'Phase 4' }: { title: string; phase?: string }) {
  const { user, logout } = useAuth();
  if (!user) return null;

  return (
    <AppWorkspaceShell
      title="Evanto"
      tagline="Venue CRM workspace"
      brandIcon={<Building2 className="h-5 w-5 text-white" />}
      navGroups={venueManagerNavGroups}
      userName={`${user.firstName} ${user.lastName}`}
      userEmail={user.email}
      userInitials={`${user.firstName[0]}${user.lastName[0]}`}
      searchPlaceholder="Search bookings, leads, customers…"
      onLogout={logout}
    >
      <div className="mx-auto max-w-2xl">
        <div className="ws-card px-8 py-14 text-center">
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-blue-600">
            {phase}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-slate-500">
            This CRM module uses the same workspace design as Super Admin. Full workflow connects in{' '}
            {phase}.
          </p>
        </div>
      </div>
    </AppWorkspaceShell>
  );
}
