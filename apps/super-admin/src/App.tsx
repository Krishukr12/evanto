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
const ModulePlaceholder = lazy(() =>
  import('@/pages/ModulePlaceholder').then((m) => ({ default: m.ModulePlaceholder })),
);
const SalesDashboardPage = lazy(() =>
  import('@/pages/SalesDashboardPage').then((m) => ({ default: m.SalesDashboardPage })),
);
const SalesExecutivesPage = lazy(() =>
  import('@/pages/SalesExecutivesPage').then((m) => ({ default: m.SalesExecutivesPage })),
);
const LeadExecutivesPage = lazy(() =>
  import('@/pages/LeadExecutivesPage').then((m) => ({ default: m.LeadExecutivesPage })),
);
const EmployeesPage = lazy(() =>
  import('@/pages/EmployeesPage').then((m) => ({ default: m.EmployeesPage })),
);
const EmployeeDetailPage = lazy(() =>
  import('@/pages/EmployeeDetailPage').then((m) => ({ default: m.EmployeeDetailPage })),
);
const EmployeesAttendancePage = lazy(() =>
  import('@/pages/EmployeesAttendancePage').then((m) => ({
    default: m.EmployeesAttendancePage,
  })),
);
const MyAttendancePage = lazy(() =>
  import('@/pages/MyAttendancePage').then((m) => ({ default: m.MyAttendancePage })),
);
const LeadPortalDashboardPage = lazy(() =>
  import('@/pages/LeadPortalDashboardPage').then((m) => ({
    default: m.LeadPortalDashboardPage,
  })),
);
const LeadPortalLeadsPage = lazy(() =>
  import('@/pages/LeadPortalLeadsPage').then((m) => ({ default: m.LeadPortalLeadsPage })),
);
const LeadPortalLeadDetailPage = lazy(() =>
  import('@/pages/LeadPortalLeadDetailPage').then((m) => ({
    default: m.LeadPortalLeadDetailPage,
  })),
);
const ConciergeLeadsPage = lazy(() =>
  import('@/pages/ConciergeLeadsPage').then((m) => ({ default: m.ConciergeLeadsPage })),
);
const ConciergeLeadDetailPage = lazy(() =>
  import('@/pages/ConciergeLeadDetailPage').then((m) => ({
    default: m.ConciergeLeadDetailPage,
  })),
);
const ConciergeAnalyticsPage = lazy(() =>
  import('@/pages/ConciergeAnalyticsPage').then((m) => ({
    default: m.ConciergeAnalyticsPage,
  })),
);
const LeadPortalAnalyticsPage = lazy(() =>
  import('@/pages/LeadPortalAnalyticsPage').then((m) => ({
    default: m.LeadPortalAnalyticsPage,
  })),
);
const CreateBusinessPage = lazy(() =>
  import('@/pages/CreateBusinessPage').then((m) => ({ default: m.CreateBusinessPage })),
);
const SalesBusinessListPage = lazy(() =>
  import('@/pages/SalesBusinessListPage').then((m) => ({ default: m.SalesBusinessListPage })),
);
const SalesBusinessDetailPage = lazy(() =>
  import('@/pages/SalesBusinessDetailPage').then((m) => ({ default: m.SalesBusinessDetailPage })),
);
const VenueApprovalPage = lazy(() =>
  import('@/pages/VenueApprovalPage').then((m) => ({ default: m.VenueApprovalPage })),
);
const VenueApprovalDetailPage = lazy(() =>
  import('@/pages/VenueApprovalDetailPage').then((m) => ({ default: m.VenueApprovalDetailPage })),
);
const PaymentsPage = lazy(() =>
  import('@/pages/PaymentsPage').then((m) => ({ default: m.PaymentsPage })),
);
const RefundsPage = lazy(() =>
  import('@/pages/RefundsPage').then((m) => ({ default: m.RefundsPage })),
);
const ReportsPage = lazy(() =>
  import('@/pages/ReportsPage').then((m) => ({ default: m.ReportsPage })),
);
const CustomersPage = lazy(() =>
  import('@/pages/CustomersPage').then((m) => ({ default: m.CustomersPage })),
);
const VenuesAdminPage = lazy(() =>
  import('@/pages/VenuesAdminPage').then((m) => ({ default: m.VenuesAdminPage })),
);
const CitiesPage = lazy(() =>
  import('@/pages/CitiesPage').then((m) => ({ default: m.CitiesPage })),
);
const AmenitiesPage = lazy(() =>
  import('@/pages/AmenitiesPage').then((m) => ({ default: m.AmenitiesPage })),
);
const CouponsPage = lazy(() =>
  import('@/pages/CouponsPage').then((m) => ({ default: m.CouponsPage })),
);
const SettingsPage = lazy(() =>
  import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const PlatformPage = lazy(() =>
  import('@/pages/PlatformPage').then((m) => ({ default: m.PlatformPage })),
);
const TaxesPage = lazy(() =>
  import('@/pages/TaxesPage').then((m) => ({ default: m.TaxesPage })),
);
const AuditLogsPage = lazy(() =>
  import('@/pages/AuditLogsPage').then((m) => ({ default: m.AuditLogsPage })),
);
const AreasPage = lazy(() =>
  import('@/pages/AreasPage').then((m) => ({ default: m.AreasPage })),
);
const PackagesPage = lazy(() =>
  import('@/pages/PackagesPage').then((m) => ({ default: m.PackagesPage })),
);
const SupportPage = lazy(() =>
  import('@/pages/SupportPage').then((m) => ({ default: m.SupportPage })),
);
const JobsPage = lazy(() =>
  import('@/pages/JobsPage').then((m) => ({ default: m.JobsPage })),
);
const SaasDashboardPage = lazy(() =>
  import('@/pages/saas/SaasDashboardPage').then((m) => ({ default: m.SaasDashboardPage })),
);
const SaasRevenuePage = lazy(() =>
  import('@/pages/saas/SaasRevenuePage').then((m) => ({ default: m.SaasRevenuePage })),
);
const SaasAnalyticsPage = lazy(() =>
  import('@/pages/saas/SaasAnalyticsPage').then((m) => ({ default: m.SaasAnalyticsPage })),
);
const SaasFeaturesPage = lazy(() =>
  import('@/pages/saas/SaasFeaturesPage').then((m) => ({ default: m.SaasFeaturesPage })),
);
const SaasPlansPage = lazy(() =>
  import('@/pages/saas/SaasPlansPage').then((m) => ({ default: m.SaasPlansPage })),
);
const SaasPlanDetailPage = lazy(() =>
  import('@/pages/saas/SaasPlanDetailPage').then((m) => ({ default: m.SaasPlanDetailPage })),
);
const SaasSubscriptionsPage = lazy(() =>
  import('@/pages/saas/SaasSubscriptionsPage').then((m) => ({
    default: m.SaasSubscriptionsPage,
  })),
);
const SaasOrganizationsPage = lazy(() =>
  import('@/pages/saas/SaasOrganizationsPage').then((m) => ({
    default: m.SaasOrganizationsPage,
  })),
);
const SaasOrganizationDetailPage = lazy(() =>
  import('@/pages/saas/SaasOrganizationDetailPage').then((m) => ({
    default: m.SaasOrganizationDetailPage,
  })),
);
const SaasBillingPage = lazy(() =>
  import('@/pages/saas/SaasBillingPage').then((m) => ({ default: m.SaasBillingPage })),
);
const SaasAuditPage = lazy(() =>
  import('@/pages/saas/SaasAuditPage').then((m) => ({ default: m.SaasAuditPage })),
);
const SaasLeadAllocationPage = lazy(() =>
  import('@/pages/saas/SaasLeadAllocationPage').then((m) => ({
    default: m.SaasLeadAllocationPage,
  })),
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

        <Route path="/venue-approval" element={<VenueApprovalPage />} />
        <Route path="/venue-approval/:id" element={<VenueApprovalDetailPage />} />

        <Route path="/sales" element={<SalesDashboardPage />} />
        <Route path="/sales/venues/new" element={<CreateBusinessPage />} />
        <Route path="/sales/venues/:id/edit" element={<CreateBusinessPage />} />
        <Route path="/sales/drafts" element={<SalesBusinessListPage mode="drafts" />} />
        <Route path="/sales/submitted" element={<SalesBusinessListPage mode="submitted" />} />
        <Route path="/sales/businesses/:id" element={<SalesBusinessDetailPage />} />
        <Route path="/sales-executives" element={<SalesExecutivesPage />} />
        <Route path="/lead-executives" element={<LeadExecutivesPage />} />
        <Route path="/employees" element={<EmployeesPage />} />
        <Route path="/employees/attendance" element={<EmployeesAttendancePage />} />
        <Route path="/employees/:id" element={<EmployeeDetailPage />} />
        <Route path="/concierge-leads" element={<ConciergeLeadsPage />} />
        <Route path="/concierge-leads/:id" element={<ConciergeLeadDetailPage />} />
        <Route path="/concierge-analytics" element={<ConciergeAnalyticsPage />} />
        <Route path="/lead-portal" element={<LeadPortalDashboardPage />} />
        <Route path="/lead-portal/leads" element={<LeadPortalLeadsPage />} />
        <Route path="/lead-portal/leads/:id" element={<LeadPortalLeadDetailPage />} />
        <Route path="/lead-portal/analytics" element={<LeadPortalAnalyticsPage />} />
        <Route path="/lead-portal/attendance" element={<MyAttendancePage />} />
        <Route path="/sales/attendance" element={<MyAttendancePage />} />

        <Route path="/payments" element={<PaymentsPage />} />
        <Route path="/refunds" element={<RefundsPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/customers" element={<CustomersPage />} />
        <Route path="/venues" element={<VenuesAdminPage />} />
        <Route path="/cities" element={<CitiesPage />} />
        <Route path="/areas" element={<AreasPage />} />
        <Route path="/amenities" element={<AmenitiesPage />} />
        <Route path="/packages" element={<PackagesPage />} />
        <Route path="/coupons" element={<CouponsPage />} />
        <Route path="/taxes" element={<TaxesPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/settings/platform" element={<PlatformPage />} />
        <Route path="/audit-logs" element={<AuditLogsPage />} />
        <Route path="/support" element={<SupportPage />} />
        <Route path="/jobs" element={<JobsPage />} />

        <Route path="/saas" element={<SaasDashboardPage />} />
        <Route path="/saas/revenue" element={<SaasRevenuePage />} />
        <Route path="/saas/analytics" element={<SaasAnalyticsPage />} />
        <Route path="/saas/features" element={<SaasFeaturesPage />} />
        <Route path="/saas/plans" element={<SaasPlansPage />} />
        <Route path="/saas/plans/:id" element={<SaasPlanDetailPage />} />
        <Route path="/saas/subscriptions" element={<SaasSubscriptionsPage />} />
        <Route path="/saas/organizations" element={<SaasOrganizationsPage />} />
        <Route path="/saas/organizations/:id" element={<SaasOrganizationDetailPage />} />
        <Route path="/saas/billing" element={<SaasBillingPage />} />
        <Route path="/saas/allocation" element={<SaasLeadAllocationPage />} />
        <Route path="/saas/audit" element={<SaasAuditPage />} />

        <Route path="*" element={<ModulePlaceholder title="Not found" />} />
      </Routes>
    </Suspense>
  );
}
