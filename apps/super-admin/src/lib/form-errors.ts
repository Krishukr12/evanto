import type { FieldPath, FieldValues, UseFormSetError } from 'react-hook-form';
import { ApiError } from '@/lib/api';

/** Map API `details` onto react-hook-form field errors. Returns true if any field was set. */
export function applyApiFieldErrors<T extends FieldValues>(
  details: Record<string, string[]> | undefined,
  setError: UseFormSetError<T>,
  knownFields: ReadonlySet<string>,
): boolean {
  if (!details) return false;
  let applied = false;
  for (const [path, messages] of Object.entries(details)) {
    const key = path.split('.')[0];
    const message = messages?.[0];
    if (!key || !message || !knownFields.has(key)) continue;
    setError(key as FieldPath<T>, { type: 'server', message });
    applied = true;
  }
  return applied;
}

export function formatApiError(err: unknown, fallback = 'Request failed'): string {
  if (err instanceof ApiError) {
    if (err.code === 'VALIDATION_ERROR' && err.details) {
      const first = Object.values(err.details).flat()[0];
      if (first) return first;
    }
    return err.message || fallback;
  }
  if (err instanceof Error) return err.message || fallback;
  return fallback;
}
