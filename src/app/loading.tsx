/**
 * Root loading boundary: shown by Next.js App Router during route transitions.
 *
 * WHY a loading.tsx at the root?
 * Next.js App Router uses React Suspense to stream HTML. When a route segment
 * is loading (Server Component data fetch or lazy import), the nearest
 * loading.tsx is shown as the Suspense fallback. This root-level file covers
 * any route that does not define its own loading.tsx.
 *
 * @returns {React.JSX.Element} Full-viewport centered spinner
 */

import { LoadingSpinner } from '@/components/ui/LoadingSpinner'

/**
 * Root Suspense fallback rendered during route transitions.
 *
 * @returns {React.JSX.Element} Full-height loading spinner
 */
export default function Loading(): React.JSX.Element {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <LoadingSpinner label="Loading page..." />
    </div>
  )
}
