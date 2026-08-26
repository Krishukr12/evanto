import { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Skeleton } from '@venue-manager/ui';

const HomePage = lazy(() => import('@/pages/HomePage').then((m) => ({ default: m.HomePage })));
const MatchResultsPage = lazy(() =>
  import('@/pages/MatchResultsPage').then((m) => ({ default: m.MatchResultsPage })),
);
const VenuesPage = lazy(() => import('@/pages/VenuesPage').then((m) => ({ default: m.VenuesPage })));
const VenueDetailPage = lazy(() =>
  import('@/pages/VenueDetailPage').then((m) => ({ default: m.VenueDetailPage })),
);
const BusinessesPage = lazy(() =>
  import('@/pages/BusinessesPage').then((m) => ({ default: m.BusinessesPage })),
);
const BusinessDetailPage = lazy(() =>
  import('@/pages/BusinessDetailPage').then((m) => ({ default: m.BusinessDetailPage })),
);
const BusinessBookPage = lazy(() =>
  import('@/pages/BusinessBookPage').then((m) => ({ default: m.BusinessBookPage })),
);
const CitiesPage = lazy(() => import('@/pages/CitiesPage').then((m) => ({ default: m.CitiesPage })));
const BlogPage = lazy(() => import('@/pages/BlogPage').then((m) => ({ default: m.BlogPage })));
const BlogPostPage = lazy(() =>
  import('@/pages/BlogPostPage').then((m) => ({ default: m.BlogPostPage })),
);
const LoginPage = lazy(() => import('@/pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() =>
  import('@/pages/RegisterPage').then((m) => ({ default: m.RegisterPage })),
);
const ForOwnersPage = lazy(() =>
  import('@/pages/ForOwnersPage').then((m) => ({ default: m.ForOwnersPage })),
);
const NotFoundPage = lazy(() =>
  import('@/pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
);
const CustomerPortalLayout = lazy(() =>
  import('@/components/portal/CustomerPortalLayout').then((m) => ({
    default: m.CustomerPortalLayout,
  })),
);
const CustomerOverviewPage = lazy(() =>
  import('@/pages/CustomerOverviewPage').then((m) => ({ default: m.CustomerOverviewPage })),
);
const CustomerEventsPage = lazy(() =>
  import('@/pages/CustomerEventsPage').then((m) => ({ default: m.CustomerEventsPage })),
);
const EventCommandCenterPage = lazy(() =>
  import('@/pages/EventCommandCenterPage').then((m) => ({ default: m.EventCommandCenterPage })),
);
const CustomerProfilePage = lazy(() =>
  import('@/pages/CustomerProfilePage').then((m) => ({ default: m.CustomerProfilePage })),
);

function PageFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="w-full max-w-md space-y-3 px-6">
        <p className="ds-eyebrow">Evanto</p>
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
      </div>
    </div>
  );
}

export function App() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/matches" element={<MatchResultsPage />} />
        <Route path="/venues" element={<VenuesPage />} />
        <Route path="/venues/:slug" element={<VenueDetailPage />} />
        <Route path="/businesses" element={<BusinessesPage />} />
        <Route path="/businesses/:slug" element={<BusinessDetailPage />} />
        <Route path="/businesses/:slug/book" element={<BusinessBookPage />} />
        <Route path="/cities" element={<CitiesPage />} />
        <Route path="/blog" element={<BlogPage />} />
        <Route path="/blog/:slug" element={<BlogPostPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/for-owners" element={<ForOwnersPage />} />

        <Route path="/app" element={<CustomerPortalLayout />}>
          <Route index element={<CustomerOverviewPage />} />
          <Route path="events" element={<CustomerEventsPage />} />
          <Route path="events/:id" element={<EventCommandCenterPage />} />
          <Route path="profile" element={<CustomerProfilePage />} />
          <Route path="*" element={<Navigate to="/app/events" replace />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
