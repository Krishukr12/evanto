'use client';

import * as React from 'react';
import {
  Bell,
  ChevronDown,
  ChevronRight,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  X,
} from 'lucide-react';
import { Logo } from '../components/logo';
import { Avatar, AvatarFallback } from '../components/avatar';
import { Input } from '../components/input';
import { Button } from '../components/button';
import { cn } from '../lib/utils';
import { SimpleTooltip } from '../components/tooltip';
import { useSidebarState } from './use-sidebar-state';

export interface NavItem {
  label: string;
  href?: string;
  icon: React.ReactNode;
  badge?: string | number;
  children?: NavItem[];
}

export interface AppShellProps {
  appName: string;
  userEmail: string;
  userInitials: string;
  navItems: NavItem[];
  children: React.ReactNode;
  onLogout?: () => void;
  /** Current path for active state — pass from usePathname() in the portal */
  pathname?: string;
  /** Optional Next.js Link — defaults to <a> */
  LinkComponent?: React.ComponentType<{
    href: string;
    className?: string;
    children: React.ReactNode;
    onClick?: () => void;
    'aria-current'?: 'page' | undefined;
  }>;
}

function DefaultLink({
  href,
  className,
  children,
  onClick,
  ...rest
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
  onClick?: () => void;
  'aria-current'?: 'page' | undefined;
}) {
  return (
    <a href={href} className={className} onClick={onClick} {...rest}>
      {children}
    </a>
  );
}

function collectAppNavHrefs(items: NavItem[]): string[] {
  const hrefs: string[] = [];
  const walk = (list: NavItem[]) => {
    for (const item of list) {
      if (item.href) hrefs.push(item.href);
      if (item.children?.length) walk(item.children);
    }
  };
  walk(items);
  return hrefs;
}

function NavLink({
  item,
  active,
  collapsed,
  onNavigate,
  Link,
  pathname,
  allHrefs = [],
  depth = 0,
}: {
  item: NavItem;
  active: boolean;
  collapsed: boolean;
  onNavigate?: () => void;
  Link: AppShellProps['LinkComponent'];
  pathname: string;
  allHrefs?: string[];
  depth?: number;
}) {
  const LinkComp = Link ?? DefaultLink;
  const hasChildren = item.children && item.children.length > 0;
  const [open, setOpen] = React.useState(active);

  React.useEffect(() => {
    if (active) setOpen(true);
  }, [active]);

  const iconBox = (
    <span
      className={cn(
        'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors duration-200',
        active
          ? 'bg-sidebar-active/30 text-white'
          : 'bg-white/5 text-sidebar-muted group-hover:bg-white/10 group-hover:text-white',
      )}
    >
      {item.icon}
    </span>
  );

  const linkContent = (
    <>
      {iconBox}
      {!collapsed && (
        <>
          <span className="flex-1 truncate">{item.label}</span>
          {item.badge != null && (
            <span className="rounded-full bg-brand-accent/20 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-brand-accent">
              {item.badge}
            </span>
          )}
          {hasChildren && (
            <ChevronDown
              className={cn('h-4 w-4 shrink-0 text-sidebar-muted transition-transform duration-200', open && 'rotate-180')}
            />
          )}
          {active && !hasChildren && <ChevronRight className="h-4 w-4 shrink-0 text-sidebar-muted" />}
        </>
      )}
    </>
  );

  const inner = hasChildren ? (
    <button
      type="button"
      onClick={() => setOpen((o) => !o)}
      className={cn(
        'group flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active/50',
        active ? 'bg-sidebar-active/20 text-white' : 'text-sidebar-muted hover:bg-white/5 hover:text-sidebar-foreground',
        depth > 0 && !collapsed && 'pl-4',
      )}
      aria-expanded={open}
    >
      {linkContent}
    </button>
  ) : (
    <LinkComp
      href={item.href!}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'group flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active/50',
        active ? 'bg-sidebar-active/20 text-white shadow-inner-glow' : 'text-sidebar-muted hover:bg-white/5 hover:text-sidebar-foreground',
        collapsed && 'justify-center px-2',
        depth > 0 && !collapsed && 'pl-4',
      )}
    >
      {linkContent}
    </LinkComp>
  );

  const wrapped = collapsed ? (
    <SimpleTooltip
      label={
        <>
          {item.label}
          {item.badge != null && ` (${item.badge})`}
        </>
      }
      side="right"
      className="w-full"
    >
      {inner}
    </SimpleTooltip>
  ) : (
    inner
  );

  return (
    <div>
      {wrapped}
      {hasChildren && open && !collapsed && (
        <div className="ml-4 mt-0.5 space-y-0.5 border-l border-white/10 pl-2">
          {item.children!.map((child) => (
            <NavLink
              key={child.href ?? child.label}
              item={child}
              active={child.href ? isNavActive(pathname, child.href) : isItemActive(pathname, child)}
              collapsed={collapsed}
              onNavigate={onNavigate}
              Link={Link}
              pathname={pathname}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function isNavActive(pathname: string, href?: string, allHrefs: string[] = []) {
  if (!href) return false;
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

function isItemActive(pathname: string, item: NavItem, allHrefs: string[] = []): boolean {
  if (item.href && isNavActive(pathname, item.href, allHrefs)) return true;
  return item.children?.some((c) => isItemActive(pathname, c, allHrefs)) ?? false;
}

export function AppShell({
  appName,
  userEmail,
  userInitials,
  navItems,
  children,
  onLogout,
  pathname = '/',
  LinkComponent,
}: AppShellProps) {
  const { collapsed, mobileOpen, toggleCollapsed, openMobile, closeMobile, mounted } = useSidebarState();

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div
        className={cn(
          'flex h-[var(--header-height)] shrink-0 items-center border-b border-white/10 transition-all duration-300',
          collapsed ? 'justify-center px-2' : 'gap-3 px-4',
        )}
      >
        <Logo size="sm" variant="light" />
        {!collapsed && (
          <div className="min-w-0 flex-1">
            <p className="truncate text-label text-sidebar-muted">{appName}</p>
          </div>
        )}
        <Button
          variant="ghost"
          size="icon"
          className={cn(
            'hidden h-8 w-8 shrink-0 text-sidebar-muted hover:bg-white/10 hover:text-white lg:flex',
            collapsed && 'absolute -right-3 top-5 z-10 rounded-full border border-white/10 bg-sidebar shadow-md',
          )}
          onClick={toggleCollapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </Button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Main navigation">
        {navItems.map((item) => (
          <NavLink
            key={item.href ?? item.label}
            item={item}
            active={isItemActive(pathname, item)}
            collapsed={collapsed}
            onNavigate={closeMobile}
            Link={LinkComponent}
            pathname={pathname}
          />
        ))}
      </nav>

      <div className="shrink-0 border-t border-white/10 p-3">
        <div
          className={cn(
            'flex items-center gap-3 rounded-xl bg-white/5 p-2.5 transition-all duration-300',
            collapsed && 'justify-center',
          )}
        >
          {collapsed ? (
            <SimpleTooltip label={userEmail} side="right">
              <Avatar className="h-9 w-9 cursor-default">
                <AvatarFallback className="text-xs">{userInitials}</AvatarFallback>
              </Avatar>
            </SimpleTooltip>
          ) : (
            <>
              <Avatar className="h-9 w-9 shrink-0">
                <AvatarFallback className="text-xs">{userInitials}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-sidebar-foreground">{userEmail}</p>
                <p className="text-caption text-sidebar-muted">Signed in</p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 text-sidebar-muted hover:bg-white/10 hover:text-white"
                onClick={onLogout}
                aria-label="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen overflow-x-hidden bg-background">
        {/* Desktop sidebar */}
        <aside
          className={cn(
            'fixed inset-y-0 left-0 z-40 hidden bg-sidebar lg:block sidebar-transition',
            collapsed ? 'w-[var(--sidebar-collapsed)]' : 'w-[var(--sidebar-width)]',
          )}
          aria-label="Sidebar"
        >
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/[0.03] to-transparent" />
          <div className="relative h-full">{sidebarContent}</div>
        </aside>

        {/* Mobile drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
            <div
              className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
              onClick={closeMobile}
              aria-hidden="true"
            />
            <aside className="absolute inset-y-0 left-0 flex w-[min(18rem,88vw)] flex-col animate-slide-in-right bg-sidebar shadow-2xl">
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-3 top-3 z-10 text-sidebar-muted hover:text-white"
                onClick={closeMobile}
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </Button>
              <div className="flex h-full flex-col pt-12">{sidebarContent}</div>
            </aside>
          </div>
        )}

        <div
          className={cn(
            'flex min-w-0 flex-1 flex-col main-transition',
            collapsed ? 'lg:pl-[var(--sidebar-collapsed)]' : 'lg:pl-[var(--sidebar-width)]',
          )}
        >
          <header className="sticky top-0 z-30 border-b border-border/60 bg-background/80 backdrop-blur-xl supports-[backdrop-filter]:bg-background/70">
            <div className="flex h-[var(--header-height)] items-center gap-2 px-3 sm:gap-3 sm:px-4 lg:px-6">
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden"
                onClick={openMobile}
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </Button>

              <div className="relative hidden max-w-md flex-1 sm:block">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input
                  placeholder="Search..."
                  className="h-9 rounded-lg border-border/60 bg-muted/40 pl-9 text-body focus:bg-background"
                  aria-label="Search"
                />
              </div>

              <div className="ml-auto flex items-center gap-1">
                <Button variant="ghost" size="icon" className="relative rounded-lg" aria-label="Notifications">
                  <Bell className="h-5 w-5" />
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-brand-accent ring-2 ring-background" aria-hidden />
                </Button>
                <Button variant="ghost" size="icon" className="rounded-lg" aria-label="Settings">
                  <Settings className="h-5 w-5" />
                </Button>
                <Avatar className="h-8 w-8 lg:hidden">
                  <AvatarFallback className="text-xs">{userInitials}</AvatarFallback>
                </Avatar>
              </div>
            </div>
          </header>

          <main className="flex-1 overflow-x-hidden bg-[hsl(0_0%_99%)]">
            <div className="mx-auto w-full max-w-[var(--container-dashboard)] px-3 py-4 sm:px-4 sm:py-6 lg:px-8">
              {children}
            </div>
          </main>
        </div>
    </div>
  );
}
