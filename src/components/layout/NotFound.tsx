/**
 * NotFound component: full-page 404 state used by both the App Router not-found
 * boundary and feature pages that receive a 404 from the API.
 *
 * WHY a dedicated component instead of inline JSX?
 * A dedicated component is importable in two contexts: as the content of
 * src/app/not-found.tsx (App Router boundary) and programmatically inside any
 * feature page when a specific resource cannot be loaded. Both get the same
 * user-friendly UI without duplication.
 *
 * @returns {React.JSX.Element} 404 state with home navigation button
 */

import { Home } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

/**
 * Full-page 404 state with a 'Go home' action.
 *
 * @returns {React.JSX.Element} Centered 404 layout
 */
export function NotFound(): React.JSX.Element {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <span className="text-6xl font-bold text-muted-foreground">404</span>
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="max-w-sm text-muted-foreground">
        The page you are looking for does not exist or has been moved.
      </p>
      {/* Button asChild renders the Button styles on the Next.js Link element. */}
      <Button asChild variant="default">
        <Link href="/">
          <Home className="h-4 w-4" />
          Go home
        </Link>
      </Button>
    </div>
  )
}
