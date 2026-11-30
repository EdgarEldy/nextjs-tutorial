/**
 * TanStack Query client configuration.
 *
 * WHY a singleton QueryClient?
 * QueryClient holds the in-memory cache for all server state. A single
 * instance means every useQuery/useMutation across the entire app reads from
 * and writes to the same cache. Creating a new instance per component would
 * give every component its own isolated cache -- no sharing and no cross-
 * component cache invalidation.
 *
 * This module exports the singleton. src/providers/AppProviders.tsx wraps the
 * React tree with <QueryClientProvider client={queryClient}> to make it
 * available via context to every hook.
 */

import { QueryClient } from '@tanstack/react-query'

/**
 * Global TanStack Query client.
 *
 * Default configuration decisions:
 * - `staleTime: 60_000` -- cache is considered fresh for 60 s, so navigating
 *   back to a list page does not trigger an unnecessary refetch within that
 *   window. Individual queries can override this per their own staleTime.
 * - `retry: 1` -- retry once on transient errors. Failing fast on 4xx avoids
 *   wasting time retrying client-side mistakes (validation, auth, not-found).
 *
 * @returns Configured QueryClient singleton
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Data is considered fresh for 1 minute. After that, the next access
      // triggers a background refetch while stale data is shown immediately
      // ("stale-while-revalidate" pattern).
      staleTime: 60_000,
      // Retry failed queries once before exposing the error state to the UI.
      retry: 1,
    },
  },
})
