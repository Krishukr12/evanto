import * as React from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  Bell,
  Building2,
  ChevronDown,
  Command,
  Lock,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
} from 'lucide-react';
import { cn } from '../lib/utils';

export interface WorkspaceNavItem {
  label: string;
  /** Required unless this item is a collapsible parent with `children`. */
  href?: string;
  icon: LucideIcon;
  /** Nested links shown when this item is expanded. */
  children?: WorkspaceNavItem[];
  /** SaaS feature key used by owner apps for lock UI (optional). */
  featureKey?: string;
  /** When true, show lock affordance (still navigable for upgrade screens). */
  locked?: boolean;
  /** Optional count shown as text beside the label (hidden when 0 / undefined). */
  badge?: string | number;
}

export interface WorkspaceNavGroup {
  label: string;
  items: WorkspaceNavItem[];
}

export interface WorkspaceShellProps {
  title?: string;
  tagline?: string;
  brandIcon?: React.ReactNode;
  navGroups: WorkspaceNavGroup[];
  userName: string;
  userEmail: string;
  userInitials: string;
  searchPlaceholder?: string;
  pathname: string;
  onLogout?: () => void | Promise<void>;
  /** Unread notification count — badge hidden when 0 / undefined (used by default bell link) */
  unreadCount?: number;
  /** Link target for the default bell button (e.g. /notifications) */
  notificationsHref?: string;
  /** Replace the default bell link (e.g. notification dropdown) */
  notificationsSlot?: React.ReactNode;
  /** Left of search — e.g. venue / workspace scope switcher */
  headerLeading?: React.ReactNode;
  /** When set, header search + ⌘K open this handler (command palette) */
  onSearchOpen?: () => void;
  children: React.ReactNode;
  /** Injected router Link (react-router / custom) */
  LinkComponent: React.ComponentType<{
    to: string;
    className?: string;
    title?: string;
    children: React.ReactNode;
  }>;
}

function collectNavHrefs(groups: WorkspaceNavGroup[]): string[] {
  const hrefs: string[] = [];
  const walk = (items: WorkspaceNavItem[]) => {
    for (const item of items) {
      if (item.href) hrefs.push(item.href);
      if (item.children?.length) walk(item.children);
    }
  };
  for (const group of groups) walk(group.items);
  return hrefs;
}

/**
 * Exact match, or prefix match — but only if no other nav href is a longer
 * matching prefix (so /lead-portal does not stay active on /lead-portal/leads).
 */
function isActivePath(pathname: string, href: string, allHrefs: string[] = []) {
  if (href === '/') return pathname === '/';
  const matches = pathname === href || pathname.startsWith(`${href}/`);
  if (!matches) return false;
  const hasMoreSpecific = allHrefs.some(
    (other) =>
      other !== href &&
      other.length > href.length &&
      (other === href || other.startsWith(`${href}/`)) &&
      (pathname === other || pathname.startsWith(`${other}/`)),
  );
  return !hasMoreSpecific;
}

function itemOrChildActive(
  pathname: string,
  item: WorkspaceNavItem,
  allHrefs: string[] = [],
): boolean {
  if (item.href && isActivePath(pathname, item.href, allHrefs)) return true;
  return Boolean(
    item.children?.some((child) => itemOrChildActive(pathname, child, allHrefs)),
  );
}

const COLLAPSE_KEY = 'vm_ws_sidebar_collapsed';
const NAV_EXPAND_KEY = 'vm_ws_nav_expanded';

function loadExpandedKeys(): Record<string, boolean> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(NAV_EXPAND_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, boolean>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveExpandedKeys(keys: Record<string, boolean>) {
  try {
    window.localStorage.setItem(NAV_EXPAND_KEY, JSON.stringify(keys));
  } catch {
    /* ignore */
  }
}

export function WorkspaceShell({
  title = 'Evanto',
  tagline = 'Workspace',
  brandIcon,
  navGroups,
  userName,
  userEmail,
  userInitials,
  searchPlaceholder = 'Search…',
  pathname,
  onLogout,
  unreadCount,
  notificationsHref = '/notifications',
  notificationsSlot,
  headerLeading,
  onSearchOpen,
  children,
  LinkComponent,
}: WorkspaceShellProps) {
  const [collapsed, setCollapsed] = React.useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(COLLAPSE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [expandedKeys, setExpandedKeys] = React.useState<Record<string, boolean>>(loadExpandedKeys);
  const searchRef = React.useRef<HTMLInputElement>(null);
  const prevPathnameRef = React.useRef<string | null>(null);
  const allNavHrefs = React.useMemo(() => collectNavHrefs(navGroups), [navGroups]);

  React.useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Expand parent sections when navigating into a child route.
  // Do not re-force open on unrelated re-renders so the user can collapse freely.
  React.useEffect(() => {
    const pathChanged = prevPathnameRef.current !== pathname;
    prevPathnameRef.current = pathname;
    if (!pathChanged) return;

    setExpandedKeys((prev) => {
      const next: Record<string, boolean> = { ...prev };
      let changed = false;
      for (const group of navGroups) {
        for (const item of group.items) {
          if (!item.children?.length) continue;
          const key = `${group.label}:${item.label}`;
          if (itemOrChildActive(pathname, item, allNavHrefs) && next[key] !== true) {
            next[key] = true;
            changed = true;
          }
        }
      }
      if (!changed) return prev;
      saveExpandedKeys(next);
      return next;
    });
  }, [pathname, navGroups, allNavHrefs]);

  React.useEffect(() => {
    if (!onSearchOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onSearchOpen();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onSearchOpen]);

  const toggleCollapsed = () => {
    setCollapsed((v) => {
      const next = !v;
      try {
        window.localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0');
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const isSectionOpen = (key: string, item: WorkspaceNavItem) => {
    if (Object.prototype.hasOwnProperty.call(expandedKeys, key)) {
      return Boolean(expandedKeys[key]);
    }
    // Default: keep nav trees open so all dashboard links stay visible
    return true;
  };

  const toggleExpanded = (key: string, item: WorkspaceNavItem) => {
    setExpandedKeys((prev) => {
      const currentlyOpen = Object.prototype.hasOwnProperty.call(prev, key)
        ? Boolean(prev[key])
        : true;
      const next = { ...prev, [key]: !currentlyOpen };
      saveExpandedKeys(next);
      return next;
    });
  };

  const sidebarWidth = collapsed ? 'w-[80px]' : 'w-[268px]';
  const Link = LinkComponent;

  const renderNavLink = (item: WorkspaceNavItem, opts?: { nested?: boolean }) => {
    if (!item.href) return null;
    const active = isActivePath(pathname, item.href, allNavHrefs);
    const Icon = item.icon;
    const locked = Boolean(item.locked);
    const badgeValue =
      item.badge != null && item.badge !== '' && Number(item.badge) !== 0 ? item.badge : null;
    const collapsedTitle = [
      item.label,
      badgeValue != null ? `(${badgeValue})` : null,
      locked ? 'locked' : null,
    ]
      .filter(Boolean)
      .join(' · ');

    return (
      <Link
        key={item.href}
        to={item.href}
        title={
          collapsed
            ? collapsedTitle
            : locked
              ? `${item.label} — upgrade to unlock`
              : undefined
        }
        className={cn(
          'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
          active
            ? 'bg-[hsl(var(--ws-primary))] text-white shadow-sm'
            : locked
              ? 'text-[hsl(var(--ws-ink-muted))] opacity-75 hover:bg-[hsl(var(--ws-surface-muted) / 0.45)] hover:text-[hsl(var(--ws-ink))]'
              : 'text-[hsl(var(--ws-ink-muted))] hover:bg-[hsl(var(--ws-surface-muted) / 0.45)] hover:text-[hsl(var(--ws-ink))]',
          collapsed && 'justify-center px-0',
          opts?.nested && !collapsed && 'py-2 pl-10 text-[13px]',
        )}
      >
        {active && (
          <span className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-[hsl(var(--ws-accent))]" />
        )}
        <Icon
          className={cn(
            'shrink-0',
            opts?.nested ? 'h-4 w-4' : 'h-[18px] w-[18px]',
            active
              ? 'text-white'
              : 'text-[hsl(var(--ws-secondary))] group-hover:text-[hsl(var(--ws-primary))]',
          )}
        />
        {!collapsed && <span className="truncate">{item.label}</span>}
        {!collapsed && badgeValue != null ? (
          <span
            className={cn(
              'ml-auto inline-flex min-w-[1.25rem] shrink-0 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums leading-none',
              active ? 'bg-white/20 text-white' : 'bg-red-500 text-white',
            )}
          >
            {badgeValue}
          </span>
        ) : null}
        {locked && !collapsed && badgeValue == null ? (
          <Lock
            className={cn(
              'ml-auto h-3.5 w-3.5 shrink-0',
              active ? 'text-white/80' : 'text-[hsl(var(--ws-secondary))]',
            )}
          />
        ) : null}
        {locked && !collapsed && badgeValue != null ? (
          <Lock
            className={cn(
              'h-3.5 w-3.5 shrink-0',
              active ? 'text-white/80' : 'text-[hsl(var(--ws-secondary))]',
            )}
          />
        ) : null}
        {locked && collapsed ? (
          <Lock
            className={cn(
              'absolute right-1.5 top-1.5 h-3 w-3',
              active ? 'text-white/80' : 'text-[hsl(var(--ws-secondary))]',
            )}
          />
        ) : null}
      </Link>
    );
  };

  return (
    <div className="flex h-full bg-[hsl(var(--ws-canvas))] font-sans">
      {mobileOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-[hsl(var(--ws-primary) / 0.35)] lg:hidden"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[hsl(var(--ws-sidebar-border))] bg-[hsl(var(--ws-sidebar))] text-[hsl(var(--ws-sidebar-ink))] transition-all duration-200 lg:static',
          sidebarWidth,
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
        )}
      >
        <div
          className={cn(
            'flex items-center gap-2 border-b border-[hsl(var(--ws-sidebar-border))] px-3 py-4',
            collapsed ? 'flex-col gap-3' : 'justify-between',
          )}
        >
          <div className={cn('flex min-w-0 items-center gap-3', collapsed && 'justify-center')}>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[hsl(var(--ws-primary))] text-white shadow-sm">
              {brandIcon ?? <Building2 className="h-5 w-5" />}
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold tracking-tight text-[hsl(var(--ws-ink))]">
                  {title}
                </p>
                <p className="truncate text-[11px] text-[hsl(var(--ws-ink-muted))]">{tagline}</p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={toggleCollapsed}
            className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[hsl(var(--ws-sidebar-border))] bg-white text-[hsl(var(--ws-secondary))] transition hover:border-[hsl(var(--ws-mist))] hover:bg-[hsl(var(--ws-canvas))] hover:text-[hsl(var(--ws-primary))] lg:inline-flex"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand' : 'Collapse'}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          {navGroups.map((group) => (
            <div key={group.label} className={cn('mb-5', collapsed && 'mb-3')}>
              {!collapsed && (
                <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[hsl(var(--ws-secondary))]">
                  {group.label}
                </p>
              )}
              <div className="space-y-1">
                {group.items.map((item) => {
                  const hasChildren = Boolean(item.children?.length);
                  if (!hasChildren) {
                    return renderNavLink(item);
                  }

                  const expandKey = `${group.label}:${item.label}`;
                  const childActive = itemOrChildActive(pathname, item, allNavHrefs);
                  const isOpen = isSectionOpen(expandKey, item);
                  const Icon = item.icon;

                  if (collapsed) {
                    return (
                      <React.Fragment key={expandKey}>
                        {item.children!.map((child) => renderNavLink(child))}
                      </React.Fragment>
                    );
                  }

                  return (
                    <div key={expandKey}>
                      <button
                        type="button"
                        onClick={() => toggleExpanded(expandKey, item)}
                        className={cn(
                          'group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors duration-200',
                          childActive
                            ? 'bg-[hsl(var(--ws-surface-muted) / 0.65)] text-[hsl(var(--ws-ink))]'
                            : 'text-[hsl(var(--ws-ink-muted))] hover:bg-[hsl(var(--ws-surface-muted) / 0.45)] hover:text-[hsl(var(--ws-ink))]',
                        )}
                        aria-expanded={isOpen}
                      >
                        <Icon
                          className={cn(
                            'h-[18px] w-[18px] shrink-0 transition-colors duration-200',
                            childActive
                              ? 'text-[hsl(var(--ws-primary))]'
                              : 'text-[hsl(var(--ws-secondary))] group-hover:text-[hsl(var(--ws-primary))]',
                          )}
                        />
                        <span className="min-w-0 flex-1 truncate">{item.label}</span>
                        <ChevronDown
                          className={cn(
                            'h-4 w-4 shrink-0 text-[hsl(var(--ws-secondary))] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
                            isOpen && 'rotate-180',
                          )}
                        />
                      </button>
                      <div
                        className={cn(
                          'grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
                          isOpen
                            ? 'grid-rows-[1fr] opacity-100'
                            : 'pointer-events-none grid-rows-[0fr] opacity-0',
                        )}
                        aria-hidden={!isOpen}
                      >
                        <div className="min-h-0 overflow-hidden">
                          <div
                            className={cn(
                              'space-y-1 pt-1 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
                              isOpen ? 'translate-y-0' : '-translate-y-1',
                            )}
                          >
                            {item.children!.map((child) =>
                              renderNavLink(child, { nested: true }),
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-[hsl(var(--ws-sidebar-border))] p-3">
          <div
            className={cn(
              'flex items-center gap-3 rounded-2xl border border-[hsl(var(--ws-sidebar-border))] bg-white p-2',
              collapsed && 'justify-center',
            )}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[hsl(var(--ws-primary))] text-xs font-semibold text-white">
              {userInitials}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-[hsl(var(--ws-ink))]">{userName}</p>
                <p className="truncate text-[11px] text-[hsl(var(--ws-ink-muted))]">{userEmail}</p>
              </div>
            )}
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center gap-3 border-b border-[hsl(var(--ws-surface-muted))] bg-white/90 px-4 backdrop-blur md:gap-4 md:px-6">
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[hsl(var(--ws-surface-muted))] text-[hsl(var(--ws-secondary))] lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>

          {headerLeading ? <div className="min-w-0 shrink">{headerLeading}</div> : null}

          <div className="relative mx-auto hidden w-full max-w-xl md:block">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[hsl(var(--ws-secondary))]" />
            <input
              ref={searchRef}
              type="search"
              readOnly={Boolean(onSearchOpen)}
              placeholder={searchPlaceholder}
              onFocus={() => {
                if (onSearchOpen) {
                  searchRef.current?.blur();
                  onSearchOpen();
                }
              }}
              onClick={() => onSearchOpen?.()}
              className="h-11 w-full cursor-pointer rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-[hsl(var(--ws-canvas))] pl-10 pr-20 text-sm text-[hsl(var(--ws-ink))] outline-none transition placeholder:text-[hsl(var(--ws-ink-muted))] focus:border-[hsl(var(--ws-mist))] focus:bg-white focus:ring-4 focus:ring-[hsl(var(--ws-accent) / 0.25)]"
            />
            <span className="pointer-events-none absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1 text-[11px] text-[hsl(var(--ws-ink-muted))]">
              <kbd className="rounded-md border border-[hsl(var(--ws-surface-muted))] bg-white px-1.5 py-0.5 font-medium shadow-sm">
                <Command className="inline h-3 w-3" />
              </kbd>
              <kbd className="rounded-md border border-[hsl(var(--ws-surface-muted))] bg-white px-1.5 py-0.5 font-medium shadow-sm">
                K
              </kbd>
            </span>
          </div>

          {onSearchOpen ? (
            <button
              type="button"
              onClick={onSearchOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[hsl(var(--ws-surface-muted))] text-[hsl(var(--ws-secondary))] md:hidden"
              aria-label="Search"
            >
              <Search className="h-4 w-4" />
            </button>
          ) : null}

          <div className="ml-auto flex items-center gap-2 md:gap-3">
            {notificationsSlot ?? (
              <LinkComponent
                to={notificationsHref}
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[hsl(var(--ws-surface-muted))] text-[hsl(var(--ws-secondary))] transition hover:bg-[hsl(var(--ws-canvas))] hover:text-[hsl(var(--ws-primary))]"
                title="Notifications"
              >
                <Bell className="h-4 w-4" />
                {typeof unreadCount === 'number' && unreadCount > 0 ? (
                  <span className="absolute -right-1 -top-1 inline-flex min-w-[1.1rem] items-center justify-center rounded-full bg-[hsl(var(--ws-accent))] px-1 text-[10px] font-semibold leading-4 text-[hsl(var(--ws-primary))]">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                ) : null}
              </LinkComponent>
            )}

            <div className="flex items-center gap-3 rounded-2xl border border-[hsl(var(--ws-surface-muted))] bg-white py-1.5 pl-1.5 pr-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[hsl(var(--ws-primary))] text-xs font-semibold text-white">
                {userInitials}
              </div>
              <div className="hidden min-w-0 sm:block">
                <p className="truncate text-sm font-semibold text-[hsl(var(--ws-ink))]">{userName}</p>
                <p className="truncate text-[11px] text-[hsl(var(--ws-ink-muted))]">{userEmail}</p>
              </div>
            </div>

            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[hsl(var(--ws-surface-muted))] text-[hsl(var(--ws-secondary))] transition hover:bg-[hsl(var(--ws-canvas))] hover:text-[hsl(var(--ws-primary))]"
                aria-label="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1400px] px-4 py-6 md:px-6 md:py-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
