import { useEffect, useState } from 'react';
import { API_URL } from '@/lib/api';

export function ApiStatusBanner() {
  const [backendUp, setBackendUp] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch(`${API_URL}/health`);
        if (cancelled) return;
        if (!res.ok) {
          setBackendUp(false);
          return;
        }
        const json = await res.json();
        setBackendUp(json?.data?.database === true || json?.success === true);
      } catch {
        if (!cancelled) setBackendUp(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (backendUp === null || backendUp) return null;

  return (
    <div className="border-b border-warning/30 bg-warning/10 px-4 py-2.5 text-center text-sm text-foreground">
      <strong>Backend offline.</strong> Run{' '}
      <code className="rounded bg-surface px-1.5 py-0.5 text-xs">pnpm dev:api</code>{' '}
      (+ Docker for database) to enable search, venues, and sign-in.
    </div>
  );
}
