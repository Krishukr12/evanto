import type { WorkspaceNavGroup } from '@venue-manager/ui';
import {
  LayoutDashboard,
  CalendarDays,
  Users,
  UserRound,
  Calendar,
  FileText,
  CreditCard,
  CheckSquare,
  UserCog,
  Package,
  BarChart3,
  Settings,
  Building2,
  Layers,
} from 'lucide-react';

export const venueManagerNavGroups: WorkspaceNavGroup[] = [
  {
    label: 'Workspace',
    items: [
      { label: 'Dashboard', href: '/', icon: LayoutDashboard },
      { label: 'Bookings', href: '/bookings', icon: CalendarDays },
      { label: 'Businesses', href: '/businesses', icon: Building2 },
      { label: 'Leads', href: '/leads', icon: Users, featureKey: 'module.crm' },
      { label: 'Customers', href: '/customers', icon: UserRound, featureKey: 'module.crm' },
      { label: 'Calendar', href: '/calendar', icon: Calendar, featureKey: 'module.calendar' },
    ],
  },
  {
    label: 'Finance',
    items: [
      { label: 'Invoices', href: '/invoices', icon: FileText, featureKey: 'module.invoices' },
      { label: 'Payments', href: '/payments', icon: CreditCard },
    ],
  },
  {
    label: 'Operations',
    items: [
      { label: 'Tasks', href: '/tasks', icon: CheckSquare, featureKey: 'module.crm' },
      { label: 'Staff', href: '/staff', icon: UserCog, featureKey: 'module.staff' },
      { label: 'Inventory', href: '/inventory', icon: Package, featureKey: 'module.inventory' },
      { label: 'Reports', href: '/reports', icon: BarChart3, featureKey: 'module.reports' },
    ],
  },
  {
    label: 'Account',
    items: [
      { label: 'Subscription', href: '/subscription', icon: Layers },
      { label: 'Settings', href: '/settings', icon: Settings },
    ],
  },
];
