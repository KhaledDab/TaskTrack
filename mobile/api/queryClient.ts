import { QueryClient } from '@tanstack/react-query';

/** How long fetched data counts as fresh. Edits invalidate it right away, so this only skips repeat fetches. */
export const STALE_TIME_MS = 30_000;

/** The app's query client: reopening a screen reuses fresh data instead of refetching every time. */
export function createQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { staleTime: STALE_TIME_MS } } });
}
