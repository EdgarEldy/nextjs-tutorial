/**
 * Root not-found boundary: rendered by Next.js when notFound() is called or
 * when a URL does not match any route segment.
 *
 * WHY a not-found.tsx at the root?
 * Next.js App Router checks for not-found.tsx at each segment level. The root
 * file is the global fallback for every unmatched URL in the application. It
 * delegates to the shared NotFound component so the UI is consistent with
 * feature-level 404 states (e.g., loading an order that was deleted).
 *
 * @returns {React.JSX.Element} 404 state with home navigation
 */

import { NotFound } from '@/components/layout/NotFound'

/**
 * Root 404 page rendered by the App Router for unmatched URLs.
 *
 * @returns {React.JSX.Element} NotFound component with home navigation
 */
export default function NotFoundPage(): React.JSX.Element {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <NotFound />
    </div>
  )
}
