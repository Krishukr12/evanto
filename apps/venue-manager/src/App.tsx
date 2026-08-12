import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';

const LoginPage = lazy(() =>
  import('@/pages/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const ChangePasswordPage = lazy(() =>
  import('@/pages/ChangePasswordPage').then((m) => ({ default: m.ChangePasswordPage })),
);
const DashboardPage = lazy(() =>
  import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const BookingsPage = lazy(() =>
  import('@/pages/BookingsPage').then((m) => ({ default: m.BookingsPage })),
);
const BusinessesPage = lazy(() =>
  import('@/pages/BusinessesPage').then((m) => ({ default: m.BusinessesPage })),
);
const AddVenuePage = lazy(() =>
  import('@/pages/AddVenuePage').then((m) => ({ default: m.AddVenuePage })),
);
const BusinessDetailPage = lazy(() =>
  import('@/pages/BusinessDetailPage').then((m) => ({ default: m.BusinessDetailPage })),
);
const LeadsPage = lazy(() =>
  import('@/pages/LeadsPage').then((m) => ({ default: m.LeadsPage })),
);
const CustomersPage = lazy(() =>
  import('@/pages/CustomersCrmPage').then((m) => ({ default: m.CustomersPage })),
);
const CalendarPage = lazy(() =>
  import('@/pages/CalendarPage').then((m) => ({ default: m.CalendarPage })),
);
const InvoicesPage = lazy(() =>
  import('@/pages/InvoicesPage').then((m) => ({ default: m.InvoicesPage })),
);
const PaymentsPage = lazy(() =>
  import('@/pages/OwnerPaymentsPage').then((m) => ({ default: m.PaymentsPage })),
);
const TasksPage = lazy(() =>
  import('@/pages/TasksPage').then((m) => ({ default: m.TasksPage })),
);
const StaffPage = lazy(() =>
  import('@/pages/StaffPage').then((m) => ({ default: m.StaffPage })),
);
const InventoryPage = lazy(() =>
  import('@/pages/InventoryPage').then((m) => ({ default: m.InventoryPage })),
);
const ReportsPage = lazy(() =>
  import('@/pages/ReportsPage').then((m) => ({ default: m.ReportsPage })),
);
const SettingsPage = lazy(() =>
  import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const SubscriptionOverviewPage = lazy(() =>
  import('@/pages/subscription/SubscriptionOverviewPage').then((m) => ({
    default: m.SubscriptionOverviewPage,
  })),
);
const SubscriptionUsagePage = lazy(() =>
  import('@/pages/subscription/SubscriptionUsagePage').then((m) => ({
    default: m.SubscriptionUsagePage,
  })),
);
const SubscriptionPlansPage = lazy(() =>
  import('@/pages/subscription/SubscriptionPlansPage').then((m) => ({
    default: m.SubscriptionPlansPage,
  })),
);
const SubscriptionComparePage = lazy(() =>
  import('@/pages/subscription/SubscriptionComparePage').then((m) => ({
    default: m.SubscriptionComparePage,
  })),
);
const SubscriptionFeaturesPage = lazy(() =>
  import('@/pages/subscription/SubscriptionFeaturesPage').then((m) => ({
    default: m.SubscriptionFeaturesPage,
  })),
);
const SubscriptionInvoicesPage = lazy(() =>
  import('@/pages/subscription/SubscriptionInvoicesPage').then((m) => ({
    default: m.SubscriptionInvoicesPage,
  })),
);
const ModulePlaceholder = lazy(() =>
  import('@/pages/ModulePlaceholder').then((m) => ({ default: m.ModulePlaceholder })),
);

function RouteFallback() {
  return (
    <div className="flex min-h-full items-center justify-center bg-[hsl(var(--ws-canvas))] text-sm text-slate-500">
      Loading workspace…
    </div>
  );
}

export function App() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/change-password" element={<ChangePasswordPage />} />
        <Route path="/" element={<DashboardPage />} />
        <Route path="/bookings" element={<BookingsPage />} />
        <Route path="/businesses" element={<BusinessesPage />} />
        <Route path="/businesses/new" element={<AddVenuePage />} />
        <Route path="/businesses/:id" element={<BusinessDetailPage />} />
        <Route path="/leads" element={<LeadsPage />} />
        <Route path="/customers" element={<CustomersPage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/invoices" element={<InvoicesPage />} />
        <Route path="/payments" element={<PaymentsPage />} />
        <Route path="/tasks" element={<TasksPage />} />
        <Route path="/staff" element={<StaffPage />} />
        <Route path="/inventory" element={<InventoryPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/subscription" element={<SubscriptionOverviewPage />} />
        <Route path="/subscription/usage" element={<SubscriptionUsagePage />} />
        <Route path="/subscription/plans" element={<SubscriptionPlansPage />} />
        <Route path="/subscription/compare" element={<SubscriptionComparePage />} />
        <Route path="/subscription/features" element={<SubscriptionFeaturesPage />} />
        <Route path="/subscription/invoices" element={<SubscriptionInvoicesPage />} />
        <Route path="*" element={<ModulePlaceholder title="Not found" />} />
      </Routes>
    </Suspense>
  );
}
