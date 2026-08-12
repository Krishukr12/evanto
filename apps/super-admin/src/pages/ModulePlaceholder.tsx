import { AppWorkspaceShell } from '@/components/workspace-shell';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';

export function ModulePlaceholder({
  title,
  phase = 'Phase 5',
}: {
  title: string;
  phase?: string;
}) {
  const { user, logout } = useAuth();
  if (!user) return null;

  const chrome = workspaceTitleForRole(String(user.role));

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
      <div className="mx-auto max-w-2xl">
        <div className="sa-card px-8 py-14 text-center">
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-blue-600">{phase}</p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-slate-500">
            This module is scaffolded in the shared workspace shell. Full workflow connects in {phase}.
          </p>
        </div>
      </div>
    </AppWorkspaceShell>
  );
}
