import type { WorkspaceNavGroup } from '@venue-manager/ui';
import { isLeadExecutive, isSalesExecutive, isSuperAdmin } from '@venue-manager/utils';
import {
  LayoutDashboard,
  BadgeCheck,
  Briefcase,
  Users,
  Building2,
  CreditCard,
  RotateCcw,
  BarChart3,
  MapPin,
  Map,
  Sparkles,
  Package,
  Ticket,
  Percent,
  LifeBuoy,
  Activity,
  Settings,
  SlidersHorizontal,
  ScrollText,
  PlusCircle,
  FileEdit,
  Send,
  Cpu,
  Layers,
  Boxes,
  Building,
  Wallet,
  TrendingUp,
  Shield,
  GitBranch,
  Headset,
  ClipboardList,
  ConciergeBell,
  Clock3,
} from 'lucide-react';

export const superAdminNavGroups: WorkspaceNavGroup[] = [
  {
    label: 'Platform',
    items: [
      { label: 'Dashboard', href: '/', icon: LayoutDashboard },
      { label: 'Venue Approval', href: '/venue-approval', icon: BadgeCheck },
      {
        label: 'Employees',
        icon: Users,
        children: [
          { label: 'All Employees', href: '/employees', icon: Users },
          { label: 'Attendance', href: '/employees/attendance', icon: Clock3 },
          { label: 'Sales Executives', href: '/sales-executives', icon: Briefcase },
          { label: 'Lead Executives', href: '/lead-executives', icon: Headset },
        ],
      },
      {
        label: 'Concierge',
        icon: ConciergeBell,
        children: [
          { label: 'Concierge Leads', href: '/concierge-leads', icon: ClipboardList },
          { label: 'Analytics', href: '/concierge-analytics', icon: BarChart3 },
        ],
      },
    ],
  },
  {
    label: 'SaaS',
    items: [
      { label: 'Overview', href: '/saas', icon: Layers },
      { label: 'Plans', href: '/saas/plans', icon: Boxes },
      { label: 'Features', href: '/saas/features', icon: Sparkles },
      { label: 'Subscriptions', href: '/saas/subscriptions', icon: CreditCard },
      { label: 'Customers', href: '/saas/organizations', icon: Building },
      { label: 'Billing', href: '/saas/billing', icon: Wallet },
      { label: 'Revenue', href: '/saas/revenue', icon: TrendingUp },
      { label: 'Analytics', href: '/saas/analytics', icon: BarChart3 },
      { label: 'Allocation', href: '/saas/allocation', icon: GitBranch },
      { label: 'Audit', href: '/saas/audit', icon: Shield },
    ],
  },
  {
    label: 'Operations',
    items: [
      { label: 'Customers', href: '/customers', icon: Users },
      { label: 'Venues', href: '/venues', icon: Building2 },
      { label: 'Support', href: '/support', icon: LifeBuoy },
      { label: 'Audit Logs', href: '/audit-logs', icon: ScrollText },
      { label: 'Jobs', href: '/jobs', icon: Cpu },
    ],
  },
  {
    label: 'Catalog',
    items: [
      { label: 'Cities', href: '/cities', icon: MapPin },
      { label: 'Areas', href: '/areas', icon: Map },
      { label: 'Amenities', href: '/amenities', icon: Sparkles },
      { label: 'Packages', href: '/packages', icon: Package },
      { label: 'Coupons', href: '/coupons', icon: Ticket },
      { label: 'Taxes', href: '/taxes', icon: Percent },
    ],
  },
  {
    label: 'Finance',
    items: [
      { label: 'Payments', href: '/payments', icon: CreditCard },
      { label: 'Refunds', href: '/refunds', icon: RotateCcw },
      { label: 'Reports', href: '/reports', icon: BarChart3 },
    ],
  },
  {
    label: 'Settings',
    items: [
      {
        label: 'Settings',
        icon: Settings,
        children: [
          { label: 'Platform', href: '/settings/platform', icon: Activity },
          { label: 'General', href: '/settings', icon: SlidersHorizontal },
        ],
      },
    ],
  },
];

export const salesNavGroups: WorkspaceNavGroup[] = [
  {
    label: 'Sales',
    items: [
      { label: 'Sales Dashboard', href: '/sales', icon: Briefcase },
      { label: 'Create Business', href: '/sales/venues/new', icon: PlusCircle },
      { label: 'My Drafts', href: '/sales/drafts', icon: FileEdit },
      { label: 'Submitted', href: '/sales/submitted', icon: Send },
      { label: 'My Attendance', href: '/sales/attendance', icon: Clock3 },
    ],
  },
];

export const leadPortalNavGroups: WorkspaceNavGroup[] = [
  {
    label: 'Concierge',
    items: [
      { label: 'Lead Dashboard', href: '/lead-portal', icon: Headset },
      { label: 'My Leads', href: '/lead-portal/leads', icon: ClipboardList },
      { label: 'My Analytics', href: '/lead-portal/analytics', icon: BarChart3 },
      { label: 'My Attendance', href: '/lead-portal/attendance', icon: Clock3 },
    ],
  },
];

/** Nav groups for the signed-in portal role. */
export function navForRole(role: string) {
  if (isSalesExecutive(role)) return salesNavGroups;
  if (isLeadExecutive(role)) return leadPortalNavGroups;
  return superAdminNavGroups;
}

export function workspaceTitleForRole(role: string | null | undefined) {
  if (isSalesExecutive(role)) {
    return { title: 'Sales Portal', tagline: 'Venue onboarding workspace' };
  }
  if (isLeadExecutive(role)) {
    return { title: 'Virtual Event Manager', tagline: 'Booking Concierge workspace' };
  }
  if (isSuperAdmin(role)) {
    return { title: 'Super Admin', tagline: 'Platform control center' };
  }
  return { title: 'Evanto', tagline: 'Workspace' };
}
