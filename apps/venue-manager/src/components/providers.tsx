import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { useState } from 'react';
import { AuthProvider } from '@/lib/auth';
import { EntitlementProvider } from '@/lib/entitlement-context';
import { VenueProvider } from '@/lib/venue-context';

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { staleTime: 60_000, retry: 1 } },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <EntitlementProvider>
          <VenueProvider>
            {children}
            <Toaster position="top-right" />
          </VenueProvider>
        </EntitlementProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
